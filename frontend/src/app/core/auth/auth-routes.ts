import { Role } from './auth.models';

export const LOGIN_PATH = '/login';

/** Where each role lands after sign-in (and when it opens a page it may not see). */
export function homeFor(role: Role): string {
  return role === 'SUPER_ADMIN' ? '/admin' : '/dashboard';
}

/**
 * Accepts only in-app paths as a post-login redirect ("/lessons?x=1"), never another origin
 * ("//evil.com", "https://…", "/\\evil.com") and never the login page itself.
 */
export function safeReturnUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value === LOGIN_PATH || value.startsWith(`${LOGIN_PATH}?`) || value.startsWith(`${LOGIN_PATH}/`)) return null;
  return value;
}
