import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LucideBookOpen, LucideClock3, LucideTarget, LucideTrophy } from '@lucide/angular';
import { StatTile } from '../../shared/ui';
import { ContinueLearning } from './components/continue-learning/continue-learning';
import { DailyMissions } from './components/daily-missions/daily-missions';
import { DashboardHero } from './components/dashboard-hero/dashboard-hero';
import { GamesPromo } from './components/games-promo/games-promo';
import { LeaderboardPreview } from './components/leaderboard-preview/leaderboard-preview';
import { RecentAchievements } from './components/recent-achievements/recent-achievements';
import { WeeklyActivity } from './components/weekly-activity/weekly-activity';
import { CurrentIdentity, StudentIdentity } from '../../core/auth';
import { MOCK_DASHBOARD } from './mock/dashboard.mock';
import { StudentDashboardData } from './models/dashboard.models';

/** Formats minutes as "18h 50m" / "45m". */
export function formatDuration(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}m`;
  return rest === 0 ? `${h}h` : `${h}h ${rest}m`;
}

function withIdentity(data: StudentDashboardData, you: StudentIdentity): StudentDashboardData {
  const me = data.leaderboard.currentStudent;
  return {
    ...data,
    student: { ...data.student, firstName: you.firstName, displayName: you.displayName, avatarTheme: you.avatarTheme },
    leaderboard: {
      ...data.leaderboard,
      currentStudent: me ? { ...me, displayName: you.displayName, avatarTheme: you.avatarTheme } : null,
    },
  };
}

/** Screen 1 — Student Dashboard (Phase 1 prototype). */
@Component({
  selector: 'ck-student-dashboard',
  imports: [
    StatTile,
    DashboardHero,
    ContinueLearning,
    WeeklyActivity,
    DailyMissions,
    LeaderboardPreview,
    RecentAchievements,
    GamesPromo,
  ],
  templateUrl: './student-dashboard.html',
  styleUrl: './student-dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentDashboard {
  // ⚠️ MOCK: Phase 1 prototype. Phase 4 replaces this with a DashboardService (GET /me/dashboard)
  // and adds loading / error states.
  // The signed-in student's name and avatar are real (CurrentIdentity); everything else is sample.
  private readonly identity = inject(CurrentIdentity).identity;
  protected readonly data = computed<StudentDashboardData>(() => withIdentity(MOCK_DASHBOARD, this.identity()));

  protected readonly icons = {
    lessons: LucideBookOpen,
    time: LucideClock3,
    quiz: LucideTarget,
    level: LucideTrophy,
  };

  protected readonly learningTime = computed(() => formatDuration(this.data().stats.learningMinutes));
}
