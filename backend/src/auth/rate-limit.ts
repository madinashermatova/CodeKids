import type { ThrottlerModuleOptions } from '@nestjs/throttler';

const MINUTE = 60_000;

/** Throttler names, also used with @SkipThrottle(). */
export const LIMIT = {
  /** Same IP + same username: stops password guessing against one account. */
  loginUser: 'loginUser',
  /** Whole IP: stops spraying many usernames. Generous — a classroom shares one IP (NAT). */
  loginIp: 'loginIp',
  /** Cookie endpoints (refresh/logout) per IP. */
  session: 'session',
} as const;

export const RATE_LIMITS = {
  loginUser: { ttl: 15 * MINUTE, limit: 10 },
  loginIp: { ttl: 15 * MINUTE, limit: 100 },
  session: { ttl: MINUTE, limit: 60 },
} as const;

export const RATE_LIMIT_MESSAGE = 'Too many attempts. Please wait a few minutes and try again.';

function loginUserTracker(req: Record<string, unknown>): string {
  const body = req['body'] as { username?: unknown } | undefined;
  const username = typeof body?.username === 'string' ? body.username.toLowerCase().slice(0, 64) : '';
  return `${String(req['ip'])}|${username}`;
}

/**
 * Used by ThrottlerGuard on the auth controller only (not global). Counters live in memory,
 * which is correct for the single API instance we run; a shared store (e.g. Redis) is needed
 * before running several instances.
 */
export const throttlerOptions: ThrottlerModuleOptions = {
  throttlers: [
    { name: LIMIT.loginUser, ...RATE_LIMITS.loginUser, getTracker: loginUserTracker },
    { name: LIMIT.loginIp, ...RATE_LIMITS.loginIp },
    { name: LIMIT.session, ...RATE_LIMITS.session },
  ],
  errorMessage: RATE_LIMIT_MESSAGE,
};
