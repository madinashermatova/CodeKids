import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException, ErrorDetail } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';
import type { CourseLevel, CourseTrack, LessonProgressStatus } from '../generated/prisma/enums';
import type { Playback } from '../video/video-providers';
import { VideoProviders } from '../video/video-providers';
import { LessonState, courseCompleted, lessonStates } from './lock-rules';

// Students see only PUBLISHED content, at every level (course, module, lesson). Correct
// answers and quiz questions are never part of these responses (quiz delivery is Phase 5).

export interface PrerequisiteView {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly completed: boolean;
}

export interface CourseCard {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly level: CourseLevel;
  readonly track: CourseTrack | null;
  readonly coverImageUrl: string | null;
  readonly moduleCount: number;
  readonly lessonCount: number;
  readonly estimatedMinutes: number;
  readonly completedLessons: number;
  readonly started: boolean;
  readonly completed: boolean;
  readonly locked: boolean;
  readonly prerequisites: PrerequisiteView[];
}

export interface LessonRef {
  readonly id: string;
  readonly title: string;
  readonly state: LessonState;
}

export interface CourseView extends CourseCard {
  readonly modules: {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly lessons: (LessonRef & { readonly estimatedMinutes: number })[];
  }[];
  /** The lesson to continue with; null when everything open is completed (or the course is locked). */
  readonly nextLessonId: string | null;
}

export interface LessonView {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly objectives: string[];
  readonly estimatedMinutes: number;
  readonly state: LessonState;
  readonly course: { readonly id: string; readonly slug: string; readonly title: string };
  readonly module: { readonly id: string; readonly title: string };
  readonly video: {
    readonly provider: string;
    readonly playback: Playback;
    readonly durationSeconds: number;
    readonly segmentSeconds: number;
    readonly requiredCoverage: number;
  } | null;
  readonly quiz: { readonly questionCount: number; readonly passingScore: number; readonly attemptsPerSet: number } | null;
  readonly previous: LessonRef | null;
  readonly next: LessonRef | null;
}

/** GET /me/dashboard (task 4.6, P4-7): only facts the server records; no XP or missions yet. */
export interface DashboardView {
  /** The lesson to go on with; null when there is nothing open left to learn. */
  readonly continueLearning: {
    readonly course: { readonly slug: string; readonly title: string };
    readonly module: { readonly title: string };
    readonly lesson: LessonRef & { readonly estimatedMinutes: number };
    /** 1-based position of the lesson in the course. */
    readonly lessonNumber: number;
    readonly lessonsInCourse: number;
    readonly lessonsCompleted: number;
    /** False when this would be the student's first lesson in the course. */
    readonly courseStarted: boolean;
  } | null;
  readonly stats: {
    readonly lessonsCompleted: number;
    readonly videosWatched: number;
    /** Video time credited by the server (not wall-clock time), in whole minutes. */
    readonly watchMinutes: number;
    readonly coursesStarted: number;
    readonly coursesCompleted: number;
    /** Submitted quiz attempts on published lessons (5.7). */
    readonly quizAttempts: number;
    /** Published lessons whose quiz the student passed. */
    readonly quizzesPassed: number;
    /** Mean score of those attempts, 0–100, one decimal; null without attempts. */
    readonly averageQuizScore: number | null;
  };
}

/** GET /admin/students/:id/progress (task 4.8): one student's learning, for the admin. */
export interface StudentProgressReport {
  readonly stats: DashboardView['stats'];
  /** Latest lesson progress change (heartbeat, watched, completed); null if none. */
  readonly lastActivityAt: string | null;
  /** Every published course in catalogue order; lessons in course order. */
  readonly courses: {
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly lessonCount: number;
    readonly completedLessons: number;
    readonly started: boolean;
    readonly completed: boolean;
    readonly locked: boolean;
    readonly lessons: {
      readonly id: string;
      readonly title: string;
      readonly moduleTitle: string;
      readonly state: LessonState;
      /** Video seconds credited by the server across all watch cycles. */
      readonly timeSpentSeconds: number;
      readonly startedAt: string | null;
      readonly videoWatchedAt: string | null;
      readonly completedAt: string | null;
      readonly updatedAt: string | null;
      /** Quiz attempts of this lesson (5.5); null when the student has none. */
      readonly quiz: LessonQuizSummary | null;
    }[];
  }[];
}

/** A student's quiz record for one lesson, for the admin. */
export interface LessonQuizSummary {
  /** Attempts started, all sets (an OPEN one included). */
  readonly attempts: number;
  /** Current attempt set (1 + required rewatches so far). */
  readonly attemptSet: number;
  /** Best and last score of submitted attempts, 0–100; null if none submitted. */
  readonly bestScore: number | null;
  readonly lastScore: number | null;
  readonly passed: boolean;
  readonly lastAttemptAt: string;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/i;
const PUBLISHED = 'PUBLISHED' as const;

const COURSE_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  level: true,
  track: true,
  coverImageUrl: true,
  prerequisites: { select: { prerequisite: { select: { id: true, slug: true, title: true, status: true } } } },
  modules: {
    where: { status: PUBLISHED },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      title: true,
      description: true,
      lessons: { where: { status: PUBLISHED }, orderBy: { sortOrder: 'asc' }, select: { id: true, title: true, estimatedMinutes: true } },
    },
  },
} as const;

type CourseRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  level: CourseLevel;
  track: CourseTrack | null;
  coverImageUrl: string | null;
  prerequisites: { prerequisite: { id: string; slug: string; title: string; status: string } }[];
  modules: { id: string; title: string; description: string; lessons: { id: string; title: string; estimatedMinutes: number }[] }[];
};

const notFound = (kind: string) => new AppException('NOT_FOUND', `${kind} not found.`, HttpStatus.NOT_FOUND);

@Injectable()
export class LearningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly videos: VideoProviders,
  ) {}

  async catalog(studentId: string): Promise<CourseCard[]> {
    const { rows, progress, done } = await this.load(studentId);
    return rows.map((c) => this.card(c, progress, done));
  }

  async course(studentId: string, slug: string): Promise<CourseView> {
    if (!SLUG.test(slug) || slug.length > 60) throw notFound('Course');
    const { rows, progress, done } = await this.load(studentId);
    const c = rows.find((r) => r.slug.toLowerCase() === slug.toLowerCase());
    if (!c) throw notFound('Course');
    const card = this.card(c, progress, done);
    const flat = c.modules.flatMap((m) => m.lessons);
    const states = lessonStates(card.locked, flat.map((l) => progress.get(l.id) ?? null));
    const stateOf = new Map(flat.map((l, i) => [l.id, states[i]]));
    const next = flat.find((_, i) => states[i] !== 'COMPLETED' && states[i] !== 'LOCKED');
    return {
      ...card,
      modules: c.modules
        .filter((m) => m.lessons.length > 0)
        .map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, estimatedMinutes: l.estimatedMinutes, state: stateOf.get(l.id)! })),
        })),
      nextLessonId: next?.id ?? null,
    };
  }

  /**
   * Continue = the open course the student touched most recently (by lesson progress), else the
   * first open course in catalogue order they have not finished. Stats count only published
   * lessons and courses, like the catalogue.
   */
  async dashboard(studentId: string): Promise<DashboardView> {
    const [{ rows, progress, done }, activity, attempts] = await Promise.all([
      this.load(studentId),
      this.prisma.lessonProgress.findMany({
        where: { studentId },
        select: { lessonId: true, timeSpentSeconds: true, videoWatchedAt: true, updatedAt: true },
      }),
      this.prisma.quizAttempt.findMany({ where: { studentId, status: 'SUBMITTED' }, select: { lessonId: true, scorePercent: true, passed: true } }),
    ]);
    const published = new Set(rows.flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => l.id))));
    const graded = attempts.filter((a) => published.has(a.lessonId));
    const scoreSum = graded.reduce((sum, a) => sum + (a.scorePercent ?? 0), 0);
    const seen = activity.filter((a) => published.has(a.lessonId));
    const touchedAt = new Map(seen.map((a) => [a.lessonId, a.updatedAt.getTime()]));
    const cards = rows.map((c) => ({ row: c, card: this.card(c, progress, done) }));
    const open = cards.filter((x) => !x.card.locked && !x.card.completed && x.card.lessonCount > 0);
    const lastTouch = (c: CourseRow) => Math.max(0, ...c.modules.flatMap((m) => m.lessons).map((l) => touchedAt.get(l.id) ?? 0));
    const pick = open.filter((x) => x.card.started).sort((a, b) => lastTouch(b.row) - lastTouch(a.row))[0] ?? open[0];

    let continueLearning: DashboardView['continueLearning'] = null;
    if (pick) {
      const flat = pick.row.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
      const states = lessonStates(false, flat.map((l) => progress.get(l.id) ?? null));
      const i = states.findIndex((st) => st !== 'COMPLETED' && st !== 'LOCKED');
      if (i >= 0) {
        const l = flat[i];
        continueLearning = {
          course: { slug: pick.row.slug, title: pick.row.title },
          module: { title: l.moduleTitle },
          lesson: { id: l.id, title: l.title, estimatedMinutes: l.estimatedMinutes, state: states[i] },
          lessonNumber: i + 1,
          lessonsInCourse: flat.length,
          lessonsCompleted: pick.card.completedLessons,
          courseStarted: pick.card.started,
        };
      }
    }
    return {
      continueLearning,
      stats: {
        lessonsCompleted: [...published].filter((id) => progress.get(id) === 'COMPLETED').length,
        videosWatched: seen.filter((a) => a.videoWatchedAt !== null).length,
        watchMinutes: Math.floor(seen.reduce((sum, a) => sum + a.timeSpentSeconds, 0) / 60),
        coursesStarted: cards.filter((x) => x.card.started).length,
        coursesCompleted: cards.filter((x) => x.card.completed).length,
        quizAttempts: graded.length,
        quizzesPassed: new Set(graded.filter((a) => a.passed).map((a) => a.lessonId)).size,
        averageQuizScore: graded.length ? Math.round((scoreSum / graded.length) * 10) / 10 : null,
      },
    };
  }

  /** For the admin (caller checks the student exists). Same lock rules the student sees. */
  async progressReport(studentId: string): Promise<StudentProgressReport> {
    const [{ rows, progress, done }, activity, { stats }, attempts] = await Promise.all([
      this.load(studentId),
      this.prisma.lessonProgress.findMany({
        where: { studentId },
        select: { lessonId: true, currentAttemptSet: true, timeSpentSeconds: true, startedAt: true, videoWatchedAt: true, completedAt: true, updatedAt: true },
      }),
      this.dashboard(studentId),
      this.prisma.quizAttempt.findMany({
        where: { studentId },
        select: { lessonId: true, scorePercent: true, passed: true, startedAt: true, submittedAt: true },
        orderBy: { startedAt: 'asc' },
      }),
    ]);
    const byLesson = new Map(activity.map((a) => [a.lessonId, a]));
    const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;
    const quizzes = new Map<string, LessonQuizSummary>();
    for (const at of attempts) {
      const prev = quizzes.get(at.lessonId);
      const when = at.submittedAt ?? at.startedAt;
      const score = at.scorePercent;
      quizzes.set(at.lessonId, {
        attempts: (prev?.attempts ?? 0) + 1,
        attemptSet: byLesson.get(at.lessonId)?.currentAttemptSet ?? 1,
        bestScore: score === null ? (prev?.bestScore ?? null) : Math.max(score, prev?.bestScore ?? 0),
        lastScore: score ?? prev?.lastScore ?? null,
        passed: (prev?.passed ?? false) || at.passed === true,
        lastAttemptAt: when.toISOString(),
      });
    }
    const times = [...activity.map((a) => a.updatedAt), ...attempts.map((a) => a.submittedAt ?? a.startedAt)];
    const latest = times.reduce<Date | null>((max, t) => (!max || t > max ? t : max), null);
    return {
      stats,
      lastActivityAt: iso(latest),
      courses: rows.map((c) => {
        const card = this.card(c, progress, done);
        const flat = c.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
        const states = lessonStates(card.locked, flat.map((l) => progress.get(l.id) ?? null));
        return {
          id: c.id,
          slug: c.slug,
          title: c.title,
          lessonCount: card.lessonCount,
          completedLessons: card.completedLessons,
          started: card.started,
          completed: card.completed,
          locked: card.locked,
          lessons: flat.map((l, i) => {
            const a = byLesson.get(l.id);
            return {
              id: l.id,
              title: l.title,
              moduleTitle: l.moduleTitle,
              state: states[i],
              timeSpentSeconds: a?.timeSpentSeconds ?? 0,
              startedAt: iso(a?.startedAt),
              videoWatchedAt: iso(a?.videoWatchedAt),
              completedAt: iso(a?.completedAt),
              updatedAt: iso(a?.updatedAt),
              quiz: quizzes.get(l.id) ?? null,
            };
          }),
        };
      }),
    };
  }

  /** 404 unless the whole chain is published; 403 LESSON_LOCKED while the lesson is locked. */
  async lesson(studentId: string, id: string): Promise<LessonView> {
    const l = await this.prisma.lesson.findFirst({
      where: { id, status: PUBLISHED, module: { status: PUBLISHED, course: { status: PUBLISHED } } },
      select: {
        id: true,
        title: true,
        description: true,
        objectives: true,
        estimatedMinutes: true,
        module: { select: { id: true, title: true, course: { select: { slug: true } } } },
        video: { select: { provider: true, providerRef: true, durationSeconds: true, segmentSeconds: true, requiredCoverage: true } },
        quiz: { select: { passingScore: true, attemptsPerSet: true, _count: { select: { questions: true } } } },
      },
    });
    if (!l) throw notFound('Lesson');
    const course = await this.course(studentId, l.module.course.slug);
    const flat = course.modules.flatMap((m) => m.lessons);
    const index = flat.findIndex((x) => x.id === l.id);
    const me = flat[index];
    if (me.state === 'LOCKED') throw lessonLocked(course, flat.slice(0, index));
    const ref = (x: LessonRef | undefined): LessonRef | null => (x ? { id: x.id, title: x.title, state: x.state } : null);
    return {
      id: l.id,
      title: l.title,
      description: l.description,
      objectives: l.objectives,
      estimatedMinutes: l.estimatedMinutes,
      state: me.state,
      course: { id: course.id, slug: course.slug, title: course.title },
      module: { id: l.module.id, title: l.module.title },
      video: l.video
        ? {
            provider: l.video.provider,
            playback: this.videos.get(l.video.provider).playback(l.video.providerRef),
            durationSeconds: l.video.durationSeconds,
            segmentSeconds: l.video.segmentSeconds,
            requiredCoverage: l.video.requiredCoverage.toNumber(),
          }
        : null,
      quiz: l.quiz ? { questionCount: l.quiz._count.questions, passingScore: l.quiz.passingScore, attemptsPerSet: l.quiz.attemptsPerSet } : null,
      previous: ref(flat[index - 1]),
      next: ref(flat[index + 1]),
    };
  }

  /** All published courses, the student's lesson statuses and which courses they completed. */
  private async load(studentId: string) {
    const [rows, progressRows] = await Promise.all([
      this.prisma.course.findMany({ where: { status: PUBLISHED }, orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }], select: COURSE_SELECT }),
      this.prisma.lessonProgress.findMany({ where: { studentId }, select: { lessonId: true, status: true } }),
    ]);
    const progress = new Map<string, LessonProgressStatus>(progressRows.map((p) => [p.lessonId, p.status]));
    const done = new Set(
      (rows as CourseRow[])
        .filter((c) => courseCompleted(c.modules.flatMap((m) => m.lessons).map((l) => progress.get(l.id) ?? null)))
        .map((c) => c.id),
    );
    return { rows: rows as CourseRow[], progress, done };
  }

  private card(c: CourseRow, progress: Map<string, LessonProgressStatus>, done: Set<string>): CourseCard {
    const lessons = c.modules.flatMap((m) => m.lessons);
    // Only published prerequisites count (P4-4); an archived one cannot be taken any more.
    const prerequisites = c.prerequisites
      .map((p) => p.prerequisite)
      .filter((p) => p.status === PUBLISHED)
      .map((p) => ({ id: p.id, slug: p.slug, title: p.title, completed: done.has(p.id) }));
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      level: c.level,
      track: c.track,
      coverImageUrl: c.coverImageUrl,
      moduleCount: c.modules.filter((m) => m.lessons.length > 0).length,
      lessonCount: lessons.length,
      estimatedMinutes: lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0),
      completedLessons: lessons.filter((l) => progress.get(l.id) === 'COMPLETED').length,
      started: lessons.some((l) => progress.has(l.id)),
      completed: done.has(c.id),
      locked: prerequisites.some((p) => !p.completed),
      prerequisites,
    };
  }
}

function lessonLocked(course: CourseView, earlier: readonly LessonRef[]): AppException {
  const details: ErrorDetail[] = course.locked
    ? course.prerequisites.filter((p) => !p.completed).map((p) => ({ field: 'course', issue: `complete "${p.title}" first` }))
    : [{ field: 'lesson', issue: `complete "${earlier.find((x) => x.state !== 'COMPLETED')?.title ?? 'the previous lesson'}" first` }];
  return new AppException('LESSON_LOCKED', 'This lesson is locked.', HttpStatus.FORBIDDEN, details);
}
