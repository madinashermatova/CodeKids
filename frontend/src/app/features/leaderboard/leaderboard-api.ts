import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';
import { LeaderboardPeriod, LeaderboardView } from './models/leaderboard.models';

export const LEADERBOARD_URL = `${API_BASE}/leaderboard`;

@Injectable({ providedIn: 'root' })
export class LeaderboardApi {
  private readonly http = inject(HttpClient);

  /** `course` (a course slug) switches to that course's board. */
  get(period: LeaderboardPeriod, course: string | null = null, limit = 50): Observable<LeaderboardView> {
    let params = new HttpParams().set('period', period).set('limit', limit);
    if (course) params = params.set('course', course);
    return this.http.get<ApiResponse<LeaderboardView>>(LEADERBOARD_URL, { params }).pipe(map((r) => r.data));
  }
}
