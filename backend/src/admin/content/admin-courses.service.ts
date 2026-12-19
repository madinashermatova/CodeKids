import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { AppException, ErrorDetail } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { Actor } from '../admin-common';
import { assertCanArchive, assertCanDelete, assertCanPublish, assertSameSet, notFound, write } from './content-rules';
import { CourseDetail, CourseRef, CourseSummary, MODULE_OUTLINE_SELECT, toModuleOutline } from './content-views';
import { CreateCourseDto, ReorderDto, SetPrerequisitesDto, UpdateCourseDto } from './dto/content.dto';

const REF = { id: true, slug: true, title: true, status: true } as const;

const DETAIL_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  level: true,
  track: true,
  coverImageUrl: true,
  status: true,
  sortOrder: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  prerequisites: { select: { prerequisite: { select: REF } }, orderBy: { prerequisite: { sortOrder: 'asc' } } },
  requiredBy: { select: { course: { select: REF } }, orderBy: { course: { sortOrder: 'asc' } } },
  modules: { select: MODULE_OUTLINE_SELECT, orderBy: { sortOrder: 'asc' } },
} as const satisfies Prisma.CourseSelect;

type DetailRow = Prisma.CourseGetPayload<{ select: typeof DETAIL_SELECT }>;

const slugTaken = () =>
  new AppException('SLUG_TAKEN', 'Another course already uses this URL name.', HttpStatus.CONFLICT, [
    { field: 'slug', issue: 'is already taken' },
  ]);

function toDetail(c: DetailRow): CourseDetail {
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    description: c.description,
    level: c.level,
    track: c.track,
    coverImageUrl: c.coverImageUrl,
    status: c.status,
    sortOrder: c.sortOrder,
    publishedAt: c.publishedAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    prerequisites: c.prerequisites.map((p) => p.prerequisite as CourseRef),
    requiredBy: c.requiredBy.map((r) => r.course as CourseRef),
    modules: c.modules.map(toModuleOutline),
  };
}

/** Admin management of courses and their prerequisites (docs/API.md "Admin — content"). */
@Injectable()
export class AdminCoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** All courses in catalogue order. The catalogue is small, so there is no paging. */
  async list(): Promise<CourseSummary[]> {
    const rows = await this.prisma.course.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        level: true,
        track: true,
        status: true,
        sortOrder: true,
        publishedAt: true,
        updatedAt: true,
        _count: { select: { modules: true } },
        modules: { select: { _count: { select: { lessons: true } } } },
      },
    });
    return rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      level: c.level,
      track: c.track,
      status: c.status,
      sortOrder: c.sortOrder,
      publishedAt: c.publishedAt?.toISOString() ?? null,
      moduleCount: c._count.modules,
      lessonCount: c.modules.reduce((n, m) => n + m._count.lessons, 0),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async get(id: string): Promise<CourseDetail> {
    const row = await this.prisma.course.findUnique({ where: { id }, select: DETAIL_SELECT });
    if (!row) throw notFound('Course');
    return toDetail(row);
  }

  async create(dto: CreateCourseDto, actor: Actor): Promise<CourseDetail> {
    const row = await write(
      this.prisma,
      async (tx) => {
        await this.assertSlugFree(tx, dto.slug);
        const last = await tx.course.aggregate({ _max: { sortOrder: true } });
        const created = await tx.course.create({
          data: {
            slug: dto.slug,
            title: dto.title,
            description: dto.description ?? '',
            level: dto.level,
            track: dto.track,
            coverImageUrl: dto.coverImageUrl,
            sortOrder: (last._max.sortOrder ?? -1) + 1,
          },
          select: DETAIL_SELECT,
        });
        await this.record(tx, 'CONTENT_CREATED', created.id, actor);
        return created;
      },
      slugTaken,
    );
    return toDetail(row);
  }

  async update(id: string, dto: UpdateCourseDto, actor: Actor): Promise<CourseDetail> {
    const row = await write(
      this.prisma,
      async (tx) => {
        const current = await tx.course.findUnique({ where: { id }, select: DETAIL_SELECT });
        if (!current) throw notFound('Course');
        const data: Prisma.CourseUpdateInput = {};
        const changed: string[] = [];
        if (dto.slug !== undefined && dto.slug !== current.slug) {
          if (dto.slug.toLowerCase() !== current.slug.toLowerCase()) await this.assertSlugFree(tx, dto.slug);
          data.slug = dto.slug;
          changed.push('slug');
        }
        for (const field of ['title', 'description', 'level', 'track', 'coverImageUrl'] as const) {
          if (dto[field] !== undefined && dto[field] !== current[field]) {
            (data as Record<string, unknown>)[field] = dto[field];
            changed.push(field);
          }
        }
        if (changed.length === 0) return current;
        const updated = await tx.course.update({ where: { id }, data, select: DETAIL_SELECT });
        await this.record(tx, 'CONTENT_UPDATED', id, actor, { fields: changed });
        return updated;
      },
      slugTaken,
    );
    return toDetail(row);
  }

  /**
   * Replaces the prerequisite list. Rejects cycles (A needs B needs … needs A) and, for a
   * published course, prerequisites students could not take.
   */
  async setPrerequisites(id: string, dto: SetPrerequisitesDto, actor: Actor): Promise<CourseDetail> {
    const row = await write(this.prisma, async (tx) => {
      // One prerequisite change at a time, so two concurrent edits cannot form a cycle.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('course-prerequisites'))`;
      const current = await tx.course.findUnique({ where: { id }, select: { status: true, prerequisites: { select: { prerequisiteId: true } } } });
      if (!current) throw notFound('Course');

      const wanted = dto.prerequisiteIds;
      const problems: ErrorDetail[] = [];
      if (wanted.includes(id)) problems.push({ field: 'prerequisiteIds', issue: 'a course cannot require itself' });
      const found = await tx.course.findMany({ where: { id: { in: wanted } }, select: REF });
      const byId = new Map(found.map((c) => [c.id, c]));
      for (const p of wanted) if (!byId.has(p)) problems.push({ field: 'prerequisiteIds', issue: `course ${p} does not exist` });
      if (current.status === 'PUBLISHED') {
        for (const c of found) {
          if (c.status !== 'PUBLISHED') problems.push({ field: 'prerequisiteIds', issue: `"${c.title}" is not published` });
        }
      }
      if (problems.length) throw new AppException('VALIDATION_ERROR', 'Some prerequisites cannot be used.', HttpStatus.BAD_REQUEST, problems);

      // Cycle check: none of the new prerequisites may (transitively) require this course.
      const edges = await tx.coursePrerequisite.findMany({ where: { NOT: { courseId: id } }, select: { courseId: true, prerequisiteId: true } });
      const requires = new Map<string, string[]>();
      for (const e of edges) requires.set(e.courseId, [...(requires.get(e.courseId) ?? []), e.prerequisiteId]);
      for (const start of wanted) {
        const seen = new Set<string>();
        const stack = [start];
        while (stack.length) {
          const next = stack.pop()!;
          if (next === id) {
            throw new AppException('PREREQUISITE_CYCLE', 'These prerequisites would make courses depend on each other in a loop.', HttpStatus.CONFLICT, [
              { field: 'prerequisiteIds', issue: `"${byId.get(start)!.title}" already depends on this course` },
            ]);
          }
          if (seen.has(next)) continue;
          seen.add(next);
          stack.push(...(requires.get(next) ?? []));
        }
      }

      const before = current.prerequisites.map((p) => p.prerequisiteId).sort();
      if (before.join() === [...wanted].sort().join()) return tx.course.findUniqueOrThrow({ where: { id }, select: DETAIL_SELECT });
      await tx.coursePrerequisite.deleteMany({ where: { courseId: id } });
      await tx.coursePrerequisite.createMany({ data: wanted.map((prerequisiteId) => ({ courseId: id, prerequisiteId })) });
      await tx.course.update({ where: { id }, data: { updatedAt: new Date() } });
      await this.record(tx, 'COURSE_PREREQUISITES_CHANGED', id, actor, { prerequisiteIds: wanted });
      return tx.course.findUniqueOrThrow({ where: { id }, select: DETAIL_SELECT });
    });
    return toDetail(row);
  }

  async publish(id: string, actor: Actor): Promise<CourseDetail> {
    const row = await write(this.prisma, async (tx) => {
      const c = await tx.course.findUnique({ where: { id }, select: DETAIL_SELECT });
      if (!c) throw notFound('Course');
      const problems: ErrorDetail[] = [];
      const ready = c.modules.some((m) => m.status === 'PUBLISHED' && m.lessons.some((l) => l.status === 'PUBLISHED'));
      if (!ready) problems.push({ field: 'modules', issue: 'needs at least one published module with a published lesson' });
      for (const { prerequisite: p } of c.prerequisites) {
        if (p.status !== 'PUBLISHED') problems.push({ field: 'prerequisites', issue: `prerequisite "${p.title}" is not published` });
      }
      assertCanPublish('Course', c.status, problems);
      if (c.status === 'PUBLISHED') return c;
      const updated = await tx.course.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: c.publishedAt ?? new Date() },
        select: DETAIL_SELECT,
      });
      await this.record(tx, 'CONTENT_PUBLISHED', id, actor);
      return updated;
    });
    return toDetail(row);
  }

  /** Hides the course from students; their history is kept. Blocked while published courses require it. */
  async archive(id: string, actor: Actor): Promise<CourseDetail> {
    const row = await write(this.prisma, async (tx) => {
      const c = await tx.course.findUnique({ where: { id }, select: DETAIL_SELECT });
      if (!c) throw notFound('Course');
      assertCanArchive('Course', c.status);
      if (c.status === 'ARCHIVED') return c;
      const blocking = c.requiredBy.filter((r) => r.course.status === 'PUBLISHED');
      if (blocking.length) {
        throw new AppException(
          'REQUIRED_BY_PUBLISHED',
          'Published courses require this course. Remove it from their prerequisites first.',
          HttpStatus.CONFLICT,
          blocking.map((r) => ({ field: 'requiredBy', issue: `required by "${r.course.title}"` })),
        );
      }
      const updated = await tx.course.update({ where: { id }, data: { status: 'ARCHIVED' }, select: DETAIL_SELECT });
      await this.record(tx, 'CONTENT_ARCHIVED', id, actor);
      return updated;
    });
    return toDetail(row);
  }

  /** Only a never-published (DRAFT) course nobody requires; its modules and lessons go with it. */
  async remove(id: string, actor: Actor): Promise<void> {
    await write(this.prisma, async (tx) => {
      const c = await tx.course.findUnique({ where: { id }, select: { status: true, title: true, slug: true, _count: { select: { requiredBy: true } } } });
      if (!c) throw notFound('Course');
      assertCanDelete('Course', c.status);
      if (c._count.requiredBy > 0) {
        throw new AppException('REQUIRED_BY', 'Other courses list this course as a prerequisite. Remove it there first.', HttpStatus.CONFLICT);
      }
      await tx.course.delete({ where: { id } });
      await this.record(tx, 'CONTENT_DELETED', id, actor, { title: c.title, slug: c.slug });
    });
  }

  /** Catalogue order: `ids` must list every course exactly once. */
  async reorder(dto: ReorderDto, actor: Actor): Promise<CourseSummary[]> {
    await write(this.prisma, async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('course-order'))`;
      const all = await tx.course.findMany({ select: { id: true } });
      assertSameSet(all.map((c) => c.id), dto.ids);
      for (const [i, courseId] of dto.ids.entries()) {
        await tx.course.update({ where: { id: courseId }, data: { sortOrder: i } });
      }
      await this.record(tx, 'CONTENT_REORDERED', null, actor, { count: dto.ids.length });
    });
    return this.list();
  }

  // ── helpers ──────────────────────────────────────────────────────────────────────────

  private async assertSlugFree(tx: Prisma.TransactionClient, slug: string): Promise<void> {
    if (await tx.course.findUnique({ where: { slug }, select: { id: true } })) throw slugTaken();
  }

  private record(
    tx: Prisma.TransactionClient,
    action: 'CONTENT_CREATED' | 'CONTENT_UPDATED' | 'CONTENT_PUBLISHED' | 'CONTENT_ARCHIVED' | 'CONTENT_DELETED' | 'CONTENT_REORDERED' | 'COURSE_PREREQUISITES_CHANGED',
    id: string | null,
    actor: Actor,
    metadata?: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.audit.record({ action, entityType: 'Course', entityId: id, actorId: actor.id, ip: actor.ip, metadata }, tx);
  }
}

