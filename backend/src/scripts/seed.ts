/**
 * Identity seed: `npm run db:seed --workspace backend`.
 * Creates the single SUPER_ADMIN (and, in development only, a labelled demo student) from
 * backend/.env. Safe to run repeatedly. Never prints passwords.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PasswordHasher } from '../auth/password-hasher';
import { validateEnv } from '../config/env.validation';
import { SeedConfigError, readSeedConfig } from '../database/seed/seed-config';
import { SeedConflictError, seedIdentity } from '../database/seed/seed-identity';
import { PrismaClient } from '../generated/prisma/client';

async function main(): Promise<number> {
  try {
    process.loadEnvFile('.env');
  } catch {
    /* variables may come from the environment */
  }

  let prisma: PrismaClient | null = null;
  try {
    const env = validateEnv(process.env);
    const config = readSeedConfig(process.env);
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
    const hasher = new PasswordHasher();

    const report = await prisma.$transaction((tx) => seedIdentity(tx, config, hasher), {
      timeout: 30_000,
    });

    console.log(`Seed complete — admin: ${report.admin}, demo student: ${report.demoStudent}`);
    if (report.demoStudent === 'created') {
      console.log('Demo student is DEVELOPMENT DATA (profile "Demo Student"). Disable SEED_DEMO_STUDENT elsewhere.');
    }
    return 0;
  } catch (e) {
    if (e instanceof SeedConfigError || e instanceof SeedConflictError) {
      console.error(e.message);
    } else {
      console.error('Seed failed:', e instanceof Error ? e.message : 'unknown error');
    }
    return 1;
  } finally {
    await prisma?.$disconnect();
  }
}

void main().then((code) => {
  process.exitCode = code;
});
