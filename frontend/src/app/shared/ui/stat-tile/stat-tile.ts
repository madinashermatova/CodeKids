import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideDynamicIcon, LucideIconInput } from '@lucide/angular';
import { CkTone } from '../tone';

/** Compact statistic: icon well + label + value (+ optional hint). */
@Component({
  selector: 'ck-stat-tile',
  imports: [LucideDynamicIcon],
  template: `
    <span class="well" aria-hidden="true">
      <svg [lucideIcon]="icon()" [size]="20" />
    </span>
    <span class="text">
      <span class="label">{{ label() }}</span>
      <span class="value ck-num">{{ value() }}</span>
      @if (hint()) {
        <span class="hint">{{ hint() }}</span>
      }
    </span>
  `,
  styleUrl: './stat-tile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"tone-" + tone()' },
})
export class StatTile {
  readonly icon = input.required<LucideIconInput>();
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input<string>('');
  readonly tone = input<CkTone>('primary');
}
