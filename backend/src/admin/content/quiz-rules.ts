import { HttpStatus } from '@nestjs/common';
import { AppException, ErrorDetail } from '../../common/app-exception';
import type { QuestionType } from '../../generated/prisma/enums';
import type { QuestionDto } from './dto/quiz.dto';

/** Types with exactly one right answer (everything except multiple-choice). */
const SINGLE_ANSWER: ReadonlySet<QuestionType> = new Set(['SINGLE_CHOICE', 'TRUE_FALSE', 'CODE_READING', 'OUTPUT_PREDICTION', 'LOGIC']);
/** Types that are about a piece of code, so the code is required. */
const NEEDS_CODE: ReadonlySet<QuestionType> = new Set(['CODE_READING', 'OUTPUT_PREDICTION']);

/**
 * Per-type rules a DTO cannot express (docs/API.md "Admin — quizzes"). Returns every problem
 * at once so the editor can show them all.
 */
export function questionProblems(q: QuestionDto): ErrorDetail[] {
  const problems: ErrorDetail[] = [];
  const correct = q.options.filter((o) => o.isCorrect).length;

  if (q.type === 'TRUE_FALSE' && q.options.length !== 2) {
    problems.push({ field: 'options', issue: 'a true/false question has exactly two options' });
  }
  if (SINGLE_ANSWER.has(q.type) && correct !== 1) {
    problems.push({ field: 'options', issue: 'mark exactly one option as correct' });
  }
  if (q.type === 'MULTIPLE_CHOICE' && correct === 0) {
    problems.push({ field: 'options', issue: 'mark at least one option as correct' });
  }
  const seen = new Set<string>();
  q.options.forEach((o, i) => {
    const key = o.text.toLowerCase();
    if (seen.has(key)) problems.push({ field: `options.${i}.text`, issue: 'repeats another option' });
    seen.add(key);
  });

  const snippet = q.codeSnippet ?? null;
  if (NEEDS_CODE.has(q.type) && !snippet) {
    problems.push({ field: 'codeSnippet', issue: 'this question type needs the code to read' });
  }
  if (q.codeLanguage && !snippet) {
    problems.push({ field: 'codeLanguage', issue: 'only makes sense with a code snippet' });
  }
  if (q.imageUrl && !q.imageAlt) {
    problems.push({ field: 'imageAlt', issue: 'describe the image for students who cannot see it' });
  }
  if (q.imageAlt && !q.imageUrl) {
    problems.push({ field: 'imageUrl', issue: 'is needed when an image description is given' });
  }
  return problems;
}

export function assertValidQuestion(q: QuestionDto): void {
  const problems = questionProblems(q);
  if (problems.length) {
    throw new AppException('VALIDATION_ERROR', 'Some fields are invalid.', HttpStatus.BAD_REQUEST, problems);
  }
}
