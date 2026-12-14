import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card } from '../../../../shared/ui';
import { DayActivity } from '../../models/dashboard.models';

/** Seven-day learning-minutes bar chart (pure CSS, no chart library). */
@Component({
  selector: 'ck-weekly-activity',
  imports: [Card],
  template: `
    <ck-card class="card">
      <div class="head">
        <h3>Weekly activity</h3>
        <span class="total ck-num">{{ totalMinutes() }} min</span>
      </div>
      <p class="ck-visually-hidden">Learning minutes per day this week</p>
      <ol class="chart">
        @for (d of days(); track d.day) {
          <li class="col" [class.today]="d.isToday">
            <span class="ck-visually-hidden">{{ d.day }}: {{ d.minutes }} minutes</span>
            <span class="value ck-num" aria-hidden="true">{{ d.minutes || '' }}</span>
            <span class="bar-wrap" aria-hidden="true">
              <span class="bar" [class.empty]="d.minutes === 0" [style.height.%]="heightOf(d.minutes)"></span>
            </span>
            <span class="day" aria-hidden="true">{{ d.day }}</span>
          </li>
        }
      </ol>
    </ck-card>
  `,
  styleUrl: './weekly-activity.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeeklyActivity {
  readonly days = input.required<readonly DayActivity[]>();

  protected readonly totalMinutes = computed(() => this.days().reduce((sum, d) => sum + d.minutes, 0));
  private readonly maxMinutes = computed(() => Math.max(0, ...this.days().map((d) => d.minutes)));

  protected heightOf(minutes: number): number {
    const max = this.maxMinutes();
    return max > 0 ? Math.max(6, Math.round((minutes / max) * 100)) : 6;
  }
}
