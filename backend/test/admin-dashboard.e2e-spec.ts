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
const URL = '/api/v1/admin/dashboard';

describe('Admin — dashboard (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const token = async (c: typeof ADMIN) => (await http().post('/api/v1/auth/login').send(c).expect(200)).body.data.accessToken as string;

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
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await hasher.hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('401 anonymous, 403 student', async () => {
    await http().get(URL).expect(401);
    await http().get(URL).set('Authorization', `Bearer ${await token(STUDENT)}`).expect(403);
  });

  it('returns real counts that follow the data', async () => {
    const admin = await token(ADMIN);
    const get = async () => (await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data;

    const empty = await get();
    expect(empty.students).toEqual({ total: 1, active: 1, inactive: 0, signedInLast7Days: 0, createdLast30Days: 1 });
    expect(empty.content).toEqual({
      courses: { draft: 0, published: 0, archived: 0 }, modules: 0, lessons: { total: 0, published: 0 },
      lessonsWithVideo: 0, lessonsWithQuiz: 0, questions: 0,
    });
    expect(empty.learning).toEqual({ lessonsCompleted: 0, quizAttempts: 0, quizAttemptsPassed: 0, averageQuizScore: null, quizzesLocked: 0, xpAwarded: 0, achievementsEarned: 0 });

    // A student signs in, another is created and deactivated, some content exists.
    await token(STUDENT);
    const created = await http().post('/api/v1/admin/students').set('Authorization', `Bearer ${admin}`)
      .send({ username: 'bobur.t', firstName: 'Bobur', lastName: 'T' }).expect(201);
    await http().post(`/api/v1/admin/students/${created.body.data.student.id}/deactivate`).set('Authorization', `Bearer ${admin}`).expect(200);
    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML' } });
    await prisma.course.create({ data: { slug: 'css', title: 'CSS', status: 'PUBLISHED', publishedAt: new Date() } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'Tags', sortOrder: 0 } });
    const lesson = await prisma.lesson.create({ data: { moduleId: mod.id, title: 'Headings', sortOrder: 0, status: 'PUBLISHED' } });
    await prisma.lesson.create({ data: { moduleId: mod.id, title: 'Links', sortOrder: 1 } });
    await prisma.video.create({ data: { lessonId: lesson.id, provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 120 } });
    const quiz = await prisma.quiz.create({ data: { lessonId: lesson.id } });
    await prisma.question.create({ data: { quizId: quiz.id, type: 'TRUE_FALSE', prompt: 'h1 is a heading?', sortOrder: 0 } });

    const d = await get();
    expect(d.students).toEqual({ total: 2, active: 1, inactive: 1, signedInLast7Days: 1, createdLast30Days: 2 });
    expect(d.content).toEqual({
      courses: { draft: 1, published: 1, archived: 0 }, modules: 1, lessons: { total: 2, published: 1 },
      lessonsWithVideo: 1, lessonsWithQuiz: 1, questions: 1,
    });

    // Quiz results: one student failed twice and is locked out; open attempts do not count.
    const kid = await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } });
    const q = await prisma.question.findFirstOrThrow();
    await prisma.lessonProgress.create({ data: { studentId: kid.id, lessonId: lesson.id, status: 'QUIZ_LOCKED', currentAttemptSet: 2, videoWatchedAt: new Date() } });
    const attempt = { studentId: kid.id, lessonId: lesson.id, quizId: quiz.id, attemptSet: 1, passingScore: 80, attemptsPerSet: 3, questionOrder: [q.id], optionOrder: {} };
    const done = (earned: number) => ({ status: 'SUBMITTED' as const, submittedAt: new Date(Date.now() + 1000), pointsTotal: 3, pointsEarned: earned, scorePercent: Math.floor((earned * 100) / 3), passed: false });
    await prisma.quizAttempt.create({ data: { ...attempt, attemptNumber: 1, ...done(1) } });
    await prisma.quizAttempt.create({ data: { ...attempt, attemptNumber: 2, ...done(2) } });
    await prisma.quizAttempt.create({ data: { ...attempt, attemptSet: 2, attemptNumber: 1 } });
    expect((await get()).learning).toEqual({ lessonsCompleted: 0, quizAttempts: 2, quizAttemptsPassed: 0, averageQuizScore: 49.5, quizzesLocked: 1, xpAwarded: 0, achievementsEarned: 0 });
    // XP totals follow the ledger (Phase 6).
    await prisma.xpTransaction.createMany({ data: [{ studentId: kid.id, source: 'MISSION', sourceId: '2026-12-16:TAKE_QUIZ', amount: 10 }, { studentId: kid.id, source: 'ACHIEVEMENT', sourceId: 'FIRST_LESSON', amount: 25 }] });
    await prisma.studentAchievement.create({ data: { studentId: kid.id, code: 'FIRST_LESSON' } });
    expect((await get()).learning).toMatchObject({ xpAwarded: 35, achievementsEarned: 1 });
  });

  it('recent activity names students by public display name only, newest first', async () => {
    const admin = await token(ADMIN);
    await token(STUDENT);
    await http().post('/api/v1/auth/login').send({ ...STUDENT, password: 'wrong-password' }).expect(401);
    const d = (await http().get(URL).set('Authorization', `Bearer ${admin}`).expect(200)).body.data;
    expect(d.recentActivity.map((a: { action: string }) => a.action)).toEqual(['LOGIN_SUCCEEDED', 'LOGIN_SUCCEEDED']);
    expect(d.recentActivity[0].student).toEqual({ id: expect.any(String), publicDisplayName: 'Aziza K.' });
    expect(d.recentActivity[1].student).toBeNull(); // the admin's own login
    const text = JSON.stringify(d);
    expect(text).not.toMatch(/LOGIN_FAILED|ip|metadata|username|firstName|lastName/);
  });
});
