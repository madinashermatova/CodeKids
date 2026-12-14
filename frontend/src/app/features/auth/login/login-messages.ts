import { ApiError } from '../../../core/api/api-error';

/** Friendly, non-revealing text for each login failure code (docs/API.md). */
export function loginErrorMessage(err: unknown): string {
  const code = err instanceof ApiError ? err.code : 'UNKNOWN_ERROR';
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return 'That username or password is not right. Check them and try again.';
    case 'ACCOUNT_DISABLED':
      return 'Your account is paused. Please ask your teacher for help.';
    case 'RATE_LIMITED':
      return 'Too many tries. Take a short break and try again in a few minutes.';
    case 'NETWORK_ERROR':
      return 'We cannot reach CodeKids right now. Check your internet and try again.';
    case 'VALIDATION_ERROR':
      return 'Please enter your username and password.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
