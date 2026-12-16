import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';
import { GamificationService } from '../src/gamification/gamification.service';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 6 task 6.5: one-off backfill (P6-6). Learning done before Phase 6 is set up directly
 * in the DB (no XP rows), then backfilled: dry run writes nothing, apply pays once, a second
 * apply pays nothing. Past days' missions are never paid.
 * Course: module M with l1 (50 XP, passed first try, 100 %) and l2 (40 XP, passed after a
 * rewatch, 100 %); plus l3 in another course, only watched.
 */
describe('XP backfill (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let xp: GamificationService;
  let studentId: string;
  let ids: { l1: string; l2: string; l3: string; module: string; course: string };
  const bySourceThenId = (a: { source: string; sourceId: string }, b: { source: string; sourceId: string }) => a.source.localeCompare(b.source) || a.sourceId.localeCompare(b.sourceId);
  const ledger = async () => (await prisma.xpTransaction.findMany({ where: { studentId }, select: { source: true, sourceId: true, amount: true } })).sort(bySourceThenId);
  const totalXp = async () => (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: studentId } })).totalXp;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
    xp = app.get(GamificationService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    studentId = (
      await prisma.user.create({
        data: {
          username: 'old.kid',
          passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo',
          role: 'STUDENT',
          studentProfile: { create: { firstName: 'Old', lastName: 'Kid', publicDisplayName: 'Old K.' } },
        },
      })
    ).id;
    const lesson = async (moduleId: string, title: string, sortOrder: number, xpReward: number) =>
      prisma.lesson.create({
        data: {
          moduleId,
          title,
          sortOrder,
          xpReward,
          status: 'PUBLISHED',
          video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } },
          quiz: { create: { questions: { create: { type: 'TRUE_FALSE', prompt: '?', sortOrder: 0, options: { create: [{ text: 'True', isCorrect: true, sortOrder: 0 }, { text: 'False', isCorrect: false, sortOrder: 1 }] } } } } },
        },
        include: { quiz: { include: { questions: true } }, video: true },
      });
    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML', status: 'PUBLISHED', publishedAt: new Date() } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    const other = await prisma.course.create({ data: { slug: 'css', title: 'CSS', status: 'PUBLISHED', publishedAt: new Date() } });
    const otherMod = await prisma.module.create({ data: { courseId: other.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    const l1 = await lesson(mod.id, 'l1', 0, 50);
    const l2 = await lesson(mod.id, 'l2', 1, 40);
    const l3 = await lesson(otherMod.id, 'l3', 0, 30);
    ids = { l1: l1.id, l2: l2.id, l3: l3.id, module: mod.id, course: course.id };

    // Pre-Phase-6 history, two weeks ago.
    const at = (day: number) => new Date(Date.UTC(2026, 11, day, 6));
    const done = async (l: typeof l1, sets: number, day: number) => {
      await prisma.lessonProgress.create({
        data: { studentId, lessonId: l.id, status: 'COMPLETED', currentAttemptSet: sets, videoWatchedAt: at(day), completedAt: at(day) },
      });
      const q = l.quiz!.questions[0];
      for (let set = 1; set <= sets; set++) {
        await prisma.videoWatchCycle.create({ data: { studentId, videoId: l.video!.id, cycle: set, segmentCount: 10, segmentsBitmap: new Uint8Array(2), coveredSegments: 10, completedAt: at(day) } });
        const passed = set === sets;
        await prisma.quizAttempt.create({
          data: {
            studentId, lessonId: l.id, quizId: l.quiz!.id, attemptSet: set, attemptNumber: 1, passingScore: 80, attemptsPerSet: 3,
            questionOrder: [q.id], optionOrder: {}, status: 'SUBMITTED', startedAt: at(day), submittedAt: at(day),
            pointsEarned: passed ? 1 : 0, pointsTotal: 1, scorePercent: passed ? 100 : 0, passed,
          },
        });
      }
    };
    await done(l1, 1, 1);
    await done(l2, 2, 2);
    await prisma.lessonProgress.create({ data: { studentId, lessonId: l3.id, status: 'VIDEO_WATCHED', videoWatchedAt: at(3) } });
    await prisma.videoWatchCycle.create({ data: { studentId, videoId: l3.video!.id, cycle: 1, segmentCount: 10, segmentsBitmap: new Uint8Array(2), coveredSegments: 10, completedAt: at(3) } });
  });

  afterAll(async () => {
    await app.close();
  });

  it('a dry run reports the awards and writes nothing', async () => {
    const r = await xp.backfillStudent(studentId, new Date(), true);
    expect(r.xpAwarded).toBeGreaterThan(0);
    expect(await prisma.xpTransaction.count()).toBe(0);
    expect(await prisma.studentAchievement.count()).toBe(0);
    expect(await totalXp()).toBe(0);
  });

  it('apply pays every earlier completion once, with achievements and no past missions', async () => {
    const r = await xp.backfillStudent(studentId, new Date());
    expect(await ledger()).toEqual(
      [
        { source: 'LESSON', sourceId: ids.l1, amount: 50 },
        { source: 'LESSON', sourceId: ids.l2, amount: 40 },
        { source: 'QUIZ_FIRST_TRY', sourceId: ids.l1, amount: 20 },
        { source: 'MODULE', sourceId: ids.module, amount: 100 },
        { source: 'COURSE', sourceId: ids.course, amount: 300 },
        { source: 'ACHIEVEMENT', sourceId: 'FIRST_LESSON', amount: 25 },
        { source: 'ACHIEVEMENT', sourceId: 'FIRST_QUIZ', amount: 25 },
        { source: 'ACHIEVEMENT', sourceId: 'FIRST_TRY', amount: 50 },
        { source: 'ACHIEVEMENT', sourceId: 'PERFECT_SCORE', amount: 50 },
        { source: 'ACHIEVEMENT', sourceId: 'COMEBACK', amount: 50 },
        { source: 'ACHIEVEMENT', sourceId: 'STREAK_3', amount: 75 },
        { source: 'ACHIEVEMENT', sourceId: 'COURSE_COMPLETE', amount: 100 },
      ].sort(bySourceThenId),
    );
    expect(r.xpAwarded).toBe(885);
    expect(await totalXp()).toBe(885);
    expect(await prisma.studentMission.count()).toBe(0);
    expect(await prisma.xpTransaction.count({ where: { source: 'MISSION' } })).toBe(0);
  });

  it('running it again pays nothing (idempotent)', async () => {
    await xp.backfillStudent(studentId, new Date());
    const again = await xp.backfillStudent(studentId, new Date());
    expect(again).toMatchObject({ xpAwarded: 0, items: [], achievements: [] });
    expect(await totalXp()).toBe(885);
    expect(await prisma.xpTransaction.count()).toBe(12);
  });

  it('XP earned after Phase 6 is not paid again by a later backfill', async () => {
    // The l1 lesson XP was already paid live; backfill adds only the rest.
    await prisma.$transaction(async (tx) => {
      await xp.lockStudent(tx, studentId);
      await xp.award(tx, studentId, [{ source: 'LESSON', sourceId: ids.l1, amount: 50 }]);
    });
    const r = await xp.backfillStudent(studentId, new Date());
    expect(r.items.filter((i) => i.source === 'LESSON')).toEqual([{ source: 'LESSON', amount: 40 }]);
    expect(await totalXp()).toBe(885);
  });
});
