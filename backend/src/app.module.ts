import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // .env is optional: real environments inject variables directly.
      envFilePath: '.env',
      validate: validateEnv,
    }),
    DatabaseModule,
    AuditModule,
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
