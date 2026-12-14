import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  LucideCircleCheckBig,
  LucideDynamicIcon,
  LucideListChecks,
  LucideLock,
  LucidePlay,
  LucideRotateCcw,
  LucideTarget,
} from '@lucide/angular';
import { Badge, Button, Card } from '../../../../shared/ui';
import { QuizSession } from '../../quiz-session';
import { QuizQuestionView } from '../quiz-question/quiz-question';
import { QuizResult } from '../quiz-result/quiz-result';

/** Mandatory lesson quiz: rules overview, attempt, results, and locked states. */
@Component({
  selector: 'ck-quiz-panel',
  imports: [LucideDynamicIcon, Badge, Button, Card, QuizQuestionView, QuizResult],
  templateUrl: './quiz-panel.html',
  styleUrl: './quiz-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizPanel {
  readonly session = input.required<QuizSession>();

  readonly rewatch = output<void>();
  readonly nextLesson = output<void>();

  protected readonly icons = {
    quiz: LucideListChecks,
    lock: LucideLock,
    play: LucidePlay,
    rewatch: LucideRotateCcw,
    passed: LucideCircleCheckBig,
    target: LucideTarget,
  };

  /** One entry per attempt in the current set: used / next / remaining. */
  protected readonly attemptDots = computed(() => {
    const s = this.session().status();
    return Array.from({ length: s.attemptsPerSet }, (_, i) =>
      i < s.attemptsUsedInSet ? 'used' : i === s.attemptsUsedInSet ? 'next' : 'left',
    );
  });

  protected retry(): void {
    const s = this.session();
    s.backToOverview();
    s.start();
  }
}
