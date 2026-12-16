import { Module } from '@nestjs/common';
import { GamificationModule } from '../gamification/gamification.module';
import { Clock } from '../learning/clock';
import { LeaderboardController } from './leaderboard.controller';
import { LeaderboardService } from './leaderboard.service';

/** Leaderboards and ranking settings (Phase 7). */
@Module({
  imports: [GamificationModule],
  controllers: [LeaderboardController],
  providers: [Clock, LeaderboardService],
  exports: [LeaderboardService],
})
export class LeaderboardModule {}
