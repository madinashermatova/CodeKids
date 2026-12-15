import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideBookOpen, LucideClock3, LucideDynamicIcon } from '@lucide/angular';
import { Badge, Button, Card, ProgressBar } from '../../../../shared/ui';
import { ContinueLearningView } from '../../dashboard-api';

@Component({
  selector: 'ck-continue-learning',
  imports: [RouterLink, LucideDynamicIcon, Card, Badge, Button, ProgressBar],
  template: `
    @let c = item();
    <ck-card padding="lg" class="card">
      <div class="head">
        <span class="course-icon" aria-hidden="true"><svg [lucideIcon]="icons.course" [size]="26" /></span>
        <div class="titles">
          <p class="kicker">{{ c.courseStarted ? 'Continue learning' : 'Start learning' }}</p>
          <h3>{{ c.course.title }}</h3>
        </div>
        <ck-badge tone="primary" class="ck-num">{{ percent() }}%</ck-badge>
      </div>

      <div class="lesson">
        <p class="module">{{ c.module.title }}</p>
        <p class="lesson-title">Lesson {{ c.lessonNumber }} · {{ c.lesson.title }}</p>
        <p class="meta">
          <svg [lucideIcon]="icons.clock" [size]="14" />
          {{ c.lesson.estimatedMinutes }} min video + quiz
        </p>
      </div>

      <ck-progress-bar [value]="c.lessonsCompleted" [max]="c.lessonsInCourse" [label]="c.course.title + ' progress'" />
      <div class="foot">
        <span class="ck-muted ck-num">{{ c.lessonsCompleted }} of {{ c.lessonsInCourse }} lessons done</span>
        <a ckButton size="lg" [routerLink]="['/lessons', c.lesson.id]">
          {{ c.courseStarted ? 'Continue' : 'Start' }}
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
