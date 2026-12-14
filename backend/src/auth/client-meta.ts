import { HttpStatus } from '@nestjs/common';
import type { Request } from 'express';
import { isIP } from 'node:net';
import { AppException } from '../common/app-exception';
import type { ClientMeta } from './session.service';

export function clientMeta(req: Request): ClientMeta {
  const ip = req.ip && isIP(req.ip) ? req.ip : null;
  const ua = req.headers['user-agent'];
  return { ip, userAgent: typeof ua === 'string' ? ua.slice(0, 255) : null };
}

/**
 * Cookie-authenticated endpoints (refresh, logout) only accept requests whose Origin is the
 * frontend. SameSite=Strict already blocks cross-site cookies; this is defence in depth.
 */
export function assertTrustedOrigin(req: Request, frontendOrigin: string): void {
  if (req.headers.origin !== frontendOrigin) {
    throw new AppException('FORBIDDEN', 'Request origin is not allowed.', HttpStatus.FORBIDDEN);
  }
}
