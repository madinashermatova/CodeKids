import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideChevronRight, LucideDynamicIcon, LucideFlaskConical } from '@lucide/angular';
import { Button } from '../../shared/ui';
import { QuizPanel } from '../quizzes/components/quiz-panel/quiz-panel';
import { MockQuizServer } from '../quizzes/mock/mock-quiz-server';
import { QuizSession } from '../quizzes/quiz-session';
import { LessonInfo } from './components/lesson-info/lesson-info';
import { ModuleNav } from './components/module-nav/module-nav';
import { VideoPlayer } from './components/video-player/video-player';
import { MOCK_LESSON, MOCK_MODULE_OUTLINE } from './mock/lesson.mock';
import { WatchTracker } from './watch-tracker';

/** Screen 2 — Video Lesson + Quiz (Phase 1 prototype). */
@Component({
  selector: 'ck-lesson-page',
  imports: [RouterLink, LucideDynamicIcon, Button, VideoPlayer, LessonInfo, ModuleNav, QuizPanel],
  templateUrl: './lesson-page.html',
  styleUrl: './lesson-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonPage {
  private readonly router = inject(Router);
  private readonly playerEl = viewChild.required<ElementRef<HTMLElement>>('player');

  // ⚠️ MOCK: Phase 1 prototype. Phase 4/5 load the lesson from the API and use an HTTP
  // QuizGateway; the server, not this page, decides when the video counts as watched.
  protected readonly lesson = MOCK_LESSON;
  protected readonly outline = MOCK_MODULE_OUTLINE;
  protected readonly tracker = new WatchTracker(MOCK_LESSON.video);
  private readonly server = new MockQuizServer();
  protected readonly quiz = new QuizSession(this.server);

  protected readonly icons = { crumb: LucideChevronRight, demo: LucideFlaskConical };

  constructor() {
    effect(() => {
      const status = this.quiz.status();
      // Attempts used up → a fresh watch cycle is required (old coverage does not count).
      if (status.lockedForRewatch && this.tracker.cycle() <= status.attemptSet) {
        this.tracker.startNewCycle();
        return;
      }
      // Watch requirement reached → (mock) server confirms this cycle → quiz unlocks.
      if (status.videoRequired && this.tracker.requirementMet()) {
        this.server.confirmVideoWatched(this.tracker.cycle());
        this.quiz.refreshStatus();
      }
    });
  }

  /** Locked after 3 failed attempts: bring the player (already on a fresh cycle) into view. */
  protected startRewatch(): void {
    this.quiz.backToOverview();
    const el = this.playerEl().nativeElement;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    el.querySelector<HTMLElement>('.surface')?.focus({ preventScroll: true });
  }

  protected goToNextLesson(): void {
    // Prototype: the next lesson screen does not exist yet.
    void this.router.navigateByUrl('/dashboard');
  }
}
