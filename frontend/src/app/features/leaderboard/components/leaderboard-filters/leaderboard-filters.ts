import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { LeaderboardPeriod } from '../../models/leaderboard.models';

export const PERIOD_LABEL: Record<LeaderboardPeriod, string> = {
  WEEK: 'This week',
  MONTH: 'This month',
  ALL_TIME: 'All time',
};

/** Period segmented control (native radios) + course select (published courses). */
@Component({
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

  protected readonly periods = Object.entries(PERIOD_LABEL) as [LeaderboardPeriod, string][];

  protected onCourse(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.course.set(value === '' ? null : value);
  }
}
