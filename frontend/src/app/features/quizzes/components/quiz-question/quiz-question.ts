import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideArrowLeft, LucideArrowRight, LucideDynamicIcon, LucideSend } from '@lucide/angular';
import { Badge, Button, ProgressBar } from '../../../../shared/ui';
import { QuestionType } from '../../models/quiz.models';
import { QuizSession } from '../../quiz-session';

const TYPE_LABEL: Record<QuestionType, string> = {
  single: 'Choose one',
  multiple: 'Choose all that apply',
  'true-false': 'True or false',
  'code-reading': 'Read the code',
  'output-prediction': 'Predict the output',
  logic: 'Logic',
};

/** The question-taking view of a quiz attempt. */
@Component({
  selector: 'ck-quiz-question',
  imports: [LucideDynamicIcon, Badge, Button, ProgressBar],
  templateUrl: './quiz-question.html',
  styleUrl: './quiz-question.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizQuestionView {
  readonly session = input.required<QuizSession>();

  protected readonly icons = { prev: LucideArrowLeft, next: LucideArrowRight, send: LucideSend };
  protected readonly typeLabel = computed(() => {
    const q = this.session().current();
    return q ? TYPE_LABEL[q.type] : '';
  });
  protected readonly attemptNumber = computed(() => this.session().status().attemptsUsedInSet + 1);
}
