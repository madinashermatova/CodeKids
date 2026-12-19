/**
 * Phase 6 gamification rules as pure functions (decisions P6-2…P6-5). The XP service loads
 * facts, calls these and writes the ledger in one transaction. Unit tests: xp-rules.spec.ts.
 */

/** P6-2 XP amounts. Lesson XP is the lesson's own `xpReward` (admin-set, default 50). */
export const XP = {
  QUIZ_FIRST_TRY: 20,
  MODULE: 100,
  COURSE: 300,
  MISSION: 10,
  /** P8-5: first completion of a coding game level. */
  GAME: 15,
} as const;

export interface LevelThreshold {
  readonly level: number;
  readonly xpRequired: number;
}

export interface LevelView {
  readonly level: number;
  readonly totalXp: number;
  /** XP at which the current level started. */
  readonly levelStartXp: number;
  /** XP needed for the next level; null at the top level. */
  readonly nextLevelXp: number | null;
  /** 0–1 progress inside the current level (1 at the top level). */
  readonly progress: number;
}

/** P6-3: the highest level whose threshold the XP reaches. */
export function levelFor(totalXp: number, thresholds: readonly LevelThreshold[]): LevelView {
  const sorted = [...thresholds].sort((a, b) => a.xpRequired - b.xpRequired);
  let current = sorted[0] ?? { level: 1, xpRequired: 0 };
  for (const t of sorted) if (totalXp >= t.xpRequired) current = t;
  const next = sorted.find((t) => t.xpRequired > current.xpRequired) ?? null;
  const span = next ? next.xpRequired - current.xpRequired : 0;
  return {
    level: current.level,
    totalXp,
    levelStartXp: current.xpRequired,
    nextLevelXp: next?.xpRequired ?? null,
    progress: next ? Math.min(1, Math.max(0, (totalXp - current.xpRequired) / span)) : 1,
  };
}

/** Uzbekistan time (UTC+5, no daylight saving) — P6-5. */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

/** The Asia/Tashkent calendar day of an instant, as YYYY-MM-DD. */
export function tashkentDay(at: Date): string {
  return new Date(at.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Longest run of consecutive calendar days (YYYY-MM-DD strings, any order, duplicates allowed). */
export function longestStreak(days: readonly string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of sorted) {
    const t = Date.parse(`${d}T00:00:00Z`);
    run = prev !== null && t - prev === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

const DAY_MS = 86_400_000;

/**
 * Current run of consecutive active days ending today. If today has no activity yet the run that ended
 * yesterday still counts (the student has until the end of today to continue it).
 */
export function currentStreak(days: readonly string[], today: string): number {
  const active = new Set(days);
  let cursor = Date.parse(`${today}T00:00:00Z`);
  const key = (t: number) => new Date(t).toISOString().slice(0, 10);
  if (!active.has(key(cursor))) cursor -= DAY_MS;
  let run = 0;
  while (active.has(key(cursor))) {
    run += 1;
    cursor -= DAY_MS;
  }
  return run;
}

/** One calendar day of the activity heatmap (Asia/Tashkent day, like missions and streak achievements). */
export interface ActivityDay {
  readonly date: string;
  /** XP earned that day. */
  readonly xp: number;
  /** Number of XP awards that day. */
  readonly events: number;
}

export const ACTIVITY_DAYS = 84; // 12 weeks

/** The last `ACTIVITY_DAYS` days ending today, oldest first, zero-filled; plus current and longest streak. */
export function buildActivity(
  rows: readonly { readonly amount: number; readonly createdAt: Date }[],
  now: Date,
): { days: ActivityDay[]; currentStreak: number; longestStreak: number } {
  const byDay = new Map<string, { xp: number; events: number }>();
  for (const r of rows) {
    const d = tashkentDay(r.createdAt);
    const cur = byDay.get(d) ?? { xp: 0, events: 0 };
    byDay.set(d, { xp: cur.xp + r.amount, events: cur.events + 1 });
  }
  const today = tashkentDay(now);
  const end = Date.parse(`${today}T00:00:00Z`);
  const days: ActivityDay[] = [];
  for (let i = ACTIVITY_DAYS - 1; i >= 0; i--) {
    const date = new Date(end - i * DAY_MS).toISOString().slice(0, 10);
    const v = byDay.get(date);
    days.push({ date, xp: v?.xp ?? 0, events: v?.events ?? 0 });
  }
  const active = [...byDay.keys()];
  return { days, currentStreak: currentStreak(active, today), longestStreak: longestStreak(active) };
}

// ── Achievements (P6-4) ───────────────────────────────────────────────────────────────────

export type AchievementTier = 'BRONZE' | 'SILVER' | 'GOLD';

/** What the rules look at; built by the service from the student's records. */
export interface LearningFacts {
  readonly videosWatched: number;
  readonly lessonsCompleted: number;
  readonly coursesCompleted: number;
  /** Some submitted attempt scored 100 %. */
  readonly perfectScore: boolean;
  /** Some quiz was passed on attempt 1 of set 1. */
  readonly firstTryPass: boolean;
  /** Some quiz was passed after a required rewatch (attempt set ≥ 2). */
  readonly comebackPass: boolean;
  /** Asia/Tashkent days with learning activity (video watched or quiz submitted). */
  readonly activeDays: readonly string[];
  /** Coding game levels solved (Phase 8). */
  readonly gamesCompleted: number;
  /** Levels in the game, for "solve them all". */
  readonly gameLevels: number;
}

export interface AchievementDef {
  readonly code: string;
  readonly title: string;
  readonly description: string;
  /** Lucide icon name; the frontend maps it to the icon. */
  readonly icon: string;
  readonly tier: AchievementTier;
  readonly xp: number;
  readonly earned: (f: LearningFacts) => boolean;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { code: 'FIRST_LESSON', title: 'First steps', description: 'Watch your first lesson video.', icon: 'footprints', tier: 'BRONZE', xp: 25, earned: (f) => f.videosWatched >= 1 },
  { code: 'FIRST_QUIZ', title: 'Quiz starter', description: 'Pass your first quiz.', icon: 'circle-check-big', tier: 'BRONZE', xp: 25, earned: (f) => f.lessonsCompleted >= 1 },
  { code: 'FIRST_TRY', title: 'Sharp mind', description: 'Pass a quiz on your first attempt.', icon: 'zap', tier: 'SILVER', xp: 50, earned: (f) => f.firstTryPass },
  { code: 'PERFECT_SCORE', title: 'Perfect score', description: 'Score 100% on a quiz.', icon: 'star', tier: 'SILVER', xp: 50, earned: (f) => f.perfectScore },
  { code: 'FIVE_LESSONS', title: 'On a roll', description: 'Complete 5 lessons.', icon: 'book-open', tier: 'SILVER', xp: 50, earned: (f) => f.lessonsCompleted >= 5 },
  { code: 'COMEBACK', title: 'Never give up', description: 'Pass a quiz after rewatching the video.', icon: 'rotate-ccw', tier: 'SILVER', xp: 50, earned: (f) => f.comebackPass },
  { code: 'STREAK_3', title: 'Three in a row', description: 'Learn on 3 days in a row.', icon: 'flame', tier: 'GOLD', xp: 75, earned: (f) => longestStreak(f.activeDays) >= 3 },
  { code: 'COURSE_COMPLETE', title: 'Course champion', description: 'Complete a whole course.', icon: 'trophy', tier: 'GOLD', xp: 100, earned: (f) => f.coursesCompleted >= 1 },
  // P8-5: coding games.
  { code: 'FIRST_PROGRAM', title: 'First program', description: 'Solve your first Robo Maze level.', icon: 'puzzle', tier: 'BRONZE', xp: 25, earned: (f) => f.gamesCompleted >= 1 },
  { code: 'MAZE_MASTER', title: 'Maze master', description: 'Solve every Robo Maze level.', icon: 'crown', tier: 'GOLD', xp: 100, earned: (f) => f.gameLevels > 0 && f.gamesCompleted >= f.gameLevels },
];

/** Codes earned by the facts that the student does not have yet, in definition order. */
export function newAchievements(facts: LearningFacts, owned: ReadonlySet<string>): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !owned.has(a.code) && a.earned(facts));
}

// ── Daily missions (P6-5) ─────────────────────────────────────────────────────────────────

/** Learning events that can complete a mission. */
export type LearningEvent = 'VIDEO_WATCHED' | 'QUIZ_SUBMITTED' | 'LESSON_COMPLETED';

export interface MissionDef {
  readonly code: string;
  readonly title: string;
  readonly icon: string;
  readonly xp: number;
  readonly completedBy: LearningEvent;
}

export const MISSIONS: readonly MissionDef[] = [
  { code: 'WATCH_VIDEO', title: 'Watch a lesson video to the end', icon: 'circle-play', xp: XP.MISSION, completedBy: 'VIDEO_WATCHED' },
  { code: 'TAKE_QUIZ', title: 'Take a quiz', icon: 'list-checks', xp: XP.MISSION, completedBy: 'QUIZ_SUBMITTED' },
  { code: 'COMPLETE_LESSON', title: 'Complete a lesson', icon: 'circle-check-big', xp: XP.MISSION, completedBy: 'LESSON_COMPLETED' },
];

export function missionsFor(event: LearningEvent): MissionDef[] {
  return MISSIONS.filter((m) => m.completedBy === event);
}

/** Ledger source id of a mission on a day: one award per mission per day. */
export const missionSourceId = (day: string, code: string): string => `${day}:${code}`;
