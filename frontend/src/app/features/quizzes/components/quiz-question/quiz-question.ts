import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideArrowLeft, LucideArrowRight, LucideDynamicIcon, LucideSend } from '@lucide/angular';
import { Badge, Button, ProgressBar } from '../../../../shared/ui';
import { QuestionType } from '../../quiz-api';
import { QuizSession } from '../../quiz-session';

export const TYPE_LABEL: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Choose one',
  MULTIPLE_CHOICE: 'Choose all that apply',
  TRUE_FALSE: 'True or false',
  CODE_READING: 'Read the code',
  OUTPUT_PREDICTION: 'Predict the output',
  LOGIC: 'Logic',
};

/** The question-taking view of an open attempt. Answers stay in the browser until submitted. */
@Component({
  selector: 'ck-quiz-question',
  imports: [LucideDynamicIcon, Badge, Button, ProgressBar],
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
    return q ? TYPE_LABEL[q.type] : '';
  });
}
