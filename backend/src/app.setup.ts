import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { requestIdMiddleware } from './common/request-id';
import { createValidationPipe } from './common/validation';

export const API_PREFIX = 'api/v1';

/** Cross-cutting HTTP setup, shared by main.ts and the e2e tests so both run the same stack. */
export function configureApp(app: NestExpressApplication): INestApplication {
  app.disable('x-powered-by');
  const trustProxy = app.get(ConfigService).getOrThrow<number>('TRUST_PROXY');
  if (trustProxy > 0) app.set('trust proxy', trustProxy);
  app.use(helmet());
  app.use(requestIdMiddleware);
  app.use(cookieParser()); // unsigned: the refresh cookie is an opaque random token
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  // No CORS: in development the Angular dev server proxies /api; in production the API is
  // served from the same origin. Cross-origin browser calls are therefore not allowed.
  return app;
}
