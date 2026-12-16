import { HttpStatus, Injectable } from '@nestjs/common';
import { AVATAR_THEMES, AvatarTheme } from '../auth/dto/avatar.dto';
import { AppException } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';
import { GamificationService } from '../gamification/gamification.service';
import { ACHIEVEMENTS, levelFor, tashkentDay } from '../gamification/xp-rules';
import { Clock } from '../learning/clock';
import { BoardContext, BoardKind, RankedRow, RankingSettings, ScoreParts, StudentFacts, periodWindow, rankStudents } from './ranking-rules';

export type LeaderboardPeriod = 'WEEK' | 'MONTH' | 'ALL_TIME';

/** P7-4: everything a public row may contain — no ids, usernames or account data. */
export interface LeaderboardRow {
  readonly rank: number;
  readonly publicDisplayName: string;
  readonly avatarTheme: AvatarTheme;
  readonly level: number;
  readonly xp: number;
  readonly badges: number;
  readonly score: number;
  readonly isYou: boolean;
}

export interface LeaderboardView {
  readonly board: BoardKind;
  readonly course: { readonly slug: string; readonly title: string } | null;
  /** Start of the counted period (Tashkent midnight); null for all time and course boards. */
  readonly from: Date | null;
  readonly totalRanked: number;
  readonly entries: readonly LeaderboardRow[];
  /** The caller's own standing (P7-4). */
  readonly you: {
    /** false until the student completes a lesson in the period (P7-2). */
    readonly eligible: boolean;
    readonly row: LeaderboardRow | null;
    /** Each part 0–1 and its weight in % — "How is my score calculated?". */
    readonly breakdown: {
      readonly quality: number;
      readonly progress: number;
      readonly consistency: number;
      readonly achievements: number | null;
      readonly lessons: number;
      readonly weights: { readonly quality: number; readonly progress: number; readonly consistency: number; readonly achievements: number | null };
    } | null;
    /** Points needed to pass the student one place higher; null at the top or when not ranked. */
    readonly nextAbove: { readonly rank: number; readonly gap: number } | null;
  };
  readonly generatedAt: Date;
}

interface BoardCache {
  readonly at: number;
  readonly ranked: readonly (RankedRow & { readonly row: Omit<LeaderboardRow, 'rank' | 'isYou' | 'score'> })[];
  readonly course: LeaderboardView['course'];
  readonly from: Date | null;
}

const CACHE_MS = 60_000;
const PUBLISHED = 'PUBLISHED' as const;

/**
 * Leaderboards (Phase 7): computed on request from the learning records with the approved
 * Learning Score (ranking-rules.ts) and cached for 60 s per board (P7-5). Only active
 * students with at least one lesson completed in the period are ranked (P7-2).
 */
@Injectable()
export class LeaderboardService {
  private readonly cache = new Map<string, BoardCache>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly gamification: GamificationService,
    private readonly clock: Clock,
  ) {}

  /** Called when the ranking settings change (7.4). */
  invalidate(): void {
    this.cache.clear();
  }

  async settings(): Promise<RankingSettings> {
    const { id: _id, updatedAt: _u, ...s } = await this.prisma.rankingConfig.findUniqueOrThrow({ where: { id: 1 } });
    return s;
  }

  async board(studentId: string, period: LeaderboardPeriod, courseSlug: string | undefined, limit: number): Promise<LeaderboardView> {
    const now = this.clock.now();
    const course = courseSlug ? await this.publishedCourse(courseSlug) : null;
    const kind: BoardKind = course ? 'COURSE' : period;
    const key = `${kind}:${course?.id ?? ''}`;
    let cached = this.cache.get(key);
    if (!cached || now.getTime() - cached.at >= CACHE_MS) {
      cached = await this.compute(kind, course, now);
      this.cache.set(key, cached);
    }
    const settings = await this.settings();
    const toRow = (r: (typeof cached.ranked)[number]): LeaderboardRow => ({ ...r.row, rank: r.rank, score: r.score, isYou: r.key === studentId });
    const mineIndex = cached.ranked.findIndex((r) => r.key === studentId);
    const mine = mineIndex >= 0 ? cached.ranked[mineIndex] : null;
    const above = mineIndex > 0 ? cached.ranked[mineIndex - 1] : null;
    return {
      board: kind,
      course: cached.course,
      from: cached.from,
      totalRanked: cached.ranked.length,
      entries: cached.ranked.slice(0, limit).map(toRow),
      you: {
        eligible: !!mine,
        row: mine ? toRow(mine) : null,
        breakdown: mine ? breakdown(mine.parts, mine.lessons, kind, settings) : null,
        nextAbove: mine && above ? { rank: above.rank, gap: Math.max(1, above.score - mine.score) } : null,
      },
      generatedAt: new Date(cached.at),
    };
  }

  private async publishedCourse(slug: string) {
    const course = await this.prisma.course.findFirst({ where: { slug, status: PUBLISHED }, select: { id: true, slug: true, title: true } });
    if (!course) throw new AppException('NOT_FOUND', 'Course not found.', HttpStatus.NOT_FOUND);
    return course;
  }

  private async compute(kind: BoardKind, course: { id: string; slug: string; title: string } | null, now: Date): Promise<BoardCache> {
    const settings = await this.settings();
    const window = periodWindow(kind, now);
    const publishedLesson = {
      status: PUBLISHED,
      module: { status: PUBLISHED, course: course ? { id: course.id, status: PUBLISHED } : { status: PUBLISHED } },
    };
    const student = { role: 'STUDENT' as const, isActive: true };

    const [passed, cycles, submitted, badges, lessonCount, levels] = await Promise.all([
      this.prisma.quizAttempt.findMany({
        where: { passed: true, submittedAt: window.from ? { gte: window.from, lte: now } : { lte: now }, quiz: { lesson: publishedLesson }, progress: { student } },
        select: { studentId: true, scorePercent: true, attemptSet: true, attemptNumber: true, submittedAt: true },
      }),
      this.prisma.videoWatchCycle.findMany({
        where: { completedAt: { gte: window.consistencyFrom, lte: now }, video: { lesson: publishedLesson } },
        select: { studentId: true, completedAt: true },
      }),
      this.prisma.quizAttempt.findMany({
        where: { submittedAt: { gte: window.consistencyFrom, lte: now }, quiz: { lesson: publishedLesson } },
        select: { studentId: true, submittedAt: true },
      }),
      kind === 'COURSE'
        ? Promise.resolve([])
        : this.prisma.studentAchievement.groupBy({ by: ['studentId'], where: window.from ? { earnedAt: { gte: window.from, lte: now } } : {}, _count: { _all: true } }),
      this.prisma.lesson.count({ where: publishedLesson }),
      this.gamification.levels(),
    ]);

    const byStudent = new Map<string, { passed: StudentFacts['passed'][number][]; reachedAt: number }>();
    for (const p of passed) {
      const entry = byStudent.get(p.studentId) ?? { passed: [], reachedAt: 0 };
      entry.passed.push({ scorePercent: p.scorePercent ?? 0, attemptSet: p.attemptSet, attemptNumber: p.attemptNumber });
      entry.reachedAt = Math.max(entry.reachedAt, p.submittedAt!.getTime());
      byStudent.set(p.studentId, entry);
    }
    const ids = [...byStudent.keys()];
    const profiles = ids.length
      ? await this.prisma.studentProfile.findMany({ where: { userId: { in: ids }, user: student }, select: { userId: true, publicDisplayName: true, avatarConfig: true, totalXp: true } })
      : [];
    const days = new Map<string, Set<string>>();
    for (const [sid, at] of [...cycles.map((c) => [c.studentId, c.completedAt!] as const), ...submitted.map((a) => [a.studentId, a.submittedAt!] as const)]) {
      if (!days.has(sid)) days.set(sid, new Set());
      days.get(sid)!.add(tashkentDay(at));
    }
    const badgeCount = new Map(badges.map((b) => [b.studentId, typeof b._count === 'object' ? b._count._all : 0]));

    const facts: StudentFacts[] = profiles.map((p) => {
      const mine = byStudent.get(p.userId)!;
      return {
        key: p.userId,
        displayName: p.publicDisplayName,
        passed: mine.passed,
        activeDays: days.get(p.userId)?.size ?? 0,
        badges: badgeCount.get(p.userId) ?? 0,
        reachedAt: new Date(mine.reachedAt),
      };
    });
    const ctx: BoardContext = {
      kind,
      lessonTarget: kind === 'WEEK' ? settings.weeklyLessonTarget : kind === 'MONTH' ? settings.monthlyLessonTarget : Math.max(1, lessonCount),
      consistencyDays: window.consistencyDays,
      achievementCount: ACHIEVEMENTS.length,
    };
    const profileOf = new Map(profiles.map((p) => [p.userId, p]));
    const ranked = rankStudents(facts, ctx, settings).map((r) => {
      const p = profileOf.get(r.key)!;
      return {
        ...r,
        row: {
          publicDisplayName: p.publicDisplayName,
          avatarTheme: themeOf(p.avatarConfig),
          level: levelFor(p.totalXp, levels).level,
          xp: p.totalXp,
          badges: badgeCount.get(r.key) ?? 0,
        },
      };
    });
    return { at: now.getTime(), ranked, course: course ? { slug: course.slug, title: course.title } : null, from: window.from && kind !== 'COURSE' ? window.from : null };
  }
}

function themeOf(config: unknown): AvatarTheme {
  const theme = (config as { theme?: unknown } | null)?.theme;
  return AVATAR_THEMES.includes(theme as AvatarTheme) ? (theme as AvatarTheme) : 'robot';
}

function breakdown(parts: ScoreParts, lessons: number, kind: BoardKind, s: RankingSettings): LeaderboardView['you']['breakdown'] {
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return {
    quality: round(parts.quality),
    progress: round(parts.progress),
    consistency: round(parts.consistency),
    achievements: parts.achievements === null ? null : round(parts.achievements),
    lessons,
    weights:
      kind === 'COURSE'
        ? { quality: s.courseWeightQuality, progress: s.courseWeightProgress, consistency: s.courseWeightConsistency, achievements: null }
        : { quality: s.weightQuality, progress: s.weightProgress, consistency: s.weightConsistency, achievements: s.weightAchievements },
  };
}

