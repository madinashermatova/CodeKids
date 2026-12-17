import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBot, LucideCircleAlert, LucideDynamicIcon, LucideLock, LucideRefreshCw, LucideStar } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Button, Card, ProgressBar } from '../../../shared/ui';
import { CONCEPT_LABEL, GamesApi, LevelView, LevelsView } from '../games-api';
import type { Level } from '../engine/maze-engine';

interface Group {
  readonly concept: Level['concept'];
  readonly title: string;
  readonly levels: readonly LevelView[];
}

/**
 * Coding games hub (task 8.6) on GET /games/maze/levels: the Robo Maze level map grouped by
 * concept. Lock state, stars and the "next" level all come from the server.
 */
@Component({
  selector: 'ck-games-page',
  imports: [RouterLink, LucideDynamicIcon, Button, Card, ProgressBar],
  templateUrl: './games-page.html',
  styleUrl: './games-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GamesPage {
  private readonly api = inject(GamesApi);
  protected readonly data = signal<LevelsView | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly icons = { bot: LucideBot, lock: LucideLock, star: LucideStar, alert: LucideCircleAlert, retry: LucideRefreshCw };
  protected readonly stars = [1, 2, 3];

  protected readonly groups = computed<Group[]>(() => {
    const levels = this.data()?.levels ?? [];
    return (['sequence', 'loops', 'conditions'] as const)
      .map((concept) => ({ concept, title: CONCEPT_LABEL[concept], levels: levels.filter((l) => l.concept === concept) }))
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
        error: (e: unknown) => this.error.set(e instanceof ApiError ? e.message : 'Could not load the levels.'),
      }),
    );
  }

  protected label(l: LevelView): string {
    if (l.state === 'LOCKED') return `Level ${l.number}, ${l.title}, locked`;
    if (l.state === 'COMPLETED') return `Level ${l.number}, ${l.title}, solved with ${l.stars} of 3 stars`;
    return `Level ${l.number}, ${l.title}, open`;
  }
}
