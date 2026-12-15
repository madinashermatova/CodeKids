import { HttpStatus } from '@nestjs/common';
import { AppException, ErrorDetail } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { ContentStatus } from '../../generated/prisma/enums';

/**
 * Status lifecycle shared by courses, modules and lessons (docs/API.md "Admin — content"):
 *   DRAFT → PUBLISHED → ARCHIVED → PUBLISHED (restore) …
 * Content never returns to DRAFT, so DRAFT always means "never published" and is the only
 * state that may be deleted (P3-2). Students see a lesson only when the lesson, its module
 * and its course are all PUBLISHED.
 */
export type ContentKind = 'Course' | 'Module' | 'Lesson';

export const notFound = (kind: ContentKind) => new AppException('NOT_FOUND', `${kind} not found.`, HttpStatus.NOT_FOUND);

export function assertCanPublish(kind: ContentKind, status: ContentStatus, problems: ErrorDetail[]): void {
  if (status === 'PUBLISHED') return; // idempotent; caller skips the write
  if (problems.length) {
    throw new AppException(
      'PUBLISH_REQUIREMENTS',
      `This ${kind.toLowerCase()} cannot be published yet.`,
      HttpStatus.CONFLICT,
      problems,
    );
  }
}

export function assertCanArchive(kind: ContentKind, status: ContentStatus): void {
  if (status === 'DRAFT') {
    throw new AppException(
      'INVALID_STATUS',
      `A draft ${kind.toLowerCase()} has never been published. Delete it instead of archiving.`,
      HttpStatus.CONFLICT,
    );
  }
}

export function assertCanDelete(kind: ContentKind, status: ContentStatus): void {
  if (status !== 'DRAFT') {
    throw new AppException(
      'NOT_DRAFT',
      `Only a ${kind.toLowerCase()} that was never published can be deleted. Archive it instead.`,
      HttpStatus.CONFLICT,
    );
  }
}

/** The ids must be exactly the current children (none missing, none foreign). */
export function assertSameSet(current: readonly string[], requested: readonly string[]): void {
  const have = new Set(current);
  if (requested.length !== have.size || requested.some((id) => !have.has(id))) {
    throw new AppException(
      'ORDER_MISMATCH',
      'The list changed since you loaded it. Reload and try again.',
      HttpStatus.CONFLICT,
      [{ field: 'ids', issue: 'must list every item exactly once' }],
    );
  }
}

/** Runs a write transaction; a unique-constraint race becomes 409, never 500. */
export async function write<T>(
  prisma: PrismaService,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  onUnique: () => AppException = () =>
    new AppException('CONFLICT', 'Someone else changed this at the same time. Reload and try again.', HttpStatus.CONFLICT),
): Promise<T> {
  try {
    return await prisma.$transaction(fn);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw onUnique();
    throw e;
  }
}

/** Positions are unique per parent: park them out of range, then write the final ones. */
export const PARK_OFFSET = 1_000_000;

/**
 * A published lesson's video and quiz are locked: students may be watching or answering.
 * Archive the lesson, change it, publish it again.
 */
export function assertNotPublished(status: ContentStatus, what: string): void {
  if (status === 'PUBLISHED') {
    throw new AppException(
      'LESSON_PUBLISHED',
      `Students can see this lesson. Archive it before changing ${what}, then publish it again.`,
      HttpStatus.CONFLICT,
    );
  }
}
