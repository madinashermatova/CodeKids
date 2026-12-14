import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideInfo, LucideTrendingUp, LucideTrophy, LucideUsers } from '@lucide/angular';
import { CurrentIdentity } from '../../core/auth';
import { Avatar, Button, Card } from '../../shared/ui';
import { LeaderboardFilters, PERIOD_LABEL } from './components/leaderboard-filters/leaderboard-filters';
import { LeaderboardPodium } from './components/leaderboard-podium/leaderboard-podium';
import { LeaderboardRow } from './components/leaderboard-row/leaderboard-row';
import { MOCK_LEADERBOARD_COURSES, mockLeaderboard } from './mock/leaderboard.mock';
import { LeaderboardCourseFilter, LeaderboardPeriod } from './models/leaderboard.models';

/** Screen 3 — Leaderboard (Phase 1 prototype). */
@Component({
  selector: 'ck-leaderboard-page',
  imports: [RouterLink, LucideDynamicIcon, Avatar, Button, Card, LeaderboardFilters, LeaderboardPodium, LeaderboardRow],
  templateUrl: './leaderboard-page.html',
  styleUrl: './leaderboard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardPage {
  protected readonly period = signal<LeaderboardPeriod>('weekly');
  protected readonly courseCode = signal<LeaderboardCourseFilter>(null);

  // ⚠️ MOCK: Phase 7 loads this from GET /api/v1/leaderboard?period=&course=.
  protected readonly courses = MOCK_LEADERBOARD_COURSES;
  private readonly identity = inject(CurrentIdentity).identity;
  protected readonly result = computed(() =>
    mockLeaderboard({ period: this.period(), courseCode: this.courseCode() }, this.identity()),
  );

  protected readonly podium = computed(() => this.result().entries.slice(0, 3));
  protected readonly rest = computed(() => this.result().entries.slice(3));
  /** Current student is ranked but outside the visible top list. */
  protected readonly meOutsideList = computed(() => {
    const me = this.result().currentStudent;
    return me !== null && !this.result().entries.some((e) => e.isCurrentStudent) ? me : null;
  });
  protected readonly xpToPass = computed(() => {
    const { currentStudent: me, nextAbove } = this.result();
    return me && nextAbove ? nextAbove.xp - me.xp + 1 : null;
  });
  protected readonly scopeLabel = computed(() => {
    const course = this.courses.find((c) => c.code === this.courseCode());
    return `${PERIOD_LABEL[this.period()]} · ${course?.title ?? 'All courses'}`;
  });

  protected readonly icons = {
    trophy: LucideTrophy,
    users: LucideUsers,
    up: LucideTrendingUp,
    info: LucideInfo,
  };
}
