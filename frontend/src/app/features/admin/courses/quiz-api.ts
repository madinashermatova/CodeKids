import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../../core/api/api';
import { ContentStatus } from './content-api';

// Shapes of /api/v1/admin quiz endpoints (docs/API.md "Admin — quizzes").
export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'CODE_READING' | 'OUTPUT_PREDICTION' | 'LOGIC';
export type CodeLanguage = 'html' | 'css' | 'javascript' | 'typescript';

export const QUESTION_TYPES: readonly { readonly value: QuestionType; readonly label: string; readonly hint: string }[] = [
  { value: 'SINGLE_CHOICE', label: 'Single choice', hint: 'One right answer.' },
  { value: 'MULTIPLE_CHOICE', label: 'Multiple choice', hint: 'One or more right answers; the student picks all of them.' },
  { value: 'TRUE_FALSE', label: 'True / false', hint: 'Two options, one right.' },
  { value: 'CODE_READING', label: 'Code reading', hint: 'The student reads code and answers about it.' },
  { value: 'OUTPUT_PREDICTION', label: 'Output prediction', hint: 'What will this code print or show?' },
  { value: 'LOGIC', label: 'Logic', hint: 'A programming-logic puzzle with one right answer.' },
];
export const TYPE_LABEL = Object.fromEntries(QUESTION_TYPES.map((t) => [t.value, t.label])) as Record<QuestionType, string>;
export const CODE_LANGUAGES: readonly CodeLanguage[] = ['html', 'css', 'javascript', 'typescript'];
/** Mirrors the API rules (quiz-rules.ts on the server, which has the final say). */
export const NEEDS_CODE: ReadonlySet<QuestionType> = new Set(['CODE_READING', 'OUTPUT_PREDICTION']);
export const MAX_OPTIONS = 6;
export const MAX_QUESTIONS = 50;

export interface AdminOption {
  readonly id: string;
  readonly text: string;
  readonly isCorrect: boolean;
}

export interface AdminQuestion {
  readonly id: string;
  readonly type: QuestionType;
  readonly prompt: string;
  readonly codeSnippet: string | null;
  readonly codeLanguage: CodeLanguage | null;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly explanation: string | null;
  readonly points: number;
  readonly sortOrder: number;
  readonly options: readonly AdminOption[];
}

export interface AdminQuiz {
  readonly lessonId: string;
  readonly lessonStatus: ContentStatus;
  readonly passingScore: number;
  readonly attemptsPerSet: number;
  readonly shuffleQuestions: boolean;
  readonly totalPoints: number;
  /** Student attempts so far; while > 0 the questions cannot change (QUIZ_IN_USE), only the rules. */
  readonly attemptCount: number;
  readonly questions: readonly AdminQuestion[];
  readonly updatedAt: string;
}

export interface QuizSettings {
  readonly passingScore?: number;
  readonly attemptsPerSet?: number;
  readonly shuffleQuestions?: boolean;
}

export interface QuestionInput {
  readonly type: QuestionType;
  readonly prompt: string;
  readonly codeSnippet: string | null;
  readonly codeLanguage: CodeLanguage | null;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly explanation: string | null;
  readonly points: number;
  readonly options: readonly { readonly text: string; readonly isCorrect: boolean }[];
}

export const QUIZ_URLS = {
  quiz: (lessonId: string) => `${API_BASE}/admin/lessons/${lessonId}/quiz`,
  question: (id: string) => `${API_BASE}/admin/questions/${id}`,
};

@Injectable({ providedIn: 'root' })
export class QuizApi {
  private readonly http = inject(HttpClient);

  private data<T>(o: Observable<ApiResponse<T>>): Observable<T> {
    return o.pipe(map((r) => r.data));
  }

  get(lessonId: string): Observable<AdminQuiz> {
    return this.data(this.http.get<ApiResponse<AdminQuiz>>(QUIZ_URLS.quiz(lessonId)));
  }
  saveSettings(lessonId: string, settings: QuizSettings): Observable<AdminQuiz> {
    return this.data(this.http.put<ApiResponse<AdminQuiz>>(QUIZ_URLS.quiz(lessonId), settings));
  }
  remove(lessonId: string): Observable<void> {
    return this.http.delete<void>(QUIZ_URLS.quiz(lessonId));
  }
  addQuestion(lessonId: string, input: QuestionInput): Observable<AdminQuiz> {
    return this.data(this.http.post<ApiResponse<AdminQuiz>>(`${QUIZ_URLS.quiz(lessonId)}/questions`, input));
  }
  replaceQuestion(id: string, input: QuestionInput): Observable<AdminQuiz> {
    return this.data(this.http.put<ApiResponse<AdminQuiz>>(QUIZ_URLS.question(id), input));
  }
  removeQuestion(id: string): Observable<AdminQuiz> {
    return this.data(this.http.delete<ApiResponse<AdminQuiz>>(QUIZ_URLS.question(id)));
  }
  reorder(lessonId: string, ids: readonly string[]): Observable<AdminQuiz> {
    return this.data(this.http.put<ApiResponse<AdminQuiz>>(`${QUIZ_URLS.quiz(lessonId)}/questions/order`, { ids }));
  }
}
