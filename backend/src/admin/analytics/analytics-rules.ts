// Pure helpers of the admin analytics (task 9.1). Days are Asia/Tashkent calendar days (UTC+5).

export const ACTIVITY_DAYS = 30;
/** An active student with nothing done for this many days is listed as inactive. */
export const INACTIVE_DAYS = 14;
/** A question needs this many graded answers before its wrong-answer rate means anything. */
export const MIN_ANSWERS = 3;
export const HARD_QUESTION_LIMIT = 10;
export const INACTIVE_LIST_LIMIT = 20;

const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The Tashkent calendar day of an instant, YYYY-MM-DD. */
export function dayOf(at: Date): string {
  return new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** The last `count` Tashkent days ending with today's, oldest first. */
export function lastDays(now: Date, count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) out.push(dayOf(new Date(now.getTime() - i * DAY_MS)));
  return out;
}

/** First instant (UTC) of a Tashkent day given as YYYY-MM-DD. */
export function dayStart(day: string): Date {
  return new Date(Date.parse(`${day}T00:00:00Z`) - OFFSET_MS);
}

export interface DayPoint {
  readonly day: string;
  readonly activeStudents: number;
  readonly lessonsCompleted: number;
  readonly quizAttempts: number;
}

export interface StudentEvent {
  readonly studentId: string;
  readonly at: Date;
}

/**
 * One point per day. A student is "active" on a day when they completed a lesson, submitted a
 * quiz attempt or finished a video cycle that day; each student counts once per day.
 */
export function activitySeries(days: readonly string[], completions: readonly StudentEvent[], attempts: readonly StudentEvent[], videos: readonly StudentEvent[]): DayPoint[] {
  const active = new Map<string, Set<string>>(days.map((d) => [d, new Set()]));
  const completed = new Map<string, number>(days.map((d) => [d, 0]));
  const submitted = new Map<string, number>(days.map((d) => [d, 0]));
  const note = (events: readonly StudentEvent[], counter?: Map<string, number>) => {
    for (const e of events) {
      const d = dayOf(e.at);
      active.get(d)?.add(e.studentId);
      if (counter?.has(d)) counter.set(d, counter.get(d)! + 1);
    }
  };
  note(completions, completed);
  note(attempts, submitted);
  note(videos);
  return days.map((day) => ({ day, activeStudents: active.get(day)!.size, lessonsCompleted: completed.get(day)!, quizAttempts: submitted.get(day)! }));
}

/** Share of wrong answers in percent, one decimal. */
export function wrongPercent(wrong: number, total: number): number {
  return total === 0 ? 0 : Math.round((wrong * 1000) / total) / 10;
}

/** Mean rounded to one decimal; null when there is nothing to average. */
export function mean1(value: number | null): number | null {
  return value === null ? null : Math.round(value * 10) / 10;
}

export function isInactive(lastActivityAt: Date | null, now: Date): boolean {
  return lastActivityAt === null || now.getTime() - lastActivityAt.getTime() >= INACTIVE_DAYS * DAY_MS;
}

export function shorten(text: string, max = 140): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
