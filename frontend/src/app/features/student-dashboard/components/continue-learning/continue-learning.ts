import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideClock3, LucideDynamicIcon } from '@lucide/angular';
import { Badge, Button, Card, ProgressBar } from '../../../../shared/ui';
import { COURSE_ICONS } from '../../dashboard-icons';
import { ContinueLearning as ContinueLearningData } from '../../models/dashboard.models';

@Component({
  selector: 'ck-continue-learning',
  imports: [RouterLink, LucideDynamicIcon, Card, Badge, Button, ProgressBar],
  template: `
    @let c = item();
    <ck-card padding="lg" class="card">
      <div class="head">
        <span class="course-icon" aria-hidden="true"><svg [lucideIcon]="courseIcon()" [size]="26" /></span>
        <div class="titles">
          <p class="kicker">Continue learning</p>
          <h3>{{ c.courseTitle }}</h3>
        </div>
        <ck-badge tone="primary" class="ck-num">{{ percent() }}%</ck-badge>
      </div>

      <div class="lesson">
        <p class="module">{{ c.moduleTitle }}</p>
        <p class="lesson-title">Lesson {{ c.lessonNumber }} · {{ c.lessonTitle }}</p>
        <p class="meta">
          <svg [lucideIcon]="icons.clock" [size]="14" />
          {{ c.estimatedMinutes }} min video + quiz
        </p>
      </div>

      <ck-progress-bar [value]="c.lessonsCompleted" [max]="c.lessonsInCourse" [label]="c.courseTitle + ' progress'" />
      <div class="foot">
        <span class="ck-muted ck-num">{{ c.lessonsCompleted }} of {{ c.lessonsInCourse }} lessons done</span>
        <a ckButton size="lg" [routerLink]="c.lessonPath">
          Continue
          <svg [lucideIcon]="icons.arrow" [size]="18" />
        </a>
      </div>
    </ck-card>
  `,
  styleUrl: './continue-learning.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContinueLearning {
  readonly item = input.required<ContinueLearningData>();

  protected readonly icons = { arrow: LucideArrowRight, clock: LucideClock3 };
  protected readonly courseIcon = computed(() => COURSE_ICONS[this.item().courseCode]);
  protected readonly percent = computed(() => {
    const { lessonsCompleted, lessonsInCourse } = this.item();
    return lessonsInCourse > 0 ? Math.round((lessonsCompleted / lessonsInCourse) * 100) : 0;
  });
}
