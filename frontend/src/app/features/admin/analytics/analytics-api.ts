import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../../core/api/api';

// GET /admin/analytics (docs/API.md "Admin — analytics", task 9.1).

export interface DayPoint {
  readonly day: string;
  readonly activeStudents: number;
  readonly lessonsCompleted: number;
  readonly quizAttempts: number;
}

export interface LessonStats {
  readonly id: string;
  readonly title: string;
  readonly started: number;
  readonly completed: number;
  readonly quizAttempts: number;
  readonly averageScore: number | null;
  readonly lockedNow: number;
}

export interface CourseStats {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly students: { readonly started: number; readonly completed: number };
  readonly lessons: readonly LessonStats[];
}

export interface HardQuestion {
  readonly questionId: string;
  readonly lessonTitle: string;
  readonly prompt: string;
  readonly answers: number;
  readonly wrongPercent: number;
}

export interface GameLevelStats {
  readonly code: string;
  readonly number: number;
  readonly title: string;
  readonly solved: number;
  readonly averageStars: number | null;
}

export interface InactiveStudent {
  readonly id: string;
  readonly publicDisplayName: string;
  readonly lastActivityAt: string | null;
}

export interface Analytics {
  readonly windowDays: number;
  readonly activity: readonly DayPoint[];
  readonly courses: readonly CourseStats[];
  readonly hardQuestions: readonly HardQuestion[];
  readonly games: { readonly studentsPlaying: number; readonly levels: readonly GameLevelStats[] };
  readonly inactive: { readonly thresholdDays: number; readonly total: number; readonly students: readonly InactiveStudent[] };
  readonly generatedAt: string;
}

export const ANALYTICS_URL = `${API_BASE}/admin/analytics`;

@Injectable({ providedIn: 'root' })
export class AnalyticsApi {
  private readonly http = inject(HttpClient);

  get(): Observable<Analytics> {
    return this.http.get<ApiResponse<Analytics>>(ANALYTICS_URL).pipe(map((r) => r.data));
  }
}
