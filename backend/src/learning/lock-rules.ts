import type { LessonProgressStatus } from '../generated/prisma/enums';

/** What the student sees for a lesson. LOCKED and AVAILABLE have no progress row yet. */
export type LessonState = 'LOCKED' | 'AVAILABLE' | LessonProgressStatus;

/**
 * P4-3: lessons of a course open strictly in order — a lesson opens only when every earlier
 * lesson (module order, then lesson order) is COMPLETED. P4-4: nothing opens while the course
 * is locked. A lesson already completed stays COMPLETED even if content was inserted before it.
 * `ordered` lists the course's visible lessons in order with the student's progress status.
 */
export function lessonStates(courseLocked: boolean, ordered: readonly (LessonProgressStatus | null)[]): LessonState[] {
  let earlierAllCompleted = true;
  return ordered.map((status) => {
    let state: LessonState;
    if (status === 'COMPLETED') state = 'COMPLETED';
    else if (courseLocked || !earlierAllCompleted) state = 'LOCKED';
    else state = status ?? 'AVAILABLE';
    if (status !== 'COMPLETED') earlierAllCompleted = false;
    return state;
  });
}

/** A course counts as completed when it has visible lessons and all of them are completed. */
export function courseCompleted(ordered: readonly (LessonProgressStatus | null)[]): boolean {
  return ordered.length > 0 && ordered.every((s) => s === 'COMPLETED');
}
