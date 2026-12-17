import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LucideCircleAlert, LucideDynamicIcon, LucideRefreshCw, LucideStar } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { timeAgo } from '../../../shared/format/time-ago';
import { Button, Card, ProgressBar } from '../../../shared/ui';
import { Analytics, AnalyticsApi } from './analytics-api';
import { Bar, BarChart } from './bar-chart';

const SHORT_DAY = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayLabel = (iso: string) => SHORT_DAY.format(new Date(`${iso}T00:00:00Z`));

/** Admin Analytics (task 9.3) on GET /admin/analytics — real data only, charts drawn in SVG. */
@Component({
  selector: 'ck-analytics-page',
  imports: [Card, Button, ProgressBar, BarChart, LucideDynamicIcon],
  templateUrl: './analytics-page.html',
  styleUrl: './analytics-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsPage {
  private readonly api = inject(AnalyticsApi);

  protected readonly data = signal<Analytics | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly icons = { alert: LucideCircleAlert, retry: LucideRefreshCw, star: LucideStar };

  protected readonly activityBars = computed<Bar[]>(() =>
    (this.data()?.activity ?? []).map((p) => ({
      label: dayLabel(p.day),
      value: p.activeStudents,
      text: `${dayLabel(p.day)}: ${p.activeStudents} active ${p.activeStudents === 1 ? 'student' : 'students'}, ${p.lessonsCompleted} lessons completed, ${p.quizAttempts} quiz attempts`,
    })),
  );
  protected readonly hasActivity = computed(() => this.activityBars().some((b) => b.value > 0));
  protected readonly totals = computed(() => {
    const a = this.data()?.activity ?? [];
    return { lessons: a.reduce((s, p) => s + p.lessonsCompleted, 0), attempts: a.reduce((s, p) => s + p.quizAttempts, 0) };
  });
  protected readonly mostSolved = computed(() => Math.max(1, ...(this.data()?.games.levels ?? []).map((l) => l.solved)));

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.data.set(await firstValueFrom(this.api.get()));
    } catch (e) {
      this.error.set(e instanceof ApiError ? e.message : 'Could not load the analytics.');
    } finally {
      this.loading.set(false);
    }
  }

  protected percent(part: number, whole: number): number {
    return whole === 0 ? 0 : Math.round((part * 100) / whole);
  }

  protected ago(iso: string | null): string {
    return iso ? timeAgo(iso) : 'never';
  }
}
