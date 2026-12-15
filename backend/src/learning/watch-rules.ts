/**
 * Server-side video watch crediting (docs/ARCHITECTURE.md §6, decision P4-2). Pure functions;
 * the service stores the result. Deterrence, not DRM: a script would still have to spend the
 * video's real duration.
 */
export const WATCH_RULES = {
  /** The player sends a heartbeat about this often while playing (and on pause/seek/end). */
  heartbeatSeconds: 10,
  /** Heartbeats closer together than this are ignored (keeps the anchor), so tolerance cannot be farmed. */
  minIntervalSeconds: 5,
  /** A gap longer than this (pause, closed tab) credits nothing; the next interval starts fresh. */
  maxGapSeconds: 40,
  /** Fastest playback that still earns credit. */
  maxRate: 2,
  /** Allowed slack for network and timer jitter. */
  toleranceSeconds: 3,
} as const;

export interface Anchor {
  readonly position: number;
  readonly at: Date;
}

export interface CycleState {
  readonly segmentCount: number;
  readonly bitmap: Uint8Array<ArrayBuffer>;
  readonly covered: number;
  readonly anchor: Anchor | null;
  readonly lastPosition: number;
}

export interface BeatResult {
  readonly state: CycleState;
  /** Seconds of video credited by this heartbeat (0 if none). */
  readonly creditedSeconds: number;
  /** True when the heartbeat came too soon after the previous one and changed only the resume point. */
  readonly ignored: boolean;
}

export const segmentCountOf = (durationSeconds: number, segmentSeconds: number) => Math.max(1, Math.ceil(durationSeconds / segmentSeconds));
export const emptyBitmap = (segmentCount: number): Uint8Array<ArrayBuffer> => new Uint8Array(Math.ceil(segmentCount / 8));
export const hasSegment = (bitmap: Uint8Array, i: number) => (bitmap[i >> 3] & (0x80 >> (i & 7))) !== 0;
/** Segments needed for "watched": ceil(requiredCoverage × segmentCount). */
export const requiredSegments = (segmentCount: number, requiredCoverage: number) => Math.min(segmentCount, Math.ceil(requiredCoverage * segmentCount - 1e-9));

/**
 * Applies one heartbeat. Credit is given only for forward movement that is plausible for the
 * time since the previous heartbeat: 0 < Δposition ≤ Δtime × maxRate + tolerance and
 * Δtime ≤ maxGap. Seeking forward, seeking back and long gaps credit nothing and only move the
 * anchor. Credited segments are those the interval (previous, current] touches.
 */
export function applyHeartbeat(s: CycleState, rawPosition: number, at: Date, segmentSeconds: number, durationSeconds: number): BeatResult {
  const position = Math.min(Math.max(rawPosition, 0), durationSeconds);
  if (s.anchor) {
    const elapsed = (at.getTime() - s.anchor.at.getTime()) / 1000;
    if (elapsed < WATCH_RULES.minIntervalSeconds) {
      return { state: { ...s, lastPosition: Math.floor(position) }, creditedSeconds: 0, ignored: true };
    }
  }
  const anchor: Anchor = { position: Math.floor(position), at };
  const base = { ...s, anchor, lastPosition: Math.floor(position) };
  if (!s.anchor) return { state: base, creditedSeconds: 0, ignored: false };

  const elapsed = (at.getTime() - s.anchor.at.getTime()) / 1000;
  const delta = anchor.position - s.anchor.position;
  const plausible = elapsed <= WATCH_RULES.maxGapSeconds && delta > 0 && delta <= elapsed * WATCH_RULES.maxRate + WATCH_RULES.toleranceSeconds;
  if (!plausible) return { state: base, creditedSeconds: 0, ignored: false };

  const bitmap = s.bitmap.slice();
  let covered = s.covered;
  const first = Math.floor(s.anchor.position / segmentSeconds);
  const last = Math.min(s.segmentCount - 1, Math.floor((anchor.position - 1e-9) / segmentSeconds));
  for (let i = first; i <= last; i++) {
    if (!hasSegment(bitmap, i)) {
      bitmap[i >> 3] |= 0x80 >> (i & 7);
      covered++;
    }
  }
  return { state: { ...base, bitmap, covered }, creditedSeconds: delta, ignored: false };
}
