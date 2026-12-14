import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { PasswordHasher } from '../../auth/password-hasher';
import { passwordProblems } from '../../auth/password-policy';
import { SessionService } from '../../auth/session.service';
import { AppException, ErrorDetail } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { Locale } from '../../generated/prisma/enums';
import { CreateStudentDto, ListStudentsQuery, ResetPasswordDto, StudentSort, UpdateStudentDto } from './dto/student.dto';
import { generateTemporaryPassword } from './temporary-password';

export interface StudentSummary {
  readonly id: string;
  readonly username: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly publicDisplayName: string;
  readonly avatarTheme: string | null;
  readonly isActive: boolean;
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
}

export interface StudentDetail extends StudentSummary {
  readonly birthYear: number | null;
  readonly locale: Locale;
  readonly updatedAt: string;
}

export interface Page<T> {
  readonly data: T[];
  readonly meta: { readonly page: number; readonly pageSize: number; readonly total: number };
}

/** Who did it, for the audit log. */
export interface Actor {
  readonly id: string;
  readonly ip: string | null;
}

// Never select passwordHash: this shape is all an admin screen ever needs.
const SELECT = {
  id: true,
  username: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  studentProfile: {
    select: { firstName: true, lastName: true, publicDisplayName: true, birthYear: true, locale: true, avatarConfig: true },
  },
} as const satisfies Prisma.UserSelect;

type Row = Prisma.UserGetPayload<{ select: typeof SELECT }>;

const ORDER: Record<StudentSort, Prisma.UserOrderByWithRelationInput[]> = {
  'createdAt:desc': [{ createdAt: 'desc' }],
  'createdAt:asc': [{ createdAt: 'asc' }],
  'lastName:asc': [{ studentProfile: { lastName: 'asc' } }, { studentProfile: { firstName: 'asc' } }],
  'username:asc': [{ username: 'asc' }],
  'lastLoginAt:desc': [{ lastLoginAt: { sort: 'desc', nulls: 'last' } }],
};

const notFound = () => new AppException('NOT_FOUND', 'Student not found.', HttpStatus.NOT_FOUND);
const conflict = (code: string, field: string, message: string) =>
  new AppException(code, message, HttpStatus.CONFLICT, [{ field, issue: 'is already taken' }]);

function toDetail(row: Row): StudentDetail {
  const p = row.studentProfile;
  if (!p) throw new Error(`student ${row.id} has no profile`); // DB invariant for STUDENT users
  const theme = (p.avatarConfig as Record<string, unknown> | null)?.['theme'];
  return {
    id: row.id,
    username: row.username,
    firstName: p.firstName,
    lastName: p.lastName,
    publicDisplayName: p.publicDisplayName,
    avatarTheme: typeof theme === 'string' ? theme : null,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    birthYear: p.birthYear,
    locale: p.locale,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toSummary(row: Row): StudentSummary {
  const { birthYear: _b, locale: _l, updatedAt: _u, ...summary } = toDetail(row);
  return summary;
}

/**
 * Admin management of student accounts (docs/API.md "Admin — students"). Only users with
 * role STUDENT are reachable here; the admin account is never returned or changed.
 * Every change is audited (field names only — never values, passwords or hashes).
 */
@Injectable()
export class AdminStudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  async list(q: ListStudentsQuery): Promise<Page<StudentSummary>> {
    // Prisma's `contains` becomes LIKE without escaping, so % and _ would act as wildcards.
    const search = q.search ? q.search.replace(/[\\%_]/g, (c) => `\\${c}`) : undefined;
    const where: Prisma.UserWhereInput = {
      role: 'STUDENT',
      ...(q.status === 'active' ? { isActive: true } : q.status === 'inactive' ? { isActive: false } : {}),
      ...(search
        ? {
            OR: [
              { username: { contains: search, mode: 'insensitive' } },
              { studentProfile: { firstName: { contains: search, mode: 'insensitive' } } },
              { studentProfile: { lastName: { contains: search, mode: 'insensitive' } } },
              { studentProfile: { publicDisplayName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: SELECT,
        orderBy: [...ORDER[q.sort], { id: 'asc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data: rows.map(toSummary), meta: { page: q.page, pageSize: q.pageSize, total } };
  }

  async get(id: string): Promise<StudentDetail> {
    const row = await this.prisma.user.findFirst({ where: { id, role: 'STUDENT' }, select: SELECT });
    if (!row) throw notFound();
    return toDetail(row);
  }

  async create(dto: CreateStudentDto, actor: Actor): Promise<{ student: StudentDetail; temporaryPassword: string | null }> {
    const password = dto.password ?? generateTemporaryPassword(dto.username);
    if (dto.password !== undefined) this.assertPassword(dto.password, dto.username);
    const passwordHash = await this.hasher.hash(password); // slow: outside the transaction

    const row = await this.write(async (tx) => {
      await this.assertUsernameFree(tx, dto.username);
      const publicDisplayName = dto.publicDisplayName ?? (await this.defaultDisplayName(tx, dto.firstName, dto.lastName));
      if (dto.publicDisplayName) await this.assertDisplayNameFree(tx, publicDisplayName);
      const created = await tx.user.create({
        data: {
          username: dto.username,
          passwordHash,
          role: 'STUDENT',
          studentProfile: {
            create: {
              firstName: dto.firstName,
              lastName: dto.lastName,
              publicDisplayName,
              birthYear: dto.birthYear ?? null,
              locale: dto.locale ?? 'uz',
              avatarConfig: { theme: 'robot' },
            },
          },
        },
        select: SELECT,
      });
      await this.audit.record(
        {
          action: 'STUDENT_CREATED',
          entityType: 'User',
          entityId: created.id,
          actorId: actor.id,
          ip: actor.ip,
          metadata: { passwordGenerated: dto.password === undefined },
        },
        tx,
      );
      return created;
    });
    return { student: toDetail(row), temporaryPassword: dto.password === undefined ? password : null };
  }

  async update(id: string, dto: UpdateStudentDto, actor: Actor): Promise<StudentDetail> {
    const row = await this.write(async (tx) => {
      const current = await tx.user.findFirst({ where: { id, role: 'STUDENT' }, select: SELECT });
      if (!current?.studentProfile) throw notFound();
      const p = current.studentProfile;

      const user: Prisma.UserUpdateInput = {};
      const profile: Prisma.StudentProfileUpdateInput = {};
      const changed: string[] = [];
      if (dto.username !== undefined && dto.username !== current.username) {
        if (dto.username.toLowerCase() !== current.username.toLowerCase()) await this.assertUsernameFree(tx, dto.username);
        user.username = dto.username;
        changed.push('username');
      }
      for (const field of ['firstName', 'lastName'] as const) {
        if (dto[field] !== undefined && dto[field] !== p[field]) {
          profile[field] = dto[field];
          changed.push(field);
        }
      }
      if (dto.publicDisplayName !== undefined && dto.publicDisplayName !== p.publicDisplayName) {
        if (dto.publicDisplayName.toLowerCase() !== p.publicDisplayName.toLowerCase()) {
          await this.assertDisplayNameFree(tx, dto.publicDisplayName);
        }
        profile.publicDisplayName = dto.publicDisplayName;
        changed.push('publicDisplayName');
      }
      if (dto.birthYear !== undefined && dto.birthYear !== p.birthYear) {
        profile.birthYear = dto.birthYear;
        changed.push('birthYear');
      }
      if (dto.locale !== undefined && dto.locale !== p.locale) {
        profile.locale = dto.locale;
        changed.push('locale');
      }
      if (changed.length === 0) return current;

      const updated = await tx.user.update({
        where: { id },
        data: { ...user, ...(Object.keys(profile).length ? { studentProfile: { update: profile } } : {}) },
        select: SELECT,
      });
      await this.audit.record(
        { action: 'STUDENT_UPDATED', entityType: 'User', entityId: id, actorId: actor.id, ip: actor.ip, metadata: { fields: changed } },
        tx,
      );
      return updated;
    });
    return toDetail(row);
  }

  /** Deactivation signs the student out everywhere at once (sessions are deleted). */
  async setActive(id: string, isActive: boolean, actor: Actor): Promise<StudentDetail> {
    const row = await this.write(async (tx) => {
      const current = await tx.user.findFirst({ where: { id, role: 'STUDENT' }, select: SELECT });
      if (!current) throw notFound();
      if (current.isActive === isActive) return current; // idempotent, nothing to audit
      const updated = await tx.user.update({ where: { id }, data: { isActive }, select: SELECT });
      if (!isActive) await this.sessions.deleteAllForUser(tx, id);
      await this.audit.record(
        { action: isActive ? 'STUDENT_ACTIVATED' : 'STUDENT_DEACTIVATED', entityType: 'User', entityId: id, actorId: actor.id, ip: actor.ip },
        tx,
      );
      return updated;
    });
    return toDetail(row);
  }

  /** Sets a new password (typed by the admin or generated) and signs the student out everywhere. */
  async resetPassword(id: string, dto: ResetPasswordDto, actor: Actor): Promise<{ temporaryPassword: string | null }> {
    const student = await this.prisma.user.findFirst({ where: { id, role: 'STUDENT' }, select: { username: true } });
    if (!student) throw notFound();
    if (dto.password !== undefined) this.assertPassword(dto.password, student.username);
    const password = dto.password ?? generateTemporaryPassword(student.username);
    const passwordHash = await this.hasher.hash(password);

    await this.write(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id, role: 'STUDENT' }, data: { passwordHash } });
      if (count === 0) throw notFound();
      await this.sessions.deleteAllForUser(tx, id);
      await this.audit.record(
        {
          action: 'STUDENT_PASSWORD_RESET',
          entityType: 'User',
          entityId: id,
          actorId: actor.id,
          ip: actor.ip,
          metadata: { passwordGenerated: dto.password === undefined },
        },
        tx,
      );
    });
    return { temporaryPassword: dto.password === undefined ? password : null };
  }

  // ── helpers ──────────────────────────────────────────────────────────────────────────

  /** Runs a write transaction; a unique-constraint race becomes 409 CONFLICT, not 500. */
  private async write<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(fn);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new AppException('CONFLICT', 'That username or display name was just taken. Try another.', HttpStatus.CONFLICT);
      }
      throw e;
    }
  }

  private assertPassword(password: string, username: string): void {
    const problems = passwordProblems(password, username, 'STUDENT');
    if (problems.length) {
      const details: ErrorDetail[] = problems.map((issue) => ({ field: 'password', issue }));
      throw new AppException('VALIDATION_ERROR', 'The password does not meet the rules.', HttpStatus.BAD_REQUEST, details);
    }
  }

  /** Usernames are unique across all accounts, including the admin's (citext = case-insensitive). */
  private async assertUsernameFree(tx: Prisma.TransactionClient, username: string): Promise<void> {
    if (await tx.user.findUnique({ where: { username }, select: { id: true } })) {
      throw conflict('USERNAME_TAKEN', 'username', 'This username is already taken.');
    }
  }

  private async assertDisplayNameFree(tx: Prisma.TransactionClient, name: string): Promise<void> {
    if (await tx.studentProfile.findUnique({ where: { publicDisplayName: name }, select: { userId: true } })) {
      throw conflict('DISPLAY_NAME_TAKEN', 'publicDisplayName', 'Another student already uses this display name.');
    }
  }

  /** "Aziza K." — or "Aziza K. 2", "Aziza K. 3", … when taken. */
  private async defaultDisplayName(tx: Prisma.TransactionClient, firstName: string, lastName: string): Promise<string> {
    const base = `${Array.from(firstName).slice(0, 30).join("")} ${Array.from(lastName)[0]}.`;
    for (let n = 1; n < 1000; n++) {
      const candidate = n === 1 ? base : `${base} ${n}`;
      if (!(await tx.studentProfile.findUnique({ where: { publicDisplayName: candidate }, select: { userId: true } }))) {
        return candidate;
      }
    }
    throw conflict('DISPLAY_NAME_TAKEN', 'publicDisplayName', 'Please choose a display name.');
  }
}
