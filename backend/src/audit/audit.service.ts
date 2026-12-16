import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../database/prisma.service';

export type AuditAction =
  | 'LOGIN_SUCCEEDED'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'REFRESH_TOKEN_REUSE_DETECTED'
  | 'STUDENT_CREATED'
  | 'STUDENT_UPDATED'
  | 'STUDENT_ACTIVATED'
  | 'STUDENT_DEACTIVATED'
  | 'STUDENT_PASSWORD_RESET'
  // Content (entityType Course | Module | Lesson)
  | 'CONTENT_CREATED'
  | 'CONTENT_UPDATED'
  | 'CONTENT_PUBLISHED'
  | 'CONTENT_ARCHIVED'
  | 'CONTENT_DELETED'
  | 'CONTENT_REORDERED'
  | 'COURSE_PREREQUISITES_CHANGED'
  | 'VIDEO_ATTACHED'
  | 'VIDEO_REPLACED'
  | 'VIDEO_REMOVED'
  // Quizzes (entityType Lesson, entityId = lesson id)
  | 'QUIZ_CREATED'
  | 'QUIZ_UPDATED'
  | 'QUIZ_DELETED'
  | 'QUESTION_CREATED'
  | 'QUESTION_UPDATED'
  | 'QUESTION_DELETED'
  | 'QUESTIONS_REORDERED'
  | 'RANKING_SETTINGS_UPDATED';

export interface AuditEntry {
  readonly action: AuditAction;
  readonly entityType: string;
  readonly entityId?: string | null;
  readonly actorId?: string | null;
  readonly ip?: string | null;
  /** Never put passwords, tokens or hashes here. */
  readonly metadata?: Prisma.InputJsonObject;
}

/** Writes to the append-only AuditLog table. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry, db: Prisma.TransactionClient = this.prisma): Promise<void> {
    await db.auditLog.create({
      data: {
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        actorId: entry.actorId ?? null,
        ip: entry.ip ?? null,
        metadata: entry.metadata ?? {},
      },
    });
  }
}
