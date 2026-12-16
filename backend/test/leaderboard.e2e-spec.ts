import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { LeaderboardService } from '../src/leaderboard/leaderboard.service';
import { Clock } from '../src/learning/clock';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 7 task 7.3: GET /leaderboard. Learning history is written directly to the DB, then
 * ranked by the real API. "Now" is Sunday 2026-12-20 12:00 Tashkent, so the week (from Monday
 * 14 Dec) has 7 days — the approved examples: Aziza 684, Bek 581 (P7-1).
 */
class TestClock extends Clock {
  t = new Date('2026-12-20T07:00:00Z').getTime();
  override now(): Date {
    return new Date(this.t);
  }
}
const day = (d: number, h = 6) => new Date(Date.UTC(2026, 11, d, h)); // 11:00 Tashkent on Dec d
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const PW = 'river-blue-42';
const PUBLIC_KEYS = ['avatarTheme', 'badges', 'isYou', 'level', 'publicDisplayName', 'rank', 'score', 'xp'];

describe('Leaderboard API (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clock = new TestClock();
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let lessons: { id: string; quizId: string; videoId: string }[];
  let other: { id: string; quizId: string; videoId: string };
  const ids: Record<string, string> = {};
  const login = async (username: string, password = PW) => (await http().post('/api/v1/auth/login').send({ username, password }).expect(200)).body.data.accessToken as string;
  const board = (token: string, query = '') => http().get(`/api/v1/leaderboard${query}`).set('Authorization', `Bearer ${token}`);

  async function student(username: string, name: string, theme = 'fox') {
    const u = await prisma.user.create({
      data: {
        username,
        passwordHash: await new PasswordHasher().hash(PW),
        role: 'STUDENT',
        studentProfile: { create: { firstName: name, lastName: 'X', publicDisplayName: name, avatarConfig: { theme } } },
      },
    });
    ids[username] = u.id;
    return u.id;
  }

  /** A lesson passed with `score` % on attempt `n` of set `set`, completed on `at`. */
  async function passed(studentId: string, l: { id: string; quizId: string; videoId: string }, at: Date, score = 100, n = 1, set = 1) {
    await prisma.lessonProgress.create({ data: { studentId, lessonId: l.id, status: 'COMPLETED', currentAttemptSet: set, videoWatchedAt: at, completedAt: at } });
    const q = await prisma.question.findFirstOrThrow({ where: { quizId: l.quizId } });
    for (let i = 1; i <= n; i++) {
      const ok = i === n;
      await prisma.quizAttempt.create({
        data: {
          studentId, lessonId: l.id, quizId: l.quizId, attemptSet: set, attemptNumber: i, passingScore: 80, attemptsPerSet: 3,
          questionOrder: [q.id], optionOrder: {}, status: 'SUBMITTED', startedAt: at, submittedAt: at,
          pointsEarned: ok ? score : 0, pointsTotal: 100, scorePercent: ok ? score : 0, passed: ok,
        },
      });
    }
  }
  /** A finished watch cycle on a given day (counts as an active day). */
  const watched = (studentId: string, videoId: string, at: Date, cycle = 1) =>
    prisma.videoWatchCycle.create({ data: { studentId, videoId, cycle, segmentCount: 10, segmentsBitmap: new Uint8Array(2), coveredSegments: 10, completedAt: at } });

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
    clock.t = new Date('2026-12-20T07:00:00Z').getTime();
    app.get(LeaderboardService).invalidate(); // boards are cached for 60 s across requests
    await resetTestDatabase(prisma);
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await new PasswordHasher().hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML', status: 'PUBLISHED', publishedAt: new Date() } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    const make = async (moduleId: string, i: number) => {
      const l = await prisma.lesson.create({
        data: {
          moduleId, title: `L${i}`, sortOrder: i, status: 'PUBLISHED',
          video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } },
          quiz: { create: { questions: { create: { type: 'TRUE_FALSE', prompt: '?', sortOrder: 0, options: { create: [{ text: 'T', isCorrect: true, sortOrder: 0 }, { text: 'F', isCorrect: false, sortOrder: 1 }] } } } } },
        },
        include: { quiz: true, video: true },
      });
      return { id: l.id, quizId: l.quiz!.id, videoId: l.video!.id };
    };
    lessons = [];
    for (let i = 0; i < 8; i++) lessons.push(await make(mod.id, i));
    const css = await prisma.course.create({ data: { slug: 'css', title: 'CSS', status: 'PUBLISHED', publishedAt: new Date() } });
    const cssMod = await prisma.module.create({ data: { courseId: css.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    other = await make(cssMod.id, 0);
    await prisma.course.create({ data: { slug: 'secret', title: 'Draft', status: 'DRAFT' } });

    // Aziza (approved example): 3 lessons (100 %, 100 % first try; 80 % on the 2nd attempt),
    // active Mon, Tue, Thu, Sat; 1 badge this week.
    const aziza = await student('aziza.k', 'Aziza K.', 'cat');
    await passed(aziza, lessons[0], day(14), 100);
    await passed(aziza, lessons[1], day(15), 100);
    await passed(aziza, lessons[2], day(17), 80, 2);
    await watched(aziza, lessons[0].videoId, day(19));
    await prisma.studentAchievement.create({ data: { studentId: aziza, code: 'FIRST_QUIZ', earnedAt: day(14) } });
    await prisma.studentProfile.update({ where: { userId: aziza }, data: { totalXp: 300 } });
    // Bek (approved example): 8 lessons, each 80 % on the 3rd attempt, active Mon and Wed.
    const bek = await student('bek.t', 'Bek T.');
    for (let i = 0; i < 8; i++) await passed(bek, lessons[i], day(i < 4 ? 14 : 16), 80, 3);
  });

  afterAll(async () => {
    await app.close();
  });

  it('ranks the approved examples: Aziza 684 above Bek 581 (week)', async () => {
    const token = await login('aziza.k');
    const d = (await board(token).expect(200)).body.data;
    expect(d).toMatchObject({ board: 'WEEK', course: null, totalRanked: 2, from: '2026-12-13T19:00:00.000Z' });
    expect(d.entries.map((e: { publicDisplayName: string; rank: number; score: number }) => [e.rank, e.publicDisplayName, e.score])).toEqual([
      [1, 'Aziza K.', 684],
      [2, 'Bek T.', 581],
    ]);
    expect(d.entries[0]).toEqual({ rank: 1, publicDisplayName: 'Aziza K.', avatarTheme: 'cat', level: 3, xp: 300, badges: 1, score: 684, isYou: true });
    expect(d.you).toMatchObject({ eligible: true, row: { rank: 1, isYou: true }, nextAbove: null });
    expect(d.you.breakdown).toEqual({
      quality: 0.893, progress: 0.6, consistency: 0.571, achievements: 0.333, lessons: 3,
      weights: { quality: 40, progress: 30, consistency: 20, achievements: 10 },
    });
    const bekView = (await board(await login('bek.t')).expect(200)).body.data;
    expect(bekView.you).toMatchObject({ eligible: true, row: { rank: 2, score: 581 }, nextAbove: { rank: 1, gap: 103 } });
  });

  it('rows carry only public fields — no ids, usernames or account data (spec §17.8)', async () => {
    const res = await board(await login('aziza.k'), '?period=ALL_TIME').expect(200);
    for (const e of res.body.data.entries) expect(Object.keys(e).sort()).toEqual(PUBLIC_KEYS);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/aziza\.k|bek\.t|passwordHash|email|phone|studentId|userId|"id"/);
    for (const id of Object.values(ids)) expect(body).not.toContain(id);
  });

  it('only active students who completed a lesson in the period are ranked; admins never', async () => {
    const cara = await student('cara.m', 'Cara M.');
    await passed(cara, lessons[0], day(7)); // last week
    await prisma.user.update({ where: { id: ids['bek.t'] }, data: { isActive: false } });
    const token = await login('cara.m');
    const week = (await board(token).expect(200)).body.data;
    expect(week.entries.map((e: { publicDisplayName: string }) => e.publicDisplayName)).toEqual(['Aziza K.']);
    expect(week.you).toEqual({ eligible: false, row: null, breakdown: null, nextAbove: null });
    const all = (await board(token, '?period=ALL_TIME').expect(200)).body.data;
    expect(all.entries.map((e: { publicDisplayName: string }) => e.publicDisplayName).sort()).toEqual(['Aziza K.', 'Cara M.']);
    const admin = await login(ADMIN.username, ADMIN.password);
    expect((await board(admin).expect(403)).body.error.code).toBe('FORBIDDEN');
  });

  it('periods follow Tashkent time: last week counts for the month and all time only', async () => {
    const dan = await student('dan.r', 'Dan R.');
    await passed(dan, lessons[0], day(7)); // Monday 7 Dec — previous week, same month
    await passed(dan, lessons[1], new Date('2026-11-30T20:00:00Z')); // 1 Dec 01:00 Tashkent
    await passed(dan, lessons[2], new Date('2026-11-30T18:00:00Z')); // 30 Nov 23:00 Tashkent
    const token = await login('dan.r');
    expect((await board(token).expect(200)).body.data.you.eligible).toBe(false);
    const month = (await board(token, '?period=MONTH').expect(200)).body.data;
    expect(month.from).toBe('2026-11-30T19:00:00.000Z');
    expect(month.you.breakdown.lessons).toBe(2); // 7 Dec and 1 Dec, not 30 Nov
    expect((await board(token, '?period=ALL_TIME').expect(200)).body.data.you.breakdown.lessons).toBe(3);
  });

  it('course boards rank only that course, without the achievements part', async () => {
    const eve = await student('eve.s', 'Eve S.');
    await passed(eve, other, day(18));
    const token = await login('eve.s');
    const css = (await board(token, '?course=css').expect(200)).body.data;
    expect(css).toMatchObject({ board: 'COURSE', course: { slug: 'css', title: 'CSS' }, from: null, totalRanked: 1 });
    expect(css.you.breakdown).toMatchObject({ achievements: null, progress: 1, weights: { quality: 45, progress: 35, consistency: 20, achievements: null } });
    const html = (await board(token, '?course=html').expect(200)).body.data;
    // Course progress is the share of the course: Bek finished all 8 lessons (P 1.0), Aziza 3 of 8.
    // Bek 0.45·0.56 + 0.35·1 + 0.2·2/28 = 616; Aziza 0.45·0.893 + 0.35·0.375 + 0.2·4/28 = 561.
    expect(html.entries.map((e: { publicDisplayName: string; score: number }) => [e.publicDisplayName, e.score])).toEqual([['Bek T.', 616], ['Aziza K.', 561]]);
    await board(token, '?course=secret').expect(404);
    await board(token, '?course=nope').expect(404);
  });

  it('validates the query', async () => {
    const token = await login('aziza.k');
    await board(token, '?period=YEAR').expect(400);
    await board(token, '?limit=0').expect(400);
    await board(token, '?limit=101').expect(400);
    await board(token, '?course=../x').expect(400);
    expect((await board(token, '?limit=1').expect(200)).body.data.entries).toHaveLength(1);
  });

  it('caches a board for 60 s, then recomputes', async () => {
    const token = await login('aziza.k');
    expect((await board(token).expect(200)).body.data.totalRanked).toBe(2);
    const fay = await student('fay.l', 'Fay L.');
    await passed(fay, lessons[0], day(19));
    expect((await board(token).expect(200)).body.data.totalRanked).toBe(2); // cached
    clock.t += 61_000;
    expect((await board(token).expect(200)).body.data.totalRanked).toBe(3);
  });

  it('settings changes apply to the next computation (weights from RankingConfig)', async () => {
    const token = await login('bek.t');
    await prisma.rankingConfig.update({ where: { id: 1 }, data: { weightQuality: 0, weightProgress: 100, weightConsistency: 0, weightAchievements: 0 } });
    try {
      clock.t += 61_000;
      const d = (await board(token).expect(200)).body.data;
      expect(d.entries[0]).toMatchObject({ publicDisplayName: 'Bek T.', score: 1000 });
    } finally {
      await prisma.rankingConfig.update({ where: { id: 1 }, data: { weightQuality: 40, weightProgress: 30, weightConsistency: 20, weightAchievements: 10 } });
    }
  });

  describe('anti-cheating (7.7): only server-checked learning moves the ranking', () => {
    it('XP totals do not change the score or the order', async () => {
      await prisma.studentProfile.update({ where: { userId: ids['bek.t'] }, data: { totalXp: 99999 } });
      const d = (await board(await login('bek.t')).expect(200)).body.data;
      expect(d.entries.map((e: { publicDisplayName: string; score: number }) => [e.publicDisplayName, e.score])).toEqual([['Aziza K.', 684], ['Bek T.', 581]]);
      expect(d.entries[1].xp).toBe(99999); // shown, but not ranked on
    });

    it('failed attempts never count; only the passing attempt of a lesson does', async () => {
      const gil = await student('gil.p', 'Gil P.');
      // Five failed attempts with high scores never reach the board on their own.
      const q = await prisma.question.findFirstOrThrow({ where: { quizId: lessons[0].quizId } });
      await prisma.lessonProgress.create({ data: { studentId: gil, lessonId: lessons[0].id, status: 'VIDEO_WATCHED', videoWatchedAt: day(15) } });
      for (let n = 1; n <= 2; n++) {
        await prisma.quizAttempt.create({
          data: {
            studentId: gil, lessonId: lessons[0].id, quizId: lessons[0].quizId, attemptSet: 1, attemptNumber: n, passingScore: 80, attemptsPerSet: 3,
            questionOrder: [q.id], optionOrder: {}, status: 'SUBMITTED', startedAt: day(15), submittedAt: day(15), pointsEarned: 79, pointsTotal: 100, scorePercent: 79, passed: false,
          },
        });
      }
      const d = (await board(await login('gil.p')).expect(200)).body.data;
      expect(d.you.eligible).toBe(false);
      expect(d.entries.map((e: { publicDisplayName: string }) => e.publicDisplayName)).not.toContain('Gil P.');
    });

    it('lessons that are no longer published stop counting', async () => {
      await prisma.lesson.update({ where: { id: lessons[2].id }, data: { status: 'ARCHIVED' } });
      const d = (await board(await login('aziza.k')).expect(200)).body.data;
      // Aziza keeps 2 perfect lessons: quality 1.0, progress 0.4; Bek loses one of his 8 (still capped at 1.0).
      expect(d.you.breakdown).toMatchObject({ quality: 1, progress: 0.4, lessons: 2 });
    });

    it('more lessons than the weekly target do not raise the score (no reward for rushing)', async () => {
      const bekBefore = (await board(await login('bek.t')).expect(200)).body.data.you.row.score;
      const hal = await student('hal.v', 'Hal V.');
      for (let i = 0; i < 5; i++) await passed(hal, lessons[i], day(14), 80, 3);
      app.get(LeaderboardService).invalidate();
      const d = (await board(await login('hal.v')).expect(200)).body.data;
      // Hal: same quality as Bek (0.56), progress capped at 1.0 with 5 lessons; Bek did 8 — no extra credit.
      expect(d.you.breakdown).toMatchObject({ progress: 1, lessons: 5 });
      expect(d.you.breakdown.quality).toBeCloseTo(0.56, 3);
      const bek = d.entries.find((e: { publicDisplayName: string }) => e.publicDisplayName === 'Bek T.');
      expect(bek.score).toBe(bekBefore);
    });

    it('nothing the student sends can change the board: the API only reads', async () => {
      const token = await login('aziza.k');
      await http().post('/api/v1/leaderboard').set('Authorization', `Bearer ${token}`).send({ score: 1000 }).expect(404);
      await http().put('/api/v1/leaderboard').set('Authorization', `Bearer ${token}`).send({ score: 1000 }).expect(404);
      await board(token, '?score=1000').expect(400); // unknown query fields are refused
    });
  });
});
