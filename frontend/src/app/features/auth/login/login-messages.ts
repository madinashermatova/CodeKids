import { ApiError } from '../../../core/api/api-error';

/** Translation key (errors.login.*) for each login failure code (docs/API.md); the text never reveals which part was wrong. */
export function loginErrorKey(err: unknown): string {
  const code = err instanceof ApiError ? err.code : 'UNKNOWN_ERROR';
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return 'errors.login.invalidCredentials';
    case 'ACCOUNT_DISABLED':
      return 'errors.login.accountDisabled';
    case 'RATE_LIMITED':
      return 'errors.login.rateLimited';
    case 'NETWORK_ERROR':
      return 'errors.login.network';
    case 'VALIDATION_ERROR':
      return 'errors.login.validation';
    default:
      return 'errors.generic';
  }
}
