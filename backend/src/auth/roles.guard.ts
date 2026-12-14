import { CanActivate, ExecutionContext, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AppException } from '../common/app-exception';
import type { Role } from '../generated/prisma/enums';
import type { AuthenticatedRequest } from './auth.types';
import { IS_PUBLIC } from './public.decorator';
import { ROLES } from './roles.decorator';

const forbidden = () =>
  new AppException('FORBIDDEN', 'You do not have access to this page.', HttpStatus.FORBIDDEN);

/**
 * Runs after AccessTokenGuard (registration order). Routes with @Roles() admit only those roles;
 * the role comes from the database (set by AccessTokenGuard), never from the token.
 * Safety net: an /admin controller that forgot @Roles() is denied to everyone.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger('RolesGuard');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    if (!required) {
      if (isAdminController(context)) {
        this.logger.error(`${context.getClass().name} is under /admin but has no @Roles() — denied`);
        throw forbidden();
      }
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user || !required.includes(user.role)) throw forbidden();
    return true;
  }
}

function isAdminController(context: ExecutionContext): boolean {
  const path: unknown = Reflect.getMetadata(PATH_METADATA, context.getClass());
  const paths = Array.isArray(path) ? path : [path];
  return paths.some((p) => typeof p === 'string' && /^\/?admin(\/|$)/.test(p));
}
