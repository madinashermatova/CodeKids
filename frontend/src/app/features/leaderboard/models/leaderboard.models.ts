import { CkAvatarTheme } from '../../../shared/ui';

// Shapes of GET /api/v1/leaderboard (docs/API.md "Student — leaderboard", Phase 7).
// A row contains ONLY public fields (P7-4, spec §17.8): never ids, usernames, emails or phones.

export type LeaderboardPeriod = 'WEEK' | 'MONTH' | 'ALL_TIME';

export interface LeaderboardEntry {
  readonly rank: number;
  readonly publicDisplayName: string;
  readonly avatarTheme: CkAvatarTheme;
  readonly level: number;
  readonly xp: number;
  readonly badges: number;
  /** Learning Score 0–1000 (P7-1). */
  readonly score: number;
  readonly isYou: boolean;
}

export interface ScoreBreakdown {
  readonly quality: number;
  readonly progress: number;
  readonly consistency: number;
  /** null on course boards. */
  readonly achievements: number | null;
  readonly lessons: number;
  readonly weights: { readonly quality: number; readonly progress: number; readonly consistency: number; readonly achievements: number | null };
}

export interface LeaderboardView {
  readonly board: LeaderboardPeriod | 'COURSE';
  readonly course: { readonly slug: string; readonly title: string } | null;
  readonly from: string | null;
  readonly totalRanked: number;
  readonly entries: readonly LeaderboardEntry[];
  readonly you: {
    readonly eligible: boolean;
    readonly row: LeaderboardEntry | null;
    readonly breakdown: ScoreBreakdown | null;
    readonly nextAbove: { readonly rank: number; readonly gap: number } | null;
  };
  readonly generatedAt: string;
}
