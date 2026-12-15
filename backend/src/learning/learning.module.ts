import { Module } from '@nestjs/common';
import { VideoModule } from '../video/video.module';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';

/** Student-facing learning APIs (Phase 4). Every controller here carries @Roles('STUDENT'). */
@Module({
  imports: [VideoModule],
  controllers: [LearningController],
  providers: [LearningService],
  exports: [LearningService],
})
export class LearningModule {}
