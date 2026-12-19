import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';

/** One calendar day (Asia/Tashkent, like missions) of XP earned. */
export interface ActivityDay {
  readonly date: string;
  readonly xp: number;
  readonly events: number;
}

/** GET /me/activity (docs/API.md): the last 12 weeks, oldest first, plus streaks. */
export interface ActivityView {
  readonly days: readonly ActivityDay[];
  readonly currentStreak: number;
  readonly longestStreak: number;
}

export const ACTIVITY_URL = `${API_BASE}/me/activity`;

@Injectable({ providedIn: 'root' })
export class ActivityApi {
  private readonly http = inject(HttpClient);

  get(): Observable<ActivityView> {
    return this.http.get<ApiResponse<ActivityView>>(ACTIVITY_URL).pipe(map((r) => r.data));
  }
}
