import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { QuestionType } from '../../../generated/prisma/enums';

// Limits mirror the columns and CHECK constraints of migration 20261214063000_content.
// Rules that depend on the question type (how many options, how many correct, code needed)
// live in quiz-rules.ts so they are checked in one place with clear messages.

export const CODE_LANGUAGES = ['html', 'css', 'javascript', 'typescript'] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
export const MAX_OPTIONS = 6;
export const MAX_QUESTIONS = 50;

const oneLine = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const text = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : value);
/** Code keeps its indentation; only line endings and trailing blank lines are normalised. */
const code = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').replace(/\s+$/, '') : value);
/** Empty optional text means "none". */
const emptyToNull = (fn: (a: { value: unknown }) => unknown) => (a: { value: unknown }) => {
  const v = fn(a);
  return v === '' ? null : v;
};

export class QuizSettingsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  passingScore?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  attemptsPerSet?: number;

  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;
}

export class AnswerOptionDto {
  @Transform(oneLine)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(500)
  text!: string;

  @IsBoolean()
  isCorrect!: boolean;
}

/** A whole question with its options; used to create and to replace one. */
export class QuestionDto {
  @IsIn(Object.values(QuestionType))
  type!: QuestionType;

  @Transform(text)
  @IsString()
  @MinLength(1, { message: 'must not be empty' })
  @MaxLength(2000)
  prompt!: string;

  @IsOptional()
  @Transform(emptyToNull(code))
  @IsString()
  @MaxLength(4000)
  codeSnippet?: string | null;

  @IsOptional()
  @IsIn([...CODE_LANGUAGES, null])
  codeLanguage?: CodeLanguage | null;

  /** P3-5: an https image address, no uploads. */
  @IsOptional()
  @Transform(emptyToNull(oneLine))
  @IsString()
  @MaxLength(500)
  @Matches(/^https:\/\/[^\s]+$/, { message: 'must be an https:// address' })
  imageUrl?: string | null;

  @IsOptional()
  @Transform(emptyToNull(oneLine))
  @IsString()
  @MaxLength(200)
  imageAlt?: string | null;

  /** Shown to the student after the attempt is submitted. */
  @IsOptional()
  @Transform(emptyToNull(text))
  @IsString()
  @MaxLength(2000)
  explanation?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  points?: number;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(MAX_OPTIONS)
  @ValidateNested({ each: true })
  @Type(() => AnswerOptionDto)
  options!: AnswerOptionDto[];
}
