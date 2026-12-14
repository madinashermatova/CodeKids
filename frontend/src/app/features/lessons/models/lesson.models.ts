// Lesson view models. Draft shapes for GET /api/v1/lessons/:id (Phase 4).

export type LessonStatus = 'completed' | 'current' | 'available' | 'locked';

export interface LessonOutlineItem {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly durationMinutes: number;
  readonly status: LessonStatus;
}

export interface ModuleOutline {
  readonly id: string;
  readonly title: string;
  readonly lessons: readonly LessonOutlineItem[];
}

export interface LessonVideo {
  /** Provider-agnostic reference; resolved to a playback URL by the backend adapter. */
  readonly provider: string;
  readonly providerRef: string;
  readonly durationSeconds: number;
  /** Server credits viewing in fixed segments (docs/ARCHITECTURE.md §6). */
  readonly segmentSeconds: number;
  /** Fraction of segments that must be credited, e.g. 0.9. */
  readonly requiredCoverage: number;
}

export interface LessonDetail {
  readonly id: string;
  readonly courseTitle: string;
  readonly moduleTitle: string;
  readonly number: number;
  readonly title: string;
  readonly description: string;
  readonly objectives: readonly string[];
  readonly estimatedMinutes: number;
  readonly xpReward: number;
  readonly video: LessonVideo;
}
