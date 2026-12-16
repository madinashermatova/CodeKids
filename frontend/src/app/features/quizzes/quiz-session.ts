import { computed, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { AttemptResult, OpenAttempt, QuizApi, QuizQuestion, QuizState } from './quiz-api';

export type QuizView = 'overview' | 'taking' | 'result';

/**
 * UI state for one lesson's quiz over the real API: which screen is shown and the answers
 * being edited. It never grades, counts attempts or decides locks — every number shown comes
 * from the server's last answer.
 */
export class QuizSession {
  readonly view = signal<QuizView>('overview');
  readonly state = signal<QuizState | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly attempt = signal<OpenAttempt | null>(null);
  readonly index = signal(0);
  readonly answers = signal<Readonly<Record<string, readonly string[]>>>({});
  readonly result = signal<AttemptResult | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly questions = computed<readonly QuizQuestion[]>(() => this.attempt()?.questions ?? []);
  readonly current = computed(() => this.questions()[this.index()] ?? null);
  readonly isLast = computed(() => this.index() === this.questions().length - 1);
  readonly answeredCount = computed(() => this.questions().filter((q) => (this.answers()[q.id]?.length ?? 0) > 0).length);
  readonly allAnswered = computed(() => this.questions().length > 0 && this.answeredCount() === this.questions().length);

  constructor(
    private readonly api: QuizApi,
    private readonly lessonId: string,
  ) {}

  async refresh(): Promise<void> {
    try {
      this.state.set(await firstValueFrom(this.api.state(this.lessonId)));
      this.loadError.set(null);
    } catch (e) {
      this.loadError.set(message(e, 'Could not load the quiz.'));
    }
  }

  /** Starts the next attempt, or continues the open one with the same questions. */
  async start(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const attempt = await firstValueFrom(this.api.start(this.lessonId));
      this.attempt.set(attempt);
      this.answers.set({});
      this.index.set(0);
      this.result.set(null);
      this.view.set('taking');
      await this.refresh();
    } catch (e) {
      this.error.set(message(e, 'Could not start the quiz.'));
      await this.refresh();
    } finally {
      this.busy.set(false);
    }
  }

  select(question: QuizQuestion, optionId: string): void {
    this.answers.update((all) => {
      const prev = all[question.id] ?? [];
      const next = question.multiple ? (prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]) : [optionId];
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

  /** Sends every answer at once; the server grades and updates the lesson. */
  async submit(): Promise<AttemptResult | null> {
    const attempt = this.attempt();
    if (!attempt || !this.allAnswered() || this.busy()) return null;
    this.busy.set(true);
    this.error.set(null);
    try {
      const answers = this.questions().map((q) => ({ questionId: q.id, optionIds: this.answers()[q.id] ?? [] }));
      const result = await firstValueFrom(this.api.submit(attempt.id, answers));
      this.showResultView(result);
      await this.refresh();
      return result;
    } catch (e) {
      // Already graded (another tab, a retried request): show the stored result instead.
      if (e instanceof ApiError && e.code === 'ATTEMPT_SUBMITTED') {
        const stored = await firstValueFrom(this.api.attempt(attempt.id)).catch(() => null);
        if (stored?.status === 'SUBMITTED') {
          this.showResultView(stored);
          await this.refresh();
          return stored;
        }
      }
      this.error.set(message(e, 'Could not submit your answers.'));
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  /** Shows a submitted attempt (e.g. the passed one) again. */
  async openResult(attemptId: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const a = await firstValueFrom(this.api.attempt(attemptId));
      if (a.status === 'SUBMITTED') this.showResultView(a);
    } catch (e) {
      this.error.set(message(e, 'Could not load that attempt.'));
    } finally {
      this.busy.set(false);
    }
  }

  backToOverview(): void {
    this.view.set('overview');
    this.error.set(null);
  }

  private showResultView(result: AttemptResult): void {
    this.attempt.set(null);
    this.result.set(result);
    this.view.set('result');
  }
}

function message(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}
