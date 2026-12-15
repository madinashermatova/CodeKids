import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 5 task 5.3: student quiz API (P5-2…P5-8). Watching is set up directly in the DB here;
 * the real heartbeat → quiz → rewatch cycle is covered in task 5.4/5.8.
 * Quiz: 5 questions × 1 point, 80 % to pass → 4 of 5 passes, 3 of 5 fails.
 */
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const OTHER = { username: 'bek.t', password: 'green-lake-77' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };

interface Q {
  id: string;
  options: { id: string; isCorrect: boolean }[];
  type: string;
}

describe('Quiz API (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  let lessons: string[];
  let questions: Q[];
  const login = async (who: typeof STUDENT) => (await http().post('/api/v1/auth/login').send(who).expect(200)).body.data.accessToken as string;
  const get = (path: string, t = token) => http().get('/api/v1' + path).set('Authorization', `Bearer ${t}`);
  const post = (path: string, body: object = {}, t = token) => http().post('/api/v1' + path).set('Authorization', `Bearer ${t}`).send(body);

  /** Answers with `right` correct answers (rest wrong), in the attempt's own question order. */
  const answersFor = (attempt: { questions: { id: string }[] }, right: number) =>
    attempt.questions.map((shown, i) => {
      const q = questions.find((x) => x.id === shown.id)!;
      const correct = q.options.filter((o) => o.isCorrect).map((o) => o.id);
      const wrong = [q.options.find((o) => !o.isCorrect)!.id];
      return { questionId: q.id, optionIds: i < right ? correct : wrong };
    });
  const watched = (lessonId: string, sid = studentId) =>
    prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId: sid, lessonId } },
      create: { studentId: sid, lessonId, status: 'VIDEO_WATCHED', videoWatchedAt: new Date() },
      update: { status: 'VIDEO_WATCHED', videoWatchedAt: new Date() },
    });
  /** Starts an attempt and submits it with `right` correct answers. */
  const attemptWith = async (right: number, lessonId = lessons[0]) => {
    const started = await post(`/lessons/${lessonId}/quiz/attempts`).expect(201);
    return post(`/attempts/${started.body.data.id}/submit`, { answers: answersFor(started.body.data, right) }).expect(200);
  };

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
    for (const [who, first] of [[STUDENT, 'Aziza'], [OTHER, 'Bek']] as const) {
      await prisma.user.create({
        data: {
          username: who.username,
          passwordHash: await hasher.hash(who.password),
          role: 'STUDENT',
          studentProfile: { create: { firstName: first, lastName: 'X', publicDisplayName: `${first} X.` } },
        },
      });
    }
    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML', status: 'PUBLISHED', publishedAt: new Date() } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    lessons = [];
    for (let l = 0; l < 2; l++) {
      const lesson = await prisma.lesson.create({
        data: {
          moduleId: mod.id,
          title: `Lesson ${l + 1}`,
          sortOrder: l,
          status: 'PUBLISHED',
          video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } },
          quiz: { create: {} },
        },
        include: { quiz: true },
      });
      lessons.push(lesson.id);
      for (let i = 0; i < 5; i++) {
        const multiple = i === 4;
        await prisma.question.create({
          data: {
            quizId: lesson.quiz!.id,
            type: multiple ? 'MULTIPLE_CHOICE' : 'SINGLE_CHOICE',
            prompt: `Question ${i + 1}?`,
            explanation: `Because ${i + 1}.`,
            sortOrder: i,
            options: {
              create: [
                { text: 'A', isCorrect: true, sortOrder: 0 },
                { text: 'B', isCorrect: multiple, sortOrder: 1 },
                { text: 'C', isCorrect: false, sortOrder: 2 },
              ],
            },
          },
        });
      }
    }
    questions = await prisma.question.findMany({ where: { quiz: { lessonId: lessons[0] } }, select: { id: true, type: true, options: { select: { id: true, isCorrect: true } } } });
    token = await login(STUDENT);
    studentId = (await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } })).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('no attempt before the video is watched; state explains why and writes nothing', async () => {
    const state = (await get(`/lessons/${lessons[0]}/quiz`).expect(200)).body.data;
    expect(state).toMatchObject({ questionCount: 5, passingScore: 80, attemptsPerSet: 3, attemptSet: 1, attemptsUsed: 0, attemptsLeft: 3, canStart: false, blockedReason: 'VIDEO_NOT_WATCHED', openAttemptId: null, lastAttempt: null });
    expect((await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(409)).body.error.code).toBe('VIDEO_NOT_WATCHED');
    await prisma.lessonProgress.create({ data: { studentId, lessonId: lessons[0] } });
    expect((await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(409)).body.error.code).toBe('VIDEO_NOT_WATCHED');
    expect(await prisma.quizAttempt.count()).toBe(0);
    // A locked lesson's quiz is out of reach.
    expect((await get(`/lessons/${lessons[1]}/quiz`).expect(403)).body.error.code).toBe('LESSON_LOCKED');
    expect((await post(`/lessons/${lessons[1]}/quiz/attempts`).expect(403)).body.error.code).toBe('LESSON_LOCKED');
  });

  it('starts an attempt without the answer key; reopening resumes the same attempt', async () => {
    await watched(lessons[0]);
    const first = await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(201);
    expect(first.body.meta).toEqual({ resumed: false });
    const a = first.body.data;
    expect(a).toMatchObject({ status: 'OPEN', attemptSet: 1, attemptNumber: 1, attemptsPerSet: 3, passingScore: 80 });
    expect(a.questions).toHaveLength(5);
    expect(a.questions[4]).toMatchObject({ type: 'MULTIPLE_CHOICE', multiple: true });
    expect(JSON.stringify(first.body)).not.toMatch(/isCorrect|"correct"|explanation|Because/);

    const again = await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(200);
    expect(again.body.meta).toEqual({ resumed: true });
    expect(again.body.data.id).toBe(a.id);
    expect((await get(`/attempts/${a.id}`).expect(200)).body.data.questions).toEqual(a.questions);
    expect(await prisma.quizAttempt.count()).toBe(1);
    expect((await get(`/lessons/${lessons[0]}/quiz`).expect(200)).body.data).toMatchObject({ attemptsUsed: 1, attemptsLeft: 2, canStart: false, blockedReason: null, openAttemptId: a.id });
  });

  it('parallel starts create exactly one attempt', async () => {
    await watched(lessons[0]);
    const results = await Promise.all(Array.from({ length: 5 }, () => post(`/lessons/${lessons[0]}/quiz/attempts`)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(results.map((r) => r.body.data.id)).size).toBe(1);
    expect(await prisma.quizAttempt.count()).toBe(1);
  });

  it('a failed attempt shows the score and wrong questions, but not the key or explanations', async () => {
    await watched(lessons[0]);
    const res = (await attemptWith(3)).body.data;
    expect(res).toMatchObject({ status: 'SUBMITTED', pointsEarned: 3, pointsTotal: 5, scorePercent: 60, passed: false, lessonState: 'VIDEO_WATCHED', attemptsLeft: 2 });
    expect(res.questions.map((q: { answeredCorrectly: boolean }) => q.answeredCorrectly)).toEqual([true, true, true, false, false]);
    expect(JSON.stringify(res)).not.toMatch(/isCorrect|"correct"|explanation|Because/);
    const row = await prisma.quizAttempt.findFirstOrThrow();
    expect(row).toMatchObject({ status: 'SUBMITTED', passed: false, pointsEarned: 3 });
    expect(await prisma.quizAnswer.count()).toBe(5);
  });

  it('a failed attempt can never count as passed: the next lesson stays locked (spec §17.4)', async () => {
    await watched(lessons[0]);
    await attemptWith(3);
    const p = await prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: lessons[0] } } });
    expect(p).toMatchObject({ status: 'VIDEO_WATCHED', completedAt: null });
    await get(`/lessons/${lessons[1]}`).expect(403);
  });

  it('passing completes the lesson, opens the next, reveals the key; no retake (P5-6)', async () => {
    await watched(lessons[0]);
    const res = (await attemptWith(4)).body.data;
    expect(res).toMatchObject({ passed: true, scorePercent: 80, lessonState: 'COMPLETED', attemptsLeft: 0 });
    expect(res.questions[0].explanation).toMatch(/^Because/);
    expect(res.questions[0].options.filter((o: { correct: boolean }) => o.correct)).toHaveLength(1);
    const p = await prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: lessons[0] } } });
    expect(p.status).toBe('COMPLETED');
    expect(p.completedAt).not.toBeNull();
    expect((await get(`/lessons/${lessons[1]}`).expect(200)).body.data.state).toBe('AVAILABLE');
    expect((await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(409)).body.error.code).toBe('QUIZ_PASSED');
    const state = (await get(`/lessons/${lessons[0]}/quiz`).expect(200)).body.data;
    expect(state).toMatchObject({ canStart: false, blockedReason: 'QUIZ_PASSED', passedAttemptId: res.id, lastAttempt: { id: res.id, passed: true, scorePercent: 80 } });
    expect((await get(`/attempts/${res.id}`).expect(200)).body.data.passed).toBe(true);
  });

  it('three failures lock the quiz; a 4th attempt is impossible (spec §17.3, P5-5)', async () => {
    await watched(lessons[0]);
    await attemptWith(0);
    await attemptWith(2);
    const third = (await attemptWith(3)).body.data;
    expect(third).toMatchObject({ attemptNumber: 3, passed: false, lessonState: 'QUIZ_LOCKED', attemptsLeft: 0 });
    expect((await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(409)).body.error.code).toBe('QUIZ_LOCKED');
    const p = await prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: lessons[0] } } });
    expect(p).toMatchObject({ status: 'QUIZ_LOCKED', currentAttemptSet: 2 });
    expect(await prisma.quizAttempt.count()).toBe(3);
    expect((await get(`/lessons/${lessons[0]}/quiz`).expect(200)).body.data).toMatchObject({ attemptSet: 2, attemptsUsed: 0, canStart: false, blockedReason: 'QUIZ_LOCKED' });
  });

  it('double submit and parallel submits grade once', async () => {
    await watched(lessons[0]);
    const a = (await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(201)).body.data;
    const body = { answers: answersFor(a, 5) };
    const results = await Promise.all(Array.from({ length: 4 }, () => post(`/attempts/${a.id}/submit`, body)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'ATTEMPT_SUBMITTED')).toBe(true);
    expect(await prisma.quizAnswer.count()).toBe(5);
  });

  it('refuses incomplete, duplicated or forged answers without using up the attempt', async () => {
    await watched(lessons[0]);
    const a = (await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(201)).body.data;
    const full = answersFor(a, 5);
    const missing = await post(`/attempts/${a.id}/submit`, { answers: full.slice(0, 4) }).expect(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');
    await post(`/attempts/${a.id}/submit`, { answers: [...full, full[0]] }).expect(400);
    // An option of another question, and two options on a single-choice question.
    const forged = full.map((x, i) => (i === 0 ? { ...x, optionIds: full[1].optionIds } : i === 1 ? { ...x, optionIds: questions.find((q) => q.id === x.questionId)!.options.map((o) => o.id) } : x));
    expect((await post(`/attempts/${a.id}/submit`, { answers: forged }).expect(400)).body.error.details.map((d: { issue: string }) => d.issue)).toEqual(
      expect.arrayContaining(['contains an option of another question', 'choose exactly one option']),
    );
    await post(`/attempts/${a.id}/submit`, { answers: [{ questionId: 'nope', optionIds: [] }] }).expect(400);
    expect((await prisma.quizAttempt.findFirstOrThrow()).status).toBe('OPEN');
    // The client cannot send a score: unknown fields are rejected.
    await post(`/attempts/${a.id}/submit`, { answers: full, passed: true, scorePercent: 100 }).expect(400);
    expect((await post(`/attempts/${a.id}/submit`, { answers: full }).expect(200)).body.data.passed).toBe(true);
  });

  it("another student's attempt is invisible and cannot be submitted (404)", async () => {
    await watched(lessons[0]);
    const a = (await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(201)).body.data;
    const other = await login(OTHER);
    await get(`/attempts/${a.id}`, other).expect(404);
    await post(`/attempts/${a.id}/submit`, { answers: answersFor(a, 5) }, other).expect(404);
    await get(`/attempts/${randomUUID()}`).expect(404);
    expect((await prisma.quizAttempt.findFirstOrThrow()).status).toBe('OPEN');
    // Bek's own quiz state is untouched.
    expect((await get(`/lessons/${lessons[0]}/quiz`, other).expect(200)).body.data).toMatchObject({ attemptsUsed: 0, openAttemptId: null, blockedReason: 'VIDEO_NOT_WATCHED' });
  });

  it('settings are taken at start; lowering attempts per set locks an exhausted set', async () => {
    await watched(lessons[0]);
    const a = (await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(201)).body.data;
    await prisma.quiz.update({ where: { lessonId: lessons[0] }, data: { passingScore: 100 } });
    // 4/5 still passes: the attempt keeps the 80 % it started with.
    expect((await post(`/attempts/${a.id}/submit`, { answers: answersFor(a, 4) }).expect(200)).body.data.passed).toBe(true);

    await watched(lessons[1]);
    await prisma.quiz.update({ where: { lessonId: lessons[1] }, data: { passingScore: 80 } });
    questions = await prisma.question.findMany({ where: { quiz: { lessonId: lessons[1] } }, select: { id: true, type: true, options: { select: { id: true, isCorrect: true } } } });
    await attemptWith(0, lessons[1]);
    await attemptWith(0, lessons[1]);
    await prisma.quiz.update({ where: { lessonId: lessons[1] }, data: { attemptsPerSet: 2 } });
    expect((await get(`/lessons/${lessons[1]}/quiz`).expect(200)).body.data).toMatchObject({ canStart: false, blockedReason: 'QUIZ_LOCKED' });
    expect((await post(`/lessons/${lessons[1]}/quiz/attempts`).expect(409)).body.error.code).toBe('QUIZ_LOCKED');
    expect(await prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: lessons[1] } } })).toMatchObject({ status: 'QUIZ_LOCKED', currentAttemptSet: 2 });
  });

  it('shuffled quizzes keep their order when resumed; unpublished lessons hide attempts (404)', async () => {
    await prisma.quiz.update({ where: { lessonId: lessons[0] }, data: { shuffleQuestions: true } });
    await watched(lessons[0]);
    const a = (await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(201)).body.data;
    expect([...a.questions.map((q: { id: string }) => q.id)].sort()).toEqual(questions.map((q) => q.id).sort());
    expect((await post(`/lessons/${lessons[0]}/quiz/attempts`).expect(200)).body.data.questions).toEqual(a.questions);
    await prisma.lesson.update({ where: { id: lessons[0] }, data: { status: 'DRAFT' } });
    await get(`/attempts/${a.id}`).expect(404);
    await post(`/attempts/${a.id}/submit`, { answers: answersFor(a, 5) }).expect(404);
    await get(`/lessons/${lessons[0]}/quiz`).expect(404);
  });

  it('the admin cannot use the student quiz API', async () => {
    const admin = await login(ADMIN);
    expect((await get(`/lessons/${lessons[0]}/quiz`, admin).expect(403)).body.error.code).toBe('FORBIDDEN');
    await post(`/lessons/${lessons[0]}/quiz/attempts`, {}, admin).expect(403);
    await get(`/attempts/${randomUUID()}`, admin).expect(403);
  });
});
