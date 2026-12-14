import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import type { Role } from '../generated/prisma/enums';
import { generateRefreshToken, hashRefreshToken } from './refresh-token';

/** A rotated token presented again within this window is treated as a concurrent refresh
 *  (two tabs), not as theft. After it, reuse revokes the whole family. */
export const ROTATION_GRACE_MS = 10_000;

export interface ClientMeta {
  readonly ip: string | null;
  readonly userAgent: string | null;
}

export interface IssuedSession {
  readonly refreshToken: string;
  readonly familyId: string;
  readonly expiresAt: Date;
}

export type RotationResult =
  | (IssuedSession & { readonly kind: 'rotated'; readonly userId: string; readonly role: Role })
  | { readonly kind: 'invalid' | 'expired' | 'reused' | 'disabled' };

/**
 * Refresh-token sessions. Invariants:
 * - `revokedAt` is set only by rotation. Logout, deactivation and detected reuse DELETE every row
 *   of the family, which also invalidates access tokens carrying that family id.
 * - A family has an absolute expiry: rotation copies `expiresAt`, it never extends it.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async startFamily(db: Prisma.TransactionClient, userId: string, meta: ClientMeta): Promise<IssuedSession> {
    const days = this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS');
    const expiresAt = new Date(Date.now() + days * 86_400_000);
    return this.insert(db, userId, randomUUID(), expiresAt, meta);
  }

  async rotate(refreshToken: string, meta: ClientMeta): Promise<RotationResult> {
    const hash = hashRefreshToken(refreshToken);
    return this.prisma.$transaction(async (tx): Promise<RotationResult> => {
      const session = await tx.session.findUnique({
        where: { refreshTokenHash: hash },
        include: { user: { select: { id: true, role: true, isActive: true } } },
      });
      if (!session) return { kind: 'invalid' };

      const now = Date.now();
      if (!session.user.isActive) {
        await this.deleteFamily(tx, session.familyId);
        return { kind: 'disabled' };
      }
      if (session.expiresAt.getTime() <= now) {
        await this.deleteFamily(tx, session.familyId);
        return { kind: 'expired' };
      }

      if (session.revokedAt) {
        if (now - session.revokedAt.getTime() > ROTATION_GRACE_MS) {
          await this.deleteFamily(tx, session.familyId);
          await this.audit.record(
            {
              action: 'REFRESH_TOKEN_REUSE_DETECTED',
              entityType: 'User',
              entityId: session.userId,
              actorId: session.userId,
              ip: meta.ip,
              metadata: { familyId: session.familyId },
            },
            tx,
          );
          return { kind: 'reused' };
        }
        // Within the grace window: fall through and issue a sibling session.
      } else {
        // Conditional update: a concurrent rotation of the same token updates 0 rows and simply
        // takes the grace path, so both callers end up with a valid session.
        await tx.session.updateMany({
          where: { id: session.id, revokedAt: null },
          data: { revokedAt: new Date(now) },
        });
      }

      const issued = await this.insert(tx, session.userId, session.familyId, session.expiresAt, meta);
      return { kind: 'rotated', userId: session.userId, role: session.user.role, ...issued };
    });
  }

  /** Logout: removes the family the token belongs to. Unknown tokens are ignored. */
  async endFamilyOf(refreshToken: string): Promise<{ userId: string; familyId: string } | null> {
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: hashRefreshToken(refreshToken) },
      select: { userId: true, familyId: true },
    });
    if (!session) return null;
    await this.deleteFamily(this.prisma, session.familyId);
    return session;
  }

  /** Used on every authenticated request: is this family still alive for an active user? */
  async findActiveFamilyUser(
    familyId: string,
    userId: string,
  ): Promise<{ username: string; role: Role } | null> {
    const session = await this.prisma.session.findFirst({
      where: { familyId, userId, expiresAt: { gt: new Date() }, user: { isActive: true } },
      select: { user: { select: { username: true, role: true } } },
    });
    return session?.user ?? null;
  }

  /** Deactivation / admin password reset (Phase 3) will call this. */
  async deleteAllForUser(db: Prisma.TransactionClient, userId: string): Promise<void> {
    await db.session.deleteMany({ where: { userId } });
  }

  private async deleteFamily(db: Prisma.TransactionClient, familyId: string): Promise<void> {
    await db.session.deleteMany({ where: { familyId } });
  }

  private async insert(
    db: Prisma.TransactionClient,
    userId: string,
    familyId: string,
    expiresAt: Date,
    meta: ClientMeta,
  ): Promise<IssuedSession> {
    const refreshToken = generateRefreshToken();
    await db.session.create({
      data: {
        userId,
        familyId,
        expiresAt,
        refreshTokenHash: hashRefreshToken(refreshToken),
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    return { refreshToken, familyId, expiresAt };
  }
}
