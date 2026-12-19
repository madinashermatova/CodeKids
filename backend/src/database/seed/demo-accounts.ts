import { PasswordHasher } from '../../auth/password-hasher';
import type { Prisma } from '../../generated/prisma/client';
import { SeedConfigError } from './seed-config';
import { SeedOutcome, seedDemoStudent, seedIdentity } from './seed-identity';

/**
 * Well-known sample logins for LOCAL DEVELOPMENT ONLY (`npm run db:seed:demo`).
 * The repository is public, so these passwords are public: `assertDemoAllowed` refuses to run
 * when NODE_ENV=production or when the database is not on this machine.
 */
export const DEMO_ACCOUNTS = {
  admin: { username: 'demo.admin', password: 'Demo-Admin-2026!' },
  student: { username: 'demo.student', password: 'Demo-Student-2026' },
} as const;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/** Throws unless this is plainly a local development database. Messages never include the connection string. */
export function assertDemoAllowed(env: Record<string, string | undefined>): void {
  if ((env['NODE_ENV'] ?? 'development') === 'production') {
    throw new SeedConfigError('The demo accounts have public passwords and are refused when NODE_ENV=production.');
  }
  let host = '';
  try {
    host = new URL(env['DATABASE_URL'] ?? '').hostname.toLowerCase();
  } catch {
    throw new SeedConfigError('DATABASE_URL is missing or not a valid URL.');
  }
  if (!LOCAL_HOSTS.has(host)) {
    throw new SeedConfigError('The demo accounts are only created on a database that runs on this machine (localhost).');
  }
}

export interface DemoReport {
  readonly admin: SeedOutcome | 'other-admin-exists';
  readonly student: SeedOutcome;
}

/**
 * Creates `demo.student` and, when the database has no admin yet, `demo.admin`. The database allows only one
 * SUPER_ADMIN: if a different admin exists (the one from backend/.env), it is left alone and reported.
 * Existing accounts are never changed, so a password someone changed stays changed. Run inside one transaction.
 */
export async function seedDemoAccounts(db: Prisma.TransactionClient, hasher: PasswordHasher): Promise<DemoReport> {
  const existingAdmin = await db.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  if (existingAdmin && existingAdmin.username.toLowerCase() !== DEMO_ACCOUNTS.admin.username) {
    const student = await seedDemoStudent(db, DEMO_ACCOUNTS.student, hasher);
    return { admin: 'other-admin-exists', student };
  }
  const report = await seedIdentity(db, { nodeEnv: 'development', admin: DEMO_ACCOUNTS.admin, demoStudent: DEMO_ACCOUNTS.student }, hasher);
  return { admin: report.admin, student: report.demoStudent };
}
