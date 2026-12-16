import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { MAZE_LEVELS } from '../src/games/maze-levels';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 8 task 8.3: Robo Maze API. The server checks and replays every submitted program; only
 * a run that reaches the goal is recorded, and a level pays XP once (P8-2, P8-5, spec §17.6).
 */
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const OTHER = { username: 'bek.t', password: 'green-lake-77' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const M = { op: 'move' };
const R = { op: 'turnRight' };
const L = { op: 'turnLeft' };
const rep = (times: number, ...body: object[]) => ({ op: 'repeat', times, body });
/** The optimal solutions (same as maze-engine.spec). */
const SOLUTIONS: Record<string, object[]> = {
  'maze-01': [M, M, M],
  'maze-02': [M, M, R, M, M, L, M],
  'maze-03': [M, R, M, L, M, R, M],
  'maze-04': [M, R, M, L, M, R, M, L, M, R, M, L, M],
  'maze-05': [rep(7, M)],
  'maze-06': [rep(3, M), R, rep(3, M)],
  'maze-07': [M, rep(3, R, M, L, M)],
  'maze-08': [rep(4, M), R, rep(2, M), R, rep(4, M)],
  'maze-09': [{ op: 'whileNotGoal', body: [M] }],
  'maze-10': [{ op: 'whileNotGoal', body: [{ op: 'if', cond: 'wallAhead', then: [R], else: [M] }] }],
  'maze-11': [{ op: 'whileNotGoal', body: [{ op: 'if', cond: 'pathAhead', then: [M], else: [L] }] }],
  'maze-12': [{ op: 'whileNotGoal', body: [{ op: 'if', cond: 'pathRight', then: [R, M], else: [{ op: 'if', cond: 'pathAhead', then: [M], else: [L] }] }] }],
};

describe('Coding games API (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  const login = async (who: { username: string; password: string }) => (await http().post('/api/v1/auth/login').send(who).expect(200)).body.data.accessToken as string;
  const get = (path: string, t = token) => http().get(`/api/v1/games/maze/levels${path}`).set('Authorization', `Bearer ${t}`);
  const run = (code: string, program: unknown, t = token) => http().post(`/api/v1/games/maze/levels/${code}/runs`).set('Authorization', `Bearer ${t}`).send({ program });
  const xpFor = (code: string) => prisma.xpTransaction.findMany({ where: { studentId, source: 'GAME', sourceId: code } });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ThrottlerStorage).useValue(rateLimits).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    for (const [who, name] of [[STUDENT, 'Aziza K.'], [OTHER, 'Bek T.']] as const) {
      await prisma.user.create({
        data: { username: who.username, passwordHash: await hasher.hash(who.password), role: 'STUDENT', studentProfile: { create: { firstName: name, lastName: 'X', publicDisplayName: name } } },
      });
    }
    studentId = (await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } })).id;
    token = await login(STUDENT);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists 12 levels; only the first is open', async () => {
    const d = (await get('').expect(200)).body.data;
    expect(d).toMatchObject({ completed: 0, total: 12 });
    expect(d.levels.map((l: { state: string }) => l.state)).toEqual(['OPEN', ...Array(11).fill('LOCKED')]);
    expect(d.levels[0]).toMatchObject({ code: 'maze-01', number: 1, grid: ['S..G'], startDir: 'E', blocks: ['move'], optimalBlocks: 3, stars: null });
    expect((await get('/maze-02').expect(403)).body.error.code).toBe('LEVEL_LOCKED');
    await get('/maze-99').expect(404);
  });

  it('a solved level is recorded once, pays 15 XP once, and opens the next level', async () => {
    const first = (await run('maze-01', SOLUTIONS['maze-01']).expect(200)).body.data;
    expect(first).toMatchObject({ outcome: 'goal', blocks: 3, stars: 3, firstCompletion: true, best: { stars: 3, bestBlocks: 3 }, nextLevel: 'maze-02' });
    expect(first.rewards.items).toEqual(expect.arrayContaining([{ source: 'GAME', amount: 15 }, { source: 'ACHIEVEMENT', amount: 25 }]));
    expect(first.rewards.achievements.map((a: { code: string }) => a.code)).toEqual(['FIRST_PROGRAM']);
    const again = (await run('maze-01', SOLUTIONS['maze-01']).expect(200)).body.data;
    expect(again).toMatchObject({ outcome: 'goal', firstCompletion: false, rewards: { xpAwarded: 0 } });
    expect(await xpFor('maze-01')).toHaveLength(1);
    expect((await get('/maze-02').expect(200)).body.data.state).toBe('OPEN');
  });

  it('failed runs are reported but never recorded or paid', async () => {
    expect((await run('maze-02', SOLUTIONS['maze-02']).expect(403)).body.error.code).toBe('LEVEL_LOCKED'); // still locked
    await run('maze-01', SOLUTIONS['maze-01']).expect(200);
    const xpBefore = await prisma.xpTransaction.count();
    for (const [program, outcome] of [
      [[M], 'stopped'],
      [[M, M, M], 'crash'], // walks into the wall at the corner
      [[R, M], 'crash'],
    ] as const) {
      const r = (await run('maze-02', program).expect(200)).body.data;
      expect(r).toMatchObject({ outcome, stars: null, firstCompletion: false, best: null, rewards: null });
    }
    expect(await prisma.gameLevelProgress.count({ where: { levelCode: 'maze-02' } })).toBe(0);
    expect(await prisma.xpTransaction.count()).toBe(xpBefore);
  });

  it('refuses programs that are not valid block programs (the server never runs code)', async () => {
    const bad = await run('maze-01', [{ op: 'eval', code: 'process.exit()' }]).expect(400);
    expect(bad.body.error.details.map((d: { issue: string }) => d.issue)).toEqual(['program[0]: unknown block']);
    await run('maze-01', [{ op: 'repeat', times: 3, body: [M] }]).expect(400); // repeat not in level 1
    await run('maze-01', 'move move move').expect(400);
    await http().post('/api/v1/games/maze/levels/maze-01/runs').set('Authorization', `Bearer ${token}`).send({ program: [M, M, M], solved: true, stars: 3 }).expect(400);
    expect(await prisma.gameLevelProgress.count()).toBe(0);
  });

  it('an endless loop is stopped at the step limit', async () => {
    for (const code of MAZE_LEVELS.slice(0, 8).map((l) => l.code)) await run(code, SOLUTIONS[code]).expect(200);
    const r = (await run('maze-09', [{ op: 'whileNotGoal', body: [{ op: 'turnLeft' }] }]).expect(200)).body.data;
    expect(r).toMatchObject({ outcome: 'limit', steps: 200, rewards: null });
  });

  it('keeps the best block count and stars; more blocks never lower them', async () => {
    const long = [{ op: 'move' }, { op: 'move' }, { op: 'move' }];
    await run('maze-01', long).expect(200);
    for (const code of ['maze-02', 'maze-03', 'maze-04']) await run(code, SOLUTIONS[code]).expect(200);
    const clumsy = [M, rep(1, M), rep(1, M), rep(1, M), rep(1, M), rep(1, M), rep(1, M)]; // 13 blocks on maze-05 (optimal 2)
    expect((await run('maze-05', clumsy).expect(200)).body.data).toMatchObject({ stars: 1, best: { stars: 1, bestBlocks: 13 } });
    expect((await run('maze-05', SOLUTIONS['maze-05']).expect(200)).body.data).toMatchObject({ stars: 3, firstCompletion: false, best: { stars: 3, bestBlocks: 2 } });
    expect((await run('maze-05', clumsy).expect(200)).body.data.best).toEqual({ stars: 3, bestBlocks: 2 });
    expect(await xpFor('maze-05')).toHaveLength(1);
  });

  it('solving all 12 levels earns "Maze master"; parallel runs pay once', async () => {
    for (const code of MAZE_LEVELS.slice(0, 11).map((l) => l.code)) await run(code, SOLUTIONS[code]).expect(200);
    const results = await Promise.all(Array.from({ length: 4 }, () => run('maze-12', SOLUTIONS['maze-12'])));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(results.filter((r) => r.body.data.firstCompletion)).toHaveLength(1);
    expect(results.flatMap((r) => r.body.data.rewards.achievements.map((a: { code: string }) => a.code))).toEqual(['MAZE_MASTER']);
    expect(await xpFor('maze-12')).toHaveLength(1);
    const sum = (await prisma.xpTransaction.aggregate({ where: { studentId }, _sum: { amount: true } }))._sum.amount;
    expect((await prisma.studentProfile.findUniqueOrThrow({ where: { userId: studentId } })).totalXp).toBe(sum);
    expect((await get('').expect(200)).body.data).toMatchObject({ completed: 12, total: 12 });
  });

  it("progress is per student; another student's levels stay locked", async () => {
    await run('maze-01', SOLUTIONS['maze-01']).expect(200);
    const bek = await login(OTHER);
    expect((await get('', bek).expect(200)).body.data.completed).toBe(0);
    await run('maze-02', SOLUTIONS['maze-02'], bek).expect(403);
  });

  it('is for students only', async () => {
    const admin = await login(ADMIN);
    expect((await get('', admin).expect(403)).body.error.code).toBe('FORBIDDEN');
    await run('maze-01', SOLUTIONS['maze-01'], admin).expect(403);
    await http().get('/api/v1/games/maze/levels').expect(401);
  });
});
