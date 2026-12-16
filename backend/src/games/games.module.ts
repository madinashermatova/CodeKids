import { Module } from '@nestjs/common';
import { GamificationModule } from '../gamification/gamification.module';
import { Clock } from '../learning/clock';
import { GamesController } from './games.controller';
import { GamesService } from './games.service';

/** Coding games (Phase 8). */
@Module({
  imports: [GamificationModule],
  controllers: [GamesController],
  providers: [Clock, GamesService],
})
export class GamesModule {}
