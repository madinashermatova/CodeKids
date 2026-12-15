import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { actorOf, uuidParam } from '../admin-common';
import { AdminQuizzesService } from './admin-quizzes.service';
import { ReorderDto } from './dto/content.dto';
import { QuestionDto, QuizSettingsDto } from './dto/quiz.dto';

const LessonId = uuidParam('lessonId');
const Id = uuidParam('id');

/** Quiz authoring (docs/API.md "Admin — quizzes"). SUPER_ADMIN only; answers include `isCorrect`. */
@Roles('SUPER_ADMIN')
@Controller('admin')
export class AdminQuizzesController {
  constructor(private readonly quizzes: AdminQuizzesService) {}

  @Get('lessons/:lessonId/quiz')
  async get(@Param('lessonId', LessonId) lessonId: string) {
    return { data: await this.quizzes.get(lessonId) };
  }

  @Put('lessons/:lessonId/quiz')
  async saveSettings(@Param('lessonId', LessonId) lessonId: string, @Body() dto: QuizSettingsDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.quizzes.saveSettings(lessonId, dto, actorOf(u, r)) };
  }

  @Delete('lessons/:lessonId/quiz')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('lessonId', LessonId) lessonId: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    await this.quizzes.remove(lessonId, actorOf(u, r));
  }

  @Post('lessons/:lessonId/quiz/questions')
  async addQuestion(@Param('lessonId', LessonId) lessonId: string, @Body() dto: QuestionDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.quizzes.addQuestion(lessonId, dto, actorOf(u, r)) };
  }

  @Put('lessons/:lessonId/quiz/questions/order')
  async reorder(@Param('lessonId', LessonId) lessonId: string, @Body() dto: ReorderDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.quizzes.reorder(lessonId, dto, actorOf(u, r)) };
  }

  @Put('questions/:id')
  async replaceQuestion(@Param('id', Id) id: string, @Body() dto: QuestionDto, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.quizzes.replaceQuestion(id, dto, actorOf(u, r)) };
  }

  @Delete('questions/:id')
  async removeQuestion(@Param('id', Id) id: string, @CurrentUser() u: AuthUser, @Req() r: Request) {
    return { data: await this.quizzes.removeQuestion(id, actorOf(u, r)) };
  }
}
