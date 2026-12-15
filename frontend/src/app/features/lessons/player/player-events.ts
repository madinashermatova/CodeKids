/**
 * What a lesson player reports. The page turns these into heartbeats; the server alone decides
 * what counts as watched (P4-2), so nothing here is trusted for progress.
 */
export type PlayerEvent =
  | { readonly type: 'play'; readonly position: number }
  | { readonly type: 'pause'; readonly position: number }
  | { readonly type: 'seeked'; readonly position: number }
  | { readonly type: 'ended'; readonly position: number };

/** Implemented by both players so the page can read the position on its own timer. */
export interface LessonPlayer {
  currentTime(): number;
}
