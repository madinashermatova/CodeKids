import { Module } from '@nestjs/common';
import { GamificationModule } from '../gamification/gamification.module';
import { VideoModule } from '../video/video.module';
import { Clock } from './clock';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';
import { QuizService } from './quiz.service';
import { VideoProgressService } from './video-progress.service';

/** Student-facing learning APIs (Phase 4). Every controller here carries @Roles('STUDENT'). */
@Module({
  imports: [VideoModule, GamificationModule],
  controllers: [LearningController],
  providers: [Clock, LearningService, VideoProgressService, QuizService],
  exports: [LearningService, Clock],
})
export class LearningModule {}
