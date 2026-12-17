import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideBookOpen, LucideClock3, LucideDynamicIcon } from '@lucide/angular';
import { Badge, Button, Card, ProgressBar } from '../../../../shared/ui';
import { ContinueLearningView } from '../../dashboard-api';

@Component({
  selector: 'ck-continue-learning',
  imports: [RouterLink, LucideDynamicIcon, Card, Badge, Button, ProgressBar, TranslocoPipe],
  template: `
    @let c = item();
    <ck-card padding="lg" class="card">
      <div class="head">
        <span class="course-icon" aria-hidden="true"><svg [lucideIcon]="icons.course" [size]="26" /></span>
        <div class="titles">
          <p class="kicker">{{ (c.courseStarted ? 'dashboard.continue.continue' : 'dashboard.continue.start') | transloco }}</p>
          <h3>{{ c.course.title }}</h3>
        </div>
        <ck-badge tone="primary" class="ck-num">{{ percent() }}%</ck-badge>
      </div>

      <div class="lesson">
        <p class="module">{{ c.module.title }}</p>
        <p class="lesson-title">{{ 'dashboard.continue.lesson' | transloco: { number: c.lessonNumber, title: c.lesson.title } }}</p>
        <p class="meta">
          <svg [lucideIcon]="icons.clock" [size]="14" />
          {{ 'dashboard.continue.meta' | transloco: { minutes: c.lesson.estimatedMinutes } }}
        </p>
      </div>

      <ck-progress-bar [value]="c.lessonsCompleted" [max]="c.lessonsInCourse" [label]="'dashboard.continue.progress' | transloco: { course: c.course.title }" />
      <div class="foot">
        <span class="ck-muted ck-num">{{ 'dashboard.continue.done' | transloco: { done: c.lessonsCompleted, total: c.lessonsInCourse } }}</span>
        <a ckButton size="lg" [routerLink]="['/lessons', c.lesson.id]">
          {{ (c.courseStarted ? 'dashboard.continue.continueButton' : 'dashboard.continue.startButton') | transloco }}
          <svg [lucideIcon]="icons.arrow" [size]="18" />
        </a>
      </div>
    </ck-card>
  `,
  styleUrl: './continue-learning.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContinueLearning {
  readonly item = input.required<ContinueLearningView>();

  protected readonly icons = { arrow: LucideArrowRight, clock: LucideClock3, course: LucideBookOpen };
  protected readonly percent = computed(() => {
    const { lessonsCompleted, lessonsInCourse } = this.item();
    return lessonsInCourse > 0 ? Math.round((lessonsCompleted / lessonsInCourse) * 100) : 0;
  });
}
