import { Module } from '@nestjs/common';
import { VideoModule } from '../video/video.module';
import { Clock } from './clock';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';
import { QuizService } from './quiz.service';
import { VideoProgressService } from './video-progress.service';

/** Student-facing learning APIs (Phase 4). Every controller here carries @Roles('STUDENT'). */
@Module({
  imports: [VideoModule],
  controllers: [LearningController],
  providers: [Clock, LearningService, VideoProgressService, QuizService],
  exports: [LearningService],
})
export class LearningModule {}
