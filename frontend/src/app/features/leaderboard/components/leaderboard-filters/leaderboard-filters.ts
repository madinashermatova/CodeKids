import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import {
  LeaderboardCourseFilter,
  LeaderboardCourseOption,
  LeaderboardPeriod,
} from '../../models/leaderboard.models';

export const PERIOD_LABEL: Record<LeaderboardPeriod, string> = {
  weekly: 'This week',
  monthly: 'This month',
  overall: 'All time',
};

/** Period segmented control (native radios) + course select. */
@Component({
  selector: 'ck-leaderboard-filters',
  templateUrl: './leaderboard-filters.html',
  styleUrl: './leaderboard-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardFilters {
  readonly period = model.required<LeaderboardPeriod>();
  readonly courseCode = model.required<LeaderboardCourseFilter>();
  readonly courses = input.required<readonly LeaderboardCourseOption[]>();

  protected readonly periods = Object.entries(PERIOD_LABEL) as [LeaderboardPeriod, string][];

  protected onCourse(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.courseCode.set(value === '' ? null : value);
  }
}
