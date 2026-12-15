import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID, ValidateNested } from 'class-validator';
import { MAX_OPTIONS, MAX_QUESTIONS } from '../admin/content/dto/quiz.dto';

export class QuizAnswerDto {
  @IsUUID()
  questionId!: string;

  /** Chosen option ids; per-question rules (one for single-answer types) are checked by the engine. */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_OPTIONS)
  @IsUUID('all', { each: true })
  optionIds!: string[];
}

/** POST /attempts/:id/submit — every question of the attempt, sent at once (P5-2). */
export class SubmitAttemptDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_QUESTIONS)
  @ValidateNested({ each: true })
  @Type(() => QuizAnswerDto)
  answers!: QuizAnswerDto[];
}
