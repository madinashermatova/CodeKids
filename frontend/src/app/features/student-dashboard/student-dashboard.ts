import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBookOpen,
  LucideCircleAlert,
  LucideClock3,
  LucideDynamicIcon,
  LucideFlag,
  LucideListChecks,
  LucidePlay,
  LucideRefreshCw,
  LucideBot,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../core/i18n/translator';
import { CurrentIdentity } from '../../core/auth';
import { Button, Card, StatTile } from '../../shared/ui';
import { LevelCard } from '../rewards/level-card';
import { ProgressApi, StudentProgress } from '../rewards/rewards-api';
import { GamesApi, LevelsView } from '../games/games-api';
import { LeaderboardApi } from '../leaderboard/leaderboard-api';
import { LeaderboardView } from '../leaderboard/models/leaderboard.models';
import { ContinueLearning } from './components/continue-learning/continue-learning';
import { LeaderboardPreview } from './components/leaderboard-preview/leaderboard-preview';
import { DailyMissions } from './components/daily-missions/daily-missions';
import { RecentAchievements } from './components/recent-achievements/recent-achievements';
import { DashboardHero } from './components/dashboard-hero/dashboard-hero';
import { DashboardApi, DashboardView } from './dashboard-api';
import { ActivityApi, ActivityView } from './activity-api';
import { ActivityHeatmap } from './components/activity-heatmap/activity-heatmap';
import { TrackStrip } from './components/track-strip/track-strip';
import { CourseCard, LearningApi } from '../courses/learning-api';

/** Formats minutes as "18h 50m" / "45m". */
/** Hint under the "Quizzes passed" tile: average score and attempts, or none yet. */
export function quizHint(stats: DashboardView['stats'], i18n: Translator): string {
  if (stats.averageQuizScore === null) return i18n.t('dashboard.stats.noQuizzes');
  return i18n.plural('dashboard.stats.quizHint', stats.quizAttempts, { score: stats.averageQuizScore });
}

/** Minutes as "1h 5m" in the active language (the unit words come from the dictionary). */
export function formatDuration(totalMinutes: number, i18n: Translator): string {
  const m = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const hours = i18n.t('dashboard.stats.hours', { count: h });
  const minutes = i18n.t('dashboard.stats.minutes', { count: rest });
  if (h === 0) return minutes;
  return rest === 0 ? hours : `${hours} ${minutes}`;
}

/**
 * Screen 1 — Student Dashboard on GET /me/dashboard (task 4.6) and GET /me/progress (6.6):
 * real data only: level, missions, badges, the weekly leaderboard (Phase 7) and Robo Maze
 * progress (Phase 8).
 */
@Component({
  selector: 'ck-student-dashboard',
  imports: [RouterLink, LucideDynamicIcon, Button, Card, StatTile, DashboardHero, ContinueLearning, LevelCard, DailyMissions, RecentAchievements, LeaderboardPreview, TrackStrip, ActivityHeatmap, TranslocoPipe],
  templateUrl: './student-dashboard.html',
  styleUrl: './student-dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentDashboard {
  private readonly i18n = inject(Translator);
  private readonly api = inject(DashboardApi);
  private readonly progressApi = inject(ProgressApi);
  private readonly leaderboardApi = inject(LeaderboardApi);
  private readonly gamesApi = inject(GamesApi);
  private readonly learningApi = inject(LearningApi);
  private readonly activityApi = inject(ActivityApi);
  protected readonly identity = inject(CurrentIdentity).identity;

  protected readonly data = signal<DashboardView | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly progress = signal<StudentProgress | null>(null);
  protected readonly progressError = signal(false);
  protected readonly board = signal<LeaderboardView | null>(null);
  protected readonly games = signal<LevelsView | null>(null);
  protected readonly catalog = signal<CourseCard[]>([]);
  protected readonly activity = signal<ActivityView | null>(null);

  protected readonly icons = {
    lessons: LucideBookOpen,
    videos: LucidePlay,
    time: LucideClock3,
    courses: LucideFlag,
    quizzes: LucideListChecks,
    alert: LucideCircleAlert,
    retry: LucideRefreshCw,
    bot: LucideBot,
  };

  /** Next open Robo Maze level, for the games card. */
  protected readonly nextLevel = computed(() => this.games()?.levels.find((l) => l.state === 'OPEN') ?? null);

  protected readonly watchTime = computed(() => formatDuration(this.data()?.stats.watchMinutes ?? 0, this.i18n));
  protected quizHint(stats: DashboardView['stats']): string {
    return quizHint(stats, this.i18n);
  }
  protected readonly message = computed(() => {
    const d = this.data();
    if (!d) return this.i18n.t('dashboard.message.loading');
    if (!d.continueLearning) return this.i18n.t(d.stats.coursesCompleted > 0 ? 'dashboard.message.allDone' : 'dashboard.message.soon');
    return this.i18n.t(d.continueLearning.courseStarted ? 'dashboard.message.next' : 'dashboard.message.first');
  });

  private readonly subs = new Subscription();

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => this.subs.unsubscribe());
  }

  protected load(): void {
    this.error.set(null);
    this.progressError.set(false);
    this.subs.add(this.progressApi.get().subscribe({ next: (p) => this.progress.set(p), error: () => this.progressError.set(true) }));
    // The preview is optional: if it fails the card is simply not shown.
    this.subs.add(this.leaderboardApi.get('WEEK', null, 3).subscribe({ next: (b) => this.board.set(b), error: () => this.board.set(null) }));
    // Same for the games card: without the numbers it still links to /games.
    // Track rows come from the real course catalog; without it the strip is simply not shown.
    this.subs.add(this.learningApi.catalog().subscribe({ next: (c) => this.catalog.set(c), error: () => this.catalog.set([]) }));
    // Optional card: without the numbers the heatmap is simply not shown.
    this.subs.add(this.activityApi.get().subscribe({ next: (a) => this.activity.set(a), error: () => this.activity.set(null) }));
    this.subs.add(this.gamesApi.levels().subscribe({ next: (g) => this.games.set(g), error: () => this.games.set(null) }));
    this.subs.add(
      this.api.get().subscribe({
        next: (d) => this.data.set(d),
        error: (e: unknown) => this.error.set(this.i18n.error(e, 'dashboard.loadFailed')),
      }),
    );
  }
}
