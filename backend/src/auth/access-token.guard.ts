import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { unauthenticated } from './auth.service';
import type { AccessTokenClaims, AuthenticatedRequest } from './auth.types';
import { IS_PUBLIC } from './public.decorator';
import { SessionService } from './session.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Global default-deny guard. Every route needs a valid Bearer access token unless marked
 * @Public(). Besides the JWT signature it checks the session family in the database, so
 * logout, deactivation and token theft take effect immediately, not after 15 minutes.
 * Role comes from the database, not from the token.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthenticated();

    let claims: AccessTokenClaims;
    try {
      claims = await this.jwt.verifyAsync<AccessTokenClaims>(token);
    } catch {
      throw unauthenticated();
    }
    if (!UUID.test(claims.sub ?? '') || !UUID.test(claims.fid ?? '')) throw unauthenticated();

    const user = await this.sessions.findActiveFamilyUser(claims.fid, claims.sub);
    if (!user) throw unauthenticated();

    req.user = { id: claims.sub, username: user.username, role: user.role, familyId: claims.fid };
    return true;
  }
}
