import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, inRollback, resetTestDatabase } from './support/test-db';

// Phase 6 gamification schema (migration 20261216100000_gamification): the database is the
// last line of defence behind the XP service. Every case runs in a rolled-back transaction.
type Tx = Prisma.TransactionClient;

async function student(tx: Tx) {
  return tx.user.create({
    data: {
      username: 'xp.kid',
      passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo',
      role: 'STUDENT',
      studentProfile: { create: { firstName: 'Xp', lastName: 'Kid', publicDisplayName: 'Xp K.' } },
    },
  });
}

describe('gamification schema constraints (test DB)', () => {
  let prisma: PrismaClient;
  const rejects = (fn: (tx: Tx) => Promise<unknown>, pattern: RegExp) =>
    expect(inRollback(prisma, async (tx) => void (await fn(tx)))).rejects.toThrow(pattern);

  beforeAll(async () => {
    prisma = createTestPrisma();
    // Start from an empty test DB: other suites leave their last fixtures behind, and fixed
    // slugs/usernames here would collide with them.
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('ships the P6-3 level thresholds', async () => {
    const levels = await prisma.level.findMany({ orderBy: { level: 'asc' } });
    expect(levels.map((l) => [l.level, l.xpRequired])).toEqual([
      [1, 0], [2, 100], [3, 250], [4, 450], [5, 700], [6, 1000], [7, 1400], [8, 1900], [9, 2500], [10, 3200],
    ]);
  });

  it('a new profile starts at 0 XP and can never go negative', async () => {
    await inRollback(prisma, async (tx) => {
      const s = await student(tx);
      expect((await tx.studentProfile.findUniqueOrThrow({ where: { userId: s.id } })).totalXp).toBe(0);
    });
    await rejects(async (tx) => {
      const s = await student(tx);
      await tx.studentProfile.update({ where: { userId: s.id }, data: { totalXp: -1 } });
    }, /StudentProfile_totalXp_non_negative/);
  });

  it('the same event can never pay XP twice (spec §17.6)', async () => {
    await rejects(async (tx) => {
      const s = await student(tx);
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'LESSON', sourceId: 'lesson-1', amount: 50 } });
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'LESSON', sourceId: 'lesson-1', amount: 50 } });
    }, /Unique|studentId/);
    // The same id under another source, or for another day's mission, is a different event.
    await inRollback(prisma, async (tx) => {
      const s = await student(tx);
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'LESSON', sourceId: 'l-1', amount: 50 } });
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'QUIZ_FIRST_TRY', sourceId: 'l-1', amount: 20 } });
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'MISSION', sourceId: '2026-12-16:PASS_QUIZ', amount: 10 } });
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'MISSION', sourceId: '2026-12-17:PASS_QUIZ', amount: 10 } });
      expect(await tx.xpTransaction.count()).toBe(4);
    });
  });

  it('amounts are positive and bounded; the ledger is append-only', async () => {
    const award = (amount: number, sourceId = 'x') => async (tx: Tx) => {
      const s = await student(tx);
      return tx.xpTransaction.create({ data: { studentId: s.id, source: 'COURSE', sourceId, amount } });
    };
    await rejects(award(0), /XpTransaction_amount_range/);
    await rejects(award(-5), /XpTransaction_amount_range/);
    await rejects(award(1001), /XpTransaction_amount_range/);
    await rejects(award(10, ''), /XpTransaction_sourceId_present/);
    await rejects(async (tx) => {
      const row = await award(10)(tx);
      await tx.xpTransaction.update({ where: { id: row.id }, data: { amount: 999 } });
    }, /append-only/);
    await rejects(async (tx) => {
      const row = await award(10)(tx);
      await tx.xpTransaction.delete({ where: { id: row.id } });
    }, /append-only/);
  });

  it('one row per achievement and per mission per day; codes must look like codes', async () => {
    await rejects(async (tx) => {
      const s = await student(tx);
      await tx.studentAchievement.create({ data: { studentId: s.id, code: 'FIRST_LESSON' } });
      await tx.studentAchievement.create({ data: { studentId: s.id, code: 'FIRST_LESSON' } });
    }, /Unique|studentId/);
    await rejects(async (tx) => {
      const s = await student(tx);
      const day = new Date('2026-12-16');
      await tx.studentMission.create({ data: { studentId: s.id, day, code: 'PASS_QUIZ' } });
      await tx.studentMission.create({ data: { studentId: s.id, day, code: 'PASS_QUIZ' } });
    }, /Unique|studentId/);
    await rejects(async (tx) => tx.studentAchievement.create({ data: { studentId: (await student(tx)).id, code: 'first lesson' } }), /StudentAchievement_code_format/);
    await rejects(async (tx) => tx.studentMission.create({ data: { studentId: (await student(tx)).id, day: new Date('2026-12-16'), code: 'x' } }), /StudentMission_code_format/);
  });

  it('level 1 is the only level at 0 XP', async () => {
    await rejects((tx) => tx.level.create({ data: { level: 11, xpRequired: 0 } }), /Level_first_is_zero|Unique/);
    await rejects((tx) => tx.level.create({ data: { level: 0, xpRequired: 5000 } }), /Level_level_positive|Level_first_is_zero/);
  });
});
