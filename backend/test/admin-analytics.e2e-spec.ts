import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { Clock } from '../src/learning/clock';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 9 task 9.2: GET /admin/analytics. History is written straight to the DB, then read
 * through the real API with a fixed clock (Thursday 2026-12-17, 15:00 Tashkent).
 */
class TestClock extends Clock {
  t = new Date('2026-12-17T10:00:00Z').getTime();
  override now(): Date {
    return new Date(this.t);
  }
}
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const PW = 'river-blue-42';
const URL = '/api/v1/admin/analytics';
const at = (iso: string) => new Date(iso);

describe('Admin analytics (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clock = new TestClock();
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const login = async (username: string, password = PW) => (await http().post('/api/v1/auth/login').send({ username, password }).expect(200)).body.data.accessToken as string;
  let admin: string;

  async function user(username: string, name: string, extra: { createdAt?: Date; lastLoginAt?: Date; isActive?: boolean } = {}) {
    return prisma.user.create({
      data: { username, passwordHash: await new PasswordHasher().hash(PW), role: 'STUDENT', createdAt: extra.createdAt ?? at('2026-11-01T00:00:00Z'), lastLoginAt: extra.lastLoginAt, isActive: extra.isActive ?? true, studentProfile: { create: { firstName: name, lastName: 'X', publicDisplayName: name } } },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ThrottlerStorage).useValue(rateLimits).overrideProvider(Clock).useValue(clock).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
    await resetTestDatabase(prisma);
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await new PasswordHasher().hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    rateLimits.reset();
    admin = await login(ADMIN.username, ADMIN.password);
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects anonymous callers and students', async () => {
    await http().get(URL).expect(401);
    await user('aziza.k', 'Aziza K.');
    rateLimits.reset();
    await http().get(URL).set('Authorization', `Bearer ${await login('aziza.k')}`).expect(403);
  });

  it('is empty but well-formed without any learning data', async () => {
    const d = (await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data;
    expect(d.windowDays).toBe(30);
    expect(d.activity).toHaveLength(30);
    expect(d.activity[29]).toEqual({ day: '2026-12-17', activeStudents: 0, lessonsCompleted: 0, quizAttempts: 0 });
    expect(d.activity[0].day).toBe('2026-11-18');
    expect(d.courses).toEqual([]);
    expect(d.hardQuestions).toEqual([]);
    expect(d.games.studentsPlaying).toBe(0);
    expect(d.games.levels).toHaveLength(12);
    expect(d.games.levels[0]).toEqual({ code: 'maze-01', number: 1, title: 'First steps', solved: 0, averageStars: null });
  });

  it('computes activity, courses, hard questions, games and inactive students exactly', async () => {
    clock.t = new Date('2026-12-17T10:00:00Z').getTime() + 5 * 60_000; // past the 60 s cache
    const a = await prisma.user.findUniqueOrThrow({ where: { username: 'aziza.k' } });
    const b = await user('bobur.t', 'Bobur T.');
    const c = await user('dilya.s', 'Dilya S.'); // old, never active
    await user('eldor.m', 'Eldor M.', { lastLoginAt: at('2026-11-20T00:00:00Z') }); // old, last seen long ago
    await user('farida.n', 'Farida N.', { createdAt: at('2026-12-16T00:00:00Z') }); // new account
    await user('gulnora.q', 'Gulnora Q.', { isActive: false }); // deactivated: not listed
    const d = await user('dilnoza.r', 'Dilnoza R.', { createdAt: at('2026-12-16T00:00:00Z') });
    await prisma.user.update({ where: { id: a.id }, data: { createdAt: at('2026-11-01T00:00:00Z') } });
    void c;

    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML', status: 'PUBLISHED', publishedAt: at('2026-11-01T00:00:00Z') } });
    await prisma.course.create({ data: { slug: 'draft', title: 'Draft course' } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'Tags', sortOrder: 0, status: 'PUBLISHED' } });
    const l1 = await prisma.lesson.create({ data: { moduleId: mod.id, title: 'Headings', sortOrder: 0, status: 'PUBLISHED' } });
    const l2 = await prisma.lesson.create({ data: { moduleId: mod.id, title: 'Links', sortOrder: 1, status: 'PUBLISHED' } });
    const video = await prisma.video.create({ data: { lessonId: l1.id, provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 120 } });
    const quiz = await prisma.quiz.create({ data: { lessonId: l1.id } });
    const q1 = await prisma.question.create({ data: { quizId: quiz.id, type: 'TRUE_FALSE', prompt: 'Is h1 a heading?', sortOrder: 0 } });
    const q2 = await prisma.question.create({ data: { quizId: quiz.id, type: 'TRUE_FALSE', prompt: 'Is p a link?', sortOrder: 1 } });

    await prisma.lessonProgress.create({ data: { studentId: a.id, lessonId: l1.id, status: 'COMPLETED', videoWatchedAt: at('2026-12-16T08:00:00Z'), completedAt: at('2026-12-16T10:00:00Z'), updatedAt: at('2026-12-16T10:00:00Z') } });
    await prisma.lessonProgress.create({ data: { studentId: a.id, lessonId: l2.id, updatedAt: at('2026-12-16T10:00:00Z') } });
    await prisma.lessonProgress.create({ data: { studentId: b.id, lessonId: l1.id, status: 'QUIZ_LOCKED', currentAttemptSet: 2, videoWatchedAt: at('2026-12-17T02:30:00Z'), updatedAt: at('2026-12-17T03:00:00Z') } });

    let n = 0;
    async function attempt(studentId: string, number: number, submittedAt: Date, score: number, answers: [boolean, boolean]) {
      const att = await prisma.quizAttempt.create({
        data: {
          studentId, lessonId: l1.id, quizId: quiz.id, attemptSet: 1, attemptNumber: number, status: 'SUBMITTED', passingScore: 80, attemptsPerSet: 3,
          questionOrder: [q1.id, q2.id], optionOrder: {}, pointsEarned: score / 50, pointsTotal: 2, scorePercent: score, passed: score >= 80, startedAt: new Date(submittedAt.getTime() - 60_000), submittedAt,
        },
      });
      for (const [i, q] of [q1, q2].entries()) {
        await prisma.quizAnswer.create({ data: { attemptId: att.id, questionId: q.id, selectedOptionIds: [randomUUID()], isCorrect: answers[i], pointsAwarded: answers[i] ? 1 : 0 } });
      }
      n++;
    }
    await attempt(a.id, 1, at('2026-12-16T09:00:00Z'), 50, [true, false]);
    await attempt(a.id, 2, at('2026-12-16T09:30:00Z'), 100, [true, true]);
    await attempt(b.id, 1, at('2026-12-17T03:00:00Z'), 50, [false, true]);
    await attempt(b.id, 2, at('2026-12-17T03:30:00Z'), 50, [false, true]);
    expect(n).toBe(4);
    // An open attempt is not a result.
    await prisma.quizAttempt.create({ data: { studentId: b.id, lessonId: l1.id, quizId: quiz.id, attemptSet: 2, attemptNumber: 1, startedAt: at('2026-12-17T04:00:00Z'), passingScore: 80, attemptsPerSet: 3, questionOrder: [q1.id], optionOrder: {} } });
    // A video finished by a brand-new student makes them active that day.
    await prisma.videoWatchCycle.create({ data: { studentId: d.id, videoId: video.id, cycle: 1, segmentCount: 12, segmentsBitmap: Buffer.alloc(2), completedAt: at('2026-12-17T02:00:00Z') } });
    await prisma.gameLevelProgress.createMany({
      data: [
        { studentId: a.id, levelCode: 'maze-01', completedAt: at('2026-12-16T11:00:00Z'), bestBlocks: 3, stars: 3 },
        { studentId: a.id, levelCode: 'maze-02', completedAt: at('2026-12-16T11:10:00Z'), bestBlocks: 8, stars: 2 },
        { studentId: b.id, levelCode: 'maze-01', completedAt: at('2026-12-17T04:00:00Z'), bestBlocks: 5, stars: 1 },
      ],
    });

    const body = (await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data;

    expect(body.activity.slice(-2)).toEqual([
      { day: '2026-12-16', activeStudents: 1, lessonsCompleted: 1, quizAttempts: 2 },
      { day: '2026-12-17', activeStudents: 2, lessonsCompleted: 0, quizAttempts: 2 }, // Bobur + Dilnoza (video)
    ]);
    expect(body.activity.slice(0, 28).every((p: { activeStudents: number }) => p.activeStudents === 0)).toBe(true);

    expect(body.courses).toHaveLength(1); // the draft course is not listed
    const stats = body.courses[0];
    expect(stats).toMatchObject({ slug: 'html', students: { started: 2, completed: 0 } });
    expect(stats.lessons).toEqual([
      { id: l1.id, title: 'Headings', started: 2, completed: 1, quizAttempts: 4, averageScore: 62.5, lockedNow: 1 },
      { id: l2.id, title: 'Links', started: 1, completed: 0, quizAttempts: 0, averageScore: null, lockedNow: 0 },
    ]);

    expect(body.hardQuestions).toEqual([
      { questionId: q1.id, lessonTitle: 'Headings', prompt: 'Is h1 a heading?', answers: 4, wrongPercent: 50 },
      { questionId: q2.id, lessonTitle: 'Headings', prompt: 'Is p a link?', answers: 4, wrongPercent: 25 },
    ]);

    expect(body.games.studentsPlaying).toBe(2);
    expect(body.games.levels.slice(0, 3)).toEqual([
      { code: 'maze-01', number: 1, title: 'First steps', solved: 2, averageStars: 2 },
      { code: 'maze-02', number: 2, title: 'Round the corner', solved: 1, averageStars: 2 },
      { code: 'maze-03', number: 3, title: 'Left, right, left', solved: 0, averageStars: null },
    ]);

    // Dilya never did anything, Eldor was last seen on 20 Nov; the new account, the active
    // students and the deactivated one are not listed.
    expect(body.inactive).toEqual({
      thresholdDays: 14,
      total: 2,
      students: [
        { id: expect.any(String), publicDisplayName: 'Dilya S.', lastActivityAt: null },
        { id: expect.any(String), publicDisplayName: 'Eldor M.', lastActivityAt: '2026-11-20T00:00:00.000Z' },
      ],
    });

    // Students appear by public display name only — no usernames, hashes or other private fields.
    const json = JSON.stringify(body);
    for (const secret of ['aziza.k', 'bobur.t', 'passwordHash', 'birthYear', 'firstName']) expect(json).not.toContain(secret);
  });

  it('caches for a minute and recomputes afterwards', async () => {
    const first = (await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data.generatedAt;
    clock.t += 30_000;
    expect((await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data.generatedAt).toBe(first);
    clock.t += 61_000;
    expect((await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data.generatedAt).not.toBe(first);
  });
});
