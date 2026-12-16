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
    <ck-avatar size="sm" [name]="e.publicDisplayName" [theme]="e.avatarTheme" />
    <span class="name">
      <span class="nm">{{ e.publicDisplayName }}</span>
      @if (e.isYou) {
        <span class="you">(you)</span>
      }
    </span>
    @if (showBadges()) {
      <span class="ach ck-num" [attr.aria-label]="e.badges + ' badges'">
        <svg [lucideIcon]="awardIcon" [size]="14" aria-hidden="true" />{{ e.badges }}
      </span>
    }
    <span class="lvl ck-num">Lv {{ e.level }}</span>
    <span class="xp ck-num">{{ e.score }} <span class="ck-visually-hidden">points</span><span aria-hidden="true">pts</span></span>
  `,
  styleUrl: './leaderboard-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.me]': 'entry().isYou',
    '[class.podium]': 'entry().rank <= 3',
    '[attr.data-rank]': 'entry().rank',
  },
})
export class LeaderboardRow {
  readonly entry = input.required<LeaderboardEntry>();
  /** Show the public badge count (full leaderboard). */
  readonly showBadges = input(false);

  protected readonly awardIcon = LucideAward;
}
