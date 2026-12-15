import type { ErrorDetail } from '../common/app-exception';
import type { LessonProgressStatus, QuestionType } from '../generated/prisma/enums';

/**
 * Phase 5 quiz rules as pure functions (decisions P5-2…P5-6). The quiz service only loads
 * rows, calls these, and writes the outcome inside one transaction; nothing here trusts the
 * client. Unit tests: quiz-engine.spec.ts.
 */

/** Everything except multiple-choice has exactly one right answer (same rule as the admin editor). */
export const isSingleAnswer = (type: QuestionType): boolean => type !== 'MULTIPLE_CHOICE';

export interface GradableQuestion {
  readonly id: string;
  readonly type: QuestionType;
  readonly points: number;
  readonly optionIds: readonly string[];
  readonly correctOptionIds: readonly string[];
}

export interface GradedAnswer {
  readonly questionId: string;
  /** De-duplicated, in the order the student sent them. */
  readonly selectedOptionIds: string[];
  readonly isCorrect: boolean;
  readonly pointsAwarded: number;
}

export interface GradedAttempt {
  readonly answers: GradedAnswer[];
  readonly pointsEarned: number;
  readonly pointsTotal: number;
  /** floor(earned × 100 / total), for display only. */
  readonly scorePercent: number;
  readonly passed: boolean;
}

export type GradeOutcome = { readonly ok: true; readonly result: GradedAttempt } | { readonly ok: false; readonly problems: ErrorDetail[] };

/** P5-3: pass when earned × 100 ≥ passingScore × total — integer maths, no rounding (matches the DB check). */
export function isPassing(pointsEarned: number, pointsTotal: number, passingScore: number): boolean {
  return pointsTotal > 0 && pointsEarned * 100 >= passingScore * pointsTotal;
}

export function scorePercent(pointsEarned: number, pointsTotal: number): number {
  return pointsTotal > 0 ? Math.floor((pointsEarned * 100) / pointsTotal) : 0;
}

/** P5-3: all-or-nothing — the chosen set must equal the correct set exactly. */
export function isExactMatch(selected: readonly string[], correct: readonly string[]): boolean {
  const chosen = new Set(selected);
  return chosen.size === correct.length && correct.every((id) => chosen.has(id));
}

/**
 * Grades a whole submission (P5-2: every question answered, sent at once). Refuses — rather
 * than scoring as wrong — answers that could only come from a broken or forged client: missing
 * or unknown questions, option ids from another question, or several options on a
 * single-answer question. All problems are returned together.
 */
export function gradeAttempt(
  questions: readonly GradableQuestion[],
  submitted: ReadonlyMap<string, readonly string[]>,
  passingScore: number,
): GradeOutcome {
  const problems: ErrorDetail[] = [];
  const known = new Set(questions.map((q) => q.id));
  for (const id of submitted.keys()) if (!known.has(id)) problems.push({ field: `answers.${id}`, issue: 'is not a question of this attempt' });

  const answers: GradedAnswer[] = [];
  for (const q of questions) {
    const raw = submitted.get(q.id);
    const field = `answers.${q.id}`;
    if (!raw || raw.length === 0) {
      problems.push({ field, issue: 'answer every question' });
      continue;
    }
    const selected = [...new Set(raw)];
    const options = new Set(q.optionIds);
    if (selected.some((id) => !options.has(id))) {
      problems.push({ field, issue: 'contains an option of another question' });
      continue;
    }
    if (isSingleAnswer(q.type) && selected.length !== 1) {
      problems.push({ field, issue: 'choose exactly one option' });
      continue;
    }
    const isCorrect = isExactMatch(selected, q.correctOptionIds);
    answers.push({ questionId: q.id, selectedOptionIds: selected, isCorrect, pointsAwarded: isCorrect ? q.points : 0 });
  }
  if (problems.length > 0) return { ok: false, problems };

  const pointsTotal = questions.reduce((sum, q) => sum + q.points, 0);
  const pointsEarned = answers.reduce((sum, a) => sum + a.pointsAwarded, 0);
  return {
    ok: true,
    result: { answers, pointsEarned, pointsTotal, scorePercent: scorePercent(pointsEarned, pointsTotal), passed: isPassing(pointsEarned, pointsTotal, passingScore) },
  };
}

/** Why a new attempt cannot start. */
export type AttemptBlock =
  /** The lesson's video is not watched in the current cycle (also: no progress row yet). */
  | 'VIDEO_NOT_WATCHED'
  /** All attempts of the set failed; a rewatch opens the next set (P5-5). */
  | 'QUIZ_LOCKED'
  /** Already passed; the result stays viewable but there is no retake (P5-6). */
  | 'QUIZ_PASSED'
  /** The quiz has no questions (cannot happen for published lessons; defensive). */
  | 'QUIZ_EMPTY';

export interface AttemptGateInput {
  /** null = the student has no progress row for the lesson yet. */
  readonly status: LessonProgressStatus | null;
  readonly questionCount: number;
  /** The student has an OPEN attempt for this quiz. */
  readonly hasOpenAttempt: boolean;
  /** Attempts already started in the current set (OPEN or SUBMITTED). */
  readonly usedInSet: number;
  /** Current quiz setting. */
  readonly attemptsPerSet: number;
}

export type AttemptGate =
  | { readonly kind: 'RESUME' }
  | { readonly kind: 'START'; readonly attemptNumber: number }
  /** The set is used up under the current setting (the admin lowered it): lock now (P5-5). */
  | { readonly kind: 'LOCK_NOW' }
  | { readonly kind: 'BLOCKED'; readonly reason: AttemptBlock };

/** P5-2: an open attempt is always resumed; otherwise the next number in the set starts. */
export function attemptGate(i: AttemptGateInput): AttemptGate {
  if (i.status === 'COMPLETED') return { kind: 'BLOCKED', reason: 'QUIZ_PASSED' };
  if (i.hasOpenAttempt) return { kind: 'RESUME' };
  if (i.status === 'QUIZ_LOCKED') return { kind: 'BLOCKED', reason: 'QUIZ_LOCKED' };
  if (i.status !== 'VIDEO_WATCHED') return { kind: 'BLOCKED', reason: 'VIDEO_NOT_WATCHED' };
  if (i.questionCount < 1) return { kind: 'BLOCKED', reason: 'QUIZ_EMPTY' };
  if (i.usedInSet >= i.attemptsPerSet) return { kind: 'LOCK_NOW' };
  return { kind: 'START', attemptNumber: i.usedInSet + 1 };
}

/** What a submitted attempt does to the lesson (P5-5, P5-6). */
export type SubmitEffect = 'COMPLETE_LESSON' | 'LOCK_QUIZ' | 'NONE';

/** `attemptsPerSet` is the value stored on the attempt (settings at start, P5-3). */
export function submitEffect(passed: boolean, attemptNumber: number, attemptsPerSet: number): SubmitEffect {
  if (passed) return 'COMPLETE_LESSON';
  return attemptNumber >= attemptsPerSet ? 'LOCK_QUIZ' : 'NONE';
}

/** Attempts left in the set after `usedInSet` were started. */
export function attemptsLeft(usedInSet: number, attemptsPerSet: number): number {
  return Math.max(0, attemptsPerSet - usedInSet);
}

/** Fisher–Yates with an injectable source: `randomInt(n)` returns 0 ≤ k < n. Returns a copy. */
export function shuffled<T>(items: readonly T[], randomInt: (n: number) => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface OrderableQuestion {
  readonly id: string;
  /** Option ids in the admin's order. */
  readonly optionIds: readonly string[];
}

/**
 * P5-2: the order shown in one attempt, stored on the attempt so a resumed attempt looks the
 * same. Without `shuffle` the admin's order is kept. True/false options are never shuffled
 * ("True" stays first).
 */
export function attemptOrder(
  questions: readonly (OrderableQuestion & { readonly type: QuestionType })[],
  shuffle: boolean,
  randomInt: (n: number) => number,
): { questionOrder: string[]; optionOrder: Record<string, string[]> } {
  const qs = shuffle ? shuffled(questions, randomInt) : [...questions];
  const optionOrder: Record<string, string[]> = {};
  for (const q of qs) optionOrder[q.id] = shuffle && q.type !== 'TRUE_FALSE' ? shuffled(q.optionIds, randomInt) : [...q.optionIds];
  return { questionOrder: qs.map((q) => q.id), optionOrder };
}
