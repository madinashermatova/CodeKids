import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { Translator } from '../../../core/i18n/translator';
import { LucideBot, LucideDynamicIcon, LucideFlag, LucideNavigation2 } from '@lucide/angular';
import type { Frame, Level } from '../engine/maze-engine';

const ROTATE: Record<Frame['dir'], number> = { N: 0, E: 90, S: 180, W: 270 };

/**
 * The maze grid with Robo and the flag (original art: Lucide icons + design tokens). Robo's
 * position and facing come from the engine frame being shown; moves are animated with a CSS
 * transition that is switched off for prefers-reduced-motion.
 */
@Component({
  selector: 'ck-maze-view',
  imports: [LucideDynamicIcon],
  template: `
    <div class="maze" [style.--cols]="cols()" [style.--rows]="rows()" role="img" [attr.aria-label]="description()">
      @for (row of level().grid; track $index; let y = $index) {
        @for (cell of row.split(''); track $index; let x = $index) {
          <span class="cell" [class.wall]="cell === '#'" [class.goal]="cell === 'G'" [class.start]="cell === 'S'">
            @if (cell === 'G') { <svg [lucideIcon]="icons.flag" [size]="24" /> }
          </span>
        }
      }
      <span class="robo" [class.crash]="frame().action === 'crash'" [style.--x]="frame().x" [style.--y]="frame().y">
        <svg class="bot" [lucideIcon]="icons.bot" [size]="26" />
        <span class="facing" [style.transform]="'rotate(' + rotation() + 'deg)'"><svg [lucideIcon]="icons.arrow" [size]="14" /></span>
      </span>
    </div>
  `,
  styles: `
    :host { display: block; }
    .maze {
      --cell: clamp(36px, 11vw, 60px);
      position: relative;
      display: grid;
      grid-template-columns: repeat(var(--cols), var(--cell));
      grid-template-rows: repeat(var(--rows), var(--cell));
      gap: 0;
      width: max-content;
      margin-inline: auto;
      padding: var(--ck-space-2);
      border-radius: var(--ck-radius-card);
      background: var(--ck-color-surface);
      box-shadow: var(--ck-shadow-sm);
    }
    .cell {
      display: grid;
      place-items: center;
      border: 1px solid var(--ck-color-border);
      background: var(--ck-color-surface);
      color: var(--ck-color-success);
    }
    .wall { background: var(--ck-color-border-strong); border-color: var(--ck-color-border-strong); }
    .start { background: color-mix(in srgb, var(--ck-color-primary) 10%, var(--ck-color-surface)); }
    .goal { background: color-mix(in srgb, var(--ck-color-success) 16%, var(--ck-color-surface)); }
    .robo {
      position: absolute;
      top: var(--ck-space-2);
      left: var(--ck-space-2);
      display: grid;
      place-items: center;
      width: var(--cell);
      height: var(--cell);
      transform: translate(calc(var(--x) * var(--cell)), calc(var(--y) * var(--cell)));
      transition: transform var(--ck-duration-base) ease;
      color: var(--ck-color-primary);
    }
    .robo.crash { color: var(--ck-color-danger); }
    .bot { filter: drop-shadow(0 1px 1px color-mix(in srgb, var(--ck-slate-900) 15%, transparent)); }
    .facing {
      position: absolute;
      top: 2px;
      display: grid;
      color: var(--ck-color-primary);
      transition: transform var(--ck-duration-base) ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .robo, .facing { transition: none; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MazeView {
  private readonly i18n = inject(Translator);
  readonly level = input.required<Level>();
  readonly frame = input.required<Frame>();

  protected readonly icons = { bot: LucideBot, flag: LucideFlag, arrow: LucideNavigation2 };
  protected readonly cols = computed(() => Math.max(...this.level().grid.map((r) => r.length)));
  protected readonly rows = computed(() => this.level().grid.length);
  protected readonly rotation = computed(() => ROTATE[this.frame().dir]);
  protected readonly description = computed(() => {
    const f = this.frame();
    const facing = this.i18n.t(`maze.facing.${f.dir}`);
    return this.i18n.t(f.action === 'crash' ? 'maze.viewCrash' : 'maze.view', { cols: this.cols(), rows: this.rows(), column: f.x + 1, row: f.y + 1, facing });
  });
}
