import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LeaderboardPeriod } from '../../models/leaderboard.models';

/** Periods in picker order; the label is the key `leaderboard.period.<PERIOD>`. */
export const PERIODS: readonly LeaderboardPeriod[] = ['WEEK', 'MONTH', 'ALL_TIME'];

/** Period segmented control (native radios) + course select (published courses). */
@Component({
  imports: [TranslocoPipe],
  selector: 'ck-leaderboard-filters',
  templateUrl: './leaderboard-filters.html',
  styleUrl: './leaderboard-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardFilters {
  readonly period = model.required<LeaderboardPeriod>();
  /** null = all courses; otherwise a course slug. */
  readonly course = model.required<string | null>();
  readonly courses = input.required<readonly { readonly slug: string; readonly title: string }[]>();

  protected readonly periods = PERIODS;

  protected onCourse(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.course.set(value === '' ? null : value);
  }
}
