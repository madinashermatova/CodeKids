import { WritableSignal, computed, signal } from '@angular/core';
import { QuizAnswers, QuizAttemptResult, QuizQuestion, QuizStatus } from './models/quiz.models';

/**
 * What the quiz UI needs from the backend. Phase 5 implements this over HTTP; the Phase 1
 * prototype uses MockQuizServer. All rules (grading, attempt limits, rewatch) live behind it.
 */
export interface QuizGateway {
  status(): QuizStatus;
  questions(): readonly QuizQuestion[];
  submit(answers: QuizAnswers): QuizAttemptResult;
}

export type QuizView = 'overview' | 'taking' | 'result';

/** UI state for one quiz: which screen is shown and the answers being edited. No grading here. */
export class QuizSession {
  readonly view = signal<QuizView>('overview');
  readonly status: WritableSignal<QuizStatus>;
  readonly questions = signal<readonly QuizQuestion[]>([]);
  readonly index = signal(0);
  readonly answers = signal<QuizAnswers>({});
  readonly result = signal<QuizAttemptResult | null>(null);
  readonly error = signal<string | null>(null);

  readonly current = computed(() => this.questions()[this.index()] ?? null);
  readonly isLast = computed(() => this.index() === this.questions().length - 1);
  readonly answeredCount = computed(
    () => this.questions().filter((q) => (this.answers()[q.id]?.length ?? 0) > 0).length,
  );
  readonly allAnswered = computed(
    () => this.questions().length > 0 && this.answeredCount() === this.questions().length,
  );
  readonly attemptsRemaining = computed(() => {
    const s = this.status();
    return Math.max(0, s.attemptsPerSet - s.attemptsUsedInSet);
  });
  /** Whether the server currently allows a new attempt. */
  readonly canStart = computed(() => {
    const s = this.status();
    return !s.passed && !s.videoRequired && !s.lockedForRewatch && this.attemptsRemaining() > 0;
  });

  constructor(private readonly gateway: QuizGateway) {
    this.status = signal(gateway.status());
  }

  refreshStatus(): void {
    this.status.set(this.gateway.status());
  }

  start(): void {
    if (!this.canStart()) return;
    this.questions.set(this.gateway.questions());
    this.answers.set({});
    this.index.set(0);
    this.result.set(null);
    this.error.set(null);
    this.view.set('taking');
  }

  select(question: QuizQuestion, optionId: string): void {
    this.answers.update((all) => {
      const prev = all[question.id] ?? [];
      const next = question.multiSelect
        ? prev.includes(optionId)
          ? prev.filter((id) => id !== optionId)
          : [...prev, optionId]
        : [optionId];
      return { ...all, [question.id]: next };
    });
  }

  isSelected(questionId: string, optionId: string): boolean {
    return this.answers()[questionId]?.includes(optionId) ?? false;
  }

  goTo(index: number): void {
    if (index >= 0 && index < this.questions().length) this.index.set(index);
  }

  next(): void {
    this.goTo(this.index() + 1);
  }

  prev(): void {
    this.goTo(this.index() - 1);
  }

  submit(): void {
    if (!this.allAnswered()) return;
    try {
      const result = this.gateway.submit(this.answers());
      this.result.set(result);
      this.status.set(result.status);
      this.view.set('result');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'SUBMIT_FAILED');
      this.refreshStatus();
      this.view.set('overview');
    }
  }

  backToOverview(): void {
    this.view.set('overview');
  }
}
