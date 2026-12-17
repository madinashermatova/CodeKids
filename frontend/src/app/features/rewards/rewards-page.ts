import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { LucideCircleAlert, LucideDynamicIcon, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { timeAgo } from '../../shared/format/time-ago';
import { Button, Card } from '../../shared/ui';
import { DailyMissions } from '../student-dashboard/components/daily-missions/daily-missions';
import { AchievementMedal } from './achievement-medal';
import { LevelCard } from './level-card';
import { ProgressApi, StudentProgress, TIER_LABEL, XP_SOURCE_LABEL } from './rewards-api';

/** Student → Rewards (Phase 6, task 6.6): level, every badge (earned or locked), today's missions, recent XP. */
@Component({
  selector: 'ck-rewards-page',
  imports: [LucideDynamicIcon, Button, Card, LevelCard, DailyMissions, AchievementMedal],
  templateUrl: './rewards-page.html',
  styleUrl: './rewards-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RewardsPage {
  private readonly api = inject(ProgressApi);
  protected readonly data = signal<StudentProgress | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly icons = { alert: LucideCircleAlert, retry: LucideRefreshCw };
  protected readonly tierLabel = TIER_LABEL;
  protected readonly sourceLabel = XP_SOURCE_LABEL;
  protected readonly earnedCount = computed(() => this.data()?.achievements.filter((a) => a.earnedAt).length ?? 0);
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
        error: (e: unknown) => this.error.set(e instanceof ApiError ? e.message : 'Could not load your rewards.'),
      }),
    );
  }

  /** "Badge: Sharp mind", "Mission: Take a quiz", or the plain source label. */
  protected xpLabel(x: StudentProgress['recentXp'][number]): string {
    const d = this.data();
    if (x.source === 'ACHIEVEMENT') {
      const a = d?.achievements.find((b) => b.code === x.sourceId);
      if (a) return `Badge: ${a.title}`;
    }
    if (x.source === 'MISSION') {
      const code = x.sourceId.split(':')[1];
      const m = d?.missions.items.find((i) => i.code === code);
      if (m) return `Mission: ${m.title}`;
    }
    if (x.source === 'GAME') {
      const n = /^maze-(\d+)$/.exec(x.sourceId);
      if (n) return `Robo Maze: level ${Number(n[1])}`;
    }
    return this.sourceLabel[x.source];
  }

  protected ago(iso: string): string {
    return timeAgo(iso);
  }
}
