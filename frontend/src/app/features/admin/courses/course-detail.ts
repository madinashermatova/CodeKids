import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideDynamicIcon } from '@lucide/angular';
import { Observable, firstValueFrom } from 'rxjs';
import { Button, Card } from '../../../shared/ui';
import { FieldErrors, formProblem, problemList } from '../shared/form-errors';
import { ContentApi, CourseDetail, CourseInput, CourseSummary } from './content-api';
import { ContentStatusBadge } from './content-status';
import { CourseForm } from './course-form';
import { CourseStructure } from './course-structure';
import { Problem, ProblemNotice } from './problem-notice';
import { StatusAction, StatusActions } from './status-actions';

/** Admin → Courses → one course: status, details, prerequisites and the module/lesson tree. */
@Component({
  selector: 'ck-course-detail',
  imports: [RouterLink, Card, Button, CourseForm, CourseStructure, ContentStatusBadge, StatusActions, ProblemNotice, LucideDynamicIcon],
  templateUrl: './course-detail.html',
  styleUrl: './course-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseDetailPage {
  private readonly api = inject(ContentApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly back = LucideArrowLeft;

  protected readonly course = signal<CourseDetail | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly allCourses = signal<CourseSummary[]>([]);

  protected readonly statusBusy = signal(false);
  protected readonly statusProblem = signal<Problem | null>(null);

  protected readonly saving = signal(false);
  protected readonly errors = signal<FieldErrors>({});
  protected readonly saveMessage = signal<{ kind: 'success' | 'error'; text: string } | null>(null);

  protected readonly prereqSelection = signal<ReadonlySet<string>>(new Set());
  protected readonly prereqBusy = signal(false);
  protected readonly prereqMessage = signal<{ kind: 'success' | 'error'; text: string; items?: readonly string[] } | null>(null);
  /** Other courses, in catalogue order. */
  protected readonly candidates = computed(() => this.allCourses().filter((c) => c.id !== this.course()?.id));
  protected readonly prereqDirty = computed(() => {
    const c = this.course();
    if (!c) return false;
    const now = this.prereqSelection();
    return now.size !== c.prerequisites.length || c.prerequisites.some((p) => !now.has(p.id));
  });

  private id = '';

  constructor() {
    const sub = this.route.paramMap.subscribe((p) => {
      this.id = p.get('id') ?? '';
      this.course.set(null);
      void this.reload();
      void firstValueFrom(this.api.courses()).then((list) => this.allCourses.set(list), () => this.allCourses.set([]));
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  protected async reload(): Promise<void> {
    this.loadError.set(null);
    try {
      this.setCourse(await firstValueFrom(this.api.course(this.id)));
    } catch (e) {
      this.loadError.set(problemList(e).message);
    }
  }

  protected async save(input: CourseInput): Promise<void> {
    this.saving.set(true);
    this.errors.set({});
    this.saveMessage.set(null);
    try {
      this.setCourse(await firstValueFrom(this.api.updateCourse(this.id, input)));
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
    this.statusBusy.set(true);
    this.statusProblem.set(null);
    try {
      if (action === 'delete') {
        await firstValueFrom(this.api.deleteCourse(this.id), { defaultValue: null });
        await this.router.navigate(['..'], { relativeTo: this.route });
        return;
      }
      this.setCourse(await firstValueFrom(this.api.courseStatus(this.id, action) as Observable<CourseDetail>));
    } catch (e) {
      this.statusProblem.set(problemList(e));
    } finally {
      this.statusBusy.set(false);
    }
  }

  protected togglePrereq(id: string, on: boolean): void {
    this.prereqSelection.update((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected async savePrereqs(): Promise<void> {
    this.prereqBusy.set(true);
    this.prereqMessage.set(null);
    const order = this.candidates().map((c) => c.id);
    const ids = order.filter((id) => this.prereqSelection().has(id));
    try {
      this.setCourse(await firstValueFrom(this.api.setPrerequisites(this.id, ids)));
      this.prereqMessage.set({ kind: 'success', text: 'Prerequisites saved.' });
    } catch (e) {
      const p = problemList(e);
      this.prereqMessage.set({ kind: 'error', text: p.message, items: p.items });
    } finally {
      this.prereqBusy.set(false);
    }
  }

  protected requiredBy(c: CourseDetail): string {
    return c.requiredBy.map((r) => r.title).join(', ');
  }

  private setCourse(c: CourseDetail): void {
    this.course.set(c);
    this.prereqSelection.set(new Set(c.prerequisites.map((p) => p.id)));
  }
}
