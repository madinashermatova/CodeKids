import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { AuthResult, AuthService, MeView, unauthenticated } from './auth.service';
import { AuthenticatedRequest, AuthUser, REFRESH_COOKIE, REFRESH_COOKIE_PATH } from './auth.types';
import { assertTrustedOrigin, clientMeta } from './client-meta';
import { CurrentUser } from './current-user.decorator';
import { AvatarDto } from './dto/avatar.dto';
import { LocaleDto } from './dto/locale.dto';
import { LoginDto } from './dto/login.dto';
import { Public } from './public.decorator';
import { Roles } from './roles.decorator';
import { StudentLimit } from '../common/student-limit';
import { LIMIT } from './rate-limit';
import { looksLikeRefreshToken } from './refresh-token';
import type { IssuedSession } from './session.service';

// Rate limits run before validation, so malformed requests are counted too.
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @SkipThrottle({ [LIMIT.session]: true })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ data: AuthResult }> {
    const { result, session } = await this.auth.login(dto, clientMeta(req));
    this.setRefreshCookie(res, session);
    return { data: result };
  }

  @Public()
  @SkipThrottle({ [LIMIT.loginUser]: true, [LIMIT.loginIp]: true })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ data: AuthResult }> {
    assertTrustedOrigin(req, this.config.getOrThrow<string>('FRONTEND_ORIGIN'));
    const token = this.readRefreshCookie(req);
    try {
      if (!token) throw unauthenticated();
      const { result, session } = await this.auth.refresh(token, clientMeta(req));
      this.setRefreshCookie(res, session);
      return { data: result };
    } catch (e) {
      // Any failed refresh leaves the browser without a (now useless) cookie.
      this.clearRefreshCookie(res);
      throw e;
    }
  }

  @Public()
  @SkipThrottle({ [LIMIT.loginUser]: true, [LIMIT.loginIp]: true })
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response): Promise<void> {
    assertTrustedOrigin(req, this.config.getOrThrow<string>('FRONTEND_ORIGIN'));
    await this.auth.logout(this.readRefreshCookie(req), clientMeta(req));
    this.clearRefreshCookie(res);
  }

  private readRefreshCookie(req: AuthenticatedRequest): string | null {
    const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[REFRESH_COOKIE];
    return looksLikeRefreshToken(value) ? value : null;
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.getOrThrow<string>('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    };
  }

  private setRefreshCookie(res: Response, session: IssuedSession): void {
    res.cookie(REFRESH_COOKIE, session.refreshToken, { ...this.cookieOptions(), expires: session.expiresAt });
  }

  private clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }
}

/** The signed-in user's own account. Never exposes the password hash or session data. */
@Controller('me')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  async me(@CurrentUser() user: AuthUser): Promise<{ data: MeView }> {
    return { data: await this.auth.me(user) };
  }

  /** P4-6: students choose only their avatar theme; names and password are changed by the admin. */
  @Roles('STUDENT')
  @Put('avatar')
  @StudentLimit('profile')
  async setAvatar(@CurrentUser() user: AuthUser, @Body() body: AvatarDto): Promise<{ data: MeView }> {
    return { data: await this.auth.setAvatarTheme(user, body.theme) };
  }

  /** P11-3: the student chooses the interface language; stored on the account so every device agrees. */
  @Roles('STUDENT')
  @Put('locale')
  @StudentLimit('profile')
  async setLocale(@CurrentUser() user: AuthUser, @Body() body: LocaleDto): Promise<{ data: MeView }> {
    return { data: await this.auth.setLocale(user, body.locale) };
  }
}
