import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAward, LucideDynamicIcon } from '@lucide/angular';
import { Avatar } from '../../../../shared/ui';
import { LeaderboardEntry } from '../../models/leaderboard.models';

/** One ranked row. Use on an <li> inside an <ol>: <li ckLeaderboardRow [entry]="e"></li> */
@Component({
  selector: 'li[ckLeaderboardRow]',
  imports: [Avatar, LucideDynamicIcon],
  template: `
    @let e = entry();
    <span class="rank ck-num">{{ e.rank }}</span>
    <ck-avatar size="sm" [name]="e.displayName" [theme]="e.avatarTheme" />
    <span class="name">
      <span class="nm">{{ e.displayName }}</span>
      @if (e.isCurrentStudent) {
        <span class="you">(you)</span>
      }
    </span>
    @if (achievementCount() !== null) {
      <span class="ach ck-num" [attr.aria-label]="achievementCount() + ' achievements'">
        <svg [lucideIcon]="awardIcon" [size]="14" aria-hidden="true" />{{ achievementCount() }}
      </span>
    }
    <span class="lvl ck-num">Lv {{ e.level }}</span>
    <span class="xp ck-num">{{ e.xp }} XP</span>
  `,
  styleUrl: './leaderboard-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.me]': 'entry().isCurrentStudent',
    '[class.podium]': 'entry().rank <= 3',
    '[attr.data-rank]': 'entry().rank',
  },
})
export class LeaderboardRow {
  readonly entry = input.required<LeaderboardEntry>();
  /** Optional public achievement indicator (full leaderboard only). */
  readonly achievementCount = input<number | null>(null);

  protected readonly awardIcon = LucideAward;
}
