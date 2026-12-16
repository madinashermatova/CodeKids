import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditAction, AuditService } from '../../audit/audit.service';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { ContentStatus, QuestionType } from '../../generated/prisma/enums';
import type { Actor } from '../admin-common';
import { PARK_OFFSET, assertNotPublished, assertSameSet, notFound, write } from './content-rules';
import { lockParent } from './admin-modules.service';
import { ReorderDto } from './dto/content.dto';
import { MAX_QUESTIONS, QuestionDto, QuizSettingsDto } from './dto/quiz.dto';
import { assertValidQuestion } from './quiz-rules';

export interface AdminAnswerOption {
  readonly id: string;
  readonly text: string;
  /** Admin view only; the student API must never send this before submission. */
  readonly isCorrect: boolean;
}

export interface AdminQuestion {
  readonly id: string;
  readonly type: QuestionType;
  readonly prompt: string;
  readonly codeSnippet: string | null;
  readonly codeLanguage: string | null;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly explanation: string | null;
  readonly points: number;
  readonly sortOrder: number;
  readonly options: readonly AdminAnswerOption[];
}

export interface AdminQuiz {
  readonly lessonId: string;
  readonly lessonStatus: ContentStatus;
  readonly passingScore: number;
  readonly attemptsPerSet: number;
  readonly shuffleQuestions: boolean;
  readonly totalPoints: number;
  /** Student attempts so far (5.5). While > 0 the questions are frozen (QUIZ_IN_USE, P5-7); settings stay editable. */
  readonly attemptCount: number;
  readonly questions: readonly AdminQuestion[];
  readonly updatedAt: string;
}

const QUESTION_SELECT = {
  id: true,
  type: true,
  prompt: true,
  codeSnippet: true,
  codeLanguage: true,
  imageUrl: true,
  imageAlt: true,
  explanation: true,
  points: true,
  sortOrder: true,
  options: { select: { id: true, text: true, isCorrect: true }, orderBy: { sortOrder: 'asc' } },
} as const satisfies Prisma.QuestionSelect;

const QUIZ_SELECT = {
  id: true,
  lessonId: true,
  passingScore: true,
  attemptsPerSet: true,
  shuffleQuestions: true,
  updatedAt: true,
  lesson: { select: { status: true } },
  questions: { select: QUESTION_SELECT, orderBy: { sortOrder: 'asc' } },
  _count: { select: { attempts: true } },
} as const satisfies Prisma.QuizSelect;

type QuizRow = Prisma.QuizGetPayload<{ select: typeof QUIZ_SELECT }>;

function toQuiz(q: QuizRow): AdminQuiz {
  return {
    lessonId: q.lessonId,
    lessonStatus: q.lesson.status,
    passingScore: q.passingScore,
    attemptsPerSet: q.attemptsPerSet,
    shuffleQuestions: q.shuffleQuestions,
    totalPoints: q.questions.reduce((sum, x) => sum + x.points, 0),
    attemptCount: q._count.attempts,
    questions: q.questions,
    updatedAt: q.updatedAt.toISOString(),
  };
}

const noQuiz = () => new AppException('NOT_FOUND', 'This lesson has no quiz yet.', HttpStatus.NOT_FOUND);
/**
 * P5-7: once a student has attempted the quiz, its questions, options and order are frozen so
 * stored attempts and answers keep their meaning. Settings apply to new attempts only.
 */
async function assertNotInUse(tx: Prisma.TransactionClient, quizId: string): Promise<void> {
  const attempts = await tx.quizAttempt.count({ where: { quizId } });
  if (attempts > 0) {
    throw new AppException('QUIZ_IN_USE', 'Students have already taken this quiz, so its questions cannot be changed. Settings can still be changed.', HttpStatus.CONFLICT, [
      { field: 'attempts', issue: `${attempts} attempt(s) recorded` },
    ]);
  }
}

const questionNotFound = () => new AppException('NOT_FOUND', 'Question not found.', HttpStatus.NOT_FOUND);

/** Columns of a question from the validated DTO (options are written separately). */
function questionFields(dto: QuestionDto) {
  return {
    type: dto.type,
    prompt: dto.prompt,
    codeSnippet: dto.codeSnippet ?? null,
    codeLanguage: dto.codeSnippet ? (dto.codeLanguage ?? null) : null,
    imageUrl: dto.imageUrl ?? null,
    imageAlt: dto.imageUrl ? (dto.imageAlt ?? null) : null,
    explanation: dto.explanation ?? null,
    points: dto.points ?? 1,
  };
}

const optionRows = (dto: QuestionDto) => dto.options.map((o, i) => ({ text: o.text, isCorrect: o.isCorrect, sortOrder: i }));

/**
 * The quiz after a lesson's video (docs/API.md "Admin — quizzes"). Grading, attempts and the
 * rewatch rule belong to the quiz engine (learning/quiz-*.ts); this is authoring only. Every
 * write is refused while the lesson is published (LESSON_PUBLISHED), like its video; question
 * writes are also refused once students have attempts (QUIZ_IN_USE, P5-7).
 */
@Injectable()
export class AdminQuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(lessonId: string): Promise<AdminQuiz> {
    const quiz = await this.prisma.quiz.findUnique({ where: { lessonId }, select: QUIZ_SELECT });
    if (quiz) return toQuiz(quiz);
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true } });
    throw lesson ? noQuiz() : notFound('Lesson');
  }

  /** Creates the quiz with the spec defaults (80 %, 3 attempts) or changes its settings. */
  async saveSettings(lessonId: string, dto: QuizSettingsDto, actor: Actor): Promise<AdminQuiz> {
    const row = await write(this.prisma, async (tx) => {
      const lesson = await this.lockLesson(tx, lessonId);
      const existing = await tx.quiz.findUnique({ where: { lessonId }, select: { id: true, passingScore: true, attemptsPerSet: true, shuffleQuestions: true } });
      if (!existing) {
        await tx.quiz.create({ data: { lessonId, ...dto } });
        await this.record(tx, 'QUIZ_CREATED', lessonId, actor, { ...dto });
      } else {
        const changed = (['passingScore', 'attemptsPerSet', 'shuffleQuestions'] as const).filter((f) => dto[f] !== undefined && dto[f] !== existing[f]);
        if (changed.length) {
          assertNotPublished(lesson.status, 'its quiz');
          await tx.quiz.update({ where: { lessonId }, data: dto });
          await this.record(tx, 'QUIZ_UPDATED', lessonId, actor, { fields: changed });
        }
      }
      return tx.quiz.findUniqueOrThrow({ where: { lessonId }, select: QUIZ_SELECT });
    });
    return toQuiz(row);
  }

  /** Removes the quiz and all its questions. */
  async remove(lessonId: string, actor: Actor): Promise<void> {
    await write(this.prisma, async (tx) => {
      const lesson = await this.lockLesson(tx, lessonId);
      const quiz = await tx.quiz.findUnique({ where: { lessonId }, select: { id: true, _count: { select: { questions: true } } } });
      if (!quiz) throw noQuiz();
      assertNotPublished(lesson.status, 'its quiz');
      await assertNotInUse(tx, quiz.id);
      await tx.quiz.delete({ where: { lessonId } });
      await this.record(tx, 'QUIZ_DELETED', lessonId, actor, { questions: quiz._count.questions });
    });
  }

  /** Appends a question; creates the quiz with defaults if the lesson has none yet. */
  async addQuestion(lessonId: string, dto: QuestionDto, actor: Actor): Promise<AdminQuiz> {
    assertValidQuestion(dto);
    const row = await write(this.prisma, async (tx) => {
      const lesson = await this.lockLesson(tx, lessonId);
      assertNotPublished(lesson.status, 'its quiz');
      let quiz = await tx.quiz.findUnique({ where: { lessonId }, select: { id: true } });
      if (quiz) await assertNotInUse(tx, quiz.id);
      if (!quiz) {
        quiz = await tx.quiz.create({ data: { lessonId }, select: { id: true } });
        await this.record(tx, 'QUIZ_CREATED', lessonId, actor);
      }
      const stats = await tx.question.aggregate({ where: { quizId: quiz.id }, _count: true, _max: { sortOrder: true } });
      if (stats._count >= MAX_QUESTIONS) {
        throw new AppException('QUIZ_FULL', `A quiz can have at most ${MAX_QUESTIONS} questions.`, HttpStatus.CONFLICT);
      }
      const created = await tx.question.create({
        data: { quizId: quiz.id, ...questionFields(dto), sortOrder: (stats._max.sortOrder ?? -1) + 1, options: { create: optionRows(dto) } },
        select: { id: true },
      });
      await this.record(tx, 'QUESTION_CREATED', lessonId, actor, { questionId: created.id, type: dto.type });
      return tx.quiz.findUniqueOrThrow({ where: { lessonId }, select: QUIZ_SELECT });
    });
    return toQuiz(row);
  }

  /** Replaces a question and all its options. */
  async replaceQuestion(questionId: string, dto: QuestionDto, actor: Actor): Promise<AdminQuiz> {
    assertValidQuestion(dto);
    const row = await write(this.prisma, async (tx) => {
      const lessonId = await this.lessonOfQuestion(tx, questionId);
      const lesson = await this.lockLesson(tx, lessonId);
      assertNotPublished(lesson.status, 'its quiz');
      await assertNotInUse(tx, await this.quizIdOf(tx, lessonId));
      await tx.answerOption.deleteMany({ where: { questionId } });
      await tx.question.update({ where: { id: questionId }, data: { ...questionFields(dto), options: { create: optionRows(dto) } } });
      await this.record(tx, 'QUESTION_UPDATED', lessonId, actor, { questionId, type: dto.type });
      return tx.quiz.findUniqueOrThrow({ where: { lessonId }, select: QUIZ_SELECT });
    });
    return toQuiz(row);
  }

  async removeQuestion(questionId: string, actor: Actor): Promise<AdminQuiz> {
    const row = await write(this.prisma, async (tx) => {
      const lessonId = await this.lessonOfQuestion(tx, questionId);
      const lesson = await this.lockLesson(tx, lessonId);
      assertNotPublished(lesson.status, 'its quiz');
      await assertNotInUse(tx, await this.quizIdOf(tx, lessonId));
      await tx.question.delete({ where: { id: questionId } });
      await this.record(tx, 'QUESTION_DELETED', lessonId, actor, { questionId });
      return tx.quiz.findUniqueOrThrow({ where: { lessonId }, select: QUIZ_SELECT });
    });
    return toQuiz(row);
  }

  /** `ids` must list every question of the quiz exactly once. */
  async reorder(lessonId: string, dto: ReorderDto, actor: Actor): Promise<AdminQuiz> {
    const row = await write(this.prisma, async (tx) => {
      const lesson = await this.lockLesson(tx, lessonId);
      assertNotPublished(lesson.status, 'its quiz');
      const quiz = await tx.quiz.findUnique({ where: { lessonId }, select: { id: true, questions: { select: { id: true } } } });
      if (!quiz) throw noQuiz();
      await assertNotInUse(tx, quiz.id);
      assertSameSet(quiz.questions.map((q) => q.id), dto.ids);
      await tx.question.updateMany({ where: { quizId: quiz.id }, data: { sortOrder: { increment: PARK_OFFSET } } });
      for (const [i, id] of dto.ids.entries()) await tx.question.update({ where: { id }, data: { sortOrder: i } });
      await this.record(tx, 'QUESTIONS_REORDERED', lessonId, actor, { count: dto.ids.length });
      return tx.quiz.findUniqueOrThrow({ where: { lessonId }, select: QUIZ_SELECT });
    });
    return toQuiz(row);
  }

  /**
   * Locks the lesson row so a publish (which checks the quiz) and a quiz change cannot
   * interleave, and returns its status.
   */
  private async lockLesson(tx: Prisma.TransactionClient, lessonId: string): Promise<{ status: ContentStatus }> {
    await lockParent(tx, 'Lesson', lessonId);
    return tx.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { status: true } });
  }

  private async lessonOfQuestion(tx: Prisma.TransactionClient, questionId: string): Promise<string> {
    const q = await tx.question.findUnique({ where: { id: questionId }, select: { quiz: { select: { lessonId: true } } } });
    if (!q) throw questionNotFound();
    return q.quiz.lessonId;
  }

  private async quizIdOf(tx: Prisma.TransactionClient, lessonId: string): Promise<string> {
    return (await tx.quiz.findUniqueOrThrow({ where: { lessonId }, select: { id: true } })).id;
  }

  private record(tx: Prisma.TransactionClient, action: AuditAction, lessonId: string, actor: Actor, metadata?: Prisma.InputJsonObject): Promise<void> {
    return this.audit.record({ action, entityType: 'Lesson', entityId: lessonId, actorId: actor.id, ip: actor.ip, metadata }, tx);
  }
}
