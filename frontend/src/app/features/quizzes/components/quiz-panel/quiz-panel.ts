import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../../../core/i18n/translator';
import {
  LucideCircleCheckBig,
  LucideDynamicIcon,
  LucideListChecks,
  LucideLock,
  LucidePlay,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideTarget,
} from '@lucide/angular';
import { Badge, Button, Card } from '../../../../shared/ui';
import type { LessonState } from '../../../courses/learning-api';
import { AttemptResult, QuizApi } from '../../quiz-api';
import { QuizSession } from '../../quiz-session';
import { QuizQuestionView } from '../quiz-question/quiz-question';
import { QuizResult } from '../quiz-result/quiz-result';

/**
 * The lesson's mandatory quiz on the real API (docs/API.md "Student — quiz attempts"): rules,
 * attempts of the current round, start/continue, questions, result, locked and passed states.
 * Every number comes from the server.
 */
@Component({
  selector: 'ck-quiz-panel',
  imports: [LucideDynamicIcon, Badge, Button, Card, QuizQuestionView, QuizResult, TranslocoPipe],
  templateUrl: './quiz-panel.html',
  styleUrl: './quiz-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizPanel {
  private readonly i18n = inject(Translator);
  protected rules(count: number, attempts: number, score: number): string {
    return this.i18n.t('quiz.rules', { questions: this.i18n.plural('quiz.questionCount', count), score, attempts: this.i18n.plural('quiz.attemptCount', attempts) });
  }
  protected newAttempts(n: number): string {
    return this.i18n.plural('quiz.attemptCount', n);
  }

  private readonly api = inject(QuizApi);
  readonly lessonId = input.required<string>();
  /** The lesson state the page knows (heartbeats can unlock the quiz while the page is open). */
  readonly lessonState = input.required<LessonState>();
  readonly nextLessonId = input<string | null>(null);

  /** A submitted attempt changed the lesson (completed or locked): the page reloads its data. */
  readonly lessonChanged = output<AttemptResult>();
  readonly rewatch = output<void>();
  readonly nextLesson = output<void>();

  protected readonly icons = {
    quiz: LucideListChecks,
    lock: LucideLock,
    play: LucidePlay,
    rewatch: LucideRotateCcw,
    passed: LucideCircleCheckBig,
    target: LucideTarget,
    retry: LucideRefreshCw,
  };

  protected readonly session = computed(() => new QuizSession(this.api, this.lessonId(), this.i18n));

  /** One entry per attempt of the current round: used / next / left. */
  protected readonly attemptDots = computed(() => {
    const st = this.session().state();
    if (!st) return [];
    return Array.from({ length: st.attemptsPerSet }, (_, i) => (i < st.attemptsUsed ? 'used' : i === st.attemptsUsed ? 'next' : 'left'));
  });

  constructor() {
    effect(() => {
      const s = this.session();
      this.lessonState();
      untracked(() => void s.refresh());
    });
  }

  protected async submit(): Promise<void> {
    const result = await this.session().submit();
    if (result && (result.lessonState === 'COMPLETED' || result.lessonState === 'QUIZ_LOCKED')) this.lessonChanged.emit(result);
  }

  protected retry(): void {
    void this.session().start();
  }
}
