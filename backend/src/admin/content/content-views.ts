import type { ContentStatus, CourseLevel, CourseTrack, VideoProvider } from '../../generated/prisma/enums';
import type { Playback } from '../../video/video-providers';

// Response shapes of the admin content API (docs/API.md "Admin — content").

export interface CourseSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly level: CourseLevel;
  readonly track: CourseTrack | null;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly publishedAt: string | null;
  readonly moduleCount: number;
  readonly lessonCount: number;
  readonly updatedAt: string;
}

export interface CourseRef {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly status: ContentStatus;
}

export interface LessonOutline {
  readonly id: string;
  readonly title: string;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly estimatedMinutes: number;
  readonly xpReward: number;
  readonly hasVideo: boolean;
  /** null = no quiz yet. */
  readonly quizQuestionCount: number | null;
}

export interface ModuleOutline {
  readonly id: string;
  readonly courseId: string;
  readonly title: string;
  readonly description: string;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly lessons: LessonOutline[];
}

export interface CourseDetail {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly level: CourseLevel;
  readonly track: CourseTrack | null;
  readonly coverImageUrl: string | null;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly publishedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Courses this one requires. */
  readonly prerequisites: CourseRef[];
  /** Courses that require this one. */
  readonly requiredBy: CourseRef[];
  readonly modules: ModuleOutline[];
}

export interface LessonVideo {
  readonly provider: VideoProvider;
  readonly providerRef: string;
  readonly durationSeconds: number;
  readonly segmentSeconds: number;
  readonly requiredCoverage: number;
  /** How the admin preview (and later the student player) loads it. */
  readonly playback: Playback;
  readonly updatedAt: string;
}

export interface LessonDetail {
  readonly id: string;
  readonly moduleId: string;
  readonly courseId: string;
  readonly moduleTitle: string;
  readonly courseTitle: string;
  readonly title: string;
  readonly description: string;
  readonly objectives: string[];
  readonly estimatedMinutes: number;
  readonly xpReward: number;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly video: LessonVideo | null;
  readonly quiz: { readonly passingScore: number; readonly attemptsPerSet: number; readonly questionCount: number } | null;
}

// ── Prisma selections ────────────────────────────────────────────────────────────────

export const LESSON_OUTLINE_SELECT = {
  id: true,
  title: true,
  status: true,
  sortOrder: true,
  estimatedMinutes: true,
  xpReward: true,
  video: { select: { id: true } },
  quiz: { select: { _count: { select: { questions: true } } } },
} as const;

export const MODULE_OUTLINE_SELECT = {
  id: true,
  courseId: true,
  title: true,
  description: true,
  status: true,
  sortOrder: true,
  lessons: { select: LESSON_OUTLINE_SELECT, orderBy: { sortOrder: 'asc' } },
} as const;

interface LessonOutlineRow {
  id: string;
  title: string;
  status: ContentStatus;
  sortOrder: number;
  estimatedMinutes: number;
  xpReward: number;
  video: { id: string } | null;
  quiz: { _count: { questions: number } } | null;
}

interface ModuleOutlineRow {
  id: string;
  courseId: string;
  title: string;
  description: string;
  status: ContentStatus;
  sortOrder: number;
  lessons: LessonOutlineRow[];
}

export const toLessonOutline = (l: LessonOutlineRow): LessonOutline => ({
  id: l.id,
  title: l.title,
  status: l.status,
  sortOrder: l.sortOrder,
  estimatedMinutes: l.estimatedMinutes,
  xpReward: l.xpReward,
  hasVideo: l.video !== null,
  quizQuestionCount: l.quiz ? l.quiz._count.questions : null,
});

export const toModuleOutline = (m: ModuleOutlineRow): ModuleOutline => ({
  id: m.id,
  courseId: m.courseId,
  title: m.title,
  description: m.description,
  status: m.status,
  sortOrder: m.sortOrder,
  lessons: m.lessons.map(toLessonOutline),
});
