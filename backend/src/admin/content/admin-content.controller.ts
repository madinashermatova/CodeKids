import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { actorOf, uuidParam } from '../admin-common';
import { AdminCoursesService } from './admin-courses.service';
import { AdminLessonsService } from './admin-lessons.service';
import { AdminModulesService } from './admin-modules.service';
import {
  AttachVideoDto,
  CreateCourseDto,
  CreateLessonDto,
  CreateModuleDto,
  ReorderDto,
  SetPrerequisitesDto,
  UpdateCourseDto,
  UpdateLessonDto,
  UpdateModuleDto,
  VideoPreviewDto,
} from './dto/content.dto';

const Id = uuidParam('id');
const CourseId = uuidParam('courseId');
const ModuleId = uuidParam('moduleId');

/** Courses, modules and lessons (docs/API.md "Admin — content"). SUPER_ADMIN only. */
@Roles('SUPER_ADMIN')
@Controller('admin')
export class AdminContentController {
  constructor(
    private readonly courses: AdminCoursesService,
    private readonly modules: AdminModulesService,
    private readonly lessons: AdminLessonsService,
  ) {}

  // ── courses ─────────────────────────────────────────────────────────────────────────

  @Get('courses')
  async listCourses() {
    return { data: await this.courses.list() };
  }

  @Post('courses')
  async createCourse(@Body() dto: CreateCourseDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.courses.create(dto, actorOf(u, r)) };
  }

  /** Declared before `courses/:id` so "order" is never read as an id. */
  @Put('courses/order')
  async reorderCourses(@Body() dto: ReorderDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.courses.reorder(dto, actorOf(u, r)) };
  }

  @Get('courses/:id')
  async getCourse(@Param('id', Id) id: string) {
    return { data: await this.courses.get(id) };
  }

  @Patch('courses/:id')
  async updateCourse(@Param('id', Id) id: string, @Body() dto: UpdateCourseDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.courses.update(id, dto, actorOf(u, r)) };
  }

  @Put('courses/:id/prerequisites')
  async setPrerequisites(@Param('id', Id) id: string, @Body() dto: SetPrerequisitesDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.courses.setPrerequisites(id, dto, actorOf(u, r)) };
  }

  @Post('courses/:id/publish')
  @HttpCode(HttpStatus.OK)
  async publishCourse(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.courses.publish(id, actorOf(u, r)) };
  }

  @Post('courses/:id/archive')
  @HttpCode(HttpStatus.OK)
  async archiveCourse(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.courses.archive(id, actorOf(u, r)) };
  }

  @Delete('courses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteCourse(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    await this.courses.remove(id, actorOf(u, r));
  }

  // ── modules ─────────────────────────────────────────────────────────────────────────

  @Post('courses/:courseId/modules')
  async createModule(@Param('courseId', CourseId) courseId: string, @Body() dto: CreateModuleDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.modules.create(courseId, dto, actorOf(u, r)) };
  }

  @Put('courses/:courseId/modules/order')
  async reorderModules(@Param('courseId', CourseId) courseId: string, @Body() dto: ReorderDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.modules.reorder(courseId, dto, actorOf(u, r)) };
  }

  @Get('modules/:id')
  async getModule(@Param('id', Id) id: string) {
    return { data: await this.modules.get(id) };
  }

  @Patch('modules/:id')
  async updateModule(@Param('id', Id) id: string, @Body() dto: UpdateModuleDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.modules.update(id, dto, actorOf(u, r)) };
  }

  @Post('modules/:id/publish')
  @HttpCode(HttpStatus.OK)
  async publishModule(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.modules.publish(id, actorOf(u, r)) };
  }

  @Post('modules/:id/archive')
  @HttpCode(HttpStatus.OK)
  async archiveModule(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.modules.archive(id, actorOf(u, r)) };
  }

  @Delete('modules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteModule(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    await this.modules.remove(id, actorOf(u, r));
  }

  // ── lessons ─────────────────────────────────────────────────────────────────────────

  @Post('modules/:moduleId/lessons')
  async createLesson(@Param('moduleId', ModuleId) moduleId: string, @Body() dto: CreateLessonDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.lessons.create(moduleId, dto, actorOf(u, r)) };
  }

  @Put('modules/:moduleId/lessons/order')
  async reorderLessons(@Param('moduleId', ModuleId) moduleId: string, @Body() dto: ReorderDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.lessons.reorder(moduleId, dto, actorOf(u, r)) };
  }

  @Get('lessons/:id')
  async getLesson(@Param('id', Id) id: string) {
    return { data: await this.lessons.get(id) };
  }

  @Patch('lessons/:id')
  async updateLesson(@Param('id', Id) id: string, @Body() dto: UpdateLessonDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.lessons.update(id, dto, actorOf(u, r)) };
  }

  @Post('lessons/:id/publish')
  @HttpCode(HttpStatus.OK)
  async publishLesson(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.lessons.publish(id, actorOf(u, r)) };
  }

  @Post('lessons/:id/archive')
  @HttpCode(HttpStatus.OK)
  async archiveLesson(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.lessons.archive(id, actorOf(u, r)) };
  }

  @Put('lessons/:id/video')
  async setVideo(@Param('id', Id) id: string, @Body() dto: AttachVideoDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.lessons.setVideo(id, dto, actorOf(u, r)) };
  }

  @Delete('lessons/:id/video')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeVideo(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    await this.lessons.removeVideo(id, actorOf(u, r));
  }

  /** Validates a pasted video link and returns how it would play; saves nothing. */
  @Post('videos/preview')
  @HttpCode(HttpStatus.OK)
  previewVideo(@Body() dto: VideoPreviewDto) {
    return { data: this.lessons.previewVideo(dto) };
  }

  @Delete('lessons/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteLesson(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    await this.lessons.remove(id, actorOf(u, r));
  }
}
