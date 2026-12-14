// Quiz view models. Draft shapes for the Phase 5 quiz API.
// IMPORTANT: questions sent to the client NEVER contain correctness data.

export type QuestionType =
  | 'single'
  | 'multiple'
  | 'true-false'
  | 'code-reading'
  | 'output-prediction'
  | 'logic';

export interface QuizOption {
  readonly id: string;
  readonly text: string;
}

export interface QuizQuestion {
  readonly id: string;
  readonly type: QuestionType;
  readonly prompt: string;
  readonly code?: string;
  /** true → several options may be selected. */
  readonly multiSelect: boolean;
  readonly options: readonly QuizOption[];
}

/** Rules and the student's current standing, decided by the server. */
export interface QuizStatus {
  readonly quizId: string;
  readonly questionCount: number;
  readonly passingScore: number;
  readonly attemptsPerSet: number;
  /** 1-based number of the attempt set (a new set starts after each verified rewatch). */
  readonly attemptSet: number;
  readonly attemptsUsedInSet: number;
  readonly passed: boolean;
  readonly bestScore: number | null;
  /** The lesson video must be (re)watched before attempts are allowed. */
  readonly videoRequired: boolean;
  /** All attempts in the set failed; a rewatch unlocks the next set. */
  readonly lockedForRewatch: boolean;
}

export type QuizAnswers = Readonly<Record<string, readonly string[]>>;

export interface QuestionFeedback {
  readonly questionId: string;
  readonly correct: boolean;
  /**
   * Full explanation and correct options are revealed only once the quiz is passed,
   * so a failed attempt cannot simply be memorised for the next one.
   */
  readonly explanation: string | null;
  readonly correctOptionIds: readonly string[] | null;
  /** Answer-free nudge for an incorrect question while the quiz is not yet passed. */
  readonly hint: string | null;
}

export interface QuizAttemptResult {
  readonly attemptNumber: number;
  readonly scorePercent: number;
  readonly correctCount: number;
  readonly questionCount: number;
  readonly passed: boolean;
  readonly xpAwarded: number;
  readonly feedback: readonly QuestionFeedback[];
  readonly status: QuizStatus;
}
