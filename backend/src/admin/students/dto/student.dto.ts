import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Locale } from '../../../generated/prisma/enums';
import { USERNAME_PATTERN } from '../../../auth/password-policy';

/** Letters (any script, incl. Uzbek oʻ/gʻ apostrophes), spaces and hyphens. */
export const PERSON_NAME = /^[\p{L}\p{M}]+(?:[ '’ʻ‘`-][\p{L}\p{M}]+)*$/u;
/** Public leaderboard name: letters, digits, spaces and . _ - ' (2–40 chars, DB CHECK). */
export const DISPLAY_NAME = /^[\p{L}\p{M}\p{N}](?:[\p{L}\p{M}\p{N} ._'’ʻ‘-]*[\p{L}\p{M}\p{N}.])?$/u;

const LOCALES = Object.values(Locale);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const thisYear = () => new Date().getUTCFullYear();

export class CreateStudentDto {
  @Transform(trim)
  @IsString()
  @Matches(USERNAME_PATTERN, { message: 'must be 3–32 letters, digits, dots, underscores or hyphens' })
  username!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  @Matches(PERSON_NAME, { message: 'may contain only letters, spaces, apostrophes and hyphens' })
  firstName!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  @Matches(PERSON_NAME, { message: 'may contain only letters, spaces, apostrophes and hyphens' })
  lastName!: string;

  /** Defaults to "First L." when omitted. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(DISPLAY_NAME, { message: 'may contain only letters, digits, spaces and . _ - \'' })
  publicDisplayName?: string;

  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(thisYear())
  birthYear?: number;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;

  /** Omit to let the server generate a child-friendly password (returned once). */
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}

/** Partial update; `birthYear: null` clears it. */
export class UpdateStudentDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(USERNAME_PATTERN, { message: 'must be 3–32 letters, digits, dots, underscores or hyphens' })
  username?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  @Matches(PERSON_NAME, { message: 'may contain only letters, spaces, apostrophes and hyphens' })
  firstName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  @Matches(PERSON_NAME, { message: 'may contain only letters, spaces, apostrophes and hyphens' })
  lastName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(DISPLAY_NAME, { message: 'may contain only letters, digits, spaces and . _ - \'' })
  publicDisplayName?: string;

  @ValidateIf((o: UpdateStudentDto) => o.birthYear !== null && o.birthYear !== undefined)
  @IsInt()
  @Min(2000)
  @Max(thisYear())
  birthYear?: number | null;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

export class ResetPasswordDto {
  /** Omit to let the server generate one (returned once). */
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}

export const STUDENT_SORTS = ['createdAt:desc', 'createdAt:asc', 'lastName:asc', 'username:asc', 'lastLoginAt:desc'] as const;
export type StudentSort = (typeof STUDENT_SORTS)[number];
export const STUDENT_STATUSES = ['all', 'active', 'inactive'] as const;

export class ListStudentsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  search?: string;

  @IsOptional()
  @IsIn(STUDENT_STATUSES)
  status: (typeof STUDENT_STATUSES)[number] = 'all';

  @IsOptional()
  @IsIn(STUDENT_SORTS)
  sort: StudentSort = 'createdAt:desc';
}
