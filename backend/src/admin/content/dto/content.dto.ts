import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { CourseLevel, CourseTrack, VideoProvider } from '../../../generated/prisma/enums';

// Limits mirror the CHECK constraints of migration 20261214063000_content (docs/DATABASE.md).

/** Lower-case letters, digits and single hyphens, 2–60 chars. */
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HTTPS_URL = /^https:\/\/[^\s]+$/;
const LEVELS = Object.values(CourseLevel);
const TRACKS = Object.values(CourseTrack);

const oneLine = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
/** Multi-line text: trim ends and normalise line breaks, keep paragraphs. */
const text = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : value);
const lines = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v)) : value;
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

class TitleAndDescription {
  @Transform(oneLine)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;
}

// ── courses ───────────────────────────────────────────────────────────────────────────

export class CreateCourseDto extends TitleAndDescription {
  @Transform(lower)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(SLUG, { message: 'must use lower-case letters, digits and single hyphens (e.g. web-basics)' })
  slug!: string;

  @IsOptional()
  @IsIn(LEVELS)
  level?: CourseLevel;

  @IsOptional()
  @IsIn(TRACKS)
  track?: CourseTrack;

  @IsOptional()
  @Transform(oneLine)
  @IsString()
  @MaxLength(500)
  @Matches(HTTPS_URL, { message: 'must be an https:// address' })
  coverImageUrl?: string;
}

/** Partial update; `coverImageUrl: null` removes the cover. */
export class UpdateCourseDto {
  @IsOptional()
  @Transform(lower)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(SLUG, { message: 'must use lower-case letters, digits and single hyphens (e.g. web-basics)' })
  slug?: string;

  @IsOptional()
  @Transform(oneLine)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsIn(LEVELS)
  level?: CourseLevel;

  /** null clears the track. */
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsIn(TRACKS)
  track?: CourseTrack | null;

  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @Transform(oneLine)
  @IsString()
  @MaxLength(500)
  @Matches(HTTPS_URL, { message: 'must be an https:// address' })
  coverImageUrl?: string | null;
}

export class SetPrerequisitesDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  prerequisiteIds!: string[];
}

/** The complete new order: every child id exactly once. */
export class ReorderDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[];
}

// ── modules ───────────────────────────────────────────────────────────────────────────

export class CreateModuleDto extends TitleAndDescription {}

export class UpdateModuleDto {
  @IsOptional()
  @Transform(oneLine)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;
}

// ── lessons ───────────────────────────────────────────────────────────────────────────

class LessonFields {
  @IsOptional()
  @Transform(lines)
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MinLength(1, { each: true, message: 'each objective must not be empty' })
  @MaxLength(200, { each: true })
  objectives?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  estimatedMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  xpReward?: number;
}

export class CreateLessonDto extends LessonFields {
  @Transform(oneLine)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class UpdateLessonDto extends LessonFields {
  @IsOptional()
  @Transform(oneLine)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;
}

// ── video (3.6) ───────────────────────────────────────────────────────────────────────

const PROVIDERS = Object.values(VideoProvider);

export class VideoPreviewDto {
  @IsIn(PROVIDERS)
  provider!: VideoProvider;

  /** What the admin pasted: a YouTube link or id, or an https .mp4 address. */
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(1000)
  url!: string;
}

export class AttachVideoDto extends VideoPreviewDto {
  /** Entered by the admin (P3-1); the server never calls the provider. 1 s – 6 h. */
  @IsInt()
  @Min(1)
  @Max(21600)
  durationSeconds!: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(60)
  segmentSeconds?: number;

  /** Share of segments a student must watch, 0.50–1.00. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.5)
  @Max(1)
  requiredCoverage?: number;
}
