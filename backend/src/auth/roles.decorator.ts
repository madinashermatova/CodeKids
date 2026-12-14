import { SetMetadata } from '@nestjs/common';
import type { Role } from '../generated/prisma/enums';

export const ROLES = 'ck:roles';

/** Restricts a route (or controller) to the given roles. Required on every /admin controller. */
export const Roles = (...roles: [Role, ...Role[]]) => SetMetadata(ROLES, roles);
