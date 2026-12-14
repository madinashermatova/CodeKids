import { HttpStatus, ValidationError, ValidationPipe } from '@nestjs/common';
import { AppException, ErrorDetail } from './app-exception';

function flatten(errors: ValidationError[], parent = ''): ErrorDetail[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = Object.values(e.constraints ?? {}).map((issue) => ({ field, issue }));
    return [...own, ...flatten(e.children ?? [], field)];
  });
}

/**
 * Global DTO validation: unknown properties are rejected (not silently dropped), payloads are
 * transformed to DTO classes, errors become VALIDATION_ERROR with per-field details.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new AppException(
        'VALIDATION_ERROR',
        'Some fields are invalid.',
        HttpStatus.BAD_REQUEST,
        flatten(errors),
      ),
  });
}
