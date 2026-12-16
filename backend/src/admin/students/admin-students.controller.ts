import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { clientMeta } from '../../auth/client-meta';
import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { AppException } from '../../common/app-exception';
import { GamificationService } from '../../gamification/gamification.service';
import { LearningService } from '../../learning/learning.service';
import { CreateStudentDto, ListStudentsQuery, ResetPasswordDto, UpdateStudentDto } from './dto/student.dto';
import { Actor, AdminStudentsService } from './admin-students.service';

const StudentId = new ParseUUIDPipe({
  exceptionFactory: () =>
    new AppException('VALIDATION_ERROR', 'Some fields are invalid.', HttpStatus.BAD_REQUEST, [
      { field: 'id', issue: 'must be a UUID' },
    ]),
});

const actorOf = (user: AuthUser, req: Request): Actor => ({ id: user.id, ip: clientMeta(req).ip });

/** Student account management. SUPER_ADMIN only. */
@Roles('SUPER_ADMIN')
@Controller('admin/students')
export class AdminStudentsController {
  constructor(
    private readonly students: AdminStudentsService,
    private readonly learning: LearningService,
    private readonly gamification: GamificationService,
  ) {}

  @Get()
  list(@Query() query: ListStudentsQuery) {
    return this.students.list(query);
  }

  @Get(':id')
  async get(@Param('id', StudentId) id: string) {
    return { data: await this.students.get(id) };
  }

  /**
   * Learning progress (task 4.8) plus XP, level, badges and today's missions (6.7) — the same
   * view the student sees on /me/progress. Read-only; 404 unless the id is a student.
   */
  @Get(':id/progress')
  async progress(@Param('id', StudentId) id: string) {
    await this.students.get(id);
    const [report, xp] = await Promise.all([this.learning.progressReport(id), this.gamification.progress(id, new Date())]);
    return { data: { ...report, xp } };
  }

  /** The response may contain a one-time password: never cache it. */
  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Body() dto: CreateStudentDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return { data: await this.students.create(dto, actorOf(user, req)) };
  }

  @Patch(':id')
  async update(@Param('id', StudentId) id: string, @Body() dto: UpdateStudentDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return { data: await this.students.update(id, dto, actorOf(user, req)) };
  }

  @Post(':id/activate')
  @HttpCode(HttpStatus.OK)
  async activate(@Param('id', StudentId) id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return { data: await this.students.setActive(id, true, actorOf(user, req)) };
  }

  @Post(':id/deactivate')
  @HttpCode(HttpStatus.OK)
  async deactivate(@Param('id', StudentId) id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return { data: await this.students.setActive(id, false, actorOf(user, req)) };
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async resetPassword(@Param('id', StudentId) id: string, @Body() dto: ResetPasswordDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return { data: await this.students.resetPassword(id, dto, actorOf(user, req)) };
  }
}
