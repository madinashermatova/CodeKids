import { SetMetadata } from '@nestjs/common';

const MINUTE = 60_000;

/**
 * Per-student limits for routes that write (task 10.2). They are keyed on the signed-in
 * student, not the IP: a classroom shares one address, and a student on two devices still
 * counts once. Limits are far above honest use and only stop scripts hammering the API.
 *
 *  - heartbeat: the player sends one every 10 s (6/min) plus one per player event; the server
 *    ignores heartbeats closer than 5 s anyway.
 *  - quizStart / quizSubmit: an attempt takes minutes; attempts per set are limited by rules too.
 *  - gameRun: only a program that reaches the goal in the browser is sent; each is replayed
 *    by the server (≤ 200 steps).
 *  - profile: avatar and interface-language changes (one shared budget).
 */
export const STUDENT_LIMITS = {
  heartbeat: { ttl: MINUTE, limit: 30 },
  quizStart: { ttl: MINUTE, limit: 10 },
  quizSubmit: { ttl: MINUTE, limit: 10 },
  gameRun: { ttl: MINUTE, limit: 30 },
  profile: { ttl: MINUTE, limit: 20 },
} as const;

export type StudentLimitName = keyof typeof STUDENT_LIMITS;

export const STUDENT_LIMIT_KEY = 'ck:student-limit';

/** Marks a route as limited per student; enforced by the global StudentLimitGuard. */
export const StudentLimit = (name: StudentLimitName) => SetMetadata(STUDENT_LIMIT_KEY, name);

export const STUDENT_LIMIT_MESSAGE = 'You are doing that too fast. Please wait a moment and try again.';
