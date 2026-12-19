import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Card } from '../../../../shared/ui';
import { ActivityView } from '../../activity-api';

interface Cell {
  readonly date: string;
  readonly xp: number;
  /** 0 = no XP, 1–4 = relative to the busiest day. */
  readonly level: 0 | 1 | 2 | 3 | 4;
  readonly col: number;
}

/** Heat level of a day relative to the busiest day in the window. */
export function heatLevel(xp: number, max: number): Cell['level'] {
  if (xp <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((xp / max) * 4))) as Cell['level'];
}

/**
 * "My activity": 12 weeks of XP per day as a calendar grid (columns = weeks, rows Monday–Sunday), with the
 * streaks. Real data from /me/activity. The squares are decorative; the summary line and each square's
 * tooltip carry the same facts as text, so colour is never the only signal.
 */
@Component({
  selector: 'ck-activity-heatmap',
  imports: [TranslocoPipe, Card],
  templateUrl: './activity-heatmap.html',
  styleUrl: './activity-heatmap.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityHeatmap {
  readonly activity = input.required<ActivityView>();

  protected readonly activeDays = computed(() => this.activity().days.filter((d) => d.xp > 0).length);

  /** Leading blanks so the first day lands on its weekday row (Monday = row 1). */
  protected readonly blanks = computed(() => {
    const first = this.activity().days[0];
    if (!first) return [] as number[];
    const dow = new Date(`${first.date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    return Array.from({ length: (dow + 6) % 7 }, (_, i) => i);
  });

  protected readonly cells = computed<Cell[]>(() => {
    const days = this.activity().days;
    const max = Math.max(0, ...days.map((d) => d.xp));
    const offset = this.blanks().length;
    return days.map((d, i) => ({ date: d.date, xp: d.xp, level: heatLevel(d.xp, max), col: Math.floor((i + offset) / 7) }));
  });
}
