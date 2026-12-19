import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { Translator } from '../../../../core/i18n/translator';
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
  private readonly i18n = inject(Translator);
  readonly firstName = input.required<string>();
  readonly message = input.required<string>();
  /** Injected for testability; defaults to the current time. */
  readonly now = input<Date>(new Date());

  protected readonly text = computed(() => `${this.greeting()}, ${this.firstName()}!`);

  protected readonly greeting = computed(() => {
    const h = this.now().getHours();
    if (h < 12) return this.i18n.t('dashboard.greeting.morning');
    if (h < 18) return this.i18n.t('dashboard.greeting.afternoon');
    return this.i18n.t('dashboard.greeting.evening');
  });
}
