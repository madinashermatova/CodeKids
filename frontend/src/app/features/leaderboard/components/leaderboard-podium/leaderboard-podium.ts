import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCrown, LucideDynamicIcon } from '@lucide/angular';
import { Avatar } from '../../../../shared/ui';
import { LeaderboardEntry } from '../../models/leaderboard.models';

/** Top-3 podium. DOM order is rank 1, 2, 3; CSS places 2 · 1 · 3 visually. */
@Component({
  selector: 'ck-leaderboard-podium',
  imports: [Avatar, LucideDynamicIcon, TranslocoPipe],
  templateUrl: './leaderboard-podium.html',
  styleUrl: './leaderboard-podium.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardPodium {
  /** Up to three standings, ranks 1–3. */
  readonly top = input.required<readonly LeaderboardEntry[]>();

  protected readonly crown = LucideCrown;
}
