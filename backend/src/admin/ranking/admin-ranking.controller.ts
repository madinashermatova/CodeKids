import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { actorOf } from '../admin-common';
import { AdminRankingService } from './admin-ranking.service';
import { RankingSettingsDto } from './ranking-settings.dto';

/** Leaderboard ranking settings (docs/API.md "Admin — ranking settings", Phase 7). */
@Roles('SUPER_ADMIN')
@Controller('admin/ranking-settings')
export class AdminRankingController {
  constructor(private readonly ranking: AdminRankingService) {}

  @Get()
  async get() {
    return { data: await this.ranking.get() };
  }

  @Put()
  async update(@Body() dto: RankingSettingsDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return { data: await this.ranking.update(dto, actorOf(user, req)) };
  }
}
