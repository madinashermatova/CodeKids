import { PasswordHasher } from '../../auth/password-hasher';
import type { Prisma } from '../../generated/prisma/client';
import { SeedConfig } from './seed-config';

export type SeedOutcome = 'created' | 'unchanged' | 'skipped';

export interface SeedReport {
  readonly admin: SeedOutcome;
  readonly demoStudent: SeedOutcome;
}

export class SeedConflictError extends Error {}

/** Marks seeded demo data so it can never be mistaken for a real student. */
export const DEMO_STUDENT_PROFILE = {
  firstName: 'Demo',
  lastName: 'Student',
  publicDisplayName: 'Demo Student',
  avatarConfig: { theme: 'robot', demo: true },
} as const;

/**
 * Idempotent identity seed. Run it inside one transaction.
 * - SUPER_ADMIN: created once. Never overwritten (an existing admin keeps its password); a
 *   different existing admin username is a conflict, because only one admin may exist.
 * - Demo student (development only): created once, clearly labelled as demo data.
 * Passwords are hashed here and never logged or returned.
 */
export async function seedIdentity(
  db: Prisma.TransactionClient,
  config: SeedConfig,
  hasher: PasswordHasher,
): Promise<SeedReport> {
  const admin = await seedAdmin(db, config, hasher);
  const demoStudent = config.demoStudent ? await seedDemoStudent(db, config.demoStudent, hasher) : 'skipped';
  return { admin, demoStudent };
}

async function seedAdmin(
  db: Prisma.TransactionClient,
  config: SeedConfig,
  hasher: PasswordHasher,
): Promise<SeedOutcome> {
  const existingAdmin = await db.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  if (existingAdmin) {
    if (existingAdmin.username.toLowerCase() !== config.admin.username.toLowerCase()) {
      throw new SeedConflictError(
        'A different SUPER_ADMIN already exists. Only one admin is allowed; the seed will not replace it.',
      );
    }
    return 'unchanged';
  }

  const taken = await db.user.findUnique({ where: { username: config.admin.username } });
  if (taken) {
    throw new SeedConflictError('SEED_ADMIN_USERNAME is already used by a student account.');
  }

  const user = await db.user.create({
    data: {
      username: config.admin.username,
      passwordHash: await hasher.hash(config.admin.password),
      role: 'SUPER_ADMIN',
    },
  });
  await db.auditLog.create({
    data: { action: 'SEED_ADMIN_CREATED', entityType: 'User', entityId: user.id },
  });
  return 'created';
}

export async function seedDemoStudent(
  db: Prisma.TransactionClient,
  demo: NonNullable<SeedConfig['demoStudent']>,
  hasher: PasswordHasher,
): Promise<SeedOutcome> {
  const existing = await db.user.findUnique({ where: { username: demo.username } });
  if (existing) {
    if (existing.role !== 'STUDENT') {
      throw new SeedConflictError('SEED_DEMO_STUDENT_USERNAME belongs to a non-student account.');
    }
    return 'unchanged';
  }

  const user = await db.user.create({
    data: {
      username: demo.username,
      passwordHash: await hasher.hash(demo.password),
      role: 'STUDENT',
      studentProfile: { create: { ...DEMO_STUDENT_PROFILE } },
    },
  });
  await db.auditLog.create({
    data: {
      action: 'SEED_DEMO_STUDENT_CREATED',
      entityType: 'User',
      entityId: user.id,
      metadata: { demo: true },
    },
  });
  return 'created';
}
