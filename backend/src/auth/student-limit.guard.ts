import { CanActivate, ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorage } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppException } from '../common/app-exception';
import { STUDENT_LIMITS, STUDENT_LIMIT_KEY, STUDENT_LIMIT_MESSAGE, StudentLimitName } from '../common/student-limit';
import type { AuthenticatedRequest } from './auth.types';

/**
 * Global guard that runs after authentication. It does nothing unless the route carries
 * @StudentLimit(...); then it counts the request against the signed-in user (sliding window)
 * and answers 429 RATE_LIMITED with Retry-After when the limit is used up. Counted before
 * validation and before any database work, so rejected bursts cost almost nothing.
 */
@Injectable()
export class StudentLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const name = this.reflector.get<StudentLimitName | undefined>(STUDENT_LIMIT_KEY, context.getHandler());
    if (!name) return true;
    const http = context.switchToHttp();
    const user = http.getRequest<AuthenticatedRequest>().user;
    if (!user) return true; // public routes are not limited here; the auth guard has already run
    const { ttl, limit } = STUDENT_LIMITS[name];
    const record = await this.storage.increment(`student|${user.id}|${name}`, ttl, limit, 0, `student-${name}`);
    if (record.isBlocked) {
      http.getResponse<Response>().setHeader('Retry-After', String(Math.max(1, record.timeToBlockExpire)));
      throw new AppException('RATE_LIMITED', STUDENT_LIMIT_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
