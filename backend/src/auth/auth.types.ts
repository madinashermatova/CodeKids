import type { Request } from 'express';
import type { Role } from '../generated/prisma/enums';
import type { RequestWithId } from '../common/request-id';

/** Claims inside the access token. */
export interface AccessTokenClaims {
  readonly sub: string;
  readonly role: Role;
  /** Session family id: logout / deactivation / token reuse delete the family → token dies. */
  readonly fid: string;
}

/** The authenticated caller, attached to the request by AccessTokenGuard. */
export interface AuthUser {
  readonly id: string;
  readonly username: string;
  readonly role: Role;
  readonly familyId: string;
}

export type AuthenticatedRequest = Request & RequestWithId & { user?: AuthUser };

export const REFRESH_COOKIE = 'ck_refresh';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';
export const JWT_ISSUER = 'codekids-api';
export const JWT_AUDIENCE = 'codekids-web';
