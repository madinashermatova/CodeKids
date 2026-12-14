import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideCircleCheckBig, LucideDynamicIcon, LucideIconInput, LucideZap } from '@lucide/angular';
import { Badge, Card, ProgressBar } from '../../../../shared/ui';
import { MISSION_ICONS } from '../../dashboard-icons';
import { DailyMission } from '../../models/dashboard.models';

@Component({
  selector: 'ck-daily-missions',
  imports: [LucideDynamicIcon, Card, Badge, ProgressBar],
  template: `
    <ck-card class="card">
      <div class="head">
        <h3>Daily missions</h3>
        <ck-badge tone="success" class="ck-num">{{ doneCount() }}/{{ missions().length }} done</ck-badge>
      </div>
      <ul class="list">
        @for (m of missions(); track m.code) {
          @let done = m.progress >= m.target;
          <li class="mission" [class.done]="done">
            <span class="icon" aria-hidden="true">
              <svg [lucideIcon]="done ? icons.check : iconFor(m.code)" [size]="20" />
            </span>
            <div class="body">
              <div class="row">
                <span class="title">{{ m.title }}</span>
                <span class="xp ck-num">
                  <svg [lucideIcon]="icons.zap" [size]="12" />+{{ m.xpReward }} XP
                </span>
              </div>
              <ck-progress-bar
                size="sm"
                [tone]="done ? 'success' : 'primary'"
                [value]="m.progress"
                [max]="m.target"
                [label]="m.title + ': ' + m.progress + ' of ' + m.target"
              />
            </div>
          </li>
        }
      </ul>
    </ck-card>
  `,
  styleUrl: './daily-missions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DailyMissions {
  readonly missions = input.required<readonly DailyMission[]>();

  protected readonly icons = { check: LucideCircleCheckBig, zap: LucideZap };
  protected readonly doneCount = computed(
    () => this.missions().filter((m) => m.progress >= m.target).length,
  );

  protected iconFor(code: DailyMission['code']): LucideIconInput {
    return MISSION_ICONS[code];
  }
}
