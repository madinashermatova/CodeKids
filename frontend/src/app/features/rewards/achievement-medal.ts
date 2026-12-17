import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { Translator } from '../../core/i18n/translator';
import { LucideDynamicIcon, LucideLock } from '@lucide/angular';
import { Achievement, iconFor } from './rewards-api';

/** An achievement as a 3D-style medallion (CSS gradients, original artwork); grey and locked until earned. */
@Component({
  selector: 'ck-achievement-medal',
  imports: [LucideDynamicIcon],
  template: `
    <span class="medal" [class]="'medal tier-' + achievement().tier.toLowerCase()" [class.locked]="!earned()" aria-hidden="true">
      <svg [lucideIcon]="earned() ? icon() : lock" [size]="size() * 0.44" [strokeWidth]="2.25" />
    </span>
    <span class="ck-visually-hidden">{{ label() }}</span>
  `,
  styles: `
    :host { display: inline-flex; }
    .medal {
      --m1: var(--ck-color-primary);
      --m2: var(--ck-color-accent);
      display: grid;
      place-items: center;
      width: var(--size);
      height: var(--size);
      border-radius: 50%;
      color: var(--ck-white);
      background:
        radial-gradient(circle at 32% 28%, color-mix(in srgb, var(--ck-white) 60%, transparent), transparent 42%),
        linear-gradient(150deg, var(--m2), var(--m1));
      box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ck-slate-900) 14%, transparent), inset 0 0 0 4px color-mix(in srgb, var(--ck-white) 35%, transparent), var(--ck-shadow-md);
    }
    .tier-gold { --m1: color-mix(in srgb, var(--ck-color-reward) 70%, var(--ck-color-danger)); --m2: var(--ck-color-reward); color: var(--ck-color-ink); }
    .tier-silver { --m1: var(--ck-slate-500); --m2: var(--ck-slate-200); color: var(--ck-color-ink); }
    .tier-bronze { --m1: color-mix(in srgb, var(--ck-color-danger) 60%, var(--ck-color-ink)); --m2: color-mix(in srgb, var(--ck-color-reward) 50%, var(--ck-color-danger)); }
    .locked { --m1: var(--ck-slate-300); --m2: var(--ck-slate-100); color: var(--ck-slate-500); box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--ck-white) 50%, transparent); }
  `,
  host: { '[style.--size]': 'size() + "px"' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AchievementMedal {
  readonly achievement = input.required<Achievement>();
  readonly earned = input(true);
  readonly size = input(64);
  protected readonly lock = LucideLock;
  private readonly i18n = inject(Translator);
  protected readonly icon = computed(() => iconFor(this.achievement().icon));
  protected readonly label = computed(() =>
    this.i18n.t(this.earned() ? 'rewards.badge' : 'rewards.badgeLocked', { tier: this.i18n.t(`rewards.tier.${this.achievement().tier}`) }),
  );
}
