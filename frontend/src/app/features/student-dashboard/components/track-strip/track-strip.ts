import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CK_TRACK_ORDER, Card, CkTrack, ProgressBar, TrackBadge } from '../../../../shared/ui';
import { CourseCard } from '../../../courses/learning-api';

interface TrackRow {
  readonly track: CkTrack;
  readonly courses: number;
  readonly done: number;
  readonly total: number;
}

/**
 * "My tracks": one row per learning track that has at least one course, with lesson progress from the real catalog.
 * Tracks without courses are not shown (nothing is invented). Hidden entirely when no course has a track.
 */
@Component({
  selector: 'ck-track-strip',
  imports: [TranslocoPipe, Card, ProgressBar, TrackBadge],
  template: `
    @if (rows().length) {
      <ck-card class="strip">
        <h3>{{ 'tracks.title' | transloco }}</h3>
        <ul role="list">
          @for (r of rows(); track r.track) {
            <li>
              <ck-track-badge [track]="r.track" />
              <ck-progress-bar [value]="r.done" [max]="r.total" [label]="'tracks.progress' | transloco: { done: r.done, total: r.total }" size="sm" />
              <span class="ck-muted ck-num">{{ r.done }}/{{ r.total }}</span>
            </li>
          }
        </ul>
      </ck-card>
    }
  `,
  styles: `
    :host { display: block; }
    h3 { margin-bottom: var(--ck-space-3); }
    ul { display: grid; gap: var(--ck-space-3); margin: 0; padding: 0; list-style: none; }
    li {
      display: grid;
      grid-template-columns: minmax(120px, 170px) minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--ck-space-3);
      animation: row-in 420ms var(--ck-ease-out) both;
    }
    li:nth-child(2) { animation-delay: 70ms; }
    li:nth-child(3) { animation-delay: 140ms; }
    li:nth-child(n + 4) { animation-delay: 210ms; }
    @keyframes row-in {
      from { opacity: 0; transform: translateX(-12px); }
      to { opacity: 1; transform: none; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrackStrip {
  readonly courses = input.required<readonly CourseCard[]>();

  protected readonly rows = computed<TrackRow[]>(() =>
    CK_TRACK_ORDER.flatMap((track) => {
      const mine = this.courses().filter((c) => c.track === track);
      if (!mine.length) return [];
      return [{ track, courses: mine.length, done: mine.reduce((n, c) => n + c.completedLessons, 0), total: mine.reduce((n, c) => n + c.lessonCount, 0) }];
    }),
  );
}
