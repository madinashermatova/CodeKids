import { ChangeDetectionStrategy, Component, computed, input, output, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Translator } from '../../../../core/i18n/translator';
import {
  LucideArrowLeft,
  LucideArrowRight,
  LucideCircleCheckBig,
  LucideCircleX,
  LucideDynamicIcon,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideSparkles,
  LucideZap,
} from '@lucide/angular';
import { Button } from '../../../../shared/ui';
import { AchievementMedal } from '../../../rewards/achievement-medal';
import { XpSource } from '../../../rewards/rewards-api';
import { AttemptResult, ResultQuestion } from '../../quiz-api';

/**
 * A submitted attempt as the server graded it. P5-4: after a failed attempt only the score and
 * which questions were wrong; the correct answers and explanations appear only once passed.
 */
@Component({
  selector: 'ck-quiz-result',
  imports: [LucideDynamicIcon, Button, AchievementMedal, TranslocoPipe],
  templateUrl: './quiz-result.html',
  styleUrl: './quiz-result.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizResult {
  private readonly i18n = inject(Translator);
  protected attemptsLeft(n: number): string {
    return this.i18n.plural('quiz.result.attemptsLeft', n);
  }
  protected locks(n: number): string {
    return this.i18n.plural('quiz.attemptCount', n);
  }

  readonly result = input.required<AttemptResult>();
  readonly busy = input(false);
  readonly hasNext = input(false);

  readonly retry = output<void>();
  readonly rewatch = output<void>();
  readonly nextLesson = output<void>();
  readonly close = output<void>();

  protected readonly icons = {
    ok: LucideCircleCheckBig,
    bad: LucideCircleX,
    retry: LucideRefreshCw,
    rewatch: LucideRotateCcw,
    next: LucideArrowRight,
    back: LucideArrowLeft,
    xp: LucideZap,
    up: LucideSparkles,
  };
  /** XP lines grouped by source ("Daily mission ×2 +20"), in the server's order. */
  protected readonly xpLines = computed(() => {
    const lines = new Map<XpSource, { source: XpSource; count: number; amount: number }>();
    for (const i of this.result().rewards?.items ?? []) {
      const line = lines.get(i.source) ?? { source: i.source, count: 0, amount: 0 };
      lines.set(i.source, { ...line, count: line.count + 1, amount: line.amount + i.amount });
    }
    return [...lines.values()];
  });
  protected readonly leveledUp = computed(() => {
    const r = this.result().rewards;
    return !!r && r.level.level > r.levelBefore;
  });

  protected readonly correctCount = computed(() => this.result().questions.filter((q) => q.answeredCorrectly).length);
  protected readonly locked = computed(() => this.result().lessonState === 'QUIZ_LOCKED');
  /** The attempt the student just made is not the latest state (e.g. re-opened passed result). */
  protected readonly canRetry = computed(() => !this.result().passed && this.result().lessonState === 'VIDEO_WATCHED' && this.result().attemptsLeft > 0);

  protected chosen(q: ResultQuestion): string {
    return q.options.filter((o) => q.selectedOptionIds.includes(o.id)).map((o) => o.text).join(', ');
  }

  protected correctAnswer(q: ResultQuestion): string {
    return q.options.filter((o) => o.correct).map((o) => o.text).join(', ');
  }
}
