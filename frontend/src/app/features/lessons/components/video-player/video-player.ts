import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input } from '@angular/core';
import { LucideDynamicIcon, LucidePause, LucidePlay, LucideRotateCcw } from '@lucide/angular';
import { Mascot } from '../../../../shared/illustrations/mascot/mascot';
import { WatchTracker, formatClock } from '../../watch-tracker';

/**
 * Lesson player. ⚠️ PROTOTYPE: playback is SIMULATED (no video file) so the watch-progress
 * rules can be reviewed. Phase 4 swaps the surface for the provider's real player.
 */
@Component({
  selector: 'ck-video-player',
  imports: [LucideDynamicIcon, Mascot],
  templateUrl: './video-player.html',
  styleUrl: './video-player.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoPlayer {
  readonly tracker = input.required<WatchTracker>();
  readonly title = input.required<string>();
  readonly durationSeconds = input.required<number>();

  protected readonly icons = { play: LucidePlay, pause: LucidePause, replay: LucideRotateCcw };
  protected readonly clock = computed(
    () => `${formatClock(this.tracker().position())} / ${formatClock(this.durationSeconds())}`,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    // Simulated playback: 1 second of video per real second.
    effect(() => {
      const t = this.tracker();
      if (t.playing()) {
        if (timer === null) timer = setInterval(() => t.tick(1), 1000);
      } else {
        stop();
      }
    });
    destroyRef.onDestroy(stop);
  }

  protected toggle(): void {
    const t = this.tracker();
    if (t.playing()) t.pause();
    else t.play();
  }

  protected onSeek(event: Event): void {
    this.tracker().seek(Number((event.target as HTMLInputElement).value));
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === ' ' || event.key === 'k') {
      event.preventDefault();
      this.toggle();
    }
  }
}
