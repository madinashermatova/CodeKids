import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideCircleCheckBig, LucideDynamicIcon, LucideIconInput, LucideZap } from '@lucide/angular';
import { Badge, Card } from '../../../../shared/ui';
import { StudentProgress, iconFor } from '../../../rewards/rewards-api';

/** Today's missions (GET /me/progress, P6-5). Completed by learning — the server marks them. */
@Component({
  selector: 'ck-daily-missions',
  imports: [LucideDynamicIcon, Card, Badge],
  template: `
    <ck-card class="card">
      <div class="head">
        <h3>Daily missions</h3>
        <ck-badge [tone]="doneCount() === missions().length ? 'success' : 'neutral'" class="ck-num">{{ doneCount() }}/{{ missions().length }} done</ck-badge>
      </div>
      <ul class="list">
        @for (m of missions(); track m.code) {
          <li class="mission" [class.done]="m.completed">
            <span class="icon" aria-hidden="true">
              <svg [lucideIcon]="m.completed ? icons.check : icon(m.icon)" [size]="20" />
            </span>
            <div class="body">
              <div class="row">
                <span class="title">{{ m.title }}</span>
                <span class="xp ck-num"><svg [lucideIcon]="icons.zap" [size]="12" />+{{ m.xp }} XP</span>
              </div>
              <span class="state">{{ m.completed ? 'Done for today' : 'Not done yet' }}</span>
            </div>
          </li>
        }
      </ul>
      <p class="reset ck-muted">New missions every day at midnight (Tashkent time).</p>
    </ck-card>
  `,
  styleUrl: './daily-missions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DailyMissions {
  readonly missions = input.required<StudentProgress['missions']['items']>();

  protected readonly icons = { check: LucideCircleCheckBig, zap: LucideZap };
  protected readonly doneCount = computed(() => this.missions().filter((m) => m.completed).length);
  protected icon(name: string): LucideIconInput {
    return iconFor(name);
  }
}
