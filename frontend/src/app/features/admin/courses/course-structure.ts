import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowDown, LucideArrowUp, LucideCircleCheck, LucideCircleDashed, LucideDynamicIcon, LucidePencil, LucidePlus } from '@lucide/angular';
import { Observable, firstValueFrom } from 'rxjs';
import { Button } from '../../../shared/ui';
import { problemList } from '../shared/form-errors';
import { ContentApi, CourseDetail, ModuleOutline, moved } from './content-api';
import { ContentStatusBadge } from './content-status';
import { Problem, ProblemNotice } from './problem-notice';
import { StatusAction, StatusActions } from './status-actions';

/** Modules and their lessons for one course: add, rename, reorder, publish, archive, delete. */
@Component({
  selector: 'ck-course-structure',
  imports: [RouterLink, Button, ContentStatusBadge, StatusActions, ProblemNotice, LucideDynamicIcon],
  templateUrl: './course-structure.html',
  styleUrl: './course-structure.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseStructure {
  private readonly api = inject(ContentApi);
  readonly course = input.required<CourseDetail>();
  /** Something changed: the parent reloads the course. */
  readonly changed = output<void>();

  protected readonly icons = { up: LucideArrowUp, down: LucideArrowDown, add: LucidePlus, edit: LucidePencil, yes: LucideCircleCheck, no: LucideCircleDashed };
  protected readonly busy = signal(false);
  /** Problem shown under a module (by id) or under the whole list ('course'). */
  protected readonly problem = signal<{ at: string; problem: Problem } | null>(null);
  protected readonly renaming = signal<string | null>(null);
  protected readonly newModule = signal('');
  protected readonly newLesson = signal<Record<string, string>>({});

  protected async moveModule(index: number, step: -1 | 1): Promise<void> {
    const ids = moved(this.course().modules, index, step);
    if (ids) await this.run('course', this.api.reorderModules(this.course().id, ids));
  }

  protected async moveLesson(m: ModuleOutline, index: number, step: -1 | 1): Promise<void> {
    const ids = moved(m.lessons, index, step);
    if (ids) await this.run(m.id, this.api.reorderLessons(m.id, ids));
  }

  protected async addModule(event: Event): Promise<void> {
    event.preventDefault();
    const title = this.newModule().trim();
    if (!title) return;
    if (await this.run('course', this.api.createModule(this.course().id, title))) this.newModule.set('');
  }

  protected lessonDraft(moduleId: string): string {
    return this.newLesson()[moduleId] ?? '';
  }

  protected setLessonDraft(moduleId: string, value: string): void {
    this.newLesson.update((d) => ({ ...d, [moduleId]: value }));
  }

  protected async addLesson(event: Event, moduleId: string): Promise<void> {
    event.preventDefault();
    const title = this.lessonDraft(moduleId).trim();
    if (!title) return;
    if (await this.run(moduleId, this.api.createLesson(moduleId, title))) this.setLessonDraft(moduleId, '');
  }

  protected async rename(event: Event, m: ModuleOutline, title: string): Promise<void> {
    event.preventDefault();
    if (!title.trim() || title.trim() === m.title) {
      this.renaming.set(null);
      return;
    }
    if (await this.run(m.id, this.api.updateModule(m.id, { title: title.trim() }))) this.renaming.set(null);
  }

  protected async moduleAction(m: ModuleOutline, action: StatusAction): Promise<void> {
    const call = action === 'delete' ? this.api.deleteModule(m.id) : this.api.moduleStatus(m.id, action);
    await this.run(m.id, call);
  }

  /** Runs one change; on success asks the parent to reload, on failure shows why. */
  private async run(at: string, call: Observable<unknown>): Promise<boolean> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      await firstValueFrom(call, { defaultValue: null });
      this.changed.emit();
      return true;
    } catch (e) {
      this.problem.set({ at, problem: problemList(e) });
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
