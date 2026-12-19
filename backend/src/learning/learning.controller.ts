import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { uuidParam } from '../admin/admin-common';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { GamificationService } from '../gamification/gamification.service';
import { Roles } from '../auth/roles.decorator';
import { StudentLimit } from '../common/student-limit';
import { Clock } from './clock';
import { HeartbeatDto } from './heartbeat.dto';
import { LearningService } from './learning.service';
import { SubmitAttemptDto } from './quiz.dto';
import { QuizService } from './quiz.service';
import { VideoProgressService } from './video-progress.service';

/** Student catalogue, course outline and lesson (docs/API.md "Student — learning"). */
@Roles('STUDENT')
@Controller()
export class LearningController {
  constructor(
    private readonly learning: LearningService,
    private readonly progress: VideoProgressService,
    private readonly quizzes: QuizService,
    private readonly gamification: GamificationService,
    private readonly clock: Clock,
  ) {}

  /** Level, achievements, today's missions and recent XP (Phase 6, task 6.4). */
  @Get('me/progress')
  async myProgress(@CurrentUser() user: AuthUser) {
    return { data: await this.gamification.progress(user.id, this.clock.now()) };
  }

  /** XP per day (12 weeks) and streaks for the activity heatmap. */
  @Get('me/activity')
  async myActivity(@CurrentUser() user: AuthUser) {
    return { data: await this.gamification.activity(user.id, this.clock.now()) };
  }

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
  @StudentLimit('heartbeat')
  @HttpCode(HttpStatus.OK)
  async heartbeat(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string, @Body() body: HeartbeatDto) {
    return { data: await this.progress.heartbeat(user.id, id, body.position) };
  }

  @Get('lessons/:id/quiz')
  async quizState(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string) {
    return { data: await this.quizzes.state(user.id, id) };
  }

  /** 201 when a new attempt starts (and counts), 200 when the open attempt is resumed. */
  @Post('lessons/:id/quiz/attempts')
  @StudentLimit('quizStart')
  async startAttempt(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string, @Res({ passthrough: true }) res: Response) {
    const { attempt, resumed } = await this.quizzes.start(user.id, id);
    res.status(resumed ? HttpStatus.OK : HttpStatus.CREATED);
    return { data: attempt, meta: { resumed } };
  }

  @Get('attempts/:id')
  async attempt(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string) {
    return { data: await this.quizzes.get(user.id, id) };
  }

  @Post('attempts/:id/submit')
  @StudentLimit('quizSubmit')
  @HttpCode(HttpStatus.OK)
  async submit(@CurrentUser() user: AuthUser, @Param('id', uuidParam('id')) id: string, @Body() body: SubmitAttemptDto) {
    return { data: await this.quizzes.submit(user.id, id, body.answers) };
  }
}
