import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, inRollback, resetTestDatabase } from './support/test-db';

// Phase 8 coding-games schema (migration 20261216300000_coding_games). Rolled back per case.
type Tx = Prisma.TransactionClient;

async function student(tx: Tx) {
  return tx.user.create({
    data: {
      username: 'game.kid',
      passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo',
      role: 'STUDENT',
      studentProfile: { create: { firstName: 'Game', lastName: 'Kid', publicDisplayName: 'Game K.' } },
    },
  });
}
const row = (studentId: string, over: Partial<Prisma.GameLevelProgressUncheckedCreateInput> = {}) => ({
  studentId,
  levelCode: 'maze-01',
  completedAt: new Date(),
  bestBlocks: 3,
  stars: 3,
  ...over,
});

describe('coding games schema constraints (test DB)', () => {
  let prisma: PrismaClient;
  const rejects = (fn: (tx: Tx) => Promise<unknown>, pattern: RegExp) =>
    expect(inRollback(prisma, async (tx) => void (await fn(tx)))).rejects.toThrow(pattern);

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('stores one row per student and level; GAME is an XP source', async () => {
    await inRollback(prisma, async (tx) => {
      const s = await student(tx);
      await tx.gameLevelProgress.create({ data: row(s.id) });
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'GAME', sourceId: 'maze-01', amount: 15 } });
      expect(await tx.gameLevelProgress.count()).toBe(1);
    });
    await rejects(async (tx) => {
      const s = await student(tx);
      await tx.gameLevelProgress.create({ data: row(s.id) });
      await tx.gameLevelProgress.create({ data: row(s.id) });
    }, /Unique|studentId/);
    await rejects(async (tx) => {
      const s = await student(tx);
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'GAME', sourceId: 'maze-01', amount: 15 } });
      await tx.xpTransaction.create({ data: { studentId: s.id, source: 'GAME', sourceId: 'maze-01', amount: 15 } });
    }, /Unique|studentId/); // a level pays XP once (spec §17.6)
  });

  it('level codes, block counts and stars stay in range', async () => {
    await rejects(async (tx) => tx.gameLevelProgress.create({ data: row((await student(tx)).id, { levelCode: 'Maze 1' }) }), /GameLevelProgress_levelCode_format/);
    await rejects(async (tx) => tx.gameLevelProgress.create({ data: row((await student(tx)).id, { bestBlocks: 0 }) }), /GameLevelProgress_bestBlocks_range/);
    await rejects(async (tx) => tx.gameLevelProgress.create({ data: row((await student(tx)).id, { bestBlocks: 51 }) }), /GameLevelProgress_bestBlocks_range/);
    await rejects(async (tx) => tx.gameLevelProgress.create({ data: row((await student(tx)).id, { stars: 4 }) }), /GameLevelProgress_stars_range/);
    await rejects(async (tx) => tx.gameLevelProgress.create({ data: row((await student(tx)).id, { stars: 0 }) }), /GameLevelProgress_stars_range/);
  });
});
