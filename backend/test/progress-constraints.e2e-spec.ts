import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, inRollback, resetTestDatabase } from './support/test-db';

// Phase 4 progress schema (migration 20261215100000_progress): the database is the last line
// of defence behind the services. Every case runs in a rolled-back transaction on the _test DB.
type Tx = Prisma.TransactionClient;

async function setup(tx: Tx) {
  const student = await tx.user.create({
    data: { username: 'progress.kid', passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo', role: 'STUDENT' },
  });
  const course = await tx.course.create({ data: { slug: 'progress-course', title: 'Course' } });
  const module = await tx.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0 } });
  const lesson = await tx.lesson.create({ data: { moduleId: module.id, title: 'L', sortOrder: 0 } });
  const video = await tx.video.create({ data: { lessonId: lesson.id, provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } });
  return { student, course, module, lesson, video };
}
// 95 s / 10 s segments = 10 segments → 2 bitmap bytes.
const cycleData = (studentId: string, videoId: string, extra: Partial<Prisma.VideoWatchCycleUncheckedCreateInput> = {}) => ({
  studentId,
  videoId,
  cycle: 1,
  segmentCount: 10,
  segmentsBitmap: new Uint8Array(2),
  ...extra,
});

describe('progress schema constraints (test DB)', () => {
  let prisma: PrismaClient;
  const rejects = (fn: (tx: Tx) => Promise<unknown>, pattern: RegExp) =>
    expect(inRollback(prisma, async (tx) => void (await fn(tx)))).rejects.toThrow(pattern);

  beforeAll(async () => {
    prisma = createTestPrisma();
    // Start from an empty test DB: other suites leave their last fixtures behind, and fixed
    // slugs/usernames here would collide with them.
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates progress and a watch cycle with the documented defaults', async () => {
    await inRollback(prisma, async (tx) => {
      const { student, lesson, video } = await setup(tx);
      const p = await tx.lessonProgress.create({ data: { studentId: student.id, lessonId: lesson.id } });
      expect(p).toMatchObject({ status: 'VIDEO_IN_PROGRESS', currentAttemptSet: 1, timeSpentSeconds: 0, completedAt: null });
      const c = await tx.videoWatchCycle.create({ data: cycleData(student.id, video.id) });
      expect(c).toMatchObject({ coveredSegments: 0, lastPositionSeconds: 0, lastHeartbeatAt: null });
    });
  });

  it('one progress row per student and lesson; one cycle number per student and video', async () => {
    await rejects(async (tx) => {
      const { student, lesson } = await setup(tx);
      await tx.lessonProgress.create({ data: { studentId: student.id, lessonId: lesson.id } });
      await tx.lessonProgress.create({ data: { studentId: student.id, lessonId: lesson.id } });
    }, /studentId|Unique/);
    await rejects(async (tx) => {
      const { student, video } = await setup(tx);
      await tx.videoWatchCycle.create({ data: cycleData(student.id, video.id) });
      await tx.videoWatchCycle.create({ data: cycleData(student.id, video.id) });
    }, /Unique|studentId/);
  });

  it('COMPLETED needs completedAt (and the reverse); quiz states need a watched video', async () => {
    const make = (data: Partial<Prisma.LessonProgressUncheckedCreateInput>) => async (tx: Tx) => {
      const { student, lesson } = await setup(tx);
      return tx.lessonProgress.create({ data: { studentId: student.id, lessonId: lesson.id, ...data } });
    };
    await rejects(make({ status: 'COMPLETED', videoWatchedAt: new Date() }), /LessonProgress_completed_consistent/);
    await rejects(make({ completedAt: new Date() }), /LessonProgress_completed_consistent/);
    await rejects(make({ status: 'VIDEO_WATCHED' }), /LessonProgress_watched_before_quiz/);
    await rejects(make({ currentAttemptSet: 0 }), /LessonProgress_attemptSet_positive/);
    await rejects(make({ timeSpentSeconds: -1 }), /LessonProgress_timeSpent_non_negative/);
  });

  it('watch cycles keep bitmap size, coverage and heartbeat fields consistent', async () => {
    const make = (extra: Partial<Prisma.VideoWatchCycleUncheckedCreateInput>) => async (tx: Tx) => {
      const { student, video } = await setup(tx);
      return tx.videoWatchCycle.create({ data: cycleData(student.id, video.id, extra) });
    };
    await rejects(make({ segmentsBitmap: new Uint8Array(1) }), /VideoWatchCycle_bitmap_size/);
    await rejects(make({ coveredSegments: 11 }), /VideoWatchCycle_covered_range/);
    await rejects(make({ cycle: 0 }), /VideoWatchCycle_cycle_positive/);
    await rejects(make({ segmentCount: 0, segmentsBitmap: new Uint8Array(0) }), /VideoWatchCycle_segmentCount_range/);
    await rejects(make({ lastPositionSeconds: -5 }), /VideoWatchCycle_positions_non_negative/);
    await rejects(make({ lastHeartbeatPosition: 30 }), /VideoWatchCycle_heartbeat_pair/);
  });

  it('content with learning history cannot be deleted, only archived', async () => {
    await rejects(async (tx) => {
      const { student, course, lesson } = await setup(tx);
      await tx.lessonProgress.create({ data: { studentId: student.id, lessonId: lesson.id } });
      await tx.course.delete({ where: { id: course.id } });
    }, /LessonProgress_lessonId_fkey|Foreign key/i);
    await rejects(async (tx) => {
      const { student, lesson, video } = await setup(tx);
      await tx.videoWatchCycle.create({ data: cycleData(student.id, video.id) });
      await tx.video.delete({ where: { lessonId: lesson.id } });
    }, /VideoWatchCycle_videoId_fkey|Foreign key/i);
  });
});
