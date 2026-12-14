import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../../../../shared/ui';
import { LeaderboardRow } from '../../../leaderboard/components/leaderboard-row/leaderboard-row';
import { LeaderboardEntry } from '../../../leaderboard/models/leaderboard.models';

/** Top students this week + the current student's position. Public fields only. */
@Component({
  selector: 'ck-leaderboard-preview',
  imports: [RouterLink, Card, LeaderboardRow],
  template: `
    <ck-card>
      <div class="head">
        <h3>This week's top</h3>
        <a routerLink="/leaderboard" class="see-all">See all</a>
      </div>
      <ol class="list">
        @for (e of top(); track e.rank) {
          <li ckLeaderboardRow [entry]="e"></li>
        }
      </ol>
      @if (currentStudent(); as me) {
        <div class="gap" aria-hidden="true">···</div>
        <ol class="list" [attr.start]="me.rank">
          <li ckLeaderboardRow [entry]="me"></li>
        </ol>
      }
    </ck-card>
  `,
  styles: `
    :host { display: block; }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: var(--ck-space-3);
    }
    .see-all {
      display: inline-block;
      padding-block: var(--ck-space-1);
      font-size: var(--ck-text-sm);
      font-weight: var(--ck-weight-semibold);
    }
    .see-all:hover { text-decoration: underline; }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ck-space-1);
    }
    .gap {
      text-align: center;
      color: var(--ck-color-border-strong);
      letter-spacing: 0.2em;
      line-height: 1.4;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardPreview {
  readonly top = input.required<readonly LeaderboardEntry[]>();
  readonly currentStudent = input<LeaderboardEntry | null>(null);
}
