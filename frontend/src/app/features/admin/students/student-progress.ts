import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Badge, Card, ProgressBar } from '../../../shared/ui';
import { AchievementMedal } from '../../rewards/achievement-medal';
import { LESSON_STATE } from '../../courses/learning-api';
import type { LessonState } from '../../courses/learning-api';

/** The admin panel stays English (P11-6). */
const STATE_LABEL: Record<LessonState, string> = {
  LOCKED: 'Locked',
  AVAILABLE: 'Ready to start',
  VIDEO_IN_PROGRESS: 'Watching',
  VIDEO_WATCHED: 'Quiz next',
  QUIZ_LOCKED: 'Rewatch needed',
  COMPLETED: 'Completed',
};
import { timeAgo } from '../../../shared/format/time-ago';
import { StudentProgress, StudentsApi } from './students-api';

type Load = { state: 'loading' } | { state: 'ready'; report: StudentProgress } | { state: 'error'; message: string };

/** "2:05" for 125 seconds of credited video time. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Admin → one student → learning progress (GET /admin/students/:id/progress, task 4.8). Read-only. */
@Component({
  selector: 'ck-student-progress',
  imports: [Badge, Card, ProgressBar, AchievementMedal],
  templateUrl: './student-progress.html',
  styleUrl: './student-progress.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentProgressPanel {
  private readonly api = inject(StudentsApi);
  readonly studentId = input.required<string>();

  protected readonly stateOf = LESSON_STATE;
  protected readonly stateLabel = STATE_LABEL;
  protected readonly clock = clock;
  protected earnedBadges(r: StudentProgress) {
    return r.xp.achievements.filter((a) => a.earnedAt);
  }
  protected missionsDone(r: StudentProgress): number {
    return r.xp.missions.items.filter((m) => m.completed).length;
  }
  protected readonly ago = (iso: string | null) => (iso ? timeAgo(iso) : '—');
  protected readonly date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : '—');

  protected readonly load = toSignal(
    toObservable(this.studentId).pipe(
      switchMap((id) =>
        this.api.progress(id).pipe(
          map((report): Load => ({ state: 'ready', report })),
          catchError((e: unknown) => of<Load>({ state: 'error', message: e instanceof ApiError ? e.message : 'Could not load progress.' })),
          startWith<Load>({ state: 'loading' }),
        ),
      ),
    ),
    { initialValue: { state: 'loading' } as Load },
  );
  protected readonly report = computed(() => {
    const l = this.load();
    return l.state === 'ready' ? l.report : null;
  });
  protected readonly started = computed(() => this.report()?.courses.filter((c) => c.started) ?? []);
  protected readonly notStarted = computed(() => this.report()?.courses.filter((c) => !c.started) ?? []);
  protected readonly notStartedTitles = computed(() => this.notStarted().map((c) => c.title).join(', '));
}
