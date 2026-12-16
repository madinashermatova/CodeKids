// View models of the dashboard widgets still waiting for their APIs (weekly activity, games).
// Missions and achievements use the real GET /me/progress since 6.6 (../../rewards/rewards-api.ts).

export interface DayActivity {
  /** Short weekday label, e.g. "Mon". */
  readonly day: string;
  readonly minutes: number;
  readonly isToday: boolean;
}

export interface GamesTeaser {
  readonly levelsCompleted: number;
  readonly levelsTotal: number;
  readonly nextGameTitle: string;
}
