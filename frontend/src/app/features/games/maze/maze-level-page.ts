import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../../core/i18n/translator';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideLock, LucidePlay, LucideRotateCcw, LucideStar, LucideStepForward, LucideTrash2, LucideZap } from '@lucide/angular';
import { firstValueFrom, map } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Button, Card } from '../../../shared/ui';
import { AchievementMedal } from '../../rewards/achievement-medal';
import { RoboWorkspace } from '../blockly/robo-workspace';
import { ConvertResult } from '../blockly/robo-blocks';
import { Frame, Outcome, Problem, RunResult, checkProgram, runProgram, starsFor } from '../engine/maze-engine';
import { GamesApi, LevelView, RunView, asLevel, conceptKey } from '../games-api';
import { hintFor } from './hints';
import { MazeView } from './maze-view';

const SPEEDS = { slow: 700, normal: 400, fast: 150 } as const;
type Speed = keyof typeof SPEEDS;

/**
 * Robo Maze level (P8-6): Blockly editor + maze, Run / Step / Reset. The program runs locally
 * with the shared engine for the animation; a run that reaches the flag is sent to the server,
 * which replays it before saving and paying (P8-2).
 */
@Component({
  selector: 'ck-maze-level-page',
  imports: [RouterLink, LucideDynamicIcon, Button, Card, RoboWorkspace, MazeView, AchievementMedal, TranslocoPipe],
  templateUrl: './maze-level-page.html',
  styleUrl: './maze-level-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MazeLevelPage {
  protected readonly i18n = inject(Translator);
  private readonly api = inject(GamesApi);
  private readonly code = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('code') ?? '')), { requireSync: true });
  private readonly workspace = viewChild(RoboWorkspace);

  protected readonly view = signal<LevelView | null>(null);
  protected readonly locked = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly level = computed(() => {
    const v = this.view();
    return v ? asLevel(v) : null;
  });

  protected readonly program = signal<ConvertResult>({ program: [], loose: 0 });
  protected readonly blocks = computed(() => {
    const l = this.level();
    if (!l) return null;
    const c = checkProgram(this.program().program, l);
    return c.ok ? c.blocks : null;
  });
  protected readonly problems = signal<Problem[]>([]);
  private run: RunResult | null = null;
  protected readonly frameIndex = signal(0);
  private readonly frames = signal<readonly Frame[]>([]);
  protected readonly frame = computed<Frame>(() => {
    const f = this.frames();
    if (f.length) return f[Math.min(this.frameIndex(), f.length - 1)];
    const l = this.level();
    const y = l ? l.grid.findIndex((r) => r.includes('S')) : 0;
    return { x: l ? l.grid[y].indexOf('S') : 0, y, dir: l?.startDir ?? 'E', action: 'start' };
  });
  protected readonly playing = signal(false);
  protected readonly outcome = signal<Outcome | 'empty' | null>(null);
  protected readonly hint = computed(() => {
    const o = this.outcome();
    return o ? hintFor(o, this.program().loose, this.i18n) : null;
  });
  protected readonly result = signal<RunView | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly speed = signal<Speed>('normal');
  protected readonly speeds = Object.keys(SPEEDS) as Speed[];
  protected readonly stars = [1, 2, 3];
  protected readonly conceptKey = conceptKey;
  protected readonly icons = { run: LucidePlay, step: LucideStepForward, reset: LucideRotateCcw, clear: LucideTrash2, star: LucideStar, xp: LucideZap, lock: LucideLock };

  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    effect(() => {
      const code = this.code();
      untracked(() => void this.load(code));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected levelTitle(v: LevelView): string {
    return this.i18n.tryT(`maze.levels.${v.code}.title`, v.title);
  }

  protected levelGoal(v: LevelView): string {
    return this.i18n.tryT(`maze.levels.${v.code}.goal`, v.goal);
  }

  protected problemText(p: Problem): string {
    return this.i18n.t(p.key, p.params);
  }

  protected blockCount(n: number): string {
    return this.i18n.plural('maze.blockCount', n);
  }

  protected async load(code: string): Promise<void> {
    this.view.set(null);
    this.locked.set(false);
    this.loadError.set(null);
    this.resetRun();
    try {
      this.view.set(await firstValueFrom(this.api.level(code)));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'LEVEL_LOCKED') this.locked.set(true);
      else this.loadError.set(this.i18n.error(e, 'maze.loadLevelFailed'));
    }
  }

  protected onProgram(p: ConvertResult): void {
    this.program.set(p);
    this.resetRun();
  }

  /** Runs the whole program with animation (instantly when the user prefers reduced motion). */
  protected play(): void {
    if (!this.prepare()) return;
    if (this.reducedMotion) {
      this.frameIndex.set(this.frames().length - 1);
      void this.finish();
      return;
    }
    this.playing.set(true);
    this.timer = setInterval(() => {
      if (this.frameIndex() >= this.frames().length - 1) {
        this.stop();
        void this.finish();
        return;
      }
      this.frameIndex.update((i) => i + 1);
    }, SPEEDS[this.speed()]);
  }

  /** One frame at a time. */
  protected step(): void {
    if (!this.run || this.outcome()) {
      if (!this.prepare()) return;
      return;
    }
    if (this.frameIndex() < this.frames().length - 1) this.frameIndex.update((i) => i + 1);
    if (this.frameIndex() >= this.frames().length - 1) void this.finish();
  }

  protected resetRun(): void {
    this.stop();
    this.run = null;
    this.frames.set([]);
    this.frameIndex.set(0);
    this.outcome.set(null);
    this.problems.set([]);
    this.result.set(null);
    this.submitError.set(null);
  }

  protected clearBlocks(): void {
    this.workspace()?.reset();
  }

  protected setSpeed(event: Event): void {
    this.speed.set((event.target as HTMLSelectElement).value as Speed);
  }

  private prepare(): boolean {
    const level = this.level();
    if (!level) return false;
    this.resetRun();
    const { program } = this.program();
    if (program.length === 0) {
      this.outcome.set('empty');
      return false;
    }
    const checked = checkProgram(program, level);
    if (!checked.ok) {
      this.problems.set(checked.problems);
      return false;
    }
    this.run = runProgram(checked.program, level);
    this.frames.set(this.run.frames);
    this.frameIndex.set(0);
    return true;
  }

  private async finish(): Promise<void> {
    const run = this.run;
    if (!run || this.outcome()) return;
    this.outcome.set(run.outcome);
    if (run.outcome !== 'goal') return;
    this.submitting.set(true);
    try {
      this.result.set(await firstValueFrom(this.api.run(this.code(), this.program().program)));
      const v = this.view();
      const r = this.result();
      if (v && r?.best) this.view.set({ ...v, state: 'COMPLETED', stars: r.best.stars, bestBlocks: r.best.bestBlocks });
    } catch (e) {
      this.submitError.set(this.i18n.error(e, 'maze.saveFailed'));
    } finally {
      this.submitting.set(false);
    }
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.playing.set(false);
  }

  /** Local star preview while editing (the server decides the saved stars). */
  protected readonly previewStars = computed(() => {
    const b = this.blocks();
    const l = this.level();
    return b && l ? starsFor(b, l) : null;
  });
}
