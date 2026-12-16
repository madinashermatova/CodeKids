/**
 * Phase 7 "Learning Score" (decisions P7-1…P7-3) as pure functions. The leaderboard service
 * loads facts per student and period, calls these and returns the ranked rows.
 * Unit tests: ranking-rules.spec.ts (including the worked examples the PO approved).
 */

/** Values of the single RankingConfig row (whole-number percentages). */
export interface RankingSettings {
  readonly weightQuality: number;
  readonly weightProgress: number;
  readonly weightConsistency: number;
  readonly weightAchievements: number;
  readonly courseWeightQuality: number;
  readonly courseWeightProgress: number;
  readonly courseWeightConsistency: number;
  readonly weeklyLessonTarget: number;
  readonly monthlyLessonTarget: number;
  readonly factorFirstAttempt: number;
  readonly factorSecondAttempt: number;
  readonly factorLaterAttempt: number;
  readonly factorAfterRewatch: number;
}

export const DEFAULT_SETTINGS: RankingSettings = {
  weightQuality: 40,
  weightProgress: 30,
  weightConsistency: 20,
  weightAchievements: 10,
  courseWeightQuality: 45,
  courseWeightProgress: 35,
  courseWeightConsistency: 20,
  weeklyLessonTarget: 5,
  monthlyLessonTarget: 20,
  factorFirstAttempt: 100,
  factorSecondAttempt: 85,
  factorLaterAttempt: 70,
  factorAfterRewatch: 60,
};

export type BoardKind = 'WEEK' | 'MONTH' | 'ALL_TIME' | 'COURSE';

/** The passing attempt of one lesson completed in the period. */
export interface PassedLesson {
  readonly scorePercent: number;
  readonly attemptSet: number;
  readonly attemptNumber: number;
}

export interface StudentFacts {
  readonly key: string;
  readonly displayName: string;
  readonly passed: readonly PassedLesson[];
  /** Asia/Tashkent days with learning activity inside the consistency window. */
  readonly activeDays: number;
  /** Badges counted for the board (earned in the period for week/month, all for all time). */
  readonly badges: number;
  /** When the student's last counted lesson was completed (earlier wins a tie). */
  readonly reachedAt: Date;
}

export interface BoardContext {
  readonly kind: BoardKind;
  /** Lessons that make progress 1.0: weekly / monthly target, curriculum or course size. */
  readonly lessonTarget: number;
  /** Days in the consistency window so far (≥ 1). */
  readonly consistencyDays: number;
  /** Number of achievement definitions (all-time board). */
  readonly achievementCount: number;
}

export interface ScoreParts {
  readonly quality: number;
  readonly progress: number;
  readonly consistency: number;
  /** null on course boards (no achievements part). */
  readonly achievements: number | null;
}

/** P7-1: quality factor (0–1) of a passing attempt. A rewatch outranks the attempt number. */
export function attemptFactor(lesson: Pick<PassedLesson, 'attemptSet' | 'attemptNumber'>, s: RankingSettings): number {
  if (lesson.attemptSet > 1) return s.factorAfterRewatch / 100;
  if (lesson.attemptNumber === 1) return s.factorFirstAttempt / 100;
  if (lesson.attemptNumber === 2) return s.factorSecondAttempt / 100;
  return s.factorLaterAttempt / 100;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Each part normalised to 0–1 (P7-1). */
export function scoreParts(f: StudentFacts, ctx: BoardContext, s: RankingSettings): ScoreParts {
  const quality = f.passed.length ? f.passed.reduce((sum, l) => sum + (l.scorePercent / 100) * attemptFactor(l, s), 0) / f.passed.length : 0;
  const progress = ctx.lessonTarget > 0 ? clamp01(f.passed.length / ctx.lessonTarget) : 0;
  const consistency = clamp01(f.activeDays / Math.max(1, ctx.consistencyDays));
  let achievements: number | null;
  if (ctx.kind === 'COURSE') achievements = null;
  else if (ctx.kind === 'ALL_TIME') achievements = clamp01(f.badges / Math.max(1, ctx.achievementCount));
  else achievements = Math.min(f.badges, 3) / 3; // week / month: at most 3 badges count
  return { quality: clamp01(quality), progress, consistency, achievements };
}

/** 0–1000, rounded down (P7-1). Course boards use the course weights. */
export function learningScore(parts: ScoreParts, kind: BoardKind, s: RankingSettings): number {
  const x =
    kind === 'COURSE'
      ? (s.courseWeightQuality * parts.quality + s.courseWeightProgress * parts.progress + s.courseWeightConsistency * parts.consistency) / 100
      : (s.weightQuality * parts.quality + s.weightProgress * parts.progress + s.weightConsistency * parts.consistency + s.weightAchievements * (parts.achievements ?? 0)) / 100;
  return Math.floor(1000 * x + 1e-9);
}

export interface RankedRow {
  readonly key: string;
  readonly rank: number;
  readonly score: number;
  readonly parts: ScoreParts;
  readonly lessons: number;
}

/**
 * Scores and orders the eligible students (P7-2: at least one lesson in the period, which the
 * caller enforces by only passing such students). Ties (P7-3): higher quality, more lessons,
 * reached earlier, display name, then key — so the order is always the same. Ranks are 1…n.
 */
export function rankStudents(students: readonly StudentFacts[], ctx: BoardContext, s: RankingSettings): RankedRow[] {
  const scored = students.map((f) => {
    const parts = scoreParts(f, ctx, s);
    return { f, parts, score: learningScore(parts, ctx.kind, s) };
  });
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.parts.quality - a.parts.quality ||
      b.f.passed.length - a.f.passed.length ||
      a.f.reachedAt.getTime() - b.f.reachedAt.getTime() ||
      a.f.displayName.localeCompare(b.f.displayName, 'en') ||
      a.f.key.localeCompare(b.f.key),
  );
  return scored.map((x, i) => ({ key: x.f.key, rank: i + 1, score: x.score, parts: x.parts, lessons: x.f.passed.length }));
}

// ── Periods (P7-2, Asia/Tashkent = UTC+5, no DST) ────────────────────────────────────────

const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PeriodWindow {
  /** Inclusive start of counted completions/badges; null = no start (all time). */
  readonly from: Date | null;
  /** Start of the consistency window. */
  readonly consistencyFrom: Date;
  /** Days in the consistency window up to and including today (≥ 1). */
  readonly consistencyDays: number;
}

/** Midnight (Tashkent) of the Tashkent day containing `at`, as a UTC instant. */
function tashkentMidnight(at: Date): number {
  const local = at.getTime() + OFFSET_MS;
  return local - (local % DAY_MS) - OFFSET_MS;
}

/**
 * Week: from Monday 00:00; month: from the 1st 00:00; all time / course: completions from any
 * time, consistency over the last 28 days. Consistency counts only the days elapsed so far
 * (today included), so early in a week nobody is penalised for days still to come.
 */
export function periodWindow(kind: BoardKind, now: Date): PeriodWindow {
  const today = tashkentMidnight(now);
  if (kind === 'WEEK') {
    const weekday = (new Date(today + OFFSET_MS).getUTCDay() + 6) % 7; // Monday = 0
    const from = new Date(today - weekday * DAY_MS);
    return { from, consistencyFrom: from, consistencyDays: weekday + 1 };
  }
  if (kind === 'MONTH') {
    const local = new Date(today + OFFSET_MS);
    const dayOfMonth = local.getUTCDate();
    const from = new Date(today - (dayOfMonth - 1) * DAY_MS);
    return { from, consistencyFrom: from, consistencyDays: dayOfMonth };
  }
  return { from: null, consistencyFrom: new Date(today - 27 * DAY_MS), consistencyDays: 28 };
}

/**
 * P7-1 rules for a settings change that a DTO cannot express (the DB checks the same). All
 * problems are returned at once so the admin form can show them together.
 */
export function settingsProblems(s: RankingSettings): { field: string; issue: string }[] {
  const problems: { field: string; issue: string }[] = [];
  const main = s.weightQuality + s.weightProgress + s.weightConsistency + s.weightAchievements;
  if (main !== 100) problems.push({ field: 'weights', issue: `must add up to 100 % (now ${main} %)` });
  const course = s.courseWeightQuality + s.courseWeightProgress + s.courseWeightConsistency;
  if (course !== 100) problems.push({ field: 'courseWeights', issue: `must add up to 100 % (now ${course} %)` });
  if (!(s.factorFirstAttempt >= s.factorSecondAttempt && s.factorSecondAttempt >= s.factorLaterAttempt && s.factorLaterAttempt >= s.factorAfterRewatch)) {
    problems.push({ field: 'factors', issue: 'must not reward more attempts: 1st ≥ 2nd ≥ later ≥ after rewatch' });
  }
  return problems;
}
