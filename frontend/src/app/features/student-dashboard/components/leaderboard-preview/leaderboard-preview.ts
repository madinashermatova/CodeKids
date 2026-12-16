import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../../../../shared/ui';
import { LeaderboardRow } from '../../../leaderboard/components/leaderboard-row/leaderboard-row';
import { LeaderboardEntry } from '../../../leaderboard/models/leaderboard.models';

/** This week's top 3 + the student's own position (GET /leaderboard, Phase 7). Public fields only. */
@Component({
  selector: 'ck-leaderboard-preview',
  imports: [RouterLink, Card, LeaderboardRow],
  template: `
    <ck-card>
      <div class="head">
        <h3>This week's top</h3>
        <a routerLink="/leaderboard" class="see-all">See all</a>
      </div>
      @if (top().length === 0) {
        <p class="ck-muted">No one is on this week's board yet — complete a lesson to be first!</p>
      } @else {
        <ol class="list">
          @for (e of top(); track e.rank) {
            <li ckLeaderboardRow [entry]="e"></li>
          }
        </ol>
        @if (currentStudent(); as me) {
          @if (me.rank > top().length) {
            <div class="gap" aria-hidden="true">···</div>
            <ol class="list" [attr.start]="me.rank">
              <li ckLeaderboardRow [entry]="me"></li>
            </ol>
          }
        } @else {
          <p class="ck-muted note">Complete a lesson this week to join the board.</p>
        }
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
    .note { margin: var(--ck-space-3) 0 0; font-size: var(--ck-text-sm); }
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
