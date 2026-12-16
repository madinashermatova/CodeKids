import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';
import type { LessonState } from '../courses/learning-api';
import type { RewardSummary } from '../rewards/rewards-api';

// Shapes of the student quiz API (docs/API.md "Student — quiz attempts", task 5.3).
// Questions never carry correctness data; grading, limits and locking happen on the server.

export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'CODE_READING' | 'OUTPUT_PREDICTION' | 'LOGIC';

export type QuizBlock = 'VIDEO_NOT_WATCHED' | 'QUIZ_LOCKED' | 'QUIZ_PASSED' | 'QUIZ_EMPTY';

export interface QuizState {
  readonly lessonState: LessonState;
  readonly questionCount: number;
  readonly passingScore: number;
  readonly attemptsPerSet: number;
  readonly attemptSet: number;
  readonly attemptsUsed: number;
  readonly attemptsLeft: number;
  readonly canStart: boolean;
  readonly blockedReason: QuizBlock | null;
  readonly openAttemptId: string | null;
  readonly lastAttempt: {
    readonly id: string;
    readonly attemptSet: number;
    readonly attemptNumber: number;
    readonly scorePercent: number;
    readonly passed: boolean;
    readonly submittedAt: string;
  } | null;
  readonly passedAttemptId: string | null;
}

export interface QuizQuestion {
  readonly id: string;
  readonly type: QuestionType;
  /** Several options may be chosen. */
  readonly multiple: boolean;
  readonly prompt: string;
  readonly codeSnippet: string | null;
  readonly codeLanguage: string | null;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly points: number;
  readonly options: readonly { readonly id: string; readonly text: string }[];
}

interface AttemptBase {
  readonly id: string;
  readonly lessonId: string;
  readonly attemptSet: number;
  readonly attemptNumber: number;
  readonly attemptsPerSet: number;
  readonly passingScore: number;
  readonly startedAt: string;
}

export interface OpenAttempt extends AttemptBase {
  readonly status: 'OPEN';
  readonly questions: readonly QuizQuestion[];
}

export interface ResultQuestion extends Omit<QuizQuestion, 'options'> {
  /** `correct` is present only on a passed attempt (P5-4). */
  readonly options: readonly { readonly id: string; readonly text: string; readonly correct?: boolean }[];
  readonly selectedOptionIds: readonly string[];
  readonly answeredCorrectly: boolean;
  readonly pointsAwarded: number;
  /** Only on a passed attempt. */
  readonly explanation?: string | null;
}

export interface AttemptResult extends AttemptBase {
  readonly status: 'SUBMITTED';
  readonly submittedAt: string;
  readonly pointsEarned: number;
  readonly pointsTotal: number;
  readonly scorePercent: number;
  readonly passed: boolean;
  readonly lessonState: LessonState;
  readonly attemptsLeft: number;
  readonly questions: readonly ResultQuestion[];
  /** XP, missions and badges this submission earned (Phase 6); null when re-read. */
  readonly rewards: RewardSummary | null;
}

export type Attempt = OpenAttempt | AttemptResult;

export interface SubmittedAnswer {
  readonly questionId: string;
  readonly optionIds: readonly string[];
}

export const QUIZ_URLS = {
  state: (lessonId: string) => `${API_BASE}/lessons/${lessonId}/quiz`,
  start: (lessonId: string) => `${API_BASE}/lessons/${lessonId}/quiz/attempts`,
  attempt: (id: string) => `${API_BASE}/attempts/${id}`,
  submit: (id: string) => `${API_BASE}/attempts/${id}/submit`,
};

@Injectable({ providedIn: 'root' })
export class QuizApi {
  private readonly http = inject(HttpClient);

  state(lessonId: string): Observable<QuizState> {
    return this.http.get<ApiResponse<QuizState>>(QUIZ_URLS.state(lessonId)).pipe(map((r) => r.data));
  }

  /** Starts the next attempt, or returns the open one unchanged. */
  start(lessonId: string): Observable<OpenAttempt> {
    return this.http.post<ApiResponse<OpenAttempt>>(QUIZ_URLS.start(lessonId), {}).pipe(map((r) => r.data));
  }

  attempt(id: string): Observable<Attempt> {
    return this.http.get<ApiResponse<Attempt>>(QUIZ_URLS.attempt(id)).pipe(map((r) => r.data));
  }

  submit(id: string, answers: readonly SubmittedAnswer[]): Observable<AttemptResult> {
    return this.http.post<ApiResponse<AttemptResult>>(QUIZ_URLS.submit(id), { answers }).pipe(map((r) => r.data));
  }
}
