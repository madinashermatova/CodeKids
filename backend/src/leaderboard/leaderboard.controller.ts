import { Controller, Get, Query } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { LeaderboardQuery } from './leaderboard.dto';
import { LeaderboardService } from './leaderboard.service';

/** Student leaderboards (docs/API.md "Student — leaderboard", Phase 7). */
@Roles('STUDENT')
@Controller('leaderboard')
export class LeaderboardController {
  constructor(private readonly leaderboard: LeaderboardService) {}

  @Get()
  async board(@CurrentUser() user: AuthUser, @Query() q: LeaderboardQuery) {
    return { data: await this.leaderboard.board(user.id, q.period, q.course, q.limit) };
  }
}
