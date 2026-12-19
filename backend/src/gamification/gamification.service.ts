import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import type { XpSource } from '../generated/prisma/enums';
import { MAZE_LEVELS } from '../games/maze-levels';
import { ACHIEVEMENTS, buildActivity, AchievementTier, LearningEvent, LearningFacts, LevelThreshold, LevelView, MISSIONS, XP, levelFor, missionSourceId, missionsFor, newAchievements, tashkentDay } from './xp-rules';

type Tx = Prisma.TransactionClient;

export interface XpItem {
  readonly source: XpSource;
  readonly sourceId: string;
  readonly amount: number;
}

export interface AchievementView {
  readonly code: string;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly tier: AchievementTier;
  readonly xp: number;
}

/** What one learning event earned; returned to the client so it can celebrate (P6-8). */
export interface RewardSummary {
  /** Total XP added by this event (0 when everything was already paid). */
  readonly xpAwarded: number;
  readonly items: readonly { readonly source: XpSource; readonly amount: number }[];
  readonly levelBefore: number;
  readonly level: LevelView;
  /** Achievements earned by this event (6.4). */
  readonly achievements: readonly AchievementView[];
  /** Daily missions completed by this event (6.4). */
  readonly missions: readonly { readonly code: string; readonly title: string }[];
}

/** GET /me/progress (6.4). */
export interface StudentProgressView {
  readonly level: LevelView;
  /** Every achievement; `earnedAt` null when not earned yet. */
  readonly achievements: readonly (AchievementView & { readonly earnedAt: Date | null })[];
  readonly missions: {
    /** Asia/Tashkent day the missions belong to (YYYY-MM-DD). */
    readonly day: string;
    readonly items: readonly { readonly code: string; readonly title: string; readonly icon: string; readonly xp: number; readonly completed: boolean }[];
  };
  /** Latest XP entries, newest first. */
  readonly recentXp: readonly { readonly source: XpSource; readonly sourceId: string; readonly amount: number; readonly createdAt: Date }[];
}

const achievementView = ({ code, title, description, icon, tier, xp }: (typeof ACHIEVEMENTS)[number]): AchievementView => ({ code, title, description, icon, tier, xp });

/** A lesson the student just completed, as the quiz service knows it. */
export interface CompletedLesson {
  readonly lessonId: string;
  /** The passing attempt was attempt 1 of set 1. */
  readonly firstTry: boolean;
}

const PUBLISHED = 'PUBLISHED' as const;

/**
 * XP ledger writes (P6-1, P6-2). Every award runs inside the caller's transaction after it
 * locks the student's profile row, so all XP work of one student is serialised: a concurrent
 * completion in the same module sees the other one's committed result, and the unique ledger
 * key backs up "never pay twice" (spec §17.6).
 */
@Injectable()
export class GamificationService {
  constructor(private readonly prisma: PrismaService) {}

  async levels(db: Tx | PrismaService = this.prisma): Promise<LevelThreshold[]> {
    return db.level.findMany({ select: { level: true, xpRequired: true }, orderBy: { level: 'asc' } });
  }

  /** Locks the profile row and returns the student's current XP. Call first in the transaction. */
  async lockStudent(tx: Tx, studentId: string): Promise<number> {
    const rows = await tx.$queryRaw<{ totalXp: number }[]>`SELECT "totalXp" FROM "StudentProfile" WHERE "userId" = ${studentId}::uuid FOR UPDATE`;
    return rows[0]?.totalXp ?? 0;
  }

  /**
   * Writes the items that were not paid yet and adds them to `totalXp`. Items already in the
   * ledger (same source and source id) and non-positive amounts are skipped.
   */
  async award(tx: Tx, studentId: string, items: readonly XpItem[]): Promise<XpItem[]> {
    const wanted = items.filter((i) => i.amount > 0);
    if (wanted.length === 0) return [];
    const existing = await tx.xpTransaction.findMany({
      where: { studentId, OR: wanted.map((i) => ({ source: i.source, sourceId: i.sourceId })) },
      select: { source: true, sourceId: true },
    });
    const paid = new Set(existing.map((e) => `${e.source}|${e.sourceId}`));
    const seen = new Set<string>();
    const fresh = wanted.filter((i) => {
      const key = `${i.source}|${i.sourceId}`;
      if (paid.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (fresh.length === 0) return [];
    await tx.xpTransaction.createMany({ data: fresh.map((i) => ({ studentId, source: i.source, sourceId: i.sourceId, amount: i.amount })) });
    await tx.studentProfile.update({ where: { userId: studentId }, data: { totalXp: { increment: fresh.reduce((s, i) => s + i.amount, 0) } } });
    return fresh;
  }

  /**
   * P6-2: XP for a completed lesson — the lesson's `xpReward`, +20 for a first-try pass, +100
   * when this completes its module and +300 when it completes its course (published content
   * only, like everything the student sees). Must run after the lesson is marked COMPLETED.
   */
  async lessonCompletedItems(tx: Tx, studentId: string, done: CompletedLesson): Promise<XpItem[]> {
    const lesson = await tx.lesson.findUniqueOrThrow({
      where: { id: done.lessonId },
      select: { xpReward: true, moduleId: true, module: { select: { courseId: true } } },
    });
    const items: XpItem[] = [{ source: 'LESSON', sourceId: done.lessonId, amount: lesson.xpReward }];
    if (done.firstTry) items.push({ source: 'QUIZ_FIRST_TRY', sourceId: done.lessonId, amount: XP.QUIZ_FIRST_TRY });
    if (await this.allCompleted(tx, studentId, { moduleId: lesson.moduleId, status: PUBLISHED })) {
      items.push({ source: 'MODULE', sourceId: lesson.moduleId, amount: XP.MODULE });
    }
    const courseId = lesson.module.courseId;
    if (await this.allCompleted(tx, studentId, { status: PUBLISHED, module: { courseId, status: PUBLISHED } })) {
      items.push({ source: 'COURSE', sourceId: courseId, amount: XP.COURSE });
    }
    return items;
  }

  /**
   * One learning event, after the caller wrote its learning state and called `lockStudent`:
   * pays `items` (e.g. lesson XP), completes today's missions for `events` (P6-5) and grants
   * the achievements the student's records now earn (P6-4) — all idempotent.
   */
  async afterEvent(tx: Tx, studentId: string, before: number, events: readonly LearningEvent[], items: readonly XpItem[], now: Date): Promise<RewardSummary> {
    const day = tashkentDay(now);
    const missionDefs = events.flatMap((e) => missionsFor(e));
    const doneMissions = missionDefs.length
      ? await tx.studentMission.findMany({ where: { studentId, day: dayDate(day), code: { in: missionDefs.map((m) => m.code) } }, select: { code: true } })
      : [];
    const done = new Set(doneMissions.map((m) => m.code));
    const freshMissions = missionDefs.filter((m) => !done.has(m.code));
    if (freshMissions.length) {
      await tx.studentMission.createMany({ data: freshMissions.map((m) => ({ studentId, day: dayDate(day), code: m.code, completedAt: now })), skipDuplicates: true });
    }
    const missionItems: XpItem[] = freshMissions.map((m) => ({ source: 'MISSION', sourceId: missionSourceId(day, m.code), amount: m.xp }));

    const owned = new Set((await tx.studentAchievement.findMany({ where: { studentId }, select: { code: true } })).map((a) => a.code));
    const earned = newAchievements(await this.facts(tx, studentId), owned);
    if (earned.length) {
      await tx.studentAchievement.createMany({ data: earned.map((a) => ({ studentId, code: a.code, earnedAt: now })), skipDuplicates: true });
    }
    const achievementItems: XpItem[] = earned.map((a) => ({ source: 'ACHIEVEMENT', sourceId: a.code, amount: a.xp }));

    const paid = await this.award(tx, studentId, [...items, ...missionItems, ...achievementItems]);
    const levels = await this.levels(tx);
    const xpAwarded = paid.reduce((s, i) => s + i.amount, 0);
    return {
      xpAwarded,
      items: paid.map((i) => ({ source: i.source, amount: i.amount })),
      levelBefore: levelFor(before, levels).level,
      level: levelFor(before + xpAwarded, levels),
      achievements: earned.map(achievementView),
      missions: freshMissions.map((m) => ({ code: m.code, title: m.title })),
    };
  }

  /**
   * P6-6 one-off backfill for one student: pays XP for every lesson completed before Phase 6
   * (lesson, first-try bonus, finished modules and courses) and grants the achievements the
   * records already earn. Past days' missions are not paid (they were never offered). Safe to
   * run again: the ledger skips what was paid. `dryRun` rolls back and only reports.
   */
  async backfillStudent(studentId: string, now: Date, dryRun = false): Promise<RewardSummary> {
    const DRY = Symbol('dry-run');
    let summary: RewardSummary | null = null;
    try {
      await this.prisma.$transaction(
        async (tx) => {
          const before = await this.lockStudent(tx, studentId);
          const completed = await tx.lessonProgress.findMany({ where: { studentId, status: 'COMPLETED' }, select: { lessonId: true }, orderBy: { completedAt: 'asc' } });
          const firstTry = new Set(
            (await tx.quizAttempt.findMany({ where: { studentId, passed: true, attemptSet: 1, attemptNumber: 1 }, select: { lessonId: true } })).map((a) => a.lessonId),
          );
          const items: XpItem[] = [];
          for (const c of completed) items.push(...(await this.lessonCompletedItems(tx, studentId, { lessonId: c.lessonId, firstTry: firstTry.has(c.lessonId) })));
          summary = await this.afterEvent(tx, studentId, before, [], items, now);
          if (dryRun) throw DRY;
        },
        { timeout: 60_000 },
      );
    } catch (e) {
      if (e !== DRY) throw e;
    }
    return summary!;
  }

  /** GET /me/activity: XP per day for the last 12 weeks and the streaks. The student's own rows only. Read-only. */
  async activity(studentId: string, now: Date): Promise<ReturnType<typeof buildActivity>> {
    const rows = await this.prisma.xpTransaction.findMany({ where: { studentId }, select: { amount: true, createdAt: true } });
    return buildActivity(rows, now);
  }

  /** GET /me/progress: level, all achievements, today's missions, recent XP. Read-only. */
  async progress(studentId: string, now: Date): Promise<StudentProgressView> {
    const day = tashkentDay(now);
    const [profile, levels, owned, missions, recent] = await Promise.all([
      this.prisma.studentProfile.findUnique({ where: { userId: studentId }, select: { totalXp: true } }),
      this.levels(),
      this.prisma.studentAchievement.findMany({ where: { studentId }, select: { code: true, earnedAt: true } }),
      this.prisma.studentMission.findMany({ where: { studentId, day: dayDate(day) }, select: { code: true } }),
      this.prisma.xpTransaction.findMany({
        where: { studentId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 10,
        select: { source: true, sourceId: true, amount: true, createdAt: true },
      }),
    ]);
    const earnedAt = new Map(owned.map((a) => [a.code, a.earnedAt]));
    const done = new Set(missions.map((m) => m.code));
    return {
      level: levelFor(profile?.totalXp ?? 0, levels),
      achievements: ACHIEVEMENTS.map((a) => ({ ...achievementView(a), earnedAt: earnedAt.get(a.code) ?? null })),
      missions: { day, items: MISSIONS.map((m) => ({ code: m.code, title: m.title, icon: m.icon, xp: m.xp, completed: done.has(m.code) })) },
      recentXp: recent,
    };
  }

  /** The records the achievement rules look at (P6-4). */
  async facts(db: Tx | PrismaService, studentId: string): Promise<LearningFacts> {
    const [videosWatched, lessonsCompleted, perfect, firstTry, comeback, courses, cycles, submitted, gamesCompleted] = await Promise.all([
      db.lessonProgress.count({ where: { studentId, videoWatchedAt: { not: null } } }),
      db.lessonProgress.count({ where: { studentId, status: 'COMPLETED' } }),
      db.quizAttempt.count({ where: { studentId, status: 'SUBMITTED', scorePercent: 100 } }),
      db.quizAttempt.count({ where: { studentId, passed: true, attemptSet: 1, attemptNumber: 1 } }),
      db.quizAttempt.count({ where: { studentId, passed: true, attemptSet: { gte: 2 } } }),
      db.course.findMany({
        where: { status: PUBLISHED },
        select: { modules: { where: { status: PUBLISHED }, select: { lessons: { where: { status: PUBLISHED }, select: { progress: { where: { studentId }, select: { status: true } } } } } } },
      }),
      db.videoWatchCycle.findMany({ where: { studentId, completedAt: { not: null } }, select: { completedAt: true } }),
      db.quizAttempt.findMany({ where: { studentId, submittedAt: { not: null } }, select: { submittedAt: true } }),
      db.gameLevelProgress.count({ where: { studentId, levelCode: { in: MAZE_LEVELS.map((l) => l.code) } } }),
    ]);
    const coursesCompleted = courses.filter((c) => {
      const lessons = c.modules.flatMap((m) => m.lessons);
      return lessons.length > 0 && lessons.every((l) => l.progress[0]?.status === 'COMPLETED');
    }).length;
    const activeDays = [...cycles.map((c) => c.completedAt!), ...submitted.map((a) => a.submittedAt!)].map(tashkentDay);
    return { videosWatched, lessonsCompleted, coursesCompleted, perfectScore: perfect > 0, firstTryPass: firstTry > 0, comebackPass: comeback > 0, activeDays, gamesCompleted, gameLevels: MAZE_LEVELS.length };
  }

  /** Every lesson matching `where` exists and is COMPLETED by the student. */
  private async allCompleted(tx: Tx, studentId: string, where: Prisma.LessonWhereInput): Promise<boolean> {
    const lessons = await tx.lesson.findMany({ where, select: { progress: { where: { studentId }, select: { status: true } } } });
    return lessons.length > 0 && lessons.every((l) => l.progress[0]?.status === 'COMPLETED');
  }
}

/** A YYYY-MM-DD day as the Date Prisma writes to a DATE column. */
function dayDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}
