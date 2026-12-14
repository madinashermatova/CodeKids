import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideIconInput } from '@lucide/angular';
import { Card } from '../../../../shared/ui';
import { ACHIEVEMENT_ICONS } from '../../dashboard-icons';
import { AchievementCode, RecentAchievement } from '../../models/dashboard.models';

/** Recently earned badges as 3D-style medallions (CSS gradients, original artwork). */
@Component({
  selector: 'ck-recent-achievements',
  imports: [RouterLink, LucideDynamicIcon, Card],
  template: `
    <ck-card class="card">
      <div class="head">
        <h3>Recent achievements</h3>
        <a routerLink="/rewards" class="see-all">All rewards</a>
      </div>
      @if (items().length === 0) {
        <p class="ck-muted empty">Finish your first lesson to earn your first badge!</p>
      } @else {
        <ul class="grid">
          @for (a of items(); track a.code) {
            <li class="item">
              <span class="medal" [class]="'tier-' + a.tier" aria-hidden="true">
                <svg [lucideIcon]="iconFor(a.code)" [size]="28" [strokeWidth]="2.25" />
              </span>
              <span class="title">{{ a.title }}</span>
              <span class="when">{{ a.earnedLabel }}</span>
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
  readonly items = input.required<readonly RecentAchievement[]>();

  protected iconFor(code: AchievementCode): LucideIconInput {
    return ACHIEVEMENT_ICONS[code];
  }
}
