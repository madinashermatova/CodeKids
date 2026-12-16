import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const BASE = '/api/v1/admin/students';

describe('Admin — students (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  let adminId: string;
  let studentId: string;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const login = (creds: { username: string; password: string }) => http().post('/api/v1/auth/login').send(creds);
  const as = (token: string) => ({
    get: (url: string) => http().get(url).set('Authorization', `Bearer ${token}`),
    post: (url: string, body?: object) => http().post(url).set('Authorization', `Bearer ${token}`).send(body ?? {}),
    patch: (url: string, body: object) => http().patch(url).set('Authorization', `Bearer ${token}`).send(body),
  });
  const create = (body: object) => as(admin).post(BASE, body);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    adminId = (
      await prisma.user.create({
        data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' },
      })
    ).id;
    studentId = (
      await prisma.user.create({
        data: {
          username: STUDENT.username,
          passwordHash: await hasher.hash(STUDENT.password),
          role: 'STUDENT',
          studentProfile: { create: { firstName: 'Aziza', lastName: 'Karimova', publicDisplayName: 'Aziza K.' } },
        },
      })
    ).id;
    admin = (await login(ADMIN).expect(200)).body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('access', () => {
    it('anonymous → 401, student → 403 on every endpoint', async () => {
      const student = (await login(STUDENT).expect(200)).body.data.accessToken;
      const calls: [string, string][] = [
        ['get', BASE], ['get', `${BASE}/${studentId}`], ['post', BASE], ['patch', `${BASE}/${studentId}`],
        ['post', `${BASE}/${studentId}/activate`], ['post', `${BASE}/${studentId}/deactivate`],
        ['post', `${BASE}/${studentId}/reset-password`], ['get', `${BASE}/${studentId}/progress`],
      ];
      for (const [method, url] of calls) {
        await (http() as unknown as Record<string, (u: string) => request.Test>)[method](url).expect(401);
        const res = await (http() as unknown as Record<string, (u: string) => request.Test>)[method](url)
          .set('Authorization', `Bearer ${student}`)
          .send({});
        expect({ url, method, status: res.status }).toEqual({ url, method, status: 403 });
      }
      expect(await prisma.user.count()).toBe(2); // nothing was created or changed
    });

    it('the admin account is never reachable through these endpoints', async () => {
      await as(admin).get(`${BASE}/${adminId}`).expect(404);
      await as(admin).get(`${BASE}/${adminId}/progress`).expect(404);
      await as(admin).post(`${BASE}/${adminId}/deactivate`).expect(404);
      await as(admin).post(`${BASE}/${adminId}/reset-password`).expect(404);
      await as(admin).patch(`${BASE}/${adminId}`, { firstName: 'X' }).expect(404);
      const list = await as(admin).get(BASE).expect(200);
      expect(list.body.data.map((s: { username: string }) => s.username)).toEqual(['aziza.k']);
    });

    it('rejects malformed ids with 400', async () => {
      const res = await as(admin).get(`${BASE}/not-a-uuid`).expect(400);
      expect(res.body.error.details).toEqual([{ field: 'id', issue: 'must be a UUID' }]);
    });
  });

  describe('create', () => {
    it('generates a one-time child-friendly password, never stores or returns a hash', async () => {
      const res = await create({ username: 'bobur.t', firstName: 'Bobur', lastName: 'Toshmatov' }).expect(201);
      expect(res.headers['cache-control']).toBe('no-store');
      const { student, temporaryPassword } = res.body.data;
      expect(temporaryPassword).toMatch(/^[a-z]+-[a-z]+-\d{3}$/);
      expect(student).toMatchObject({
        username: 'bobur.t', firstName: 'Bobur', lastName: 'Toshmatov', publicDisplayName: 'Bobur T.',
        isActive: true, locale: 'uz', avatarTheme: 'robot', lastLoginAt: null, birthYear: null,
      });
      expect(res.text).not.toMatch(/argon2|passwordHash/);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
      expect(row.passwordHash).toMatch(/^\$argon2id\$/);
      expect(row.passwordHash).not.toContain(temporaryPassword);
      // The student can sign in with it.
      await login({ username: 'bobur.t', password: temporaryPassword }).expect(200);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'STUDENT_CREATED' } });
      expect(audit).toMatchObject({ actorId: adminId, entityId: student.id, metadata: { passwordGenerated: true } });
      expect(JSON.stringify(audit)).not.toContain(temporaryPassword);
    });

    it('accepts an admin-typed password (policy-checked) and does not echo it', async () => {
      const res = await create({
        username: 'dilnoza', firstName: 'Dilnoza', lastName: 'Rahimova', password: 'sunny-garden-9',
        publicDisplayName: 'Dilya', birthYear: 2014, locale: 'ru',
      }).expect(201);
      expect(res.body.data.temporaryPassword).toBeNull();
      expect(res.text).not.toContain('sunny-garden-9');
      expect(res.body.data.student).toMatchObject({ publicDisplayName: 'Dilya', birthYear: 2014, locale: 'ru' });
      await login({ username: 'dilnoza', password: 'sunny-garden-9' }).expect(200);
    });

    it('enforces the password policy', async () => {
      const res = await create({ username: 'dilnoza', firstName: 'D', lastName: 'R', password: 'dilnoza123' }).expect(400);
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([{ field: 'password', issue: 'must not contain the username' }]),
      );
      await create({ username: 'dilnoza', firstName: 'D', lastName: 'R', password: 'short' }).expect(400);
      expect(await prisma.user.count({ where: { username: 'dilnoza' } })).toBe(0);
    });

    it('usernames are unique across all accounts, case-insensitively', async () => {
      for (const username of ['AZIZA.K', 'Admin']) {
        const res = await create({ username, firstName: 'A', lastName: 'B' }).expect(409);
        expect(res.body.error).toMatchObject({ code: 'USERNAME_TAKEN', details: [{ field: 'username', issue: 'is already taken' }] });
      }
    });

    it('picks a free default display name, rejects a taken explicit one', async () => {
      const res = await create({ username: 'aziza.k2', firstName: 'Aziza', lastName: 'Komilova' }).expect(201);
      expect(res.body.data.student.publicDisplayName).toBe('Aziza K. 2');
      const taken = await create({ username: 'aziza.k3', firstName: 'Aziza', lastName: 'X', publicDisplayName: 'aziza k.' }).expect(409);
      expect(taken.body.error.code).toBe('DISPLAY_NAME_TAKEN');
    });

    it('accepts Uzbek names and rejects markup, unknown fields and bad values', async () => {
      await create({ username: 'gulnoza', firstName: 'Gulnoza', lastName: 'Oʻrinboyeva' }).expect(201);
      await create({ username: 'sh.gofur', firstName: 'Gʻofur', lastName: 'To‘xtayev' }).expect(201);
      const bad = [
        { username: 'x1', firstName: '<script>', lastName: 'B' },
        { username: 'has space', firstName: 'A', lastName: 'B' },
        { username: 'ok.name', firstName: 'A', lastName: 'B', role: 'SUPER_ADMIN' },
        { username: 'ok.name', firstName: 'A', lastName: 'B', isActive: false },
        { username: 'ok.name', firstName: 'A', lastName: 'B', birthYear: 1980 },
        { username: 'ok.name', firstName: 'A', lastName: 'B', locale: 'de' },
        { username: 'ok.name', firstName: '', lastName: 'B' },
      ];
      for (const body of bad) {
        const res = await create(body);
        expect({ body, status: res.status, code: res.body.error?.code }).toEqual({ body, status: 400, code: 'VALIDATION_ERROR' });
      }
      expect(await prisma.user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(1);
    });
  });

  describe('list and get', () => {
    beforeEach(async () => {
      await create({ username: 'bobur.t', firstName: 'Bobur', lastName: 'Toshmatov' }).expect(201);
      await create({ username: 'zarina', firstName: 'Zarina', lastName: 'Aliyeva' }).expect(201);
      const id = (await prisma.user.findUniqueOrThrow({ where: { username: 'zarina' } })).id;
      await as(admin).post(`${BASE}/${id}/deactivate`).expect(200);
    });

    it('paginates, sorts, filters by status and searches names', async () => {
      const page = await as(admin).get(`${BASE}?pageSize=2&sort=username:asc`).expect(200);
      expect(page.body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
      expect(page.body.data.map((s: { username: string }) => s.username)).toEqual(['aziza.k', 'bobur.t']);
      const page2 = await as(admin).get(`${BASE}?pageSize=2&page=2&sort=username:asc`).expect(200);
      expect(page2.body.data.map((s: { username: string }) => s.username)).toEqual(['zarina']);

      const byName = await as(admin).get(`${BASE}?sort=lastName:asc`).expect(200);
      expect(byName.body.data.map((s: { lastName: string }) => s.lastName)).toEqual(['Aliyeva', 'Karimova', 'Toshmatov']);

      const inactive = await as(admin).get(`${BASE}?status=inactive`).expect(200);
      expect(inactive.body.data.map((s: { username: string }) => s.username)).toEqual(['zarina']);

      const search = await as(admin).get(`${BASE}?search=TOSH`).expect(200);
      expect(search.body.data.map((s: { username: string }) => s.username)).toEqual(['bobur.t']);
      const wildcard = await as(admin).get(`${BASE}?search=%25`).expect(200);
      expect(wildcard.body.meta.total).toBe(0); // "%" is a literal, not a wildcard
      expect((await as(admin).get(`${BASE}?search=_`).expect(200)).body.meta.total).toBe(0);
      expect((await as(admin).get(`${BASE}?search=k.`).expect(200)).body.meta.total).toBe(1);
    });

    it('validates list parameters', async () => {
      await as(admin).get(`${BASE}?pageSize=500`).expect(400);
      await as(admin).get(`${BASE}?sort=passwordHash:asc`).expect(400);
      await as(admin).get(`${BASE}?status=deleted`).expect(400);
      await as(admin).get(`${BASE}?page=0`).expect(400);
    });

    it('never exposes password hashes or sessions', async () => {
      const list = await as(admin).get(BASE).expect(200);
      const one = await as(admin).get(`${BASE}/${studentId}`).expect(200);
      for (const body of [list.text, one.text]) expect(body).not.toMatch(/argon2|passwordHash|refreshToken|session/i);
      expect(Object.keys(one.body.data).sort()).toEqual([
        'avatarTheme', 'birthYear', 'createdAt', 'firstName', 'id', 'isActive', 'lastLoginAt', 'lastName',
        'locale', 'publicDisplayName', 'updatedAt', 'username',
      ]);
    });
  });

  describe('update', () => {
    it('changes only the given fields and audits field names, not values', async () => {
      const res = await as(admin).patch(`${BASE}/${studentId}`, { lastName: 'Karimova-Aliyeva', birthYear: 2013 }).expect(200);
      expect(res.body.data).toMatchObject({ firstName: 'Aziza', lastName: 'Karimova-Aliyeva', birthYear: 2013 });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'STUDENT_UPDATED' } });
      expect(audit.metadata).toEqual({ fields: ['lastName', 'birthYear'] });
      await as(admin).patch(`${BASE}/${studentId}`, { birthYear: null }).expect(200);
      expect((await as(admin).get(`${BASE}/${studentId}`)).body.data.birthYear).toBeNull();
    });

    it('a no-op update writes no audit entry; case-only username change is allowed', async () => {
      await as(admin).patch(`${BASE}/${studentId}`, { firstName: 'Aziza' }).expect(200);
      expect(await prisma.auditLog.count({ where: { action: 'STUDENT_UPDATED' } })).toBe(0);
      const res = await as(admin).patch(`${BASE}/${studentId}`, { username: 'Aziza.K' }).expect(200);
      expect(res.body.data.username).toBe('Aziza.K');
    });

    it('rejects a taken username and display name', async () => {
      await create({ username: 'bobur.t', firstName: 'Bobur', lastName: 'Toshmatov' }).expect(201);
      expect((await as(admin).patch(`${BASE}/${studentId}`, { username: 'BOBUR.T' }).expect(409)).body.error.code).toBe('USERNAME_TAKEN');
      expect((await as(admin).patch(`${BASE}/${studentId}`, { publicDisplayName: 'Bobur T.' }).expect(409)).body.error.code).toBe('DISPLAY_NAME_TAKEN');
      await as(admin).patch(`${BASE}/${studentId}`, { username: 'admin' }).expect(409);
    });

    it('cannot change role, active state or password through PATCH', async () => {
      for (const body of [{ role: 'SUPER_ADMIN' }, { isActive: false }, { password: 'new-password-1' }, { passwordHash: 'x' }]) {
        await as(admin).patch(`${BASE}/${studentId}`, body).expect(400);
      }
    });
  });

  describe('activate / deactivate', () => {
    it('deactivation signs the student out everywhere immediately; activation lets them back in', async () => {
      const session = (await login(STUDENT).expect(200)).body.data.accessToken;
      await as(session).get('/api/v1/me').expect(200);

      const res = await as(admin).post(`${BASE}/${studentId}/deactivate`).expect(200);
      expect(res.body.data.isActive).toBe(false);
      await as(session).get('/api/v1/me').expect(401);
      expect(await prisma.session.count({ where: { userId: studentId } })).toBe(0);
      expect((await login(STUDENT).expect(403)).body.error.code).toBe('ACCOUNT_DISABLED');

      await as(admin).post(`${BASE}/${studentId}/deactivate`).expect(200); // idempotent
      expect(await prisma.auditLog.count({ where: { action: 'STUDENT_DEACTIVATED' } })).toBe(1);

      await as(admin).post(`${BASE}/${studentId}/activate`).expect(200);
      await login(STUDENT).expect(200);
      expect(await prisma.auditLog.count({ where: { action: 'STUDENT_ACTIVATED', actorId: adminId } })).toBe(1);
    });

    it('unknown student → 404', async () => {
      await as(admin).post(`${BASE}/0190f000-0000-7000-8000-000000000000/deactivate`).expect(404);
    });
  });

  describe('reset password', () => {
    it('generates a new password, kills sessions, old password stops working', async () => {
      const session = (await login(STUDENT).expect(200)).body.data.accessToken;
      const res = await as(admin).post(`${BASE}/${studentId}/reset-password`).expect(200);
      expect(res.headers['cache-control']).toBe('no-store');
      const { temporaryPassword } = res.body.data;
      expect(temporaryPassword).toMatch(/^[a-z]+-[a-z]+-\d{3}$/);
      await as(session).get('/api/v1/me').expect(401);
      await login(STUDENT).expect(401);
      await login({ username: STUDENT.username, password: temporaryPassword }).expect(200);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'STUDENT_PASSWORD_RESET' } });
      expect(audit).toMatchObject({ actorId: adminId, entityId: studentId, metadata: { passwordGenerated: true } });
    });

    it('accepts an admin-typed password that meets the policy', async () => {
      const res = await as(admin).post(`${BASE}/${studentId}/reset-password`, { password: 'green-tiger-55' }).expect(200);
      expect(res.body.data.temporaryPassword).toBeNull();
      await login({ username: STUDENT.username, password: 'green-tiger-55' }).expect(200);
      const weak = await as(admin).post(`${BASE}/${studentId}/reset-password`, { password: 'aziza.k-123' }).expect(400);
      expect(weak.body.error.details[0]).toEqual({ field: 'password', issue: 'must not contain the username' });
    });
  });
  describe('learning progress (task 4.8)', () => {
    async function course(slug: string, lessons: string[], status: 'PUBLISHED' | 'DRAFT' = 'PUBLISHED') {
      const c = await prisma.course.create({ data: { slug, title: slug.toUpperCase(), status, publishedAt: new Date() } });
      const m = await prisma.module.create({ data: { courseId: c.id, title: 'M1', sortOrder: 0, status: 'PUBLISHED' } });
      const ids: string[] = [];
      for (const [i, title] of lessons.entries()) {
        ids.push((await prisma.lesson.create({ data: { moduleId: m.id, title, sortOrder: i, status: 'PUBLISHED' } })).id);
      }
      return { id: c.id, lessons: ids };
    }

    it('reports per-course and per-lesson progress with the student lock rules', async () => {
      const html = await course('html', ['p', 'a', 'img']);
      await course('draft', ['x'], 'DRAFT');
      const watched = new Date('2026-12-10T10:00:00Z');
      await prisma.lessonProgress.create({
        data: { studentId, lessonId: html.lessons[0], status: 'COMPLETED', timeSpentSeconds: 125, videoWatchedAt: watched, completedAt: watched },
      });
      await prisma.lessonProgress.create({ data: { studentId, lessonId: html.lessons[1], status: 'VIDEO_IN_PROGRESS', timeSpentSeconds: 40 } });

      const res = await as(admin).get(`${BASE}/${studentId}/progress`).expect(200);
      const d = res.body.data;
      expect(d.stats).toEqual({ lessonsCompleted: 1, videosWatched: 1, watchMinutes: 2, coursesStarted: 1, coursesCompleted: 0, quizAttempts: 0, quizzesPassed: 0, averageQuizScore: null });
      expect(d.lastActivityAt).not.toBeNull();
      expect(d.courses).toHaveLength(1); // drafts are not listed
      expect(d.courses[0]).toMatchObject({ slug: 'html', lessonCount: 3, completedLessons: 1, started: true, completed: false, locked: false });
      expect(d.courses[0].lessons.map((l: { state: string }) => l.state)).toEqual(['COMPLETED', 'VIDEO_IN_PROGRESS', 'LOCKED']);
      expect(d.courses[0].lessons[0]).toMatchObject({ title: 'p', moduleTitle: 'M1', timeSpentSeconds: 125, videoWatchedAt: watched.toISOString(), completedAt: watched.toISOString() });
      expect(d.courses[0].lessons[2]).toMatchObject({ timeSpentSeconds: 0, startedAt: null, updatedAt: null });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|isCorrect|providerRef/);
    });

    it('summarises quiz attempts per lesson: count, set, best and last score, passed (5.5)', async () => {
      const html = await course('html', ['p', 'a']);
      const quiz = await prisma.quiz.create({ data: { lessonId: html.lessons[0] } });
      const q = await prisma.question.create({ data: { quizId: quiz.id, type: 'TRUE_FALSE', prompt: '?', sortOrder: 0 } });
      const t = (m: number) => new Date(Date.UTC(2026, 11, 12, 10, m));
      await prisma.lessonProgress.create({
        data: { studentId, lessonId: html.lessons[0], status: 'COMPLETED', currentAttemptSet: 2, videoWatchedAt: t(0), completedAt: t(40) },
      });
      const base = { studentId, lessonId: html.lessons[0], quizId: quiz.id, passingScore: 80, attemptsPerSet: 3, questionOrder: [q.id], optionOrder: {}, status: 'SUBMITTED' as const, pointsTotal: 5 };
      const results: [number, number, number, number][] = [[1, 1, 2, 10], [1, 2, 3, 15], [1, 3, 1, 20], [2, 1, 5, 40]];
      for (const [set, n, earned, minute] of results) {
        await prisma.quizAttempt.create({
          data: { ...base, attemptSet: set, attemptNumber: n, pointsEarned: earned, scorePercent: earned * 20, passed: earned >= 4, startedAt: t(minute - 1), submittedAt: t(minute) },
        });
      }
      const d = (await as(admin).get(`${BASE}/${studentId}/progress`).expect(200)).body.data;
      expect(d.courses[0].lessons[0].quiz).toEqual({ attempts: 4, attemptSet: 2, bestScore: 100, lastScore: 100, passed: true, lastAttemptAt: t(40).toISOString() });
      expect(d.courses[0].lessons[1].quiz).toBeNull();
      expect(new Date(d.lastActivityAt).getTime()).toBeGreaterThanOrEqual(t(40).getTime());
    });

    it("shows the student's XP, level and badges (6.7), with no account secrets", async () => {
      await prisma.xpTransaction.createMany({ data: [{ studentId, source: 'LESSON', sourceId: 'l-1', amount: 50 }, { studentId, source: 'ACHIEVEMENT', sourceId: 'FIRST_LESSON', amount: 25 }, { studentId, source: 'ACHIEVEMENT', sourceId: 'FIRST_QUIZ', amount: 25 }] });
      await prisma.studentProfile.update({ where: { userId: studentId }, data: { totalXp: 100 } });
      await prisma.studentAchievement.createMany({ data: [{ studentId, code: 'FIRST_LESSON' }, { studentId, code: 'FIRST_QUIZ' }] });
      const res = await as(admin).get(`${BASE}/${studentId}/progress`).expect(200);
      const xp = res.body.data.xp;
      expect(xp.level).toMatchObject({ level: 2, totalXp: 100 });
      expect(xp.achievements.filter((a: { earnedAt: string | null }) => a.earnedAt).map((a: { code: string }) => a.code)).toEqual(['FIRST_LESSON', 'FIRST_QUIZ']);
      expect(xp.recentXp).toHaveLength(3);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenHash|\$argon2/);
    });

    it('is empty for a student who has not started, and 404 for unknown ids', async () => {
      await course('css', ['c']);
      const d = (await as(admin).get(`${BASE}/${studentId}/progress`).expect(200)).body.data;
      expect(d).toMatchObject({ lastActivityAt: null, stats: { lessonsCompleted: 0, coursesStarted: 0 } });
      expect(d.courses[0].lessons[0].state).toBe('AVAILABLE');
      expect(d.xp.level).toEqual({ level: 1, totalXp: 0, levelStartXp: 0, nextLevelXp: 100, progress: 0 });
      expect(d.xp.achievements.every((a: { earnedAt: string | null }) => a.earnedAt === null)).toBe(true);
      expect(d.xp.recentXp).toEqual([]);
      await as(admin).get(`${BASE}/019b0000-0000-7000-8000-000000000000/progress`).expect(404);
      await as(admin).get(`${BASE}/nope/progress`).expect(400);
    });
  });
});
