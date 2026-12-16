import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { validateEnv } from '../../src/config/env.validation';
import { Prisma, PrismaClient } from '../../src/generated/prisma/client';

/** Prisma client for DB tests, using backend/.env (Jest isolates process.env per test file). */
export function createTestPrisma(): PrismaClient {
  let fromFile: Record<string, string> = {};
  try {
    fromFile = parseEnv(readFileSync('.env', 'utf8')) as Record<string, string>;
  } catch {
    /* rely on the environment */
  }
  const env = validateEnv({ ...fromFile, ...process.env });
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
}

class Rollback extends Error {}

/**
 * Runs `fn` in a transaction that is ALWAYS rolled back, so tests leave no rows behind
 * (append-only AuditLog rows could not be removed otherwise). Re-throws fn's own errors.
 */
export async function inRollback(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<void> {
  try {
    await prisma.$transaction(
      async (tx) => {
        await fn(tx);
        throw new Rollback();
      },
      { timeout: 30_000 },
    );
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
}

/** Inside a rolled-back transaction: start from empty identity tables (real rows are untouched). */
export async function emptyIdentityTables(tx: Prisma.TransactionClient): Promise<void> {
  await tx.studentProfile.deleteMany();
  await tx.session.deleteMany();
  await tx.user.deleteMany();
}

/**
 * Empties all identity, content, learning and XP tables (the Level seed stays), including the append-only
 * AuditLog and XpTransaction ledgers (TRUNCATE does not fire the
 * row-level trigger). Refuses to run unless connected to a database whose name ends in _test.
 */
export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
  if (!db.endsWith('_test')) throw new Error('resetTestDatabase refused: not a _test database');
  await prisma.$executeRawUnsafe(
    'TRUNCATE "GameLevelProgress", "XpTransaction", "StudentAchievement", "StudentMission", "QuizAnswer", "QuizAttempt", "VideoWatchCycle", "LessonProgress", "AuditLog", "Session", "StudentProfile", "User", ' +
      '"AnswerOption", "Question", "Quiz", "Video", "Lesson", "Module", "CoursePrerequisite", "Course"',
  );
}
