import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../../core/api/api';

// GET/PUT /admin/ranking-settings (docs/API.md "Admin — ranking settings", task 7.4).
export interface RankingSettings {
  readonly weightQuality: number;
  readonly weightProgress: number;
  readonly weightConsistency: number;
  readonly weightAchievements: number;
  readonly courseWeightQuality: number;
  readonly courseWeightProgress: number;
  readonly courseWeightConsistency: number;
  readonly weeklyLessonTarget: number;
  readonly monthlyLessonTarget: number;
  readonly factorFirstAttempt: number;
  readonly factorSecondAttempt: number;
  readonly factorLaterAttempt: number;
  readonly factorAfterRewatch: number;
}

export type RankingField = keyof RankingSettings;

export const RANKING_URL = `${API_BASE}/admin/ranking-settings`;

@Injectable({ providedIn: 'root' })
export class RankingApi {
  private readonly http = inject(HttpClient);

  get(): Observable<RankingSettings & { readonly updatedAt: string }> {
    return this.http.get<ApiResponse<RankingSettings & { updatedAt: string }>>(RANKING_URL).pipe(map((r) => r.data));
  }

  save(settings: RankingSettings): Observable<RankingSettings & { readonly updatedAt: string }> {
    return this.http.put<ApiResponse<RankingSettings & { updatedAt: string }>>(RANKING_URL, settings).pipe(map((r) => r.data));
  }
}
