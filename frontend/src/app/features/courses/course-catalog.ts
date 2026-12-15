import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideCircleAlert, LucideCircleCheck, LucideClock, LucideDynamicIcon, LucideLayers, LucideLock, LucideRefreshCw } from '@lucide/angular';
import { Subscription, map } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { Badge, Button, ProgressBar } from '../../shared/ui';
import { CourseCover } from './course-cover';
import { CourseCard, LEVEL_LABEL, LearningApi, duration } from './learning-api';

/** Student → My Courses: every published course (P4-1), with a "Started" filter in the URL. */
@Component({
  selector: 'ck-course-catalog',
  imports: [RouterLink, LucideDynamicIcon, Badge, Button, ProgressBar, CourseCover],
  templateUrl: './course-catalog.html',
  styleUrl: './course-catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseCatalog {
  private readonly api = inject(LearningApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly icons = { lessons: LucideLayers, time: LucideClock, lock: LucideLock, done: LucideCircleCheck, alert: LucideCircleAlert, retry: LucideRefreshCw };
  protected readonly level = LEVEL_LABEL;
  protected readonly duration = duration;

  protected readonly mine = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((p) => p.get('show') === 'started')), { requireSync: true });
  protected readonly courses = signal<CourseCard[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly shown = computed(() => {
    const all = this.courses() ?? [];
    return this.mine() ? all.filter((c) => c.started) : all;
  });

  private request: Subscription | null = null;

  constructor() {
    this.load();
    this.destroyRef.onDestroy(() => this.request?.unsubscribe());
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.error.set(null);
    this.request = this.api.catalog().subscribe({
      next: (c) => this.courses.set(c),
      error: (e: unknown) => this.error.set(e instanceof ApiError ? e.message : 'Could not load the courses.'),
    });
  }

  /** "Finish HTML Basics first" for a locked course. */
  protected missing(c: CourseCard): string {
    return c.prerequisites
      .filter((p) => !p.completed)
      .map((p) => p.title)
      .join(', ');
  }
}
