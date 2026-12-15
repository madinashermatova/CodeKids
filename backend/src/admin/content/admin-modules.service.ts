import { Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { ErrorDetail } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { Actor } from '../admin-common';
import { PARK_OFFSET, assertCanArchive, assertCanDelete, assertCanPublish, assertSameSet, notFound, write } from './content-rules';
import { MODULE_OUTLINE_SELECT, ModuleOutline, toModuleOutline } from './content-views';
import { CreateModuleDto, ReorderDto, UpdateModuleDto } from './dto/content.dto';

/** Modules inside a course (docs/API.md "Admin — content"). */
@Injectable()
export class AdminModulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(id: string): Promise<ModuleOutline> {
    const row = await this.prisma.module.findUnique({ where: { id }, select: MODULE_OUTLINE_SELECT });
    if (!row) throw notFound('Module');
    return toModuleOutline(row);
  }

  /** Appends a new DRAFT module at the end of the course. */
  async create(courseId: string, dto: CreateModuleDto, actor: Actor): Promise<ModuleOutline> {
    const row = await write(this.prisma, async (tx) => {
      await lockParent(tx, 'Course', courseId);
      const last = await tx.module.aggregate({ where: { courseId }, _max: { sortOrder: true } });
      const created = await tx.module.create({
        data: { courseId, title: dto.title, description: dto.description ?? '', sortOrder: (last._max.sortOrder ?? -1) + 1 },
        select: MODULE_OUTLINE_SELECT,
      });
      await this.record(tx, 'CONTENT_CREATED', created.id, actor, { courseId });
      return created;
    });
    return toModuleOutline(row);
  }

  async update(id: string, dto: UpdateModuleDto, actor: Actor): Promise<ModuleOutline> {
    const row = await write(this.prisma, async (tx) => {
      const current = await tx.module.findUnique({ where: { id }, select: MODULE_OUTLINE_SELECT });
      if (!current) throw notFound('Module');
      const data: Prisma.ModuleUpdateInput = {};
      const changed: string[] = [];
      for (const field of ['title', 'description'] as const) {
        if (dto[field] !== undefined && dto[field] !== current[field]) {
          data[field] = dto[field];
          changed.push(field);
        }
      }
      if (changed.length === 0) return current;
      const updated = await tx.module.update({ where: { id }, data, select: MODULE_OUTLINE_SELECT });
      await this.record(tx, 'CONTENT_UPDATED', id, actor, { fields: changed });
      return updated;
    });
    return toModuleOutline(row);
  }

  async publish(id: string, actor: Actor): Promise<ModuleOutline> {
    const row = await write(this.prisma, async (tx) => {
      const m = await tx.module.findUnique({ where: { id }, select: MODULE_OUTLINE_SELECT });
      if (!m) throw notFound('Module');
      const problems: ErrorDetail[] = [];
      if (!m.lessons.some((l) => l.status === 'PUBLISHED')) problems.push({ field: 'lessons', issue: 'needs at least one published lesson' });
      assertCanPublish('Module', m.status, problems);
      if (m.status === 'PUBLISHED') return m;
      const updated = await tx.module.update({ where: { id }, data: { status: 'PUBLISHED' }, select: MODULE_OUTLINE_SELECT });
      await this.record(tx, 'CONTENT_PUBLISHED', id, actor);
      return updated;
    });
    return toModuleOutline(row);
  }

  async archive(id: string, actor: Actor): Promise<ModuleOutline> {
    const row = await write(this.prisma, async (tx) => {
      const m = await tx.module.findUnique({ where: { id }, select: MODULE_OUTLINE_SELECT });
      if (!m) throw notFound('Module');
      assertCanArchive('Module', m.status);
      if (m.status === 'ARCHIVED') return m;
      const updated = await tx.module.update({ where: { id }, data: { status: 'ARCHIVED' }, select: MODULE_OUTLINE_SELECT });
      await this.record(tx, 'CONTENT_ARCHIVED', id, actor);
      return updated;
    });
    return toModuleOutline(row);
  }

  /** Only a never-published (DRAFT) module; its lessons go with it (students never saw them). */
  async remove(id: string, actor: Actor): Promise<void> {
    await write(this.prisma, async (tx) => {
      const m = await tx.module.findUnique({ where: { id }, select: { status: true, title: true, courseId: true } });
      if (!m) throw notFound('Module');
      assertCanDelete('Module', m.status);
      await tx.module.delete({ where: { id } });
      await this.record(tx, 'CONTENT_DELETED', id, actor, { title: m.title, courseId: m.courseId });
    });
  }

  /** `ids` must list every module of the course exactly once. */
  async reorder(courseId: string, dto: ReorderDto, actor: Actor): Promise<ModuleOutline[]> {
    await write(this.prisma, async (tx) => {
      await lockParent(tx, 'Course', courseId);
      const current = await tx.module.findMany({ where: { courseId }, select: { id: true } });
      assertSameSet(current.map((m) => m.id), dto.ids);
      await tx.module.updateMany({ where: { courseId }, data: { sortOrder: { increment: PARK_OFFSET } } });
      for (const [i, id] of dto.ids.entries()) await tx.module.update({ where: { id }, data: { sortOrder: i } });
      await this.record(tx, 'CONTENT_REORDERED', null, actor, { courseId, count: dto.ids.length });
    });
    const rows = await this.prisma.module.findMany({ where: { courseId }, select: MODULE_OUTLINE_SELECT, orderBy: { sortOrder: 'asc' } });
    return rows.map(toModuleOutline);
  }

  private record(
    tx: Prisma.TransactionClient,
    action: 'CONTENT_CREATED' | 'CONTENT_UPDATED' | 'CONTENT_PUBLISHED' | 'CONTENT_ARCHIVED' | 'CONTENT_DELETED' | 'CONTENT_REORDERED',
    id: string | null,
    actor: Actor,
    metadata?: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.audit.record({ action, entityType: 'Module', entityId: id, actorId: actor.id, ip: actor.ip, metadata }, tx);
  }
}

/**
 * Row-locks the parent (FOR UPDATE) so appends and reorders of its children run one at a
 * time; 404 when it does not exist.
 */
export async function lockParent(tx: Prisma.TransactionClient, kind: 'Course' | 'Module' | 'Lesson', id: string): Promise<void> {
  const rows =
    kind === 'Course'
      ? await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Course" WHERE "id" = ${id}::uuid FOR UPDATE`
      : kind === 'Module'
        ? await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Module" WHERE "id" = ${id}::uuid FOR UPDATE`
        : await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Lesson" WHERE "id" = ${id}::uuid FOR UPDATE`;
  if (rows.length === 0) throw notFound(kind);
}
