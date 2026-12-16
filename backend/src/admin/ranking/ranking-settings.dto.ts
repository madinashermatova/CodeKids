import { IsInt, Max, Min } from 'class-validator';
import type { RankingSettings } from '../../leaderboard/ranking-rules';

/** PUT /admin/ranking-settings — the whole settings row (P7-1). Cross-field rules: settingsProblems. */
export class RankingSettingsDto implements RankingSettings {
  @IsInt() @Min(0) @Max(100) weightQuality!: number;
  @IsInt() @Min(0) @Max(100) weightProgress!: number;
  @IsInt() @Min(0) @Max(100) weightConsistency!: number;
  @IsInt() @Min(0) @Max(100) weightAchievements!: number;
  @IsInt() @Min(0) @Max(100) courseWeightQuality!: number;
  @IsInt() @Min(0) @Max(100) courseWeightProgress!: number;
  @IsInt() @Min(0) @Max(100) courseWeightConsistency!: number;
  @IsInt() @Min(1) @Max(100) weeklyLessonTarget!: number;
  @IsInt() @Min(1) @Max(400) monthlyLessonTarget!: number;
  @IsInt() @Min(1) @Max(100) factorFirstAttempt!: number;
  @IsInt() @Min(1) @Max(100) factorSecondAttempt!: number;
  @IsInt() @Min(1) @Max(100) factorLaterAttempt!: number;
  @IsInt() @Min(1) @Max(100) factorAfterRewatch!: number;
}
