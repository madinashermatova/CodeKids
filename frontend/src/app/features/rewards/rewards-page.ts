import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../core/i18n/translator';
import { LucideCircleAlert, LucideDynamicIcon, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Button, Card } from '../../shared/ui';
import { DailyMissions } from '../student-dashboard/components/daily-missions/daily-missions';
import { AchievementMedal } from './achievement-medal';
import { LevelCard } from './level-card';
import { ProgressApi, StudentProgress } from './rewards-api';

/** Student → Rewards (Phase 6, task 6.6): level, every badge (earned or locked), today's missions, recent XP. */
@Component({
  selector: 'ck-rewards-page',
  imports: [LucideDynamicIcon, Button, Card, LevelCard, DailyMissions, AchievementMedal, TranslocoPipe],
  templateUrl: './rewards-page.html',
  styleUrl: './rewards-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RewardsPage {
  private readonly api = inject(ProgressApi);
  protected readonly data = signal<StudentProgress | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly icons = { alert: LucideCircleAlert, retry: LucideRefreshCw };
  private readonly i18n = inject(Translator);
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
        error: (e: unknown) => this.error.set(this.i18n.error(e, 'rewardsPage.loadFailed')),
      }),
    );
  }

  /** "Badge: Sharp mind", "Mission: Take a quiz", or the plain source label. */
  protected xpLabel(x: StudentProgress['recentXp'][number]): string {
    const d = this.data();
    if (x.source === 'ACHIEVEMENT') {
      const a = d?.achievements.find((b) => b.code === x.sourceId);
      if (a) return this.i18n.t('rewardsPage.xpBadge', { title: this.i18n.t(`achievements.${a.code}.title`) });
    }
    if (x.source === 'MISSION') {
      const code = x.sourceId.split(':')[1];
      const m = d?.missions.items.find((i) => i.code === code);
      if (m) return this.i18n.t('rewardsPage.xpMission', { title: this.i18n.t(`missions.${m.code}.title`) });
    }
    if (x.source === 'GAME') {
      const n = /^maze-(\d+)$/.exec(x.sourceId);
      if (n) return this.i18n.t('rewardsPage.xpMaze', { number: Number(n[1]) });
    }
    return this.i18n.t(`rewards.xpSource.${x.source}`);
  }

  protected ago(iso: string): string {
    return this.i18n.ago(iso);
  }
}
