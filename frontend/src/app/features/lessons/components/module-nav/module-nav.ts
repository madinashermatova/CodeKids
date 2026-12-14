import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  LucideCircleCheckBig,
  LucideCirclePlay,
  LucideCircleDashed,
  LucideDynamicIcon,
  LucideIconInput,
  LucideLock,
} from '@lucide/angular';
import { Card, ProgressBar } from '../../../../shared/ui';
import { LessonStatus, ModuleOutline } from '../../models/lesson.models';

const STATUS_ICON: Record<LessonStatus, LucideIconInput> = {
  completed: LucideCircleCheckBig,
  current: LucideCirclePlay,
  available: LucideCircleDashed,
  locked: LucideLock,
};

const STATUS_LABEL: Record<LessonStatus, string> = {
  completed: 'completed',
  current: 'current lesson',
  available: 'available',
  locked: 'locked',
};

/** Lessons of the current module with completion state. */
@Component({
  selector: 'ck-module-nav',
  imports: [LucideDynamicIcon, Card, ProgressBar],
  template: `
    @let m = module();
    <ck-card padding="none">
      <nav class="nav" [attr.aria-label]="m.title + ' lessons'">
        <div class="head">
          <p class="course">{{ courseTitle() }}</p>
          <h3>{{ m.title }}</h3>
          <div class="progress">
            <ck-progress-bar size="sm" tone="success" [value]="done()" [max]="m.lessons.length" [label]="m.title + ' progress'" />
            <span class="ck-num">{{ done() }}/{{ m.lessons.length }}</span>
          </div>
        </div>
        <ol class="list">
          @for (l of m.lessons; track l.id) {
            <li class="item" [class]="'s-' + l.status" [attr.aria-current]="l.status === 'current' ? 'step' : null">
              <span class="icon"><svg [lucideIcon]="iconFor(l.status)" [size]="18" /></span>
              <span class="text">
                <span class="title">{{ l.number }}. {{ l.title }}</span>
                <span class="sub ck-num">{{ l.durationMinutes }} min</span>
              </span>
              <span class="ck-visually-hidden">, {{ labelFor(l.status) }}</span>
            </li>
          }
        </ol>
      </nav>
    </ck-card>
  `,
  styleUrl: './module-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModuleNav {
  readonly module = input.required<ModuleOutline>();
  readonly courseTitle = input.required<string>();

  protected readonly done = computed(() => this.module().lessons.filter((l) => l.status === 'completed').length);

  protected iconFor(status: LessonStatus): LucideIconInput {
    return STATUS_ICON[status];
  }

  protected labelFor(status: LessonStatus): string {
    return STATUS_LABEL[status];
  }
}
