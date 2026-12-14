import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideDynamicIcon, LucideFlame, LucideZap } from '@lucide/angular';
import { Mascot } from '../../../../shared/illustrations/mascot/mascot';
import { DashboardStudent } from '../../models/dashboard.models';

/** Greeting, streak and level progress. */
@Component({
  selector: 'ck-dashboard-hero',
  imports: [LucideDynamicIcon, Mascot],
  templateUrl: './dashboard-hero.html',
  styleUrl: './dashboard-hero.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardHero {
  readonly student = input.required<DashboardStudent>();
  /** Injected for testability; defaults to the current time. */
  readonly now = input<Date>(new Date());

  protected readonly icons = { flame: LucideFlame, zap: LucideZap };

  protected readonly greeting = computed(() => {
    const h = this.now().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  });

  /** Progress inside the current level, 0–100. */
  protected readonly levelPercent = computed(() => {
    const s = this.student();
    const span = s.nextLevelXp - s.levelStartXp;
    if (span <= 0) return 100;
    return Math.min(100, Math.max(0, Math.round(((s.xp - s.levelStartXp) / span) * 100)));
  });

  protected readonly xpToNext = computed(() => Math.max(0, this.student().nextLevelXp - this.student().xp));
}
