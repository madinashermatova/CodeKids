import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { uuidParam } from '../admin/admin-common';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { HeartbeatDto } from './heartbeat.dto';
import { LearningService } from './learning.service';
import { VideoProgressService } from './video-progress.service';

/** Student catalogue, course outline and lesson (docs/API.md "Student — learning"). */
@Roles('STUDENT')
@Controller()
export class LearningController {
  constructor(
    private readonly learning: LearningService,
    private readonly progress: VideoProgressService,
  ) {}

  @Get('me/dashboard')
  async dashboard(@CurrentUser() user: AuthUser) {
    return { data: await this.learning.dashboard(user.id) };
  }

  @Get('courses')
  async catalog(@CurrentUser() user: AuthUser) {
    return { data: await this.learning.catalog(user.id) };
  }

  @Get('courses/:slug')
  async course(@CurrentUser() user: AuthUser, @Param('slug') slug: string) {
    return { data: await this.learning.course(user.id, slug) };
  }

  @Get('lessons/:id')
  async lesson(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string) {
    return { data: await this.learning.lesson(user.id, id) };
  }

  @Get('lessons/:id/video/progress')
  async videoProgress(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string) {
    return { data: await this.progress.get(user.id, id) };
  }

  @Post('lessons/:id/video/heartbeat')
  @HttpCode(HttpStatus.OK)
  async heartbeat(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string, @Body() body: HeartbeatDto) {
    return { data: await this.progress.heartbeat(user.id, id, body.position) };
  }
}
