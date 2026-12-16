import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { LucideArrowDown, LucideArrowUp, LucideCheck, LucideDynamicIcon, LucidePencil, LucidePlus } from '@lucide/angular';
import { Observable, firstValueFrom } from 'rxjs';
import { Button } from '../../../shared/ui';
import { fieldIssues, problemList } from '../shared/form-errors';
import { ContentStatus, moved } from './content-api';
import { Problem, ProblemNotice } from './problem-notice';
import { QuestionForm } from './question-form';
import { AdminQuestion, AdminQuiz, MAX_QUESTIONS, QuestionInput, QuizApi, TYPE_LABEL } from './quiz-api';

/** What the lesson page shows in its checklist; null = no quiz. */
export type QuizSummary = { readonly passingScore: number; readonly attemptsPerSet: number; readonly questionCount: number } | null;

/** Quiz settings and questions of one lesson (docs/API.md "Admin — quizzes"). */
@Component({
  selector: 'ck-quiz-editor',
  imports: [Button, QuestionForm, ProblemNotice, LucideDynamicIcon],
  templateUrl: './quiz-editor.html',
  styleUrl: './quiz-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizEditor implements OnInit {
  private readonly api = inject(QuizApi);
  readonly lessonId = input.required<string>();
  readonly lessonStatus = input.required<ContentStatus>();
  /** Whether the lesson already has a quiz (from the lesson detail). */
  readonly hasQuiz = input.required<boolean>();
  readonly changed = output<QuizSummary>();

  protected readonly icons = { up: LucideArrowUp, down: LucideArrowDown, edit: LucidePencil, add: LucidePlus, right: LucideCheck };
  protected readonly typeLabel = TYPE_LABEL;
  protected readonly maxQuestions = MAX_QUESTIONS;

  protected readonly quiz = signal<AdminQuiz | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly saved = signal<string | null>(null);

  /** 'new', a question id, or null. */
  protected readonly editing = signal<string | null>(null);
  protected readonly formErrors = signal<Readonly<Record<string, readonly string[]>>>({});
  protected readonly confirmDelete = signal<string | null>(null);

  protected readonly passingScore = signal('80');
  protected readonly attemptsPerSet = signal('3');
  protected readonly shuffle = signal(false);

  protected readonly locked = computed(() => this.lessonStatus() === 'PUBLISHED');
  /** Questions, options and order are frozen while published or once students have attempts (P5-7). */
  protected readonly questionsFrozen = computed(() => this.locked() || (this.quiz()?.attemptCount ?? 0) > 0);
  protected readonly settingsDirty = computed(() => {
    const q = this.quiz();
    return !!q && (Number(this.passingScore()) !== q.passingScore || Number(this.attemptsPerSet()) !== q.attemptsPerSet || this.shuffle() !== q.shuffleQuestions);
  });
  protected readonly settingsError = computed(() => {
    const p = Number(this.passingScore());
    const a = Number(this.attemptsPerSet());
    if (!Number.isInteger(p) || p < 1 || p > 100) return 'Passing score must be 1–100 %.';
    if (!Number.isInteger(a) || a < 1 || a > 10) return 'Attempts must be 1–10.';
    return null;
  });

  constructor() {
    // A publish or archive makes earlier "saved" messages stale.
    effect(() => {
      this.lessonStatus();
      this.saved.set(null);
    });
  }

  ngOnInit(): void {
    if (this.hasQuiz()) void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      this.setQuiz(await firstValueFrom(this.api.get(this.lessonId())), false);
    } catch (e) {
      this.loadError.set(problemList(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  protected create(): Promise<void> {
    return this.run(this.api.saveSettings(this.lessonId(), {}), 'Quiz created with the default rules.');
  }

  protected saveSettings(): Promise<void> {
    if (this.settingsError()) return Promise.resolve();
    return this.run(
      this.api.saveSettings(this.lessonId(), {
        passingScore: Number(this.passingScore()),
        attemptsPerSet: Number(this.attemptsPerSet()),
        shuffleQuestions: this.shuffle(),
      }),
      'Rules saved.',
    );
  }

  protected async saveQuestion(input: QuestionInput): Promise<void> {
    const id = this.editing();
    const call = id === 'new' ? this.api.addQuestion(this.lessonId(), input) : this.api.replaceQuestion(id!, input);
    this.busy.set(true);
    this.formErrors.set({});
    this.problem.set(null);
    try {
      this.setQuiz(await firstValueFrom(call), true);
      this.editing.set(null);
      this.saved.set(id === 'new' ? 'Question added.' : 'Question saved.');
    } catch (e) {
      const issues = fieldIssues(e);
      this.formErrors.set(issues.fields);
      if (issues.message) this.problem.set({ message: issues.message, items: [] });
    } finally {
      this.busy.set(false);
    }
  }

  protected startEdit(id: string): void {
    this.formErrors.set({});
    this.saved.set(null);
    this.editing.set(id);
  }

  protected move(index: number, step: -1 | 1): void {
    const ids = moved(this.quiz()?.questions ?? [], index, step);
    if (ids) void this.run(this.api.reorder(this.lessonId(), ids));
  }

  protected removeQuestion(q: AdminQuestion): Promise<void> {
    this.confirmDelete.set(null);
    return this.run(this.api.removeQuestion(q.id), 'Question deleted.');
  }

  protected async removeQuiz(): Promise<void> {
    this.confirmDelete.set(null);
    this.busy.set(true);
    this.problem.set(null);
    try {
      await firstValueFrom(this.api.remove(this.lessonId()), { defaultValue: null });
      this.quiz.set(null);
      this.saved.set('Quiz deleted.');
      this.changed.emit(null);
    } catch (e) {
      this.problem.set(problemList(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected correctCount(q: AdminQuestion): number {
    return q.options.filter((o) => o.isCorrect).length;
  }

  private async run(call: Observable<AdminQuiz>, message: string | null = null): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    this.saved.set(null);
    try {
      this.setQuiz(await firstValueFrom(call), true);
      this.saved.set(message);
    } catch (e) {
      this.problem.set(problemList(e));
    } finally {
      this.busy.set(false);
    }
  }

  private setQuiz(q: AdminQuiz, notify: boolean): void {
    this.quiz.set(q);
    this.passingScore.set(String(q.passingScore));
    this.attemptsPerSet.set(String(q.attemptsPerSet));
    this.shuffle.set(q.shuffleQuestions);
    if (notify) this.changed.emit({ passingScore: q.passingScore, attemptsPerSet: q.attemptsPerSet, questionCount: q.questions.length });
  }
}
