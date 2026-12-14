import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideGamepad2, LucidePlay } from '@lucide/angular';
import { Button } from '../../../../shared/ui';
import { GamesTeaser } from '../../models/dashboard.models';

/** Entry point to the Coding Games section. */
@Component({
  selector: 'ck-games-promo',
  imports: [RouterLink, LucideDynamicIcon, Button],
  template: `
    @let g = games();
    <section class="promo" aria-labelledby="games-title">
      <div class="grid-art" aria-hidden="true">
        @for (cell of cells; track $index) {
          <span class="cell" [class.path]="cell === 1" [class.robot]="cell === 2" [class.goal]="cell === 3"></span>
        }
      </div>
      <div class="copy">
        <p class="kicker">
          <svg [lucideIcon]="icons.gamepad" [size]="16" /> Coding Games
        </p>
        <h3 id="games-title">{{ g.nextGameTitle }}</h3>
        <p class="sub ck-num">{{ g.levelsCompleted }} of {{ g.levelsTotal }} levels solved · {{ percent() }}%</p>
        <a ckButton variant="reward" routerLink="/games">
          <svg [lucideIcon]="icons.play" [size]="16" /> Play now
        </a>
      </div>
    </section>
  `,
  styleUrl: './games-promo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GamesPromo {
  readonly games = input.required<GamesTeaser>();

  protected readonly icons = { gamepad: LucideGamepad2, play: LucidePlay };
  /** Decorative 4×4 maze: 0 empty, 1 path, 2 robot, 3 goal. */
  protected readonly cells = [2, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 3];
  protected readonly percent = computed(() => {
    const { levelsCompleted, levelsTotal } = this.games();
    return levelsTotal > 0 ? Math.round((levelsCompleted / levelsTotal) * 100) : 0;
  });
}
