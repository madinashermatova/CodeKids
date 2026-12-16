import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';

/** Response of GET /api/v1/admin/dashboard (docs/API.md "Admin — dashboard"). */
export interface AdminDashboard {
  readonly students: {
    readonly total: number;
    readonly active: number;
    readonly inactive: number;
    readonly signedInLast7Days: number;
    readonly createdLast30Days: number;
  };
  readonly content: {
    readonly courses: { readonly draft: number; readonly published: number; readonly archived: number };
    readonly modules: number;
    readonly lessons: { readonly total: number; readonly published: number };
    readonly lessonsWithVideo: number;
    readonly lessonsWithQuiz: number;
    readonly questions: number;
  };
  /** Learning and quiz results over all students (5.5). */
  readonly learning: {
    readonly lessonsCompleted: number;
    readonly quizAttempts: number;
    readonly quizAttemptsPassed: number;
    /** 0–100, one decimal; null without submitted attempts. */
    readonly averageQuizScore: number | null;
    readonly quizzesLocked: number;
    /** Phase 6: XP paid to all students and badges earned. */
    readonly xpAwarded: number;
    readonly achievementsEarned: number;
  };
  readonly recentActivity: readonly AdminActivity[];
  readonly generatedAt: string;
}

export interface AdminActivity {
  readonly id: string;
  readonly action: string;
  readonly createdAt: string;
  readonly student: { readonly id: string; readonly publicDisplayName: string } | null;
}

export const ADMIN_URLS = {
  dashboard: `${API_BASE}/admin/dashboard`,
} as const;

/** HTTP layer for the SUPER_ADMIN endpoints. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  dashboard(): Observable<AdminDashboard> {
    return this.http.get<ApiResponse<AdminDashboard>>(ADMIN_URLS.dashboard).pipe(map((r) => r.data));
  }
}
