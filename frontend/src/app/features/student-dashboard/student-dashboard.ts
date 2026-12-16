import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBookOpen,
  LucideCircleAlert,
  LucideClock3,
  LucideDynamicIcon,
  LucideFlag,
  LucideListChecks,
  LucideMedal,
  LucidePlay,
  LucideRefreshCw,
  LucideTarget,
  LucideTrophy,
  LucideZap,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { CurrentIdentity } from '../../core/auth';
import { Button, Card, StatTile } from '../../shared/ui';
import { ContinueLearning } from './components/continue-learning/continue-learning';
import { DashboardHero } from './components/dashboard-hero/dashboard-hero';
import { DashboardApi, DashboardView } from './dashboard-api';

/** Formats minutes as "18h 50m" / "45m". */
/** Hint under the "Quizzes passed" tile: average score and attempts, or none yet. */
export function quizHint(stats: DashboardView['stats']): string {
  if (stats.averageQuizScore === null) return 'No quiz attempts yet';
  return `avg ${stats.averageQuizScore}% · ${stats.quizAttempts} ${stats.quizAttempts === 1 ? 'attempt' : 'attempts'}`;
}

export function formatDuration(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}m`;
  return rest === 0 ? `${h}h` : `${h}h ${rest}m`;
}

/**
 * Screen 1 — Student Dashboard on GET /me/dashboard (task 4.6). Real data only (P4-7): XP,
 * missions, the leaderboard and achievements are "coming soon" until their phases.
 */
@Component({
  selector: 'ck-student-dashboard',
  imports: [RouterLink, LucideDynamicIcon, Button, Card, StatTile, DashboardHero, ContinueLearning],
  templateUrl: './student-dashboard.html',
  styleUrl: './student-dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentDashboard {
  private readonly api = inject(DashboardApi);
  protected readonly identity = inject(CurrentIdentity).identity;

  protected readonly data = signal<DashboardView | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly icons = {
    lessons: LucideBookOpen,
    videos: LucidePlay,
    time: LucideClock3,
    courses: LucideFlag,
    quizzes: LucideListChecks,
    alert: LucideCircleAlert,
    retry: LucideRefreshCw,
  };

  protected readonly comingSoon = [
    { icon: LucideZap, title: 'XP & levels', text: 'Earn XP for every lesson and quiz and level up.' },
    { icon: LucideTarget, title: 'Daily missions', text: 'Small goals each day with bonus XP.' },
    { icon: LucideTrophy, title: 'Leaderboard', text: 'See how you rank with other CodeKids.' },
    { icon: LucideMedal, title: 'Achievements', text: 'Collect badges as you learn.' },
  ] as const;

  protected readonly watchTime = computed(() => formatDuration(this.data()?.stats.watchMinutes ?? 0));
  protected readonly quizHint = quizHint;
  protected readonly message = computed(() => {
    const d = this.data();
    if (!d) return 'Let’s see where you left off.';
    if (!d.continueLearning) return d.stats.coursesCompleted > 0 ? 'You have finished every open lesson — amazing work!' : 'New courses are on their way.';
    return d.continueLearning.courseStarted ? 'Ready for the next step? Your lesson is waiting.' : 'Your first lesson is ready — let’s start!';
  });

  private readonly subs = new Subscription();

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => this.subs.unsubscribe());
  }

  protected load(): void {
    this.error.set(null);
    this.subs.add(
      this.api.get().subscribe({
        next: (d) => this.data.set(d),
        error: (e: unknown) => this.error.set(e instanceof ApiError ? e.message : 'Could not load your dashboard.'),
      }),
    );
  }
}
