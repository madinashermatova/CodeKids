import { Controller, Get, Param } from '@nestjs/common';
import { uuidParam } from '../admin/admin-common';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { LearningService } from './learning.service';

/** Student catalogue, course outline and lesson (docs/API.md "Student — learning"). */
@Roles('STUDENT')
@Controller()
export class LearningController {
  constructor(private readonly learning: LearningService) {}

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
}
