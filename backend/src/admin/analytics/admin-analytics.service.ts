import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { MAZE_LEVELS } from '../../games/maze-levels';
import { Clock } from '../../learning/clock';
import {
  ACTIVITY_DAYS,
  DayPoint,
  HARD_QUESTION_LIMIT,
  INACTIVE_DAYS,
  INACTIVE_LIST_LIMIT,
  MIN_ANSWERS,
  StudentEvent,
  activitySeries,
  dayStart,
  isInactive,
  lastDays,
  mean1,
  shorten,
  wrongPercent,
} from './analytics-rules';

export interface LessonStats {
  readonly id: string;
  readonly title: string;
  readonly started: number;
  readonly completed: number;
  /** Submitted quiz attempts and their mean score (0–100); null without attempts. */
  readonly quizAttempts: number;
  readonly averageScore: number | null;
  /** Students currently locked out of this quiz until they rewatch. */
  readonly lockedNow: number;
}

export interface CourseStats {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly students: { readonly started: number; readonly completed: number };
  readonly lessons: readonly LessonStats[];
}

export interface AdminAnalytics {
  readonly windowDays: number;
  readonly activity: readonly DayPoint[];
  readonly courses: readonly CourseStats[];
  readonly hardQuestions: readonly { readonly questionId: string; readonly lessonTitle: string; readonly prompt: string; readonly answers: number; readonly wrongPercent: number }[];
  readonly games: {
    readonly studentsPlaying: number;
    readonly levels: readonly { readonly code: string; readonly number: number; readonly title: string; readonly solved: number; readonly averageStars: number | null }[];
  };
  readonly inactive: {
    readonly thresholdDays: number;
    readonly total: number;
    /** Public display names only; the longest-idle first (never active = null). */
    readonly students: readonly { readonly id: string; readonly publicDisplayName: string; readonly lastActivityAt: string | null }[];
  };
  readonly generatedAt: string;
}

const CACHE_MS = 60_000;

/**
 * Platform-wide statistics for the admin (task 9.1). Read-only, computed from the existing
 * tables (P9-3), cached for a minute. Students appear only by public display name.
 */
@Injectable()
export class AdminAnalyticsService {
  private cache: { at: number; value: AdminAnalytics } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  /** For tests and for writes that must show at once. */
  invalidate(): void {
    this.cache = null;
  }

  async get(): Promise<AdminAnalytics> {
    const now = this.clock.now();
    if (this.cache && Date.now() - this.cache.at < CACHE_MS && now.getTime() - Date.parse(this.cache.value.generatedAt) < CACHE_MS) return this.cache.value;
    const value = await this.compute(now);
    this.cache = { at: Date.now(), value };
    return value;
  }

  private async compute(now: Date): Promise<AdminAnalytics> {
    const db = this.prisma;
    const days = lastDays(now, ACTIVITY_DAYS);
    const since = dayStart(days[0]);

    const [completions, attempts, videos] = await Promise.all([
      db.lessonProgress.findMany({ where: { status: 'COMPLETED', completedAt: { gte: since } }, select: { studentId: true, completedAt: true } }),
      db.quizAttempt.findMany({ where: { status: 'SUBMITTED', submittedAt: { gte: since } }, select: { studentId: true, submittedAt: true } }),
      db.videoWatchCycle.findMany({ where: { completedAt: { gte: since } }, select: { studentId: true, completedAt: true } }),
    ]);
    const events = <T extends { studentId: string }>(rows: T[], key: (r: T) => Date | null): StudentEvent[] =>
      rows.flatMap((r) => {
        const at = key(r);
        return at ? [{ studentId: r.studentId, at }] : [];
      });
    const activity = activitySeries(
      days,
      events(completions, (r) => r.completedAt),
      events(attempts, (r) => r.submittedAt),
      events(videos, (r) => r.completedAt),
    );

    return {
      windowDays: ACTIVITY_DAYS,
      activity,
      courses: await this.courses(),
      hardQuestions: await this.hardQuestions(),
      games: await this.games(),
      inactive: await this.inactive(now),
      generatedAt: now.toISOString(),
    };
  }

  private async courses(): Promise<CourseStats[]> {
    const db = this.prisma;
    const courses = await db.course.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        modules: {
          where: { status: 'PUBLISHED' },
          orderBy: { sortOrder: 'asc' },
          select: { lessons: { where: { status: 'PUBLISHED' }, orderBy: { sortOrder: 'asc' }, select: { id: true, title: true } } },
        },
      },
    });
    const [progress, attempts, completedCourses] = await Promise.all([
      db.lessonProgress.findMany({ select: { studentId: true, lessonId: true, status: true } }),
      db.quizAttempt.groupBy({ by: ['lessonId'], where: { status: 'SUBMITTED' }, _count: { _all: true }, _avg: { scorePercent: true }, orderBy: { lessonId: 'asc' } }),
      db.xpTransaction.groupBy({ by: ['sourceId'], where: { source: 'COURSE' }, _count: { _all: true }, orderBy: { sourceId: 'asc' } }),
    ]);
    const attemptOf = new Map(attempts.map((a) => [a.lessonId, a]));
    const finished = new Map(completedCourses.map((c) => [c.sourceId, typeof c._count === 'object' ? (c._count._all ?? 0) : 0]));

    return courses.map((course) => {
      const lessons = course.modules.flatMap((m) => m.lessons);
      const ids = new Set(lessons.map((l) => l.id));
      const rows = progress.filter((p) => ids.has(p.lessonId));
      return {
        id: course.id,
        slug: course.slug,
        title: course.title,
        students: { started: new Set(rows.map((r) => r.studentId)).size, completed: finished.get(course.id) ?? 0 },
        lessons: lessons.map((l) => {
          const mine = rows.filter((r) => r.lessonId === l.id);
          const a = attemptOf.get(l.id);
          return {
            id: l.id,
            title: l.title,
            started: mine.length,
            completed: mine.filter((r) => r.status === 'COMPLETED').length,
            quizAttempts: a && typeof a._count === 'object' ? (a._count._all ?? 0) : 0,
            averageScore: mean1(a?._avg.scorePercent ?? null),
            lockedNow: mine.filter((r) => r.status === 'QUIZ_LOCKED').length,
          };
        }),
      };
    });
  }

  private async hardQuestions(): Promise<AdminAnalytics['hardQuestions']> {
    const db = this.prisma;
    const [all, wrong] = await Promise.all([
      db.quizAnswer.groupBy({ by: ['questionId'], _count: { _all: true }, orderBy: { questionId: 'asc' } }),
      db.quizAnswer.groupBy({ by: ['questionId'], where: { isCorrect: false }, _count: { _all: true }, orderBy: { questionId: 'asc' } }),
    ]);
    const count = (c: unknown) => (typeof c === 'object' && c !== null && '_all' in c ? Number((c as { _all: number })._all) : 0);
    const wrongOf = new Map(wrong.map((w) => [w.questionId, count(w._count)]));
    const ranked = all
      .map((a) => ({ questionId: a.questionId, answers: count(a._count), wrongPercent: wrongPercent(wrongOf.get(a.questionId) ?? 0, count(a._count)) }))
      .filter((q) => q.answers >= MIN_ANSWERS && q.wrongPercent > 0)
      .sort((x, y) => y.wrongPercent - x.wrongPercent || y.answers - x.answers || x.questionId.localeCompare(y.questionId))
      .slice(0, HARD_QUESTION_LIMIT);
    if (ranked.length === 0) return [];
    const questions = await db.question.findMany({
      where: { id: { in: ranked.map((q) => q.questionId) } },
      select: { id: true, prompt: true, quiz: { select: { lesson: { select: { title: true } } } } },
    });
    const info = new Map(questions.map((q) => [q.id, q]));
    return ranked.map((q) => ({ ...q, lessonTitle: info.get(q.questionId)?.quiz.lesson.title ?? '', prompt: shorten(info.get(q.questionId)?.prompt ?? '') }));
  }

  private async games(): Promise<AdminAnalytics['games']> {
    const db = this.prisma;
    const [byLevel, players] = await Promise.all([
      db.gameLevelProgress.groupBy({ by: ['levelCode'], _count: { _all: true }, _avg: { stars: true }, orderBy: { levelCode: 'asc' } }),
      db.gameLevelProgress.findMany({ distinct: ['studentId'], select: { studentId: true } }),
    ]);
    const stat = new Map(byLevel.map((l) => [l.levelCode, l]));
    return {
      studentsPlaying: players.length,
      levels: MAZE_LEVELS.map((level, i) => {
        const s = stat.get(level.code);
        return { code: level.code, number: i + 1, title: level.title, solved: s && typeof s._count === 'object' ? (s._count._all ?? 0) : 0, averageStars: mean1(s?._avg.stars ?? null) };
      }),
    };
  }

  private async inactive(now: Date): Promise<AdminAnalytics['inactive']> {
    const cutoff = new Date(now.getTime() - INACTIVE_DAYS * 24 * 60 * 60 * 1000);
    // Accounts younger than the threshold are new, not inactive.
    const students = await this.prisma.user.findMany({
      where: { role: 'STUDENT', isActive: true, createdAt: { lt: cutoff } },
      select: {
        id: true,
        lastLoginAt: true,
        studentProfile: { select: { publicDisplayName: true } },
        lessonProgress: { orderBy: { updatedAt: 'desc' }, take: 1, select: { updatedAt: true } },
      },
    });
    const rows = students
      .map((s) => {
        const times = [s.lastLoginAt, s.lessonProgress[0]?.updatedAt ?? null].filter((t): t is Date => t !== null);
        const last = times.length ? new Date(Math.max(...times.map((t) => t.getTime()))) : null;
        return { id: s.id, publicDisplayName: s.studentProfile?.publicDisplayName ?? '', last };
      })
      .filter((s) => isInactive(s.last, now))
      .sort((a, b) => (a.last?.getTime() ?? -Infinity) - (b.last?.getTime() ?? -Infinity) || a.publicDisplayName.localeCompare(b.publicDisplayName));
    return {
      thresholdDays: INACTIVE_DAYS,
      total: rows.length,
      students: rows.slice(0, INACTIVE_LIST_LIMIT).map((s) => ({ id: s.id, publicDisplayName: s.publicDisplayName, lastActivityAt: s.last?.toISOString() ?? null })),
    };
  }
}
