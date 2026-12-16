import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../../../../shared/ui';
import { timeAgo } from '../../../../shared/format/time-ago';
import { AchievementMedal } from '../../../rewards/achievement-medal';
import { StudentProgress } from '../../../rewards/rewards-api';

/** The latest earned badges (GET /me/progress), newest first. */
@Component({
  selector: 'ck-recent-achievements',
  imports: [RouterLink, Card, AchievementMedal],
  template: `
    <ck-card class="card">
      <div class="head">
        <h3>Recent achievements</h3>
        <a routerLink="/rewards" class="see-all">All rewards</a>
      </div>
      @if (items().length === 0) {
        <p class="ck-muted empty">Watch your first lesson video to earn your first badge!</p>
      } @else {
        <ul class="grid">
          @for (a of items(); track a.code) {
            <li class="item">
              <ck-achievement-medal [achievement]="a" />
              <span class="title">{{ a.title }}</span>
              <span class="when">{{ ago(a.earnedAt!) }}</span>
            </li>
          }
        </ul>
      }
    </ck-card>
  `,
  styleUrl: './recent-achievements.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentAchievements {
  readonly achievements = input.required<StudentProgress['achievements']>();
  readonly limit = input(4);

  protected readonly items = computed(() =>
    this.achievements()
      .filter((a) => a.earnedAt)
      .sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!))
      .slice(0, this.limit()),
  );
  protected ago(iso: string): string {
    return timeAgo(iso);
  }
}
