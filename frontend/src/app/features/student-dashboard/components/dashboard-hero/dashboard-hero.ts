import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Mascot } from '../../../../shared/illustrations/mascot/mascot';

/** Greeting and one encouraging line. Level, XP and streak return when those APIs exist (P4-7). */
@Component({
  selector: 'ck-dashboard-hero',
  imports: [Mascot],
  templateUrl: './dashboard-hero.html',
  styleUrl: './dashboard-hero.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardHero {
  readonly firstName = input.required<string>();
  readonly message = input.required<string>();
  /** Injected for testability; defaults to the current time. */
  readonly now = input<Date>(new Date());

  protected readonly greeting = computed(() => {
    const h = this.now().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  });
}
