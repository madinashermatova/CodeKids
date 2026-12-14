import { HttpException, HttpStatus } from '@nestjs/common';

export interface ErrorDetail {
  readonly field: string;
  readonly issue: string;
}

/**
 * A business error with a stable `code` (docs/API.md "Errors"). The frontend maps codes to
 * translated messages, so codes must never change once released.
 */
export class AppException extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus,
    readonly details: readonly ErrorDetail[] = [],
  ) {
    super(message, status);
  }
}
