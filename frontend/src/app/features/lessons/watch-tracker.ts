import { computed, signal } from '@angular/core';
import { LessonVideo } from './models/lesson.models';

/**
 * Client-side view of segment-based watch progress (docs/ARCHITECTURE.md §6).
 *
 * Only continuous playback credits a segment; seeking moves the playhead but credits nothing.
 * In Phase 4 the SERVER decides which segments are credited (from heartbeats) and this class
 * just mirrors the bitmap it returns. In the Phase 1 prototype it applies the same rule locally.
 */
export class WatchTracker {
  /** Watch cycle number: 1 = first watch, +1 for every required rewatch. */
  readonly cycle = signal(1);
  readonly position = signal(0);
  readonly playing = signal(false);
  private readonly credited = signal<readonly boolean[]>([]);

  readonly segments = this.credited.asReadonly();
  readonly coverage = computed(() => {
    const s = this.credited();
    return s.length === 0 ? 0 : s.filter(Boolean).length / s.length;
  });
  readonly coveragePercent = computed(() => Math.floor(this.coverage() * 100));
  readonly requirementMet = computed(() => this.coverage() >= this.video.requiredCoverage);
  readonly ended = computed(() => this.position() >= this.video.durationSeconds);

  constructor(private readonly video: LessonVideo) {
    this.reset();
  }

  get segmentCount(): number {
    return Math.ceil(this.video.durationSeconds / this.video.segmentSeconds);
  }

  play(): void {
    if (this.ended()) this.position.set(0);
    this.playing.set(true);
  }

  pause(): void {
    this.playing.set(false);
  }

  /** Advance continuous playback by `seconds` (≤ a few seconds per call) and credit segments. */
  tick(seconds: number): void {
    if (!this.playing() || seconds <= 0) return;
    const from = this.position();
    const to = Math.min(from + seconds, this.video.durationSeconds);
    const first = Math.floor(from / this.video.segmentSeconds);
    const last = Math.min(Math.floor(Math.max(to - 0.001, from) / this.video.segmentSeconds), this.segmentCount - 1);
    this.credited.update((segs) => segs.map((v, i) => v || (i >= first && i <= last)));
    this.position.set(to);
    if (to >= this.video.durationSeconds) this.playing.set(false);
  }

  /** Jump the playhead. Never credits anything. */
  seek(seconds: number): void {
    this.position.set(Math.min(Math.max(0, seconds), this.video.durationSeconds));
  }

  /** Begin the next watch cycle with no credited segments (rewatch requirement). */
  startNewCycle(): void {
    this.cycle.update((c) => c + 1);
    this.reset();
  }

  /** Clear position and credited segments for the current cycle. */
  reset(): void {
    this.position.set(0);
    this.playing.set(false);
    this.credited.set(Array.from({ length: this.segmentCount }, () => false));
  }

  /** ⚠️ PROTOTYPE ONLY: lets the Product Owner skip 12 minutes of simulated video. */
  demoMarkAllWatched(): void {
    this.credited.set(Array.from({ length: this.segmentCount }, () => true));
    this.position.set(this.video.durationSeconds);
    this.playing.set(false);
  }
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
