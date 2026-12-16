import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { LeaderboardService } from '../../leaderboard/leaderboard.service';
import { RankingSettings, settingsProblems } from '../../leaderboard/ranking-rules';
import type { Actor } from '../admin-common';

export interface RankingSettingsView extends RankingSettings {
  readonly updatedAt: string;
}

const FIELDS = [
  'weightQuality', 'weightProgress', 'weightConsistency', 'weightAchievements',
  'courseWeightQuality', 'courseWeightProgress', 'courseWeightConsistency',
  'weeklyLessonTarget', 'monthlyLessonTarget',
  'factorFirstAttempt', 'factorSecondAttempt', 'factorLaterAttempt', 'factorAfterRewatch',
] as const;

/** Ranking settings (P7-1): one row, validated, audited; boards recompute right after a change. */
@Injectable()
export class AdminRankingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly leaderboard: LeaderboardService,
  ) {}

  async get(): Promise<RankingSettingsView> {
    const { id: _id, updatedAt, ...s } = await this.prisma.rankingConfig.findUniqueOrThrow({ where: { id: 1 } });
    return { ...s, updatedAt: updatedAt.toISOString() };
  }

  async update(dto: RankingSettings, actor: Actor): Promise<RankingSettingsView> {
    const problems = settingsProblems(dto);
    if (problems.length) throw new AppException('VALIDATION_ERROR', 'Some settings are invalid.', HttpStatus.BAD_REQUEST, problems);
    const data = Object.fromEntries(FIELDS.map((f) => [f, dto[f]])) as unknown as RankingSettings;
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.rankingConfig.findUniqueOrThrow({ where: { id: 1 } });
      const changed = FIELDS.filter((f) => before[f] !== data[f]);
      if (changed.length === 0) return;
      await tx.rankingConfig.update({ where: { id: 1 }, data });
      await this.audit.record(
        {
          action: 'RANKING_SETTINGS_UPDATED',
          entityType: 'RankingConfig',
          entityId: '1',
          actorId: actor.id,
          ip: actor.ip,
          metadata: { changes: Object.fromEntries(changed.map((f) => [f, { from: before[f], to: data[f] }])) },
        },
        tx,
      );
    });
    this.leaderboard.invalidate();
    return this.get();
  }
}
