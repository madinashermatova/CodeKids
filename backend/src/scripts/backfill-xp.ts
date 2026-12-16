/**
 * Phase 6 one-off XP backfill (P6-6): `npm run xp:backfill --workspace backend` reports what
 * would be paid (dry run, nothing written); add `-- --apply` to write it. Pays XP and
 * achievements for learning done before Phase 6. Idempotent: running it again pays nothing
 * already in the ledger. Prints counts only — no names or account data.
 */
// Like main.ts: decorator metadata (env string → number conversion) needs this first.
import 'reflect-metadata';
import { PrismaPg } from '@prisma/adapter-pg';
import { validateEnv } from '../config/env.validation';
import { PrismaService } from '../database/prisma.service';
import { GamificationService } from '../gamification/gamification.service';
import { PrismaClient } from '../generated/prisma/client';

async function main(): Promise<number> {
  try {
    process.loadEnvFile('.env');
  } catch {
    /* variables may come from the environment */
  }
  const apply = process.argv.includes('--apply');
  let prisma: PrismaClient | null = null;
  try {
    const env = validateEnv(process.env);
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
    const xp = new GamificationService(prisma as unknown as PrismaService);
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT', OR: [{ lessonProgress: { some: { videoWatchedAt: { not: null } } } }, { lessonProgress: { some: { status: 'COMPLETED' } } }] },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    let xpTotal = 0;
    let achievements = 0;
    let touched = 0;
    for (const s of students) {
      const r = await xp.backfillStudent(s.id, new Date(), !apply);
      if (r.xpAwarded > 0) touched++;
      xpTotal += r.xpAwarded;
      achievements += r.achievements.length;
    }
    console.log(`${apply ? 'Backfill applied' : 'Dry run (nothing written)'} — students checked: ${students.length}, students paid: ${touched}, XP: ${xpTotal}, achievements: ${achievements}`);
    if (!apply) console.log('Run again with -- --apply to write these awards.');
    return 0;
  } catch (e) {
    console.error('Backfill failed:', e instanceof Error ? e.message : 'unknown error');
    return 1;
  } finally {
    await prisma?.$disconnect();
  }
}

void main().then((code) => {
  process.exitCode = code;
});
