import 'reflect-metadata';
import { Logger, LogLevel } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { API_PREFIX, configureApp } from './app.setup';

async function bootstrap(): Promise<void> {
  // Production logs carry no debug/verbose lines; NODE_ENV is validated again by ConfigModule.
  const logger: LogLevel[] =
    process.env['NODE_ENV'] === 'production' ? ['log', 'warn', 'error', 'fatal'] : ['log', 'warn', 'error', 'fatal', 'debug'];
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false, logger });
  configureApp(app); // includes enableShutdownHooks(): SIGTERM/SIGINT close HTTP, then the database pool
  const port = app.get(ConfigService).getOrThrow<number>('PORT');
  await app.listen(port);
  Logger.log(`API listening on port ${port} (prefix /${API_PREFIX})`, 'Bootstrap');
}

// A failed start (invalid environment, database unreachable) must exit non-zero so the service
// manager reports it and does not mistake a half-started process for a healthy one.
bootstrap().catch((error: unknown) => {
  Logger.fatal(error instanceof Error ? error.message : 'Startup failed', 'Bootstrap');
  process.exit(1);
});
