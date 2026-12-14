import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  LucideArrowRight,
  LucideCircleCheckBig,
  LucideCircleX,
  LucideDynamicIcon,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideZap,
} from '@lucide/angular';
import { Button } from '../../../../shared/ui';
import { QuizAttemptResult, QuizQuestion } from '../../models/quiz.models';

/** Score, pass/fail message and per-question feedback for a submitted attempt. */
@Component({
  selector: 'ck-quiz-result',
  imports: [LucideDynamicIcon, Button],
  templateUrl: './quiz-result.html',
  styleUrl: './quiz-result.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizResult {
  readonly result = input.required<QuizAttemptResult>();
  readonly questions = input.required<readonly QuizQuestion[]>();

  readonly retry = output<void>();
  readonly rewatch = output<void>();
  readonly nextLesson = output<void>();

  protected readonly icons = {
    ok: LucideCircleCheckBig,
    bad: LucideCircleX,
    xp: LucideZap,
    retry: LucideRefreshCw,
    rewatch: LucideRotateCcw,
    next: LucideArrowRight,
  };

  protected readonly attemptsLeft = computed(() => {
    const s = this.result().status;
    return Math.max(0, s.attemptsPerSet - s.attemptsUsedInSet);
  });
  protected readonly locked = computed(() => this.result().status.lockedForRewatch);

  protected questionFor(id: string): QuizQuestion | undefined {
    return this.questions().find((q) => q.id === id);
  }

  protected optionText(q: QuizQuestion | undefined, ids: readonly string[]): string {
    if (!q) return '';
    return q.options
      .filter((o) => ids.includes(o.id))
      .map((o) => o.text)
      .join(', ');
  }
}
