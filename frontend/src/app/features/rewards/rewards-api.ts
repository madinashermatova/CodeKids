import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  LucideBookOpen,
  LucideCircleCheckBig,
  LucideCrown,
  LucidePuzzle,
  LucideCirclePlay,
  LucideFlame,
  LucideFootprints,
  LucideIconInput,
  LucideListChecks,
  LucideMedal,
  LucideRotateCcw,
  LucideStar,
  LucideTrophy,
  LucideZap,
} from '@lucide/angular';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';

// Shapes of GET /me/progress and of the rewards returned by quiz submit / heartbeats
// (docs/API.md "Student — XP, achievements, missions", Phase 6). The server decides every
// number; the client only shows them.

export type XpSource = 'LESSON' | 'QUIZ_FIRST_TRY' | 'MODULE' | 'COURSE' | 'MISSION' | 'ACHIEVEMENT' | 'GAME';
export type AchievementTier = 'BRONZE' | 'SILVER' | 'GOLD';

export interface LevelView {
  readonly level: number;
  readonly totalXp: number;
  readonly levelStartXp: number;
  readonly nextLevelXp: number | null;
  /** 0–1 inside the current level. */
  readonly progress: number;
}

export interface Achievement {
  readonly code: string;
  readonly title: string;
  readonly description: string;
  /** Lucide icon name chosen by the server; mapped with ICONS. */
  readonly icon: string;
  readonly tier: AchievementTier;
  readonly xp: number;
}

export interface StudentProgress {
  readonly level: LevelView;
  readonly achievements: readonly (Achievement & { readonly earnedAt: string | null })[];
  readonly missions: {
    readonly day: string;
    readonly items: readonly { readonly code: string; readonly title: string; readonly icon: string; readonly xp: number; readonly completed: boolean }[];
  };
  readonly recentXp: readonly { readonly source: XpSource; readonly sourceId: string; readonly amount: number; readonly createdAt: string }[];
}

/** What one event earned (quiz submit, finished video). */
export interface RewardSummary {
  readonly xpAwarded: number;
  readonly items: readonly { readonly source: XpSource; readonly amount: number }[];
  readonly levelBefore: number;
  readonly level: LevelView;
  readonly achievements: readonly Achievement[];
  readonly missions: readonly { readonly code: string; readonly title: string }[];
}

export const PROGRESS_URL = `${API_BASE}/me/progress`;

/** Server icon names → Lucide icons. Unknown names fall back to a medal. */
const ICONS: Readonly<Record<string, LucideIconInput>> = {
  footprints: LucideFootprints,
  'circle-check-big': LucideCircleCheckBig,
  zap: LucideZap,
  star: LucideStar,
  'book-open': LucideBookOpen,
  'rotate-ccw': LucideRotateCcw,
  flame: LucideFlame,
  trophy: LucideTrophy,
  'circle-play': LucideCirclePlay,
  'list-checks': LucideListChecks,
  puzzle: LucidePuzzle,
  crown: LucideCrown,
};
export const iconFor = (name: string): LucideIconInput => ICONS[name] ?? LucideMedal;

export const TIER_LABEL: Record<AchievementTier, string> = { BRONZE: 'Bronze', SILVER: 'Silver', GOLD: 'Gold' };

export const XP_SOURCE_LABEL: Record<XpSource, string> = {
  LESSON: 'Lesson completed',
  QUIZ_FIRST_TRY: 'First-try bonus',
  MODULE: 'Module completed',
  COURSE: 'Course completed',
  MISSION: 'Daily mission',
  ACHIEVEMENT: 'Achievement',
  GAME: 'Robo Maze level',
};

@Injectable({ providedIn: 'root' })
export class ProgressApi {
  private readonly http = inject(HttpClient);

  get(): Observable<StudentProgress> {
    return this.http.get<ApiResponse<StudentProgress>>(PROGRESS_URL).pipe(map((r) => r.data));
  }
}
