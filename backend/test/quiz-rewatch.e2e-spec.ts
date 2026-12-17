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
 * Phase 5 task 5.4: the whole learning cycle through the real API — heartbeats → quiz →
 * three failures lock it → only a genuine rewatch (new watch cycle, server-credited) opens the
 * next set of attempts → pass → the next lesson opens (spec §17.3–17.5, P5-5).
 * Video 95 s → 10 segments, 90 % → 9 needed. Quiz: 2 questions × 1 point, 80 % → both right.
 */
class TestClock extends Clock {
  private t = new Date('2026-12-15T10:00:00Z').getTime();
  override now(): Date {
    return new Date(this.t);
  }
  advance(seconds: number): void {
    this.t += seconds * 1000;
  }
}

const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };

describe('Quiz lock and rewatch cycle (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clock = new TestClock();
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  let lessons: string[];
  let key: Map<string, { right: string; wrong: string }>;
  const get = (path: string) => http().get('/api/v1' + path).set('Authorization', `Bearer ${token}`);
  const post = (path: string, body: object = {}) => http().post('/api/v1' + path).set('Authorization', `Bearer ${token}`).send(body);
  const beat = (lessonId: string, position: number) => post(`/lessons/${lessonId}/video/heartbeat`, { position }).expect(200);

  /** Plays the video in real time with a heartbeat every 10 s. */
  async function watchAll(lessonId: string) {
    // The test clock plays a minute of video in milliseconds of wall time; the per-student
    // heartbeat limit (10.2) counts wall time, so each simulated viewing starts with a clean slate.
    rateLimits.reset();
    let last = (await beat(lessonId, 0)).body.data;
    for (let pos = 10; pos <= 95; pos += 10) {
      clock.advance(10);
      last = (await beat(lessonId, Math.min(pos, 95))).body.data;
    }
    clock.advance(10);
    return (await beat(lessonId, 95)).body.data;
  }
  /** One attempt; `pass` answers everything right, otherwise everything wrong. */
  async function attempt(lessonId: string, pass: boolean) {
    const a = (await post(`/lessons/${lessonId}/quiz/attempts`).expect(201)).body.data;
    const answers = a.questions.map((q: { id: string }) => ({ questionId: q.id, optionIds: [pass ? key.get(q.id)!.right : key.get(q.id)!.wrong] }));
    return (await post(`/attempts/${a.id}/submit`, { answers }).expect(200)).body.data;
  }
  const quizState = async (lessonId: string) => (await get(`/lessons/${lessonId}/quiz`).expect(200)).body.data;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue(rateLimits)
      .overrideProvider(Clock)
      .useValue(clock)
      .compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    clock.advance(3600);
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    const user = await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await hasher.hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
      },
    });
    studentId = user.id;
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
          quiz: {
            create: {
              questions: {
                create: [0, 1].map((i) => ({
                  type: 'SINGLE_CHOICE' as const,
                  prompt: `Q${i}?`,
                  sortOrder: i,
                  options: { create: [{ text: 'Right', isCorrect: true, sortOrder: 0 }, { text: 'Wrong', isCorrect: false, sortOrder: 1 }] },
                })),
              },
            },
          },
        },
      });
      lessons.push(lesson.id);
    }
    const qs = await prisma.question.findMany({ include: { options: true } });
    key = new Map(qs.map((q) => [q.id, { right: q.options.find((o) => o.isCorrect)!.id, wrong: q.options.find((o) => !o.isCorrect)!.id }]));
    token = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('watch → 3 failures lock → seeking does not unlock → real rewatch opens a new set → pass opens the next lesson', async () => {
    const [first, second] = lessons;

    // 1. First watch opens the quiz.
    expect(await watchAll(first)).toMatchObject({ cycle: 1, watched: true, lessonState: 'VIDEO_WATCHED' });
    expect(await quizState(first)).toMatchObject({ attemptSet: 1, attemptsLeft: 3, canStart: true });

    // 2. Three failures lock the quiz and move to set 2 / watch cycle 2.
    for (const n of [1, 2, 3]) expect(await attempt(first, false)).toMatchObject({ attemptSet: 1, attemptNumber: n, passed: false });
    expect((await post(`/lessons/${first}/quiz/attempts`).expect(409)).body.error.code).toBe('QUIZ_LOCKED');
    expect(await quizState(first)).toMatchObject({ lessonState: 'QUIZ_LOCKED', attemptSet: 2, attemptsUsed: 0, canStart: false, blockedReason: 'QUIZ_LOCKED' });
    expect((await get(`/lessons/${first}/video/progress`).expect(200)).body.data).toMatchObject({ cycle: 2, coveredSegments: 0, watched: false, resumeAt: 0, lessonState: 'QUIZ_LOCKED' });

    // 3. Seeking to the end is not a rewatch (spec §17.5).
    await beat(first, 0);
    clock.advance(10);
    expect((await beat(first, 95)).body.data).toMatchObject({ cycle: 2, watched: false, lessonState: 'QUIZ_LOCKED' });
    expect((await post(`/lessons/${first}/quiz/attempts`).expect(409)).body.error.code).toBe('QUIZ_LOCKED');

    // 4. A genuine rewatch of cycle 2 opens 3 new attempts, numbered from 1 again.
    clock.advance(3600);
    expect(await watchAll(first)).toMatchObject({ cycle: 2, watched: true, lessonState: 'VIDEO_WATCHED' });
    expect(await quizState(first)).toMatchObject({ lessonState: 'VIDEO_WATCHED', attemptSet: 2, attemptsUsed: 0, attemptsLeft: 3, canStart: true, blockedReason: null });
    expect(await attempt(first, false)).toMatchObject({ attemptSet: 2, attemptNumber: 1, attemptsLeft: 2 });

    // 5. Pass in set 2 → lesson completed, next lesson opens, no retake.
    expect(await attempt(first, true)).toMatchObject({ attemptSet: 2, attemptNumber: 2, passed: true, lessonState: 'COMPLETED' });
    expect((await get(`/lessons/${second}`).expect(200)).body.data.state).toBe('AVAILABLE');
    expect((await post(`/lessons/${first}/quiz/attempts`).expect(409)).body.error.code).toBe('QUIZ_PASSED');

    // 6. Watching again after completion changes nothing.
    clock.advance(3600);
    expect((await beat(first, 0)).body.data.lessonState).toBe('COMPLETED');
    const p = await prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: first } } });
    expect(p).toMatchObject({ status: 'COMPLETED', currentAttemptSet: 2 });

    const rows = await prisma.quizAttempt.findMany({ orderBy: [{ attemptSet: 'asc' }, { attemptNumber: 'asc' }], select: { attemptSet: true, attemptNumber: true, passed: true } });
    expect(rows).toEqual([
      { attemptSet: 1, attemptNumber: 1, passed: false },
      { attemptSet: 1, attemptNumber: 2, passed: false },
      { attemptSet: 1, attemptNumber: 3, passed: false },
      { attemptSet: 2, attemptNumber: 1, passed: false },
      { attemptSet: 2, attemptNumber: 2, passed: true },
    ]);
    expect(await prisma.videoWatchCycle.count({ where: { studentId } })).toBe(2);
  });

  it('every set needs its own rewatch: set 3 stays locked until cycle 3 is watched', async () => {
    const [first] = lessons;
    await watchAll(first);
    for (let i = 0; i < 3; i++) await attempt(first, false);
    clock.advance(3600);
    await watchAll(first);
    for (let i = 0; i < 3; i++) await attempt(first, false);
    expect(await quizState(first)).toMatchObject({ lessonState: 'QUIZ_LOCKED', attemptSet: 3, blockedReason: 'QUIZ_LOCKED' });
    // Cycle 2's completed watch does not count for set 3.
    expect((await get(`/lessons/${first}/video/progress`).expect(200)).body.data).toMatchObject({ cycle: 3, coveredSegments: 0, watched: false });
    clock.advance(3600);
    await watchAll(first);
    expect(await attempt(first, true)).toMatchObject({ attemptSet: 3, attemptNumber: 1, passed: true, lessonState: 'COMPLETED' });
  });

  it('the dashboard counts the completed lesson only after the pass', async () => {
    const [first] = lessons;
    await watchAll(first);
    await attempt(first, false);
    expect((await get('/me/dashboard').expect(200)).body.data.stats).toMatchObject({ lessonsCompleted: 0, videosWatched: 1, quizAttempts: 1, quizzesPassed: 0, averageQuizScore: 0 });
    await attempt(first, true);
    expect((await get('/me/dashboard').expect(200)).body.data.stats).toMatchObject({ lessonsCompleted: 1, videosWatched: 1, quizAttempts: 2, quizzesPassed: 1, averageQuizScore: 50 });
  });
});
