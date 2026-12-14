import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideCircleCheckBig, LucideClock3, LucideDynamicIcon, LucideEye, LucideZap } from '@lucide/angular';
import { Badge, Card, ProgressBar } from '../../../../shared/ui';
import { LessonDetail } from '../../models/lesson.models';

/** Lesson title, goals and the video-watch requirement. */
@Component({
  selector: 'ck-lesson-info',
  imports: [LucideDynamicIcon, Card, Badge, ProgressBar],
  template: `
    @let l = lesson();
    <ck-card padding="lg" class="card">
      <div class="meta">
        <ck-badge tone="primary">Lesson {{ l.number }}</ck-badge>
        <span class="chip"><svg [lucideIcon]="icons.clock" [size]="14" /> {{ l.estimatedMinutes }} min</span>
        <span class="chip"><svg [lucideIcon]="icons.zap" [size]="14" /> +{{ l.xpReward }} XP</span>
      </div>
      <h2>{{ l.title }}</h2>
      <p class="desc">{{ l.description }}</p>

      <div class="watch" [class.met]="watchMet()">
        <div class="watch-head">
          <span class="watch-label">
            <svg [lucideIcon]="watchMet() ? icons.check : icons.eye" [size]="16" />
            @if (watchMet()) {
              Video watched — quiz unlocked
            } @else {
              Watch {{ requiredPercent() }}% of the video to unlock the quiz
            }
          </span>
          <span class="ck-num pct">{{ watchedPercent() }}%</span>
        </div>
        <ck-progress-bar
          [value]="watchedPercent()"
          [tone]="watchMet() ? 'success' : 'primary'"
          label="Video watched"
        />
        <p class="hint">Skipping ahead doesn't count — only the parts you actually watch.</p>
      </div>

      <h3 class="obj-title">In this lesson you will</h3>
      <ul class="objectives">
        @for (o of l.objectives; track o) {
          <li><svg [lucideIcon]="icons.check" [size]="18" /> {{ o }}</li>
        }
      </ul>
    </ck-card>
  `,
  styleUrl: './lesson-info.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonInfo {
  readonly lesson = input.required<LessonDetail>();
  readonly watchedPercent = input.required<number>();
  readonly watchMet = input.required<boolean>();

  protected readonly icons = { clock: LucideClock3, zap: LucideZap, check: LucideCircleCheckBig, eye: LucideEye };
  protected readonly requiredPercent = computed(() => Math.round(this.lesson().video.requiredCoverage * 100));
}
