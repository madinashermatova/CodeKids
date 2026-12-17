import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../core/i18n/translator';
import { RouterLink } from '@angular/router';
import { LucideCircleAlert, LucideDynamicIcon, LucideInfo, LucideRefreshCw, LucideTrendingUp, LucideTrophy, LucideUsers } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Avatar, Button, Card, ProgressBar } from '../../shared/ui';
import { LearningApi } from '../courses/learning-api';
import { LeaderboardFilters } from './components/leaderboard-filters/leaderboard-filters';
import { LeaderboardPodium } from './components/leaderboard-podium/leaderboard-podium';
import { LeaderboardRow } from './components/leaderboard-row/leaderboard-row';
import { LeaderboardApi } from './leaderboard-api';
import { LeaderboardPeriod, LeaderboardView } from './models/leaderboard.models';

/** Screen 3 — Leaderboard on GET /api/v1/leaderboard (Phase 7). Every number comes from the server. */
@Component({
  selector: 'ck-leaderboard-page',
  imports: [RouterLink, LucideDynamicIcon, Avatar, Button, Card, ProgressBar, LeaderboardFilters, LeaderboardPodium, LeaderboardRow, TranslocoPipe],
  templateUrl: './leaderboard-page.html',
  styleUrl: './leaderboard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardPage {
  private readonly api = inject(LeaderboardApi);
  private readonly i18n = inject(Translator);
  protected readonly period = signal<LeaderboardPeriod>('WEEK');
  protected readonly course = signal<string | null>(null);
  protected readonly courses = signal<readonly { slug: string; title: string }[]>([]);
  protected readonly data = signal<LeaderboardView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly podium = computed(() => this.data()?.entries.slice(0, 3) ?? []);
  protected readonly rest = computed(() => this.data()?.entries.slice(3) ?? []);
  /** The student is ranked but outside the listed rows. */
  protected readonly meOutsideList = computed(() => {
    const d = this.data();
    const me = d?.you.row;
    return me && !d.entries.some((e) => e.isYou) ? me : null;
  });
  protected readonly scopeLabel = computed(() => {
    const d = this.data();
    return d?.course ? this.i18n.t('leaderboard.courseBoard', { title: d.course.title }) : this.i18n.t(`leaderboard.period.${this.period()}`);
  });
  /** "How is my score calculated?" rows: part, value 0–1, weight. */
  protected readonly parts = computed(() => {
    const b = this.data()?.you.breakdown;
    if (!b) return [];
    const rows = [
      { label: this.i18n.t('leaderboard.part.quality'), hint: this.i18n.t('leaderboard.part.qualityHint'), value: b.quality, weight: b.weights.quality },
      { label: this.i18n.t('leaderboard.part.progress'), hint: this.i18n.plural('leaderboard.part.progressHint', b.lessons), value: b.progress, weight: b.weights.progress },
      { label: this.i18n.t('leaderboard.part.days'), hint: this.i18n.t('leaderboard.part.daysHint'), value: b.consistency, weight: b.weights.consistency },
    ];
    if (b.achievements !== null && b.weights.achievements !== null) rows.push({ label: this.i18n.t('leaderboard.part.badges'), hint: this.i18n.t('leaderboard.part.badgesHint'), value: b.achievements, weight: b.weights.achievements });
    return rows;
  });

  protected readonly icons = { trophy: LucideTrophy, users: LucideUsers, up: LucideTrendingUp, info: LucideInfo, alert: LucideCircleAlert, retry: LucideRefreshCw };
  private readonly subs = new Subscription();
  private request: Subscription | null = null;

  constructor() {
    this.subs.add(inject(LearningApi).catalog().subscribe({ next: (c) => this.courses.set(c.map(({ slug, title }) => ({ slug, title }))), error: () => this.courses.set([]) }));
    effect(() => {
      const period = this.period();
      const course = this.course();
      untracked(() => this.load(period, course));
    });
    inject(DestroyRef).onDestroy(() => {
      this.request?.unsubscribe();
      this.subs.unsubscribe();
    });
  }

  protected reload(): void {
    this.load(this.period(), this.course());
  }

  protected students(n: number): string {
    return this.i18n.plural('leaderboard.studentCount', n);
  }

  protected gapText(gap: number, rank: number): string {
    return this.i18n.plural('leaderboard.gap', gap, { rank });
  }

  protected percent(x: number): number {
    return Math.round(x * 100);
  }

  private load(period: LeaderboardPeriod, course: string | null): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api.get(period, course).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(this.i18n.error(e, 'leaderboard.loadFailed'));
        this.loading.set(false);
      },
    });
  }
}
