import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, inRollback, resetTestDatabase } from './support/test-db';

// Phase 7 ranking settings (migration 20261216200000_ranking_config): one row, weights that
// always add up to 100 %, sane targets, and attempt factors that never reward more attempts.
// Every change runs in a rolled-back transaction; the seeded row stays as shipped.
type Tx = Prisma.TransactionClient;

describe('ranking settings constraints (test DB)', () => {
  let prisma: PrismaClient;
  const rejects = (fn: (tx: Tx) => Promise<unknown>, pattern: RegExp) =>
    expect(inRollback(prisma, async (tx) => void (await fn(tx)))).rejects.toThrow(pattern);
  const set = (data: Prisma.RankingConfigUpdateInput) => (tx: Tx) => tx.rankingConfig.update({ where: { id: 1 }, data });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('ships exactly one row with the P7-1 defaults (and the test reset keeps it)', async () => {
    const rows = await prisma.rankingConfig.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 1,
      weightQuality: 40, weightProgress: 30, weightConsistency: 20, weightAchievements: 10,
      courseWeightQuality: 45, courseWeightProgress: 35, courseWeightConsistency: 20,
      weeklyLessonTarget: 5, monthlyLessonTarget: 20,
      factorFirstAttempt: 100, factorSecondAttempt: 85, factorLaterAttempt: 70, factorAfterRewatch: 60,
    });
  });

  it('there is never a second row', async () => {
    await rejects((tx) => tx.rankingConfig.create({ data: { id: 2 } }), /RankingConfig_single_row/);
    await rejects((tx) => tx.rankingConfig.create({ data: { id: 1 } }), /Unique|id/);
  });

  it('weights must add up to 100 % and never go negative', async () => {
    await rejects(set({ weightQuality: 50 }), /RankingConfig_weights_sum/);
    await rejects(set({ courseWeightProgress: 40 }), /RankingConfig_course_weights_sum/);
    await rejects(set({ weightQuality: 60, weightAchievements: -10 }), /RankingConfig_weights_range/);
    // A valid re-balance is accepted.
    await inRollback(prisma, async (tx) => {
      const row = await set({ weightQuality: 50, weightAchievements: 0 })(tx);
      expect(row.weightQuality + row.weightProgress + row.weightConsistency + row.weightAchievements).toBe(100);
    });
  });

  it('targets stay in range', async () => {
    await rejects(set({ weeklyLessonTarget: 0 }), /RankingConfig_targets_range/);
    await rejects(set({ monthlyLessonTarget: 401 }), /RankingConfig_targets_range/);
  });

  it('attempt factors never reward more attempts or a rewatch', async () => {
    await rejects(set({ factorSecondAttempt: 101 }), /RankingConfig_factors_order/);
    await rejects(set({ factorLaterAttempt: 90 }), /RankingConfig_factors_order/); // later > second
    await rejects(set({ factorAfterRewatch: 0 }), /RankingConfig_factors_order/);
    await rejects(set({ factorFirstAttempt: 101 }), /RankingConfig_factors_order/);
  });
});
