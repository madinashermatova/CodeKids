import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../core/i18n/translator';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideArrowLeft,
  LucideArrowRight,
  LucideChevronRight,
  LucideCircleAlert,
  LucideCircleCheckBig,
  LucideClock3,
  LucideDynamicIcon,
  LucideEye,
  LucideLock,
  LucideRefreshCw,
} from '@lucide/angular';
import { Subscription, map } from 'rxjs';
import { ApiError, ApiErrorDetail } from '../../core/api/api-error';
import { Badge, Button, Card, ProgressBar } from '../../shared/ui';
import { CourseView, LESSON_STATE, LearningApi } from '../courses/learning-api';
import { QuizPanel } from '../quizzes/components/quiz-panel/quiz-panel';
import { LessonApi, LessonView, VideoProgress } from './lesson-api';
import { FilePlayer } from './player/file-player';
import { HeartbeatReporter } from './player/heartbeat-reporter';
import { PlayerEvent } from './player/player-events';
import { YoutubePlayer } from './player/youtube-player';

/** Failed heartbeats in a row before the student is told progress is not being saved. */
const FAILS_BEFORE_NOTICE = 2;

/**
 * Student → one lesson (GET /lessons/:id). The player reports to the server through
 * heartbeats; coverage, "watched" and the lesson state always come from the server's answer.
 */
@Component({
  selector: 'ck-lesson-page',
  imports: [RouterLink, LucideDynamicIcon, Badge, Button, Card, ProgressBar, FilePlayer, YoutubePlayer, QuizPanel, TranslocoPipe],
  templateUrl: './lesson-page.html',
  styleUrl: './lesson-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonPage {
  private readonly api = inject(LessonApi);
  private readonly learning = inject(LearningApi);
  private readonly router = inject(Router);
  private readonly i18n = inject(Translator);

  protected readonly icons = {
    crumb: LucideChevronRight,
    prev: LucideArrowLeft,
    next: LucideArrowRight,
    clock: LucideClock3,
    eye: LucideEye,
    check: LucideCircleCheckBig,
    lock: LucideLock,
    alert: LucideCircleAlert,
    retry: LucideRefreshCw,
  };
  protected readonly stateOf = LESSON_STATE;
  protected readonly minutes = (n: number): string => this.i18n.t('common.minutes', { count: n });

  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')), { requireSync: true });
  protected readonly lesson = signal<LessonView | null>(null);
  protected readonly progress = signal<VideoProgress | null>(null);
  protected readonly course = signal<CourseView | null>(null);
  protected readonly locked = signal<readonly ApiErrorDetail[] | null>(null);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saveTrouble = signal(false);
  /** The player is created once the resume point is known (or could not be read). */
  protected readonly ready = signal(false);

  /** The lesson state as the server last reported it (heartbeats can move it forward). */
  protected readonly state = computed(() => this.progress()?.lessonState ?? this.lesson()?.state ?? 'AVAILABLE');
  protected readonly requiredPercent = computed(() => Math.round((this.lesson()?.video?.requiredCoverage ?? 0) * 100));
  protected readonly watchedPercent = computed(() => Math.round((this.progress()?.coverage ?? 0) * 100));
  protected readonly lessonNumber = computed(() => {
    const flat = this.course()?.modules.flatMap((m) => m.lessons) ?? [];
    const i = flat.findIndex((l) => l.id === this.lesson()?.id);
    return i >= 0 ? i + 1 : null;
  });
  protected readonly courseLessons = computed(() => this.course()?.modules.find((m) => m.id === this.lesson()?.module.id)?.lessons ?? []);

  private readonly player = viewChild<FilePlayer | YoutubePlayer>('player');
  private readonly reporter = new HeartbeatReporter(
    () => this.player()?.currentTime() ?? 0,
    (position) => this.sendHeartbeat(position),
  );
  private readonly subs = new Subscription();
  private fails = 0;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    inject(DestroyRef).onDestroy(() => {
      this.reporter.stop();
      this.subs.unsubscribe();
    });
  }

  protected reload(): void {
    this.load(this.id());
  }

  /**
   * A quiz attempt completed or locked the lesson: reload the lesson (next lesson, outline) and,
   * after a lock, the video progress — the server opened a new watch cycle at 0 %.
   */
  protected onQuizResult(): void {
    const lesson = this.lesson();
    if (!lesson) return;
    this.subs.add(this.api.lesson(lesson.id).subscribe({ next: (l) => this.lesson.set(l), error: () => undefined }));
    if (lesson.video) this.subs.add(this.api.progress(lesson.id).subscribe({ next: (p) => this.progress.set(p), error: () => undefined }));
    this.loadCourse(lesson.course.slug);
  }

  /** P5-5: the quiz is locked until the video is watched again; bring the player into view. */
  protected rewatch(): void {
    document.getElementById('lesson-player')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  protected goNext(): void {
    const next = this.lesson()?.next;
    if (next) void this.router.navigate(['/lessons', next.id]);
  }

  protected onPlayer(e: PlayerEvent): void {
    this.reporter.handle(e);
  }

  private load(id: string): void {
    this.reporter.stop();
    this.lesson.set(null);
    this.progress.set(null);
    this.locked.set(null);
    this.notFound.set(false);
    this.error.set(null);
    this.saveTrouble.set(false);
    this.ready.set(false);
    this.fails = 0;
    this.subs.add(
      this.api.lesson(id).subscribe({
        next: (l) => {
          if (l.video) {
            this.subs.add(
              this.api.progress(id).subscribe({
                next: (p) => {
                  this.progress.set(p);
                  this.ready.set(true);
                },
                error: () => this.ready.set(true),
              }),
            );
          }
          if (this.course()?.slug !== l.course.slug) this.loadCourse(l.course.slug);
          this.lesson.set(l);
        },
        error: (e: unknown) => {
          if (e instanceof ApiError && e.code === 'LESSON_LOCKED') this.locked.set(e.details);
          else if (e instanceof ApiError && e.status === 404) this.notFound.set(true);
          else this.error.set(this.i18n.error(e, 'lesson.loadFailed'));
        },
      }),
    );
  }

  /**
   * Why the lesson is locked, in the active language. The server names the blocking course or lesson
   * inside its English sentence (complete "Title" first); only that title is reused.
   */
  protected lockReason(detail: ApiErrorDetail): string {
    const title = /"(.+)"/.exec(detail.issue)?.[1];
    const prefix = detail.field === 'course' ? 'lesson.lockedCourse' : 'lesson.lockedLesson';
    return title ? this.i18n.t(prefix, { title }) : this.i18n.t(`${prefix}Generic`);
  }

  private loadCourse(slug: string): void {
    this.subs.add(this.learning.course(slug).subscribe({ next: (c) => this.course.set(c), error: () => this.course.set(null) }));
  }

  private sendHeartbeat(position: number): void {
    const lesson = this.lesson();
    if (!lesson) return;
    this.subs.add(
      this.api.heartbeat(lesson.id, position).subscribe({
        next: (p) => {
          const wasWatched = this.progress()?.watched;
          this.progress.set(p);
          this.fails = 0;
          this.saveTrouble.set(false);
          // The outline shows "Quiz next" once the server says the video counts.
          if (p.watched && !wasWatched) this.loadCourse(lesson.course.slug);
        },
        error: () => {
          this.fails++;
          if (this.fails >= FAILS_BEFORE_NOTICE) this.saveTrouble.set(true);
        },
      }),
    );
  }
}
