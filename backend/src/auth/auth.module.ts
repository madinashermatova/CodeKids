import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccessTokenGuard } from './access-token.guard';
import { AuthController, MeController } from './auth.controller';
import { AuthService } from './auth.service';
import { JWT_AUDIENCE, JWT_ISSUER } from './auth.types';
import { PasswordHasher } from './password-hasher';
import { throttlerOptions } from './rate-limit';
import { RolesGuard } from './roles.guard';
import { StudentLimitGuard } from './student-limit.guard';
import { SessionService } from './session.service';

@Module({
  imports: [
    ThrottlerModule.forRoot(throttlerOptions),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.getOrThrow<number>('ACCESS_TOKEN_TTL_SECONDS'),
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        },
        verifyOptions: { algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
      }),
    }),
  ],
  controllers: [AuthController, MeController],
  providers: [
    PasswordHasher,
    SessionService,
    AuthService,
    // Default-deny: every route requires an access token unless marked @Public().
    // Global guards run in this order: authenticate first, then check roles.
    { provide: APP_GUARD, useClass: AccessTokenGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: StudentLimitGuard },
  ],
  exports: [PasswordHasher, SessionService],
})
export class AuthModule {}
