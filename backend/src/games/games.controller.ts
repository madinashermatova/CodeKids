import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { StudentLimit } from '../common/student-limit';
import { RunProgramDto } from './games.dto';
import { GamesService } from './games.service';

/** Coding games (docs/API.md "Student — coding games", Phase 8). */
@Roles('STUDENT')
@Controller('games/maze/levels')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Get()
  async levels(@CurrentUser() user: AuthUser) {
    return { data: await this.games.levels(user.id) };
  }

  @Get(':code')
  async level(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return { data: await this.games.level(user.id, code) };
  }

  /** The server replays the program; only a run that reaches the goal is recorded (P8-2). */
  @Post(':code/runs')
  @StudentLimit('gameRun')
  @HttpCode(HttpStatus.OK)
  async run(@CurrentUser() user: AuthUser, @Param('code') code: string, @Body() body: RunProgramDto) {
    return { data: await this.games.run(user.id, code, body.program) };
  }
}
