import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../../core/i18n/translator';
import { RouterLink } from '@angular/router';
import { LucideBot, LucideCircleAlert, LucideDynamicIcon, LucideLock, LucideRefreshCw, LucideStar } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Button, Card, ProgressBar } from '../../../shared/ui';
import { GamesApi, LevelView, LevelsView, conceptKey } from '../games-api';
import type { Level } from '../engine/maze-engine';

interface Group {
  readonly concept: Level['concept'];
  readonly titleKey: string;
  readonly levels: readonly LevelView[];
}

/**
 * Coding games hub (task 8.6) on GET /games/maze/levels: the Robo Maze level map grouped by
 * concept. Lock state, stars and the "next" level all come from the server.
 */
@Component({
  selector: 'ck-games-page',
  imports: [RouterLink, LucideDynamicIcon, Button, Card, ProgressBar, TranslocoPipe],
  templateUrl: './games-page.html',
  styleUrl: './games-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GamesPage {
  private readonly api = inject(GamesApi);
  private readonly i18n = inject(Translator);
  protected readonly data = signal<LevelsView | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly icons = { bot: LucideBot, lock: LucideLock, star: LucideStar, alert: LucideCircleAlert, retry: LucideRefreshCw };
  protected readonly stars = [1, 2, 3];

  protected readonly groups = computed<Group[]>(() => {
    const levels = this.data()?.levels ?? [];
    return (['sequence', 'loops', 'conditions'] as const)
      .map((concept) => ({ concept, titleKey: conceptKey(concept), levels: levels.filter((l) => l.concept === concept) }))
      .filter((g) => g.levels.length > 0);
  });

  /** First open, unsolved level — where the "Play" button leads. */
  protected readonly next = computed(() => this.data()?.levels.find((l) => l.state === 'OPEN') ?? null);
  protected readonly totalStars = computed(() => (this.data()?.levels ?? []).reduce((s, l) => s + (l.stars ?? 0), 0));

  private readonly subs = new Subscription();

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => this.subs.unsubscribe());
  }

  protected load(): void {
    this.error.set(null);
    this.subs.add(
      this.api.levels().subscribe({
        next: (d) => this.data.set(d),
        error: (e: unknown) => this.error.set(this.i18n.error(e, 'maze.loadLevelsFailed')),
      }),
    );
  }

  protected label(l: LevelView): string {
    const title = this.levelTitle(l);
    if (l.state === 'LOCKED') return this.i18n.t('maze.tileLocked', { number: l.number, title });
    if (l.state === 'COMPLETED') return this.i18n.t('maze.tileSolved', { number: l.number, title, stars: l.stars ?? 0 });
    return this.i18n.t('maze.tileOpen', { number: l.number, title });
  }

  protected levelTitle(l: LevelView): string {
    return this.i18n.tryT(`maze.levels.${l.code}.title`, l.title);
  }
}
