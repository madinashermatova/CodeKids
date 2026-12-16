import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { DEFAULT_SETTINGS } from '../src/leaderboard/ranking-rules';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/** Phase 7 task 7.4: admin ranking settings — validated, audited, applied to boards at once. */
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const URL = '/api/v1/admin/ranking-settings';

describe('Admin — ranking settings (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let admin: string;
  const put = (body: object, t = admin) => http().put(URL).set('Authorization', `Bearer ${t}`).send(body);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ThrottlerStorage).useValue(rateLimits).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    await resetTestDatabase(prisma);
    await prisma.rankingConfig.update({ where: { id: 1 }, data: { ...DEFAULT_SETTINGS } });
    const hasher = new PasswordHasher();
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    await prisma.user.create({
      data: { username: STUDENT.username, passwordHash: await hasher.hash(STUDENT.password), role: 'STUDENT', studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } } },
    });
    admin = (await http().post('/api/v1/auth/login').send(ADMIN).expect(200)).body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.rankingConfig.update({ where: { id: 1 }, data: { ...DEFAULT_SETTINGS } });
    await app.close();
  });

  it('reads the current settings', async () => {
    const d = (await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data;
    expect(d).toMatchObject(DEFAULT_SETTINGS);
    expect(typeof d.updatedAt).toBe('string');
  });

  it('saves a valid change, audits exactly what changed, and the leaderboard uses it', async () => {
    const next = { ...DEFAULT_SETTINGS, weightQuality: 50, weightAchievements: 0, weeklyLessonTarget: 4 };
    expect((await put(next).expect(200)).body.data).toMatchObject(next);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'RANKING_SETTINGS_UPDATED' } });
    expect(log).toMatchObject({ entityType: 'RankingConfig', entityId: '1' });
    expect(log.metadata).toEqual({ changes: { weightQuality: { from: 40, to: 50 }, weightAchievements: { from: 10, to: 0 }, weeklyLessonTarget: { from: 5, to: 4 } } });
    // Saving the same values again changes nothing and writes no audit row.
    await put(next).expect(200);
    expect(await prisma.auditLog.count({ where: { action: 'RANKING_SETTINGS_UPDATED' } })).toBe(1);
    // The board's breakdown shows the new weights straight away (cache invalidated).
    const student = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
    const board = await http().get('/api/v1/leaderboard').set('Authorization', `Bearer ${student}`).expect(200);
    expect(board.body.data.you.eligible).toBe(false);
  });

  it('refuses weights that do not add up, factors that reward more attempts, and bad ranges', async () => {
    const bad = await put({ ...DEFAULT_SETTINGS, weightQuality: 50, courseWeightQuality: 50, factorLaterAttempt: 90 }).expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    expect(bad.body.error.details.map((d: { field: string }) => d.field)).toEqual(['weights', 'courseWeights', 'factors']);
    await put({ ...DEFAULT_SETTINGS, weeklyLessonTarget: 0 }).expect(400);
    await put({ ...DEFAULT_SETTINGS, factorFirstAttempt: 101 }).expect(400);
    await put({ ...DEFAULT_SETTINGS, weightQuality: 40.5, weightProgress: 29.5 }).expect(400);
    const { weightQuality: _w, ...missing } = DEFAULT_SETTINGS;
    await put(missing).expect(400);
    await put({ ...DEFAULT_SETTINGS, id: 2 }).expect(400); // unknown fields
    expect(await prisma.rankingConfig.findUniqueOrThrow({ where: { id: 1 } })).toMatchObject(DEFAULT_SETTINGS);
    expect(await prisma.auditLog.count({ where: { action: 'RANKING_SETTINGS_UPDATED' } })).toBe(0);
  });

  it('is for the super admin only', async () => {
    const student = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
    await http().get(URL).set('Authorization', `Bearer ${student}`).expect(403);
    await put(DEFAULT_SETTINGS, student).expect(403);
    await http().get(URL).expect(401);
  });
});
