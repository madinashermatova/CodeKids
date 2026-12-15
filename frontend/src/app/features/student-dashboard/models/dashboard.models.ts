// View models of the dashboard widgets still waiting for their APIs (missions, weekly
// activity, achievements, games). Since 4.6 the page shows "coming soon" cards instead (P4-7);
// the real dashboard response lives in ../dashboard-api.ts.

export interface DayActivity {
  /** Short weekday label, e.g. "Mon". */
  readonly day: string;
  readonly minutes: number;
  readonly isToday: boolean;
}

export type MissionCode = 'complete-lesson' | 'pass-quiz' | 'solve-challenge' | 'earn-xp';

export interface DailyMission {
  readonly code: MissionCode;
  readonly title: string;
  readonly progress: number;
  readonly target: number;
  readonly xpReward: number;
}

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'special';

export type AchievementCode =
  | 'first-steps'
  | 'quiz-ace'
  | 'streak'
  | 'html-explorer'
  | 'bug-hunter'
  | 'night-owl';

export interface RecentAchievement {
  readonly code: AchievementCode;
  readonly title: string;
  readonly tier: AchievementTier;
  readonly earnedLabel: string;
}

export interface GamesTeaser {
  readonly levelsCompleted: number;
  readonly levelsTotal: number;
  readonly nextGameTitle: string;
}
