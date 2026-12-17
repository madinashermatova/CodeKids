import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../../../core/i18n/translator';
import { RouterLink } from '@angular/router';
import { Card } from '../../../../shared/ui';
import { AchievementMedal } from '../../../rewards/achievement-medal';
import { StudentProgress } from '../../../rewards/rewards-api';

/** The latest earned badges (GET /me/progress), newest first. */
@Component({
  selector: 'ck-recent-achievements',
  imports: [RouterLink, Card, AchievementMedal, TranslocoPipe],
  template: `
    <ck-card class="card">
      <div class="head">
        <h3>{{ 'dashboard.achievements.title' | transloco }}</h3>
        <a routerLink="/rewards" class="see-all">{{ 'dashboard.achievements.all' | transloco }}</a>
      </div>
      @if (items().length === 0) {
        <p class="ck-muted empty">{{ 'dashboard.achievements.empty' | transloco }}</p>
      } @else {
        <ul class="grid">
          @for (a of items(); track a.code) {
            <li class="item">
              <ck-achievement-medal [achievement]="a" />
              <span class="title">{{ ('achievements.' + a.code + '.title') | transloco }}</span>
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
  private readonly i18n = inject(Translator);

  protected readonly items = computed(() =>
    this.achievements()
      .filter((a) => a.earnedAt)
      .sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!))
      .slice(0, this.limit()),
  );
  protected ago(iso: string): string {
    return this.i18n.ago(iso);
  }
}
