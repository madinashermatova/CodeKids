import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export const LEADERBOARD_PERIODS = ['WEEK', 'MONTH', 'ALL_TIME'] as const;

/** GET /leaderboard query (P7-2). `course` switches to that course's board. */
export class LeaderboardQuery {
  @IsOptional()
  @IsIn(LEADERBOARD_PERIODS)
  period: (typeof LEADERBOARD_PERIODS)[number] = 'WEEK';

  @IsOptional()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/i, { message: 'course must be a course URL name' })
  course?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 50;
}
