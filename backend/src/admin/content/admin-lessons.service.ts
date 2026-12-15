import { Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { ErrorDetail } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { Actor } from '../admin-common';
import { lockParent } from './admin-modules.service';
import { PARK_OFFSET, assertCanArchive, assertNotPublished, assertCanDelete, assertCanPublish, assertSameSet, notFound, write } from './content-rules';
import { LESSON_OUTLINE_SELECT, LessonDetail, LessonOutline, toLessonOutline } from './content-views';
import { AttachVideoDto, CreateLessonDto, ReorderDto, UpdateLessonDto, VideoPreviewDto } from './dto/content.dto';
import { Playback, VideoProviders } from '../../video/video-providers';
import { AppException } from '../../common/app-exception';
import { HttpStatus } from '@nestjs/common';

const DETAIL_SELECT = {
  id: true,
  moduleId: true,
  title: true,
  description: true,
  objectives: true,
  estimatedMinutes: true,
  xpReward: true,
  status: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  module: { select: { title: true, courseId: true, course: { select: { title: true } } } },
  video: { select: { provider: true, providerRef: true, durationSeconds: true, segmentSeconds: true, requiredCoverage: true, updatedAt: true } },
  quiz: { select: { passingScore: true, attemptsPerSet: true, _count: { select: { questions: true } } } },
} as const satisfies Prisma.LessonSelect;

type DetailRow = Prisma.LessonGetPayload<{ select: typeof DETAIL_SELECT }>;

function toDetail(l: DetailRow, providers: VideoProviders): LessonDetail {
  return {
    id: l.id,
    moduleId: l.moduleId,
    courseId: l.module.courseId,
    moduleTitle: l.module.title,
    courseTitle: l.module.course.title,
    title: l.title,
    description: l.description,
    objectives: l.objectives,
    estimatedMinutes: l.estimatedMinutes,
    xpReward: l.xpReward,
    status: l.status,
    sortOrder: l.sortOrder,
    createdAt: l.createdAt.toISOString(),
    updatedAt: l.updatedAt.toISOString(),
    video: l.video
      ? {
          provider: l.video.provider,
          providerRef: l.video.providerRef,
          durationSeconds: l.video.durationSeconds,
          segmentSeconds: l.video.segmentSeconds,
          requiredCoverage: l.video.requiredCoverage.toNumber(),
          playback: providers.get(l.video.provider).playback(l.video.providerRef),
          updatedAt: l.video.updatedAt.toISOString(),
        }
      : null,
    quiz: l.quiz ? { passingScore: l.quiz.passingScore, attemptsPerSet: l.quiz.attemptsPerSet, questionCount: l.quiz._count.questions } : null,
  };
}

/** Lessons inside a module (docs/API.md "Admin — content"). */
@Injectable()
export class AdminLessonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly providers: VideoProviders,
  ) {}

  async get(id: string): Promise<LessonDetail> {
    const row = await this.prisma.lesson.findUnique({ where: { id }, select: DETAIL_SELECT });
    if (!row) throw notFound('Lesson');
    return toDetail(row, this.providers);
  }

  /** Appends a new DRAFT lesson at the end of the module. */
  async create(moduleId: string, dto: CreateLessonDto, actor: Actor): Promise<LessonDetail> {
    const row = await write(this.prisma, async (tx) => {
      await lockParent(tx, 'Module', moduleId);
      const last = await tx.lesson.aggregate({ where: { moduleId }, _max: { sortOrder: true } });
      const created = await tx.lesson.create({
        data: {
          moduleId,
          title: dto.title,
          description: dto.description ?? '',
          objectives: dto.objectives ?? [],
          estimatedMinutes: dto.estimatedMinutes,
          xpReward: dto.xpReward,
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
        select: DETAIL_SELECT,
      });
      await this.record(tx, 'CONTENT_CREATED', created.id, actor, { moduleId });
      return created;
    });
    return toDetail(row, this.providers);
  }

  async update(id: string, dto: UpdateLessonDto, actor: Actor): Promise<LessonDetail> {
    const row = await write(this.prisma, async (tx) => {
      const current = await tx.lesson.findUnique({ where: { id }, select: DETAIL_SELECT });
      if (!current) throw notFound('Lesson');
      const data: Prisma.LessonUpdateInput = {};
      const changed: string[] = [];
      for (const field of ['title', 'description', 'estimatedMinutes', 'xpReward'] as const) {
        if (dto[field] !== undefined && dto[field] !== current[field]) {
          (data as Record<string, unknown>)[field] = dto[field];
          changed.push(field);
        }
      }
      if (dto.objectives !== undefined && dto.objectives.join('\n') !== current.objectives.join('\n')) {
        data.objectives = dto.objectives;
        changed.push('objectives');
      }
      if (changed.length === 0) return current;
      const updated = await tx.lesson.update({ where: { id }, data, select: DETAIL_SELECT });
      await this.record(tx, 'CONTENT_UPDATED', id, actor, { fields: changed });
      return updated;
    });
    return toDetail(row, this.providers);
  }

  /** A published lesson needs its video and a quiz with at least one question (spec: every video lesson ends with a test). */
  async publish(id: string, actor: Actor): Promise<LessonDetail> {
    const row = await write(this.prisma, async (tx) => {
      // Quiz and video changes lock the lesson row too, so the checks below cannot go stale.
      await lockParent(tx, 'Lesson', id);
      const l = await tx.lesson.findUnique({ where: { id }, select: DETAIL_SELECT });
      if (!l) throw notFound('Lesson');
      const problems: ErrorDetail[] = [];
      if (!l.video) problems.push({ field: 'video', issue: 'needs a video' });
      if (!l.quiz) problems.push({ field: 'quiz', issue: 'needs a quiz' });
      else if (l.quiz._count.questions === 0) problems.push({ field: 'quiz', issue: 'the quiz needs at least one question' });
      assertCanPublish('Lesson', l.status, problems);
      if (l.status === 'PUBLISHED') return l;
      const updated = await tx.lesson.update({ where: { id }, data: { status: 'PUBLISHED' }, select: DETAIL_SELECT });
      await this.record(tx, 'CONTENT_PUBLISHED', id, actor);
      return updated;
    });
    return toDetail(row, this.providers);
  }

  async archive(id: string, actor: Actor): Promise<LessonDetail> {
    const row = await write(this.prisma, async (tx) => {
      const l = await tx.lesson.findUnique({ where: { id }, select: DETAIL_SELECT });
      if (!l) throw notFound('Lesson');
      assertCanArchive('Lesson', l.status);
      if (l.status === 'ARCHIVED') return l;
      const updated = await tx.lesson.update({ where: { id }, data: { status: 'ARCHIVED' }, select: DETAIL_SELECT });
      await this.record(tx, 'CONTENT_ARCHIVED', id, actor);
      return updated;
    });
    return toDetail(row, this.providers);
  }

  /** Only a never-published (DRAFT) lesson; its video metadata and quiz go with it. */
  async remove(id: string, actor: Actor): Promise<void> {
    await write(this.prisma, async (tx) => {
      const l = await tx.lesson.findUnique({ where: { id }, select: { status: true, title: true, moduleId: true } });
      if (!l) throw notFound('Lesson');
      assertCanDelete('Lesson', l.status);
      await tx.lesson.delete({ where: { id } });
      await this.record(tx, 'CONTENT_DELETED', id, actor, { title: l.title, moduleId: l.moduleId });
    });
  }

  /** `ids` must list every lesson of the module exactly once. */
  async reorder(moduleId: string, dto: ReorderDto, actor: Actor): Promise<LessonOutline[]> {
    await write(this.prisma, async (tx) => {
      await lockParent(tx, 'Module', moduleId);
      const current = await tx.lesson.findMany({ where: { moduleId }, select: { id: true } });
      assertSameSet(current.map((l) => l.id), dto.ids);
      await tx.lesson.updateMany({ where: { moduleId }, data: { sortOrder: { increment: PARK_OFFSET } } });
      for (const [i, id] of dto.ids.entries()) await tx.lesson.update({ where: { id }, data: { sortOrder: i } });
      await this.record(tx, 'CONTENT_REORDERED', null, actor, { moduleId, count: dto.ids.length });
    });
    const rows = await this.prisma.lesson.findMany({ where: { moduleId }, select: LESSON_OUTLINE_SELECT, orderBy: { sortOrder: 'asc' } });
    return rows.map(toLessonOutline);
  }

  // ── video (3.6) ───────────────────────────────────────────────────────────────────────

  /** Checks a pasted link without saving anything, so the admin can preview it. */
  previewVideo(dto: VideoPreviewDto): { provider: VideoPreviewDto['provider']; providerRef: string; playback: Playback } {
    const adapter = this.providers.get(dto.provider);
    const providerRef = adapter.normalize(dto.url);
    return { provider: dto.provider, providerRef, playback: adapter.playback(providerRef) };
  }

  /**
   * Attaches or replaces the lesson's video. Not while the lesson is published: students may
   * be watching it (archive first, change, publish again).
   */
  async setVideo(id: string, dto: AttachVideoDto, actor: Actor): Promise<LessonDetail> {
    const providerRef = this.providers.get(dto.provider).normalize(dto.url);
    const row = await write(this.prisma, async (tx) => {
      await lockParent(tx, 'Lesson', id);
      const l = await tx.lesson.findUnique({ where: { id }, select: { status: true, video: { select: { id: true } } } });
      if (!l) throw notFound('Lesson');
      assertNotPublished(l.status, 'its video');
      const fields = {
        provider: dto.provider,
        providerRef,
        durationSeconds: dto.durationSeconds,
        segmentSeconds: dto.segmentSeconds ?? 10,
        requiredCoverage: dto.requiredCoverage ?? 0.9,
      };
      await tx.video.upsert({ where: { lessonId: id }, create: { lessonId: id, ...fields }, update: fields });
      await this.record(tx, l.video ? 'VIDEO_REPLACED' : 'VIDEO_ATTACHED', id, actor, { provider: dto.provider });
      return tx.lesson.findUniqueOrThrow({ where: { id }, select: DETAIL_SELECT });
    });
    return toDetail(row, this.providers);
  }

  async removeVideo(id: string, actor: Actor): Promise<void> {
    await write(this.prisma, async (tx) => {
      await lockParent(tx, 'Lesson', id);
      const l = await tx.lesson.findUnique({ where: { id }, select: { status: true, video: { select: { id: true } } } });
      if (!l) throw notFound('Lesson');
      if (!l.video) throw new AppException('NOT_FOUND', 'This lesson has no video.', HttpStatus.NOT_FOUND);
      assertNotPublished(l.status, 'its video');
      // Learning history references the video (ON DELETE RESTRICT); it can be replaced, not removed.
      if ((await tx.videoWatchCycle.count({ where: { videoId: l.video.id } })) > 0) {
        throw new AppException('VIDEO_IN_USE', 'Students have watched this video, so it cannot be removed. Replace it instead.', HttpStatus.CONFLICT);
      }
      await tx.video.delete({ where: { lessonId: id } });
      await this.record(tx, 'VIDEO_REMOVED', id, actor);
    });
  }

  private record(
    tx: Prisma.TransactionClient,
    action:
      | 'CONTENT_CREATED'
      | 'CONTENT_UPDATED'
      | 'CONTENT_PUBLISHED'
      | 'CONTENT_ARCHIVED'
      | 'CONTENT_DELETED'
      | 'CONTENT_REORDERED'
      | 'VIDEO_ATTACHED'
      | 'VIDEO_REPLACED'
      | 'VIDEO_REMOVED',
    id: string | null,
    actor: Actor,
    metadata?: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.audit.record({ action, entityType: 'Lesson', entityId: id, actorId: actor.id, ip: actor.ip, metadata }, tx);
  }
}
