import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCircleAlert, LucideCircleCheck, LucideClock, LucideDynamicIcon, LucideLayers, LucideLock, LucideRefreshCw } from '@lucide/angular';
import { Subscription, map } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { Badge, Button, ProgressBar } from '../../shared/ui';
import { CourseCover } from './course-cover';
import { CourseLesson, CourseView, LESSON_STATE, LEVEL_LABEL, LearningApi, duration } from './learning-api';

/** Student → one course: prerequisites, modules and lesson states from GET /courses/:slug. */
@Component({
  selector: 'ck-course-page',
  imports: [RouterLink, LucideDynamicIcon, Badge, Button, ProgressBar, CourseCover],
  templateUrl: './course-page.html',
  styleUrl: './course-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoursePage {
  private readonly api = inject(LearningApi);

  protected readonly icons = {
    back: LucideArrowLeft,
    lessons: LucideLayers,
    time: LucideClock,
    lock: LucideLock,
    done: LucideCircleCheck,
    alert: LucideCircleAlert,
    retry: LucideRefreshCw,
  };
  protected readonly level = LEVEL_LABEL;
  protected readonly stateOf = LESSON_STATE;
  protected readonly duration = duration;

  private readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { requireSync: true });
  protected readonly course = signal<CourseView | null>(null);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly next = computed<CourseLesson | null>(() => {
    const c = this.course();
    const id = c?.nextLessonId;
    return (id && c.modules.flatMap((m) => m.lessons).find((l) => l.id === id)) || null;
  });

  private request: Subscription | null = null;

  constructor() {
    effect(() => {
      const slug = this.slug();
      untracked(() => this.load(slug));
    });
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  protected reload(): void {
    this.load(this.slug());
  }

  private load(slug: string): void {
    this.request?.unsubscribe();
    this.course.set(null);
    this.notFound.set(false);
    this.error.set(null);
    this.request = this.api.course(slug).subscribe({
      next: (c) => this.course.set(c),
      error: (e: unknown) => {
        if (e instanceof ApiError && e.status === 404) this.notFound.set(true);
        else this.error.set(e instanceof ApiError ? e.message : 'Could not load the course.');
      },
    });
  }
}
