import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';
import type { LessonState } from './lock-rules';
import { GamificationService, RewardSummary } from '../gamification/gamification.service';
import { Clock } from './clock';
import { LearningService } from './learning.service';
import { CycleState, applyHeartbeat, emptyBitmap, requiredSegments, segmentCountOf } from './watch-rules';

export interface VideoProgressView {
  /** Watch cycle in use: 1 for the first watch, higher after a required rewatch (Phase 5). */
  readonly cycle: number;
  readonly segmentCount: number;
  readonly coveredSegments: number;
  readonly requiredSegments: number;
  /** coveredSegments / segmentCount, 0–1. */
  readonly coverage: number;
  /** The current cycle reached the required coverage. */
  readonly watched: boolean;
  /** Where the player should resume, in seconds. */
  readonly resumeAt: number;
  readonly lessonState: LessonState;
}

/** POST heartbeat answer: the progress plus what a finished watch earned (6.4), else null. */
export interface HeartbeatView extends VideoProgressView {
  readonly rewards: RewardSummary | null;
}

interface VideoRow {
  id: string;
  durationSeconds: number;
  segmentSeconds: number;
  requiredCoverage: { toNumber(): number };
}

/** Server-validated video progress (P4-2, docs/ARCHITECTURE.md §6). */
@Injectable()
export class VideoProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly learning: LearningService,
    private readonly clock: Clock,
    private readonly gamification: GamificationService,
  ) {}

  /** Read-only: never creates rows. */
  async get(studentId: string, lessonId: string): Promise<VideoProgressView> {
    const { video, state } = await this.open(studentId, lessonId);
    const progress = await this.prisma.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId, lessonId } } });
    const cycleNo = progress?.currentAttemptSet ?? 1;
    const cycle = await this.prisma.videoWatchCycle.findUnique({ where: { studentId_videoId_cycle: { studentId, videoId: video.id, cycle: cycleNo } } });
    const segmentCount = segmentCountOf(video.durationSeconds, video.segmentSeconds);
    const current = cycle && cycle.segmentCount === segmentCount ? cycle : null;
    return this.view(video, cycleNo, current?.coveredSegments ?? 0, !!current?.completedAt, current?.lastPositionSeconds ?? 0, state);
  }

  /** One heartbeat from the player. Lesson must be open (not LOCKED) and have a video. */
  async heartbeat(studentId: string, lessonId: string, position: number): Promise<HeartbeatView> {
    const { video } = await this.open(studentId, lessonId);
    const segmentCount = segmentCountOf(video.durationSeconds, video.segmentSeconds);
    const needed = requiredSegments(segmentCount, video.requiredCoverage.toNumber());

    return this.prisma.$transaction(async (tx) => {
      await tx.lessonProgress.createMany({ data: [{ studentId, lessonId }], skipDuplicates: true });
      // Serialises heartbeats of this student for this lesson (two tabs, retries).
      await tx.$queryRaw`SELECT 1 FROM "LessonProgress" WHERE "studentId" = ${studentId}::uuid AND "lessonId" = ${lessonId}::uuid FOR UPDATE`;
      const progress = await tx.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId } } });
      const cycleNo = progress.currentAttemptSet;
      const key = { studentId_videoId_cycle: { studentId, videoId: video.id, cycle: cycleNo } };
      await tx.videoWatchCycle.createMany({
        data: [{ studentId, videoId: video.id, cycle: cycleNo, segmentCount, segmentsBitmap: emptyBitmap(segmentCount) }],
        skipDuplicates: true,
      });
      const row = await tx.videoWatchCycle.findUniqueOrThrow({ where: key });
      // The admin replaced the video with one of another length (only possible while unpublished): start over.
      const replaced = row.segmentCount !== segmentCount;
      const before: CycleState = replaced
        ? { segmentCount, bitmap: emptyBitmap(segmentCount), covered: 0, anchor: null, lastPosition: 0 }
        : {
            segmentCount,
            bitmap: new Uint8Array(row.segmentsBitmap),
            covered: row.coveredSegments,
            anchor: row.lastHeartbeatAt && row.lastHeartbeatPosition !== null ? { position: row.lastHeartbeatPosition, at: row.lastHeartbeatAt } : null,
            lastPosition: row.lastPositionSeconds,
          };
      const now = this.clock.now();
      const { state, creditedSeconds } = applyHeartbeat(before, position, now, video.segmentSeconds, video.durationSeconds);
      const completedAt = replaced ? null : row.completedAt;
      const watchedNow = !completedAt && state.covered >= needed;
      await tx.videoWatchCycle.update({
        where: key,
        data: {
          segmentCount,
          segmentsBitmap: state.bitmap,
          coveredSegments: state.covered,
          lastPositionSeconds: state.lastPosition,
          lastHeartbeatPosition: state.anchor?.position ?? null,
          lastHeartbeatAt: state.anchor?.at ?? null,
          completedAt: watchedNow ? now : completedAt,
        },
      });
      // First watch (cycle 1) opens the quiz; a completed rewatch cycle after QUIZ_LOCKED opens the next attempt set (P5-5).
      const promote = watchedNow && (progress.status === 'VIDEO_IN_PROGRESS' || progress.status === 'QUIZ_LOCKED');
      if (creditedSeconds > 0 || promote) {
        await tx.lessonProgress.update({
          where: { studentId_lessonId: { studentId, lessonId } },
          data: {
            timeSpentSeconds: { increment: Math.round(creditedSeconds) },
            ...(promote ? { status: 'VIDEO_WATCHED' as const, videoWatchedAt: now } : {}),
          },
        });
      }
      const lessonState: LessonState = promote ? 'VIDEO_WATCHED' : progress.status;
      // P6-5: finishing a watch cycle (first watch or a rewatch) completes today's WATCH_VIDEO
      // mission and may earn achievements; nothing else in a heartbeat pays XP.
      let rewards: RewardSummary | null = null;
      if (watchedNow) {
        const before = await this.gamification.lockStudent(tx, studentId);
        rewards = await this.gamification.afterEvent(tx, studentId, before, ['VIDEO_WATCHED'], [], now);
      }
      return { ...this.view(video, cycleNo, state.covered, watchedNow || !!completedAt, state.lastPosition, lessonState), rewards };
    });
  }

  /** Lesson access check (404 / 403 LESSON_LOCKED from LearningService) plus its video. */
  private async open(studentId: string, lessonId: string): Promise<{ video: VideoRow; state: LessonState }> {
    const lesson = await this.learning.lesson(studentId, lessonId);
    const video = await this.prisma.video.findUnique({
      where: { lessonId },
      select: { id: true, durationSeconds: true, segmentSeconds: true, requiredCoverage: true },
    });
    if (!lesson.video || !video) throw new AppException('NOT_FOUND', 'This lesson has no video.', HttpStatus.NOT_FOUND);
    return { video, state: lesson.state };
  }

  private view(video: VideoRow, cycle: number, covered: number, watched: boolean, resumeAt: number, lessonState: LessonState): VideoProgressView {
    const segmentCount = segmentCountOf(video.durationSeconds, video.segmentSeconds);
    return {
      cycle,
      segmentCount,
      coveredSegments: covered,
      requiredSegments: requiredSegments(segmentCount, video.requiredCoverage.toNumber()),
      coverage: Math.round((covered / segmentCount) * 1000) / 1000,
      watched,
      // Near the end, start again from the beginning instead of on the last frame.
      resumeAt: resumeAt >= video.durationSeconds - 5 ? 0 : resumeAt,
      lessonState,
    };
  }
}
