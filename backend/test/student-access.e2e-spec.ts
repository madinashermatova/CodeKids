import { INestApplication } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import type { ContentStatus } from '../src/generated/prisma/enums';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { listRoutes } from './support/routes';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 4 task 4.9 — student access sweep. Routes are read from controller metadata, so
 * student routes added later are covered automatically: they are STUDENT-only, refuse the
 * admin and deactivated students, never reach unpublished content, keep each student's
 * progress private, and never return answers, provider refs or account secrets.
 */
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const AZIZA = { username: 'aziza.k', password: 'river-blue-42' };
const BEK = { username: 'bek.t', password: 'green-lake-77' };
const SECRET = /isCorrect|providerRef|passwordHash|tokenHash|refreshToken|\$argon2|"email"|"phone"/;

/** Routes any signed-in user may call (own account only). Everything else non-admin is STUDENT-only. */
const ANY_SIGNED_IN = ['GET /me'];

describe('Student access sweep (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const studentRoutes = () => listRoutes(app).filter((r) => !r.isPublic && !r.path.startsWith('/admin') && !ANY_SIGNED_IN.includes(r.key));
  const call = (method: string, path: string, token: string, id: string = randomUUID()) =>
    http()[method.toLowerCase() as 'get']('/api/v1' + path.replace(/:[^/]+/g, id))
      .set('Authorization', `Bearer ${token}`)
      .send({});
  const login = async (who: { username: string; password: string }) =>
    (await http().post('/api/v1/auth/login').send(who).expect(200)).body.data.accessToken as string;
  const as = (token: string) => ({
    get: (path: string) => http().get('/api/v1' + path).set('Authorization', `Bearer ${token}`),
    post: (path: string, body: object) => http().post('/api/v1' + path).set('Authorization', `Bearer ${token}`).send(body),
  });

  /** One course with one module; each lesson has a video and a 1-question quiz. */
  async function course(slug: string, lessons: { title: string; status?: ContentStatus }[], status: ContentStatus = 'PUBLISHED') {
    const c = await prisma.course.create({ data: { slug, title: slug.toUpperCase(), status, publishedAt: new Date() } });
    const m = await prisma.module.create({ data: { courseId: c.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    const ids: string[] = [];
    for (const [i, l] of lessons.entries()) {
      const lesson = await prisma.lesson.create({
        data: {
          moduleId: m.id,
          title: l.title,
          sortOrder: i,
          status: l.status ?? 'PUBLISHED',
          video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 120 } },
          quiz: {
            create: {
              questions: {
                create: {
                  type: 'TRUE_FALSE',
                  prompt: 'Is it?',
                  sortOrder: 0,
                  options: { create: [{ text: 'True', isCorrect: true, sortOrder: 0 }, { text: 'False', isCorrect: false, sortOrder: 1 }] },
                },
              },
            },
          },
        },
      });
      ids.push(lesson.id);
    }
    return ids;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, DiscoveryModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue(rateLimits)
      .compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    for (const [who, first] of [[AZIZA, 'Aziza'], [BEK, 'Bek']] as const) {
      await prisma.user.create({
        data: {
          username: who.username,
          passwordHash: await hasher.hash(who.password),
          role: 'STUDENT',
          studentProfile: { create: { firstName: first, lastName: 'X', publicDisplayName: `${first} X.` } },
        },
      });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('every student route is declared STUDENT-only; only GET /me is open to any signed-in user', () => {
    const routes = studentRoutes();
    expect(routes.map((r) => r.key).sort()).toEqual(
      expect.arrayContaining(['GET /courses', 'GET /courses/:slug', 'GET /lessons/:id', 'GET /lessons/:id/video/progress', 'POST /lessons/:id/video/heartbeat', 'GET /me/dashboard', 'PUT /me/avatar', 'PUT /me/locale']),
    );
    const wrong = routes.filter((r) => JSON.stringify(r.roles) !== JSON.stringify(['STUDENT'])).map((r) => r.key);
    expect(wrong).toEqual([]);
  });

  it('every student route answers 401 anonymously and 403 to the admin, and writes nothing', async () => {
    const admin = await login(ADMIN);
    for (const r of studentRoutes()) {
      const anon = await http()[r.method.toLowerCase() as 'get']('/api/v1' + r.path.replace(/:[^/]+/g, randomUUID())).send({});
      expect({ route: r.key, status: anon.status }).toEqual({ route: r.key, status: 401 });
      const res = await call(r.method, r.path, admin);
      expect({ route: r.key, status: res.status, code: res.body.error?.code }).toEqual({ route: r.key, status: 403, code: 'FORBIDDEN' });
    }
    expect(await prisma.lessonProgress.count()).toBe(0);
    expect(await prisma.videoWatchCycle.count()).toBe(0);
  });

  it('a deactivated student is shut out of every student route at once', async () => {
    const token = await login(AZIZA);
    await prisma.user.update({ where: { username: AZIZA.username }, data: { isActive: false } });
    for (const r of [...studentRoutes(), { key: 'GET /me', method: 'GET', path: '/me' }]) {
      const res = await call(r.method, r.path, token);
      expect({ route: r.key, status: res.status }).toEqual({ route: r.key, status: 401 });
    }
  });

  it('unpublished content is unreachable through every lesson route (404) and nothing is written', async () => {
    const [, draftLesson] = await course('html', [{ title: 'open' }, { title: 'draft', status: 'DRAFT' }]);
    const [inDraftCourse] = await course('secret', [{ title: 'hidden' }], 'DRAFT');
    const [inArchived] = await course('old', [{ title: 'gone' }], 'ARCHIVED');
    const token = await login(AZIZA);
    for (const id of [draftLesson, inDraftCourse, inArchived]) {
      for (const r of studentRoutes().filter((x) => x.path.startsWith('/lessons/:id'))) {
        const res = await call(r.method, r.path, token, id).send(r.method === 'POST' ? { position: 0 } : {});
        expect({ route: r.key, status: res.status }).toEqual({ route: r.key, status: 404 });
      }
    }
    for (const slug of ['secret', 'old']) await as(token).get(`/courses/${slug}`).expect(404);
    const catalog = (await as(token).get('/courses').expect(200)).body.data.map((c: { slug: string }) => c.slug);
    expect(catalog).toEqual(['html']);
    expect(await prisma.lessonProgress.count()).toBe(0);
  });

  it('a locked lesson cannot be opened or watched, and no progress row appears', async () => {
    const [, second] = await course('html', [{ title: 'one' }, { title: 'two' }]);
    const token = await login(AZIZA);
    expect((await as(token).get(`/lessons/${second}`).expect(403)).body.error.code).toBe('LESSON_LOCKED');
    expect((await as(token).get(`/lessons/${second}/video/progress`).expect(403)).body.error.code).toBe('LESSON_LOCKED');
    expect((await as(token).post(`/lessons/${second}/video/heartbeat`, { position: 30 }).expect(403)).body.error.code).toBe('LESSON_LOCKED');
    expect(await prisma.lessonProgress.count()).toBe(0);
  });

  it("each student's progress is private: one student's watching never shows up for another", async () => {
    const [first] = await course('html', [{ title: 'one' }, { title: 'two' }]);
    const aziza = await login(AZIZA);
    const bek = await login(BEK);
    await as(aziza).post(`/lessons/${first}/video/heartbeat`, { position: 0 }).expect(200);
    await prisma.lessonProgress.updateMany({ data: { status: 'COMPLETED', videoWatchedAt: new Date(), completedAt: new Date(), timeSpentSeconds: 120 } });

    const bekView = (await as(bek).get('/me/dashboard').expect(200)).body.data;
    expect(bekView.stats).toEqual({ lessonsCompleted: 0, videosWatched: 0, watchMinutes: 0, coursesStarted: 0, coursesCompleted: 0, quizAttempts: 0, quizzesPassed: 0, averageQuizScore: null });
    expect((await as(bek).get(`/lessons/${first}/video/progress`).expect(200)).body.data).toMatchObject({ coveredSegments: 0, lessonState: 'AVAILABLE' });
    expect((await as(bek).get('/courses/html').expect(200)).body.data.modules[0].lessons.map((l: { state: string }) => l.state)).toEqual(['AVAILABLE', 'LOCKED']);
    expect((await as(aziza).get('/courses/html').expect(200)).body.data.modules[0].lessons.map((l: { state: string }) => l.state)).toEqual(['COMPLETED', 'AVAILABLE']);

    // No student route accepts a student id: identity comes only from the token.
    const withStudentParam = studentRoutes().filter((r) => /:(student|user)/i.test(r.path));
    expect(withStudentParam).toEqual([]);
  });

  it('student responses never carry answers, provider refs or account secrets', async () => {
    const [first] = await course('html', [{ title: 'one' }]);
    const token = await login(AZIZA);
    const bodies = [
      await as(token).get('/courses').expect(200),
      await as(token).get('/courses/html').expect(200),
      await as(token).get(`/lessons/${first}`).expect(200),
      await as(token).post(`/lessons/${first}/video/heartbeat`, { position: 0 }).expect(200),
      await as(token).get(`/lessons/${first}/video/progress`).expect(200),
      await as(token).get('/me/dashboard').expect(200),
      await as(token).get('/me/progress').expect(200),
      await as(token).get('/leaderboard').expect(200),
      await as(token).get('/leaderboard?period=ALL_TIME').expect(200),
      await as(token).get('/me').expect(200),
      await http().put('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`).send({ theme: 'cat' }).expect(200),
      await http().put('/api/v1/me/locale').set('Authorization', `Bearer ${token}`).send({ locale: 'ru' }).expect(200),
    ];
    for (const res of bodies) expect(JSON.stringify(res.body)).not.toMatch(SECRET);
  });

  it('no student route can write XP, badges or missions directly (6.8, spec §17.6)', async () => {
    // Every write a student can make is a learning action (a game run is replayed by the server);
    // XP only follows from them on the server.
    const writes = studentRoutes().filter((r) => r.method !== 'GET').map((r) => r.key).sort();
    expect(writes).toEqual([
      'POST /attempts/:id/submit',
      'POST /games/maze/levels/:code/runs',
      'POST /lessons/:id/quiz/attempts',
      'POST /lessons/:id/video/heartbeat',
      'PUT /me/avatar',
      'PUT /me/locale',
    ]);
    expect(studentRoutes().filter((r) => /xp|reward|achievement|mission/i.test(r.path)).map((r) => r.key)).toEqual([]);
    // Extra fields claiming XP are refused, and nothing is paid.
    const token = await login(AZIZA);
    await http().put('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`).send({ theme: 'cat', totalXp: 9999 }).expect(400);
    expect(await prisma.xpTransaction.count()).toBe(0);
    expect((await prisma.studentProfile.findMany()).every((p) => p.totalXp === 0)).toBe(true);
  });

  it('quiz responses never carry the answer key before a pass (5.8, P5-4)', async () => {
    const [first] = await course('html', [{ title: 'one' }]);
    const token = await login(AZIZA);
    await as(token).post(`/lessons/${first}/video/heartbeat`, { position: 0 }).expect(200);
    await prisma.lessonProgress.updateMany({ data: { status: 'VIDEO_WATCHED', videoWatchedAt: new Date() } });
    const KEY = /isCorrect|"correct"|explanation/;

    const state = await as(token).get(`/lessons/${first}/quiz`).expect(200);
    const open = await as(token).post(`/lessons/${first}/quiz/attempts`, {}).expect(201);
    const attempt = open.body.data;
    const resumed = await as(token).get(`/attempts/${attempt.id}`).expect(200);
    const wrong = await prisma.answerOption.findFirstOrThrow({ where: { isCorrect: false } });
    const failed = await as(token).post(`/attempts/${attempt.id}/submit`, { answers: [{ questionId: attempt.questions[0].id, optionIds: [wrong.id] }] }).expect(200);
    expect(failed.body.data.passed).toBe(false);
    const reread = await as(token).get(`/attempts/${attempt.id}`).expect(200);
    for (const res of [state, open, resumed, failed, reread]) {
      expect(JSON.stringify(res.body)).not.toMatch(SECRET);
      expect(JSON.stringify(res.body)).not.toMatch(KEY);
    }
  });
});
