import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideGitBranch, LucideGitPullRequest, LucideIconInput, LucideMonitor } from '@lucide/angular';
import { CkTone } from '../tone';

/** Learning tracks a course can belong to (same values as the backend `CourseTrack` enum). */
export type CkTrack = 'HTML' | 'CSS' | 'JAVASCRIPT' | 'TYPESCRIPT' | 'GIT' | 'GITHUB' | 'COMPUTER_LITERACY';

interface TrackMeta {
  readonly tone: CkTone;
  /** Original text glyph drawn in the monospace font (not a brand logo). */
  readonly glyph?: string;
  readonly icon?: LucideIconInput;
}

export const CK_TRACKS: Record<CkTrack, TrackMeta> = {
  HTML: { tone: 'danger', glyph: '</>' },
  CSS: { tone: 'info', glyph: '{ }' },
  JAVASCRIPT: { tone: 'reward', glyph: 'JS' },
  TYPESCRIPT: { tone: 'primary', glyph: 'TS' },
  GIT: { tone: 'magic', icon: LucideGitBranch },
  GITHUB: { tone: 'neutral', icon: LucideGitPullRequest },
  COMPUTER_LITERACY: { tone: 'success', icon: LucideMonitor },
};

export const CK_TRACK_ORDER = Object.keys(CK_TRACKS) as CkTrack[];

/** Translation key of a track name. */
export const trackKey = (track: CkTrack): string => `tracks.${track}`;

/** A track as a small "code chip" plus its name: `</> HTML`. Decorative glyph, readable label. */
@Component({
  selector: 'ck-track-badge',
  imports: [LucideDynamicIcon, TranslocoPipe],
  template: `
    <span class="chip" aria-hidden="true">
      @if (meta().glyph; as g) {
        {{ g }}
      } @else {
        <svg [lucideIcon]="meta().icon!" [size]="size() === 'sm' ? 12 : 16" />
      }
    </span>
    <span class="name">{{ key() | transloco }}</span>
  `,
  styleUrl: './track.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"tone-" + meta().tone + " size-" + size()' },
})
export class TrackBadge {
  readonly track = input.required<CkTrack>();
  readonly size = input<'sm' | 'md'>('md');
  protected readonly meta = computed(() => CK_TRACKS[this.track()]);
  protected readonly key = computed(() => trackKey(this.track()));
}
