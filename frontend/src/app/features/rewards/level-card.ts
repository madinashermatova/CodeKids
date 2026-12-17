import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideSparkles } from '@lucide/angular';
import { ProgressBar } from '../../shared/ui';
import { LevelView } from './rewards-api';

/** Level badge, total XP and progress to the next level (P6-3). */
@Component({
  selector: 'ck-level-card',
  imports: [LucideDynamicIcon, ProgressBar, TranslocoPipe],
  template: `
    @let l = level();
    <div class="level">
      <span class="badge ck-num" aria-hidden="true"><svg [lucideIcon]="icon" [size]="16" />{{ l.level }}</span>
      <div class="text">
        <p class="title">{{ 'rewards.level.title' | transloco: { level: l.level } }}</p>
        <p class="xp ck-num">{{ 'rewards.level.xp' | transloco: { xp: l.totalXp } }}</p>
      </div>
    </div>
    <ck-progress-bar [value]="percent()" [max]="100" tone="reward" [label]="'rewards.level.progress' | transloco: { level: l.level + 1 }" />
    <p class="next ck-muted ck-num">
      @if (l.nextLevelXp !== null) { {{ 'rewards.level.toNext' | transloco: { xp: l.nextLevelXp - l.totalXp, level: l.level + 1 } }} } @else { {{ 'rewards.level.top' | transloco }} }
    </p>
  `,
  styles: `
    :host { display: block; }
    .level { display: flex; align-items: center; gap: var(--ck-space-3); margin-bottom: var(--ck-space-3); }
    .badge {
      display: inline-flex; align-items: center; justify-content: center; gap: 2px;
      min-width: 48px; height: 48px; padding: 0 var(--ck-space-2); border-radius: var(--ck-radius-pill);
      background: var(--ck-color-reward); color: var(--ck-color-ink);
      font-family: var(--ck-font-display); font-weight: var(--ck-weight-bold); font-size: var(--ck-text-lg);
    }
    .title { margin: 0; font-family: var(--ck-font-display); font-weight: var(--ck-weight-bold); }
    .xp { margin: 0; color: var(--ck-color-text-muted); font-size: var(--ck-text-sm); }
    .next { margin: var(--ck-space-2) 0 0; font-size: var(--ck-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LevelCard {
  readonly level = input.required<LevelView>();
  protected readonly icon = LucideSparkles;
  protected readonly percent = computed(() => Math.round(this.level().progress * 100));
}
