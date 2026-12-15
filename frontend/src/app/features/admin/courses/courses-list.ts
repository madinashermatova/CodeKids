import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowDown, LucideArrowUp, LucideCircleAlert, LucideDynamicIcon, LucidePlus, LucideRefreshCw } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { Button } from '../../../shared/ui';
import { problemList } from '../shared/form-errors';
import { ContentApi, CourseSummary, moved } from './content-api';
import { ContentStatusBadge, LEVEL_LABEL } from './content-status';

/** Admin → Courses: the catalogue in student order, with ↑/↓ reordering (P3-4). */
@Component({
  selector: 'ck-courses-list',
  imports: [RouterLink, Button, ContentStatusBadge, LucideDynamicIcon],
  templateUrl: './courses-list.html',
  styleUrl: './courses-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoursesListPage {
  private readonly api = inject(ContentApi);
  protected readonly levels = LEVEL_LABEL;
  protected readonly icons = { add: LucidePlus, up: LucideArrowUp, down: LucideArrowDown, alert: LucideCircleAlert, retry: LucideRefreshCw };

  protected readonly courses = signal<CourseSummary[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly moving = signal(false);

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      this.courses.set(await firstValueFrom(this.api.courses()));
    } catch (e) {
      this.error.set(problemList(e).message);
    }
  }

  protected async move(index: number, step: -1 | 1): Promise<void> {
    const list = this.courses();
    const ids = list && moved(list, index, step);
    if (!ids) return;
    this.moving.set(true);
    try {
      this.courses.set(await firstValueFrom(this.api.reorderCourses(ids)));
    } catch (e) {
      this.error.set(problemList(e).message);
      void this.load();
    } finally {
      this.moving.set(false);
    }
  }
}
