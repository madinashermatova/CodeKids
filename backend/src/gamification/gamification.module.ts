import { Module } from '@nestjs/common';
import { GamificationService } from './gamification.service';

/** XP ledger, levels, achievements and missions (Phase 6). Used by the learning services. */
@Module({
  providers: [GamificationService],
  exports: [GamificationService],
})
export class GamificationModule {}
