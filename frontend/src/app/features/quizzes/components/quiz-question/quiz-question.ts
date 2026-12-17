import { ChangeDetectionStrategy, Component, computed, input, output, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideArrowLeft, LucideArrowRight, LucideDynamicIcon, LucideSend } from '@lucide/angular';
import { Badge, Button, ProgressBar } from '../../../../shared/ui';
import { QuestionType } from '../../quiz-api';
import { QuizSession } from '../../quiz-session';

/** Translation key of a question type's instruction. */
export const typeKey = (type: QuestionType): string => `quiz.question.type.${type}`;

/** The question-taking view of an open attempt. Answers stay in the browser until submitted. */
@Component({
  selector: 'ck-quiz-question',
  imports: [LucideDynamicIcon, Badge, Button, ProgressBar, TranslocoPipe],
  templateUrl: './quiz-question.html',
  styleUrl: './quiz-question.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizQuestionView {
  readonly session = input.required<QuizSession>();
  readonly submitted = output<void>();

  protected readonly icons = { prev: LucideArrowLeft, next: LucideArrowRight, send: LucideSend };
  protected readonly typeLabel = computed(() => {
    const q = this.session().current();
    return q ? typeKey(q.type) : '';
  });
}
