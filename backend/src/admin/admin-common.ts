import { HttpStatus, ParseUUIDPipe } from '@nestjs/common';
import type { Request } from 'express';
import { clientMeta } from '../auth/client-meta';
import type { AuthUser } from '../auth/auth.types';
import { AppException } from '../common/app-exception';

/** Who did it, for the audit log. */
export interface Actor {
  readonly id: string;
  readonly ip: string | null;
}

export const actorOf = (user: AuthUser, req: Request): Actor => ({ id: user.id, ip: clientMeta(req).ip });

/** Path-parameter UUID check that answers with the standard VALIDATION_ERROR envelope. */
export const uuidParam = (field: string) =>
  new ParseUUIDPipe({
    exceptionFactory: () =>
      new AppException('VALIDATION_ERROR', 'Some fields are invalid.', HttpStatus.BAD_REQUEST, [{ field, issue: 'must be a UUID' }]),
  });
