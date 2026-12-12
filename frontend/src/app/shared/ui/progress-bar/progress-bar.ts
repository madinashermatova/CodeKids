import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CkTone } from '../tone';

export type CkProgressSize = 'sm' | 'md' | 'lg';

/** Accessible progress bar. `label` is required: it is the accessible name. */
@Component({
  selector: 'ck-progress-bar',
  template: `<span class="fill" [style.width.%]="percent()"></span>`,
  styleUrl: './progress-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'progressbar',
    '[attr.aria-label]': 'label()',
    'aria-valuemin': '0',
    '[attr.aria-valuemax]': 'max()',
    '[attr.aria-valuenow]': 'clamped()',
    '[class]': '"tone-" + tone() + " size-" + size()',
  },
})
export class ProgressBar {
  readonly value = input.required<number>();
  readonly max = input(100);
  readonly label = input.required<string>();
  readonly tone = input<CkTone>('primary');
  readonly size = input<CkProgressSize>('md');

  /** Value limited to [0, max]; NaN becomes 0. */
  protected readonly clamped = computed(() => {
    const v = this.value();
    if (!Number.isFinite(v)) return 0;
    return Math.min(Math.max(v, 0), this.max());
  });

  protected readonly percent = computed(() =>
    this.max() > 0 ? (this.clamped() / this.max()) * 100 : 0,
  );
}
