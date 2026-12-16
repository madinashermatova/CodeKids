import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';
import { LessonState } from '../courses/learning-api';

/** GET /me/dashboard (docs/API.md "Student — dashboard"). Only facts the server records. */
export interface ContinueLearningView {
  readonly course: { readonly slug: string; readonly title: string };
  readonly module: { readonly title: string };
  readonly lesson: { readonly id: string; readonly title: string; readonly estimatedMinutes: number; readonly state: LessonState };
  readonly lessonNumber: number;
  readonly lessonsInCourse: number;
  readonly lessonsCompleted: number;
  readonly courseStarted: boolean;
}

export interface DashboardView {
  readonly continueLearning: ContinueLearningView | null;
  readonly stats: {
    readonly lessonsCompleted: number;
    readonly videosWatched: number;
    /** Video time credited by the server, in whole minutes. */
    readonly watchMinutes: number;
    readonly coursesStarted: number;
    readonly coursesCompleted: number;
    /** Submitted quiz attempts (task 5.7). */
    readonly quizAttempts: number;
    /** Lessons whose quiz was passed. */
    readonly quizzesPassed: number;
    /** 0–100, one decimal; null without attempts. */
    readonly averageQuizScore: number | null;
  };
}

export const DASHBOARD_URL = `${API_BASE}/me/dashboard`;

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);

  get(): Observable<DashboardView> {
    return this.http.get<ApiResponse<DashboardView>>(DASHBOARD_URL).pipe(map((r) => r.data));
  }
}
