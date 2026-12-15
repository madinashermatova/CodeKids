import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCircleCheck, LucideCircleDashed, LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { Button, Card } from '../../../shared/ui';
import { FieldErrors, formProblem, problemList } from '../shared/form-errors';
import { ContentApi, LessonDetail } from './content-api';
import { ContentStatusBadge } from './content-status';
import { Problem, ProblemNotice } from './problem-notice';
import { StatusAction, StatusActions } from './status-actions';
import { QuizEditor, QuizSummary } from './quiz-editor';
import { VideoEditor } from './video-editor';

/** Admin → Courses → course → lesson: details, video, quiz status and publishing. */
@Component({
  selector: 'ck-lesson-edit',
  imports: [ReactiveFormsModule, RouterLink, Card, Button, ContentStatusBadge, StatusActions, ProblemNotice, VideoEditor, QuizEditor, LucideDynamicIcon],
  templateUrl: './lesson-edit.html',
  styleUrl: './lesson-edit.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonEditPage {
  private readonly api = inject(ContentApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly icons = { back: LucideArrowLeft, yes: LucideCircleCheck, no: LucideCircleDashed };

  protected readonly lesson = signal<LessonDetail | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly statusBusy = signal(false);
  protected readonly statusProblem = signal<Problem | null>(null);
  protected readonly saving = signal(false);
  protected readonly errors = signal<FieldErrors>({});
  protected readonly saveMessage = signal<{ kind: 'success' | 'error'; text: string } | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', [Validators.maxLength(2000)]],
    objectives: [''],
    estimatedMinutes: [10, [Validators.required, Validators.min(1), Validators.max(600)]],
    xpReward: [50, [Validators.required, Validators.min(0), Validators.max(1000)]],
  });

  private id = '';

  constructor() {
    const sub = this.route.paramMap.subscribe((p) => {
      this.id = p.get('lessonId') ?? '';
      this.lesson.set(null);
      void this.load();
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.setLesson(await firstValueFrom(this.api.lesson(this.id)));
    } catch (e) {
      this.loadError.set(problemList(e).message);
    }
  }

  protected objectiveLines(): string[] {
    return this.form.controls.objectives.value
      .split('\n')
      .map((l) => l.trim().replace(/\s+/g, ' '))
      .filter(Boolean);
  }

  protected problem(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (c.touched && c.errors) {
      if (c.errors['required']) return 'This field is required.';
      if (name === 'estimatedMinutes') return 'Enter 1–600 minutes.';
      if (name === 'xpReward') return 'Enter 0–1000 XP.';
      return 'This value is too long.';
    }
    if (name === 'objectives') {
      const lines = this.objectiveLines();
      if (lines.length > 10) return 'Use at most 10 objectives.';
      if (lines.some((l) => l.length > 200)) return 'Keep each objective under 200 characters.';
    }
    return this.errors()[name] ?? null;
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.problem('objectives')) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.errors.set({});
    this.saveMessage.set(null);
    try {
      this.setLesson(
        await firstValueFrom(
          this.api.updateLesson(this.id, {
            title: v.title.trim(),
            description: v.description.trim(),
            objectives: this.objectiveLines(),
            estimatedMinutes: Number(v.estimatedMinutes),
            xpReward: Number(v.xpReward),
          }),
        ),
      );
      this.saveMessage.set({ kind: 'success', text: 'Changes saved.' });
    } catch (e) {
      const p = formProblem(e);
      this.errors.set(p.fields);
      this.saveMessage.set({ kind: 'error', text: p.message ?? 'Please fix the highlighted fields.' });
    } finally {
      this.saving.set(false);
    }
  }

  protected async statusAction(action: StatusAction): Promise<void> {
    const l = this.lesson();
    if (!l) return;
    this.statusBusy.set(true);
    this.statusProblem.set(null);
    try {
      if (action === 'delete') {
        await firstValueFrom(this.api.deleteLesson(l.id), { defaultValue: null });
        await this.router.navigate(['/admin/courses', l.courseId]);
        return;
      }
      this.setLesson(await firstValueFrom(this.api.lessonStatus(l.id, action)));
    } catch (e) {
      this.statusProblem.set(problemList(e));
    } finally {
      this.statusBusy.set(false);
    }
  }

  protected videoChanged(updated: LessonDetail | null): void {
    if (updated) this.lesson.set(updated);
    else void this.load();
  }

  /** Keeps the publish checklist current without reloading (and resetting) the details form. */
  protected quizChanged(quiz: QuizSummary): void {
    this.lesson.update((l) => (l ? { ...l, quiz } : l));
  }

  private setLesson(l: LessonDetail): void {
    this.lesson.set(l);
    this.form.reset({
      title: l.title,
      description: l.description,
      objectives: l.objectives.join('\n'),
      estimatedMinutes: l.estimatedMinutes,
      xpReward: l.xpReward,
    });
  }
}
