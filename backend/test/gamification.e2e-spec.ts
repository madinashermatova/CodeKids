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
 * Phase 6 task 6.4: achievements (P6-4), daily missions in Asia/Tashkent days (P6-5) and
 * GET /me/progress — through real heartbeats and quiz attempts with a test clock.
 * Course: lessons l1, l2 (50 XP each), one true/false question each; video 95 s.
 */
class TestClock extends Clock {
  private t = new Date('2026-12-15T05:00:00Z').getTime(); // 10:00 in Tashkent
  override now(): Date {
    return new Date(this.t);
  }
  advance(seconds: number): void {
    this.t += seconds * 1000;
  }
}
const DAY = 24 * 60 * 60;
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };

describe('Achievements, missions and /me/progress (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clock = new TestClock();
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  let lessons: string[];
  const get = (path: string, t = token) => http().get('/api/v1' + path).set('Authorization', `Bearer ${t}`);
  const post = (path: string, body: object = {}) => http().post('/api/v1' + path).set('Authorization', `Bearer ${token}`).send(body);
  const beat = (lessonId: string, position: number) => post(`/lessons/${lessonId}/video/heartbeat`, { position }).expect(200);
  const codes = (list: { code: string }[]) => list.map((x) => x.code);
  const totalXp = async () => (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: studentId } })).totalXp;

  /** Plays the whole video in real time; returns every heartbeat answer. */
  async function watchAll(lessonId: string) {
    const answers = [(await beat(lessonId, 0)).body.data];
    for (let pos = 10; pos <= 100; pos += 10) {
      clock.advance(10);
      answers.push((await beat(lessonId, Math.min(pos, 95))).body.data);
    }
    return answers;
  }
  async function attempt(lessonId: string, right: boolean) {
    const a = (await post(`/lessons/${lessonId}/quiz/attempts`).expect(201)).body.data;
    const q = await prisma.question.findUniqueOrThrow({ where: { id: a.questions[0].id }, include: { options: true } });
    const option = q.options.find((o) => o.isCorrect === right)!;
    return (await post(`/attempts/${a.id}/submit`, { answers: [{ questionId: q.id, optionIds: [option.id] }] }).expect(200)).body.data;
  }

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
    clock.advance(10 * DAY); // a fresh day, far from earlier tests' anchors
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    studentId = (
      await prisma.user.create({
        data: {
          username: STUDENT.username,
          passwordHash: await hasher.hash(STUDENT.password),
          role: 'STUDENT',
          studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
        },
      })
    ).id;
    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML', status: 'PUBLISHED', publishedAt: new Date() } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    lessons = [];
    for (let i = 0; i < 2; i++) {
      const l = await prisma.lesson.create({
        data: {
          moduleId: mod.id,
          title: `L${i + 1}`,
          sortOrder: i,
          status: 'PUBLISHED',
          video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } },
          quiz: {
            create: {
              questions: {
                create: { type: 'TRUE_FALSE', prompt: `Q${i}?`, sortOrder: 0, options: { create: [{ text: 'True', isCorrect: true, sortOrder: 0 }, { text: 'False', isCorrect: false, sortOrder: 1 }] } },
              },
            },
          },
        },
      });
      lessons.push(l.id);
    }
    token = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('a new student: level 1, all ten achievements locked, three open missions for today', async () => {
    const p = (await get('/me/progress').expect(200)).body.data;
    expect(p.level).toEqual({ level: 1, totalXp: 0, levelStartXp: 0, nextLevelXp: 100, progress: 0 });
    expect(p.achievements).toHaveLength(10);
    expect(p.achievements.every((a: { earnedAt: string | null }) => a.earnedAt === null)).toBe(true);
    expect(p.achievements[0]).toEqual({ code: 'FIRST_LESSON', title: 'First steps', description: 'Watch your first lesson video.', icon: 'footprints', tier: 'BRONZE', xp: 25, earnedAt: null });
    const today = new Date(clock.now().getTime() + 5 * 3600_000).toISOString().slice(0, 10);
    expect(p.missions).toEqual({
      day: today,
      items: [
        { code: 'WATCH_VIDEO', title: 'Watch a lesson video to the end', icon: 'circle-play', xp: 10, completed: false },
        { code: 'TAKE_QUIZ', title: 'Take a quiz', icon: 'list-checks', xp: 10, completed: false },
        { code: 'COMPLETE_LESSON', title: 'Complete a lesson', icon: 'circle-check-big', xp: 10, completed: false },
      ],
    });
    expect(p.recentXp).toEqual([]);
  });

  it('finishing a video completes WATCH_VIDEO and earns "First steps" — once', async () => {
    const answers = await watchAll(lessons[0]);
    const paid = answers.filter((a) => a.rewards !== null);
    expect(paid).toHaveLength(1); // only the heartbeat that finished the video
    expect(paid[0].rewards).toMatchObject({
      xpAwarded: 35,
      items: [{ source: 'MISSION', amount: 10 }, { source: 'ACHIEVEMENT', amount: 25 }],
      missions: [{ code: 'WATCH_VIDEO', title: 'Watch a lesson video to the end' }],
    });
    expect(codes(paid[0].rewards.achievements)).toEqual(['FIRST_LESSON']);
    const p = (await get('/me/progress').expect(200)).body.data;
    expect(p.missions.items.find((m: { code: string }) => m.code === 'WATCH_VIDEO').completed).toBe(true);
    expect(p.achievements.find((a: { code: string }) => a.code === 'FIRST_LESSON').earnedAt).not.toBeNull();
    expect(p.recentXp.map((x: { source: string; amount: number }) => [x.source, x.amount])).toEqual(expect.arrayContaining([['MISSION', 10], ['ACHIEVEMENT', 25]]));
    expect(await totalXp()).toBe(35);
  });

  it('a perfect first-try pass: lesson XP, both missions and three achievements in one response', async () => {
    await watchAll(lessons[0]); // 35
    const r = await attempt(lessons[0], true);
    expect(codes(r.rewards.achievements)).toEqual(['FIRST_QUIZ', 'FIRST_TRY', 'PERFECT_SCORE']);
    expect(codes(r.rewards.missions)).toEqual(['TAKE_QUIZ', 'COMPLETE_LESSON']);
    // 50 lesson + 20 first try + 2×10 missions + 25 + 50 + 50 achievements = 215
    expect(r.rewards.xpAwarded).toBe(215);
    expect(r.rewards).toMatchObject({ levelBefore: 1, level: { level: 3, totalXp: 250 } }); // 250 is exactly the level-3 threshold
    expect(await totalXp()).toBe(250);
  });

  it('a mission pays once per Tashkent day and again the next day', async () => {
    await watchAll(lessons[0]);
    expect(codes((await attempt(lessons[0], false)).rewards.missions)).toEqual(['TAKE_QUIZ']);
    expect(codes((await attempt(lessons[0], false)).rewards.missions)).toEqual([]); // same day
    clock.advance(DAY);
    expect(codes((await attempt(lessons[0], false)).rewards.missions)).toEqual(['TAKE_QUIZ']); // next day
    const rows = await prisma.studentMission.findMany({ where: { code: 'TAKE_QUIZ' } });
    expect(rows).toHaveLength(2);
  });

  it('Tashkent midnight, not UTC midnight, starts a new mission day', async () => {
    // Move to 23:50 Tashkent (18:50 UTC) of some day, then 20 minutes later.
    const now = clock.now();
    const tashkentNow = new Date(now.getTime() + 5 * 3600_000);
    const target = Date.UTC(tashkentNow.getUTCFullYear(), tashkentNow.getUTCMonth(), tashkentNow.getUTCDate(), 18, 50) + DAY * 1000;
    clock.advance((target - now.getTime()) / 1000);
    await watchAll(lessons[0]);
    expect(codes((await attempt(lessons[0], false)).rewards.missions)).toEqual(['TAKE_QUIZ']);
    clock.advance(20 * 60); // 00:10 Tashkent, still 19:10 UTC the same UTC day
    expect(codes((await attempt(lessons[0], false)).rewards.missions)).toEqual(['TAKE_QUIZ']);
  });

  it('learning on three days in a row earns "Three in a row"; a passed rewatch earns "Never give up"', async () => {
    await watchAll(lessons[0]); // day 1
    clock.advance(DAY);
    await attempt(lessons[0], false); // day 2
    await attempt(lessons[0], false);
    clock.advance(DAY);
    const third = await attempt(lessons[0], false); // day 3, locks the quiz
    expect(codes(third.rewards.achievements)).toEqual(['STREAK_3']);
    clock.advance(3600);
    await watchAll(lessons[0]); // rewatch: cycle 2
    const pass = await attempt(lessons[0], true);
    expect(codes(pass.rewards.achievements)).toEqual(['FIRST_QUIZ', 'PERFECT_SCORE', 'COMEBACK']);
    expect(pass.rewards.items.some((i: { source: string }) => i.source === 'QUIZ_FIRST_TRY')).toBe(false);
  });

  it('completing the whole course earns "Course champion"; totalXp equals the ledger sum', async () => {
    for (const l of lessons) {
      await watchAll(l);
      await attempt(l, true);
    }
    const p = (await get('/me/progress').expect(200)).body.data;
    const earned = p.achievements.filter((a: { earnedAt: string | null }) => a.earnedAt).map((a: { code: string }) => a.code);
    expect(earned).toEqual(['FIRST_LESSON', 'FIRST_QUIZ', 'FIRST_TRY', 'PERFECT_SCORE', 'COURSE_COMPLETE']);
    const sum = (await prisma.xpTransaction.aggregate({ where: { studentId }, _sum: { amount: true } }))._sum.amount;
    expect(await totalXp()).toBe(sum);
    expect(p.level.totalXp).toBe(sum);
  });

  it('progress is private: the admin gets 403; the response holds no account data', async () => {
    const admin = (await http().post('/api/v1/auth/login').send(ADMIN).expect(200)).body.data.accessToken;
    expect((await get('/me/progress', admin).expect(403)).body.error.code).toBe('FORBIDDEN');
    const body = JSON.stringify((await get('/me/progress').expect(200)).body);
    expect(body).not.toMatch(/passwordHash|username|email|studentId/);
  });
  it('/me/activity: 84 zero-filled days from XP awards, streak, private to the student', async () => {
    let a = (await get('/me/activity').expect(200)).body.data;
    expect(a.days).toHaveLength(84);
    expect(a.days.every((d: { xp: number }) => d.xp === 0)).toBe(true);
    expect(a).toMatchObject({ currentStreak: 0, longestStreak: 0 });

    // The ledger is append-only, so insert awards stamped with the test clock: two today, one yesterday.
    const now = clock.now();
    const award = (sourceId: string, amount: number, at: Date) =>
      prisma.xpTransaction.create({ data: { studentId, source: 'LESSON', sourceId, amount, createdAt: at } });
    await award('11111111-1111-7111-8111-111111111111', 20, now);
    await award('22222222-2222-7222-8222-222222222222', 15, now);
    await award('33333333-3333-7333-8333-333333333333', 5, new Date(now.getTime() - 86_400_000));

    a = (await get('/me/activity').expect(200)).body.data;
    const today = new Date(now.getTime() + 5 * 3600_000).toISOString().slice(0, 10);
    expect(a.days[83]).toEqual({ date: today, xp: 35, events: 2 });
    expect(a.days[82]).toMatchObject({ xp: 5, events: 1 });
    expect(a.days[81]).toMatchObject({ xp: 0, events: 0 });
    expect(a).toMatchObject({ currentStreak: 2, longestStreak: 2 });

    const admin = (await http().post('/api/v1/auth/login').send(ADMIN).expect(200)).body.data.accessToken;
    expect((await get('/me/activity', admin).expect(403)).body.error.code).toBe('FORBIDDEN');
    await http().get('/api/v1/me/activity').expect(401);
    expect(JSON.stringify(a)).not.toMatch(/passwordHash|username|email|studentId/);
  });
});
