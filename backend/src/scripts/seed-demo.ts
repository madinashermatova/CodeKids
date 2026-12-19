/**
 * Sample logins for local development: `npm run db:seed:demo --workspace backend`.
 * Refuses to run in production or against a database that is not on this machine (see demo-accounts.ts).
 * Safe to run repeatedly; never changes an existing account.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PasswordHasher } from '../auth/password-hasher';
import { validateEnv } from '../config/env.validation';
import { DEMO_ACCOUNTS, assertDemoAllowed, seedDemoAccounts } from '../database/seed/demo-accounts';
import { SeedConfigError } from '../database/seed/seed-config';
import { SeedConflictError } from '../database/seed/seed-identity';
import { PrismaClient } from '../generated/prisma/client';

async function main(): Promise<number> {
  try {
    process.loadEnvFile('.env');
  } catch {
    /* variables may come from the environment */
  }

  let prisma: PrismaClient | null = null;
  try {
    assertDemoAllowed(process.env);
    const env = validateEnv(process.env);
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
    const report = await prisma.$transaction((tx) => seedDemoAccounts(tx, new PasswordHasher()), { timeout: 30_000 });

    console.log(`Demo student: ${report.student} — login ${DEMO_ACCOUNTS.student.username} / ${DEMO_ACCOUNTS.student.password}`);
    if (report.admin === 'other-admin-exists') {
      console.log('Demo admin: not created — this database already has its one SUPER_ADMIN (from backend/.env). Use that login.');
    } else {
      console.log(`Demo admin: ${report.admin} — login ${DEMO_ACCOUNTS.admin.username} / ${DEMO_ACCOUNTS.admin.password}`);
    }
    console.log('These passwords are public (the repository is public): local development only.');
    return 0;
  } catch (e) {
    if (e instanceof SeedConfigError || e instanceof SeedConflictError) {
      console.error(e.message);
    } else {
      console.error('Demo seed failed:', e instanceof Error ? e.message : 'unknown error');
    }
    return 1;
  } finally {
    await prisma?.$disconnect();
  }
}

void main().then((code) => {
  process.exitCode = code;
});
