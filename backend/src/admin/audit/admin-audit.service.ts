import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { ListAuditLogsQuery } from './audit-log.dto';

export interface AuditLogEntry {
  readonly id: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string | null;
  /** Readable name of the entity when it still exists (username, course/lesson title…). */
  readonly entityLabel: string | null;
  readonly actor: { readonly id: string; readonly username: string; readonly role: string } | null;
  readonly ip: string | null;
  readonly metadata: Prisma.JsonValue;
  readonly createdAt: string;
}

export interface AuditLogPage {
  readonly data: AuditLogEntry[];
  readonly meta: { readonly page: number; readonly pageSize: number; readonly total: number };
}

const DAY_MS = 86_400_000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function parseBound(value: string | undefined, field: 'from' | 'to'): Date | undefined {
  if (!value) return undefined;
  const d = new Date(DATE_ONLY.test(value) ? `${value}T00:00:00.000Z` : value);
  // Date silently rolls 2026-02-31 over to March; compare the calendar day back.
  const rolledOver = !Number.isNaN(d.getTime()) && (DATE_ONLY.test(value) || value.endsWith('Z')) && d.toISOString().slice(0, 10) !== value.slice(0, 10);
  if (Number.isNaN(d.getTime()) || rolledOver) {
    throw new AppException('VALIDATION_ERROR', 'Some fields are invalid.', HttpStatus.BAD_REQUEST, [{ field, issue: 'is not a real date' }]);
  }
  // "to=2026-12-15" includes that whole day.
  return field === 'to' && DATE_ONLY.test(value) ? new Date(d.getTime() + DAY_MS - 1) : d;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Read-only view of the append-only audit log for the super admin. Nothing here writes,
 * edits or deletes entries. Metadata never holds secrets (AuditService contract).
 */
@Injectable()
export class AdminAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: ListAuditLogsQuery): Promise<AuditLogPage> {
    const from = parseBound(q.from, 'from');
    const to = parseBound(q.to, 'to');
    if (from && to && from > to) {
      throw new AppException('VALIDATION_ERROR', 'Some fields are invalid.', HttpStatus.BAD_REQUEST, [{ field: 'to', issue: 'must not be before "from"' }]);
    }
    const where: Prisma.AuditLogWhereInput = {
      ...(q.action ? { action: q.action } : {}),
      ...(q.entityType ? { entityType: q.entityType } : {}),
      ...(q.entityId ? { entityId: q.entityId } : {}),
      ...(q.actorId ? { actorId: q.actorId } : {}),
      ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          ip: true,
          metadata: true,
          createdAt: true,
          actor: { select: { id: true, username: true, role: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const labels = await this.labels(rows);
    return {
      data: rows.map((r) => ({
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        entityLabel: r.entityId ? (labels.get(`${r.entityType}:${r.entityId}`) ?? null) : null,
        actor: r.actor,
        ip: r.ip,
        metadata: r.metadata,
        createdAt: r.createdAt.toISOString(),
      })),
      meta: { page: q.page, pageSize: q.pageSize, total },
    };
  }

  /** Values for the filter menus: actions and entity types that actually occur. */
  async filters(): Promise<{ actions: string[]; entityTypes: string[] }> {
    const [actions, types] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({ distinct: ['action'], select: { action: true }, orderBy: { action: 'asc' } }),
      this.prisma.auditLog.findMany({ distinct: ['entityType'], select: { entityType: true }, orderBy: { entityType: 'asc' } }),
    ]);
    return { actions: actions.map((a) => a.action), entityTypes: types.map((t) => t.entityType) };
  }

  /** One query per entity type on the page; deleted entities simply get no label. */
  private async labels(rows: readonly { entityType: string; entityId: string | null }[]): Promise<Map<string, string>> {
    const ids = (type: string) => [...new Set(rows.filter((r) => r.entityType === type && r.entityId && UUID.test(r.entityId)).map((r) => r.entityId!))];
    const users = ids('User');
    const courses = ids('Course');
    const modules = ids('Module');
    const lessons = ids('Lesson');
    const [u, c, m, l] = await Promise.all([
      users.length ? this.prisma.user.findMany({ where: { id: { in: users } }, select: { id: true, username: true } }) : [],
      courses.length ? this.prisma.course.findMany({ where: { id: { in: courses } }, select: { id: true, title: true } }) : [],
      modules.length ? this.prisma.module.findMany({ where: { id: { in: modules } }, select: { id: true, title: true } }) : [],
      lessons.length ? this.prisma.lesson.findMany({ where: { id: { in: lessons } }, select: { id: true, title: true } }) : [],
    ]);
    const map = new Map<string, string>();
    for (const x of u) map.set(`User:${x.id}`, x.username);
    for (const x of c) map.set(`Course:${x.id}`, x.title);
    for (const x of m) map.set(`Module:${x.id}`, x.title);
    for (const x of l) map.set(`Lesson:${x.id}`, x.title);
    return map;
  }
}
