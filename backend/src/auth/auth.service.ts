import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AppException } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';
import type { Role } from '../generated/prisma/enums';
import type { AccessTokenClaims, AuthUser } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { PasswordHasher } from './password-hasher';
import type { AvatarTheme } from './dto/avatar.dto';
import type { LocaleCode } from './dto/locale.dto';
import { ClientMeta, IssuedSession, SessionService } from './session.service';

export interface SessionUser {
  readonly id: string;
  readonly username: string;
  readonly role: Role;
  /** Public display name for students, username for the admin. */
  readonly displayName: string;
}

export interface AuthResult {
  readonly accessToken: string;
  readonly expiresIn: number;
  readonly user: SessionUser;
}

export interface MeView {
  readonly id: string;
  readonly username: string;
  readonly role: Role;
  readonly lastLoginAt: string | null;
  readonly profile: {
    readonly firstName: string;
    readonly lastName: string;
    readonly publicDisplayName: string;
    readonly avatarConfig: unknown;
    readonly locale: string;
  } | null;
}

const invalidCredentials = () =>
  new AppException('INVALID_CREDENTIALS', 'Username or password is incorrect.', HttpStatus.UNAUTHORIZED);
export const unauthenticated = () =>
  new AppException('UNAUTHENTICATED', 'Please sign in.', HttpStatus.UNAUTHORIZED);

@Injectable()
export class AuthService {
  /** Verified against for unknown usernames, so response time does not reveal which exist. */
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto, meta: ClientMeta): Promise<{ result: AuthResult; session: IssuedSession }> {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
      include: { studentProfile: { select: { publicDisplayName: true } } },
    });

    if (!user) {
      await this.hasher.verify(await this.getDummyHash(), dto.password);
      await this.audit.record({ action: 'LOGIN_FAILED', entityType: 'User', ip: meta.ip, metadata: { reason: 'unknown_user' } });
      throw invalidCredentials();
    }

    if (!(await this.hasher.verify(user.passwordHash, dto.password))) {
      await this.audit.record({
        action: 'LOGIN_FAILED', entityType: 'User', entityId: user.id, ip: meta.ip, metadata: { reason: 'bad_password' },
      });
      throw invalidCredentials();
    }

    // Only revealed after a correct password, so it cannot be used to probe usernames.
    if (!user.isActive) {
      await this.audit.record({
        action: 'LOGIN_FAILED', entityType: 'User', entityId: user.id, ip: meta.ip, metadata: { reason: 'disabled' },
      });
      throw new AppException('ACCOUNT_DISABLED', 'This account is disabled. Please ask your teacher.', HttpStatus.FORBIDDEN);
    }

    const newHash = this.hasher.needsRehash(user.passwordHash) ? await this.hasher.hash(dto.password) : null;

    const session = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), ...(newHash ? { passwordHash: newHash } : {}) },
      });
      const issued = await this.sessions.startFamily(tx, user.id, meta);
      await this.audit.record(
        { action: 'LOGIN_SUCCEEDED', entityType: 'User', entityId: user.id, actorId: user.id, ip: meta.ip },
        tx,
      );
      return issued;
    });

    const sessionUser: SessionUser = {
      id: user.id,
      username: user.username,
      role: user.role,
      displayName: user.studentProfile?.publicDisplayName ?? user.username,
    };
    return { result: await this.authResult(sessionUser, session.familyId), session };
  }

  async refresh(refreshToken: string, meta: ClientMeta): Promise<{ result: AuthResult; session: IssuedSession }> {
    const rotation = await this.sessions.rotate(refreshToken, meta);
    if (rotation.kind === 'expired') {
      throw new AppException('SESSION_EXPIRED', 'Your session has ended. Please sign in again.', HttpStatus.UNAUTHORIZED);
    }
    if (rotation.kind !== 'rotated') throw unauthenticated();

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: rotation.userId },
      include: { studentProfile: { select: { publicDisplayName: true } } },
    });
    const sessionUser: SessionUser = {
      id: user.id,
      username: user.username,
      role: user.role,
      displayName: user.studentProfile?.publicDisplayName ?? user.username,
    };
    return { result: await this.authResult(sessionUser, rotation.familyId), session: rotation };
  }

  async logout(refreshToken: string | null, meta: ClientMeta): Promise<void> {
    if (!refreshToken) return;
    const ended = await this.sessions.endFamilyOf(refreshToken);
    if (ended) {
      await this.audit.record({
        action: 'LOGOUT', entityType: 'User', entityId: ended.userId, actorId: ended.userId, ip: meta.ip,
      });
    }
  }

  /** Replaces avatarConfig with { theme } — other keys are not accepted from students. */
  async setAvatarTheme(user: AuthUser, theme: AvatarTheme): Promise<MeView> {
    await this.prisma.studentProfile.update({ where: { userId: user.id }, data: { avatarConfig: { theme } } });
    return this.me(user);
  }

  /** The student's interface language (Phase 11, P11-3). The frontend translates; the server stays neutral. */
  async setLocale(user: AuthUser, locale: LocaleCode): Promise<MeView> {
    await this.prisma.studentProfile.update({ where: { userId: user.id }, data: { locale } });
    return this.me(user);
  }

  async me(user: AuthUser): Promise<MeView> {
    const row = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        username: true,
        role: true,
        lastLoginAt: true,
        studentProfile: {
          select: { firstName: true, lastName: true, publicDisplayName: true, avatarConfig: true, locale: true },
        },
      },
    });
    return {
      id: row.id,
      username: row.username,
      role: row.role,
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      profile: row.studentProfile,
    };
  }

  private async authResult(user: SessionUser, familyId: string): Promise<AuthResult> {
    const claims: AccessTokenClaims = { sub: user.id, role: user.role, fid: familyId };
    return {
      accessToken: await this.jwt.signAsync(claims),
      expiresIn: this.config.getOrThrow<number>('ACCESS_TOKEN_TTL_SECONDS'),
      user,
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash(randomBytes(16).toString('hex'));
    return this.dummyHash;
  }
}
