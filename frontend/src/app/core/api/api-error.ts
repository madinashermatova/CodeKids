import { HttpErrorResponse } from '@angular/common/http';

/** One field problem from a VALIDATION_ERROR response. */
export interface ApiErrorDetail {
  readonly field: string;
  readonly issue: string;
}

/**
 * Every failed API call surfaces as an ApiError (see docs/API.md "Errors"). `code` is stable
 * and is what UI code should branch on; `message` is safe to show.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: readonly ApiErrorDetail[] = [],
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorEnvelope {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: readonly ApiErrorDetail[];
    readonly requestId?: string;
  };
}

function isEnvelope(body: unknown): body is ErrorEnvelope {
  const error = (body as { error?: unknown } | null)?.error as Record<string, unknown> | undefined;
  return typeof error?.['code'] === 'string' && typeof error?.['message'] === 'string';
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
    }
    if (isEnvelope(err.error)) {
      const e = err.error.error;
      return new ApiError(err.status, e.code, e.message, e.details ?? [], e.requestId ?? null);
    }
    return new ApiError(err.status, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.');
  }
  return new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.');
}
