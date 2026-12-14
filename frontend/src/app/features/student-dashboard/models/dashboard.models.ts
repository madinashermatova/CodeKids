// View models for the student dashboard. Draft shapes for the future
// GET /api/v1/me/dashboard response; finalised with the backend in Phase 4.
import { CkAvatarTheme } from '../../../shared/ui';
import { LeaderboardEntry } from '../../leaderboard/models/leaderboard.models';

export interface DashboardStudent {
  readonly firstName: string;
  readonly displayName: string;
  readonly avatarTheme: CkAvatarTheme;
  readonly level: number;
  readonly xp: number;
  /** XP total at which the current level started. */
  readonly levelStartXp: number;
  /** XP total needed for the next level. */
  readonly nextLevelXp: number;
  readonly streakDays: number;
}

export interface ContinueLearning {
  readonly courseTitle: string;
  readonly courseCode: CourseCode;
  readonly moduleTitle: string;
  readonly lessonTitle: string;
  readonly lessonNumber: number;
  readonly lessonsInCourse: number;
  readonly lessonsCompleted: number;
  readonly estimatedMinutes: number;
  readonly lessonPath: string;
}

export type CourseCode = 'html' | 'css' | 'javascript' | 'angular' | 'react' | 'frontend-path';

export interface LearningStats {
  readonly lessonsCompleted: number;
  readonly learningMinutes: number;
  /** Passed quizzes / attempted quizzes, 0–100. */
  readonly quizSuccessRate: number;
  readonly quizzesPassed: number;
}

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

export interface StudentDashboardData {
  readonly student: DashboardStudent;
  readonly continueLearning: ContinueLearning;
  readonly stats: LearningStats;
  readonly weeklyActivity: readonly DayActivity[];
  readonly missions: readonly DailyMission[];
  readonly leaderboard: {
    readonly top: readonly LeaderboardEntry[];
    /** Present when the current student is not in `top`. */
    readonly currentStudent: LeaderboardEntry | null;
  };
  readonly achievements: readonly RecentAchievement[];
  readonly games: GamesTeaser;
}
