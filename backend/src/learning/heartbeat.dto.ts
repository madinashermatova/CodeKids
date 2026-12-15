import { IsNumber, Max, Min } from 'class-validator';

export class HeartbeatDto {
  /** Current player position in seconds (fractions allowed). Clamped to the video length. */
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(21600)
  position!: number;
}
