import { CkAvatarTheme } from '../../../shared/ui';

/**
 * Public leaderboard entry. Contains ONLY public fields (docs/PROJECT_SPEC.md §6):
 * never email, phone, real full name or any private account data.
 */
export interface LeaderboardEntry {
  readonly rank: number;
  readonly displayName: string;
  readonly avatarTheme: CkAvatarTheme;
  readonly level: number;
  /** XP for the selected period (week / all time). */
  readonly xp: number;
  readonly isCurrentStudent: boolean;
}

/** Ranking period (docs/PROJECT_SPEC.md §6: weekly · monthly · overall). */
export type LeaderboardPeriod = 'weekly' | 'monthly' | 'overall';

/** `null` = all courses; otherwise a public course code. */
export type LeaderboardCourseFilter = string | null;

export interface LeaderboardQuery {
  readonly period: LeaderboardPeriod;
  readonly courseCode: LeaderboardCourseFilter;
}

/** A full leaderboard row: public entry plus a public achievement indicator. */
export interface LeaderboardStanding extends LeaderboardEntry {
  readonly achievementCount: number;
}

export interface LeaderboardCourseOption {
  readonly code: string;
  readonly title: string;
}

export interface LeaderboardResult {
  readonly query: LeaderboardQuery;
  /** Top of the ranking (limited page). */
  readonly entries: readonly LeaderboardStanding[];
  /** The signed-in student's own standing; `null` if they earned no XP in this period. */
  readonly currentStudent: LeaderboardStanding | null;
  /** The student ranked directly above the current student (for "XP to pass"), if any. */
  readonly nextAbove: LeaderboardStanding | null;
  readonly participantCount: number;
}
