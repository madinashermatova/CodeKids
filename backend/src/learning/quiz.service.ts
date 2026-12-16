import { HttpStatus, Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { AppException, ErrorDetail } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import type { QuestionType } from '../generated/prisma/enums';
import { GamificationService, RewardSummary } from '../gamification/gamification.service';
import { Clock } from './clock';
import { LearningService } from './learning.service';
import type { LessonState } from './lock-rules';
import { AttemptBlock, attemptGate, attemptOrder, attemptsLeft, gradeAttempt, isSingleAnswer, submitEffect } from './quiz-engine';
import type { QuizAnswerDto } from './quiz.dto';

/** GET /lessons/:id/quiz — where the student stands with the lesson's quiz (no questions). */
export interface QuizStateView {
  readonly lessonState: LessonState;
  readonly questionCount: number;
  readonly passingScore: number;
  readonly attemptsPerSet: number;
  /** Current attempt set (1 = first; +1 after each required rewatch). */
  readonly attemptSet: number;
  readonly attemptsUsed: number;
  readonly attemptsLeft: number;
  readonly canStart: boolean;
  /** Why no new attempt can start; null when one can (or an open one can be resumed). */
  readonly blockedReason: AttemptBlock | null;
  readonly openAttemptId: string | null;
  readonly lastAttempt: AttemptSummary | null;
  readonly passedAttemptId: string | null;
}

export interface AttemptSummary {
  readonly id: string;
  readonly attemptSet: number;
  readonly attemptNumber: number;
  readonly scorePercent: number;
  readonly passed: boolean;
  readonly submittedAt: Date;
}

/** A question as the student sees it. Never carries which options are correct. */
export interface StudentQuestion {
  readonly id: string;
  readonly type: QuestionType;
  /** true = several options may be chosen (multiple-choice). */
  readonly multiple: boolean;
  readonly prompt: string;
  readonly codeSnippet: string | null;
  readonly codeLanguage: string | null;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly points: number;
  readonly options: { readonly id: string; readonly text: string }[];
}

interface AttemptBase {
  readonly id: string;
  readonly lessonId: string;
  readonly attemptSet: number;
  readonly attemptNumber: number;
  readonly attemptsPerSet: number;
  readonly passingScore: number;
  readonly startedAt: Date;
}

/** An OPEN attempt: the questions in the attempt's stored order. */
export interface OpenAttemptView extends AttemptBase {
  readonly status: 'OPEN';
  readonly questions: StudentQuestion[];
}

/** P5-4: a failed attempt shows the score and which questions were wrong; a passed one also the key and explanations. */
export interface ResultQuestion extends Omit<StudentQuestion, 'options'> {
  readonly options: { readonly id: string; readonly text: string; readonly correct?: boolean }[];
  readonly selectedOptionIds: string[];
  readonly answeredCorrectly: boolean;
  readonly pointsAwarded: number;
  /** Only after passing. */
  readonly explanation?: string | null;
}

export interface AttemptResultView extends AttemptBase {
  readonly status: 'SUBMITTED';
  readonly submittedAt: Date;
  readonly pointsEarned: number;
  readonly pointsTotal: number;
  readonly scorePercent: number;
  readonly passed: boolean;
  /** The lesson after this attempt (COMPLETED after a pass, QUIZ_LOCKED after the last failure of a set). */
  readonly lessonState: LessonState;
  readonly attemptsLeft: number;
  readonly questions: ResultQuestion[];
  /** XP, missions and achievements this submission earned (6.3–6.4). Only on the submit response; null when re-read. */
  readonly rewards: RewardSummary | null;
}

export type AttemptView = OpenAttemptView | AttemptResultView;

type Tx = Prisma.TransactionClient;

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
  options: { select: { id: true, text: true, isCorrect: true }, orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.QuestionSelect;
type QuestionRow = Prisma.QuestionGetPayload<{ select: typeof QUESTION_SELECT }>;

const BLOCK_MESSAGES: Record<AttemptBlock, string> = {
  VIDEO_NOT_WATCHED: 'Watch the video first.',
  QUIZ_LOCKED: 'All attempts of this set are used. Watch the video again to unlock new attempts.',
  QUIZ_PASSED: 'You already passed this quiz.',
  QUIZ_EMPTY: 'This quiz has no questions yet.',
};
const blocked = (reason: AttemptBlock) => new AppException(reason, BLOCK_MESSAGES[reason], HttpStatus.CONFLICT);
const attemptNotFound = () => new AppException('NOT_FOUND', 'Attempt not found.', HttpStatus.NOT_FOUND);
/** Only if the quiz was edited under an open attempt; P5-7 (task 5.5) prevents that. */
const quizChanged = () => new AppException('QUIZ_CHANGED', 'This quiz was changed. Reload the lesson.', HttpStatus.CONFLICT);

/**
 * Student quiz attempts (Phase 5, decisions P5-2…P5-8). Rules live in quiz-engine.ts; every
 * write runs in a transaction that first locks the student's LessonProgress row, so parallel
 * starts and double submits are serialised. Lesson access (published, not locked) is checked
 * through LearningService.lesson on every call.
 */
@Injectable()
export class QuizService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly learning: LearningService,
    private readonly clock: Clock,
    private readonly gamification: GamificationService,
  ) {}

  /** Read-only. */
  async state(studentId: string, lessonId: string): Promise<QuizStateView> {
    const lesson = await this.learning.lesson(studentId, lessonId);
    const quiz = await this.quizOf(this.prisma, lessonId);
    const progress = await this.prisma.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId, lessonId } } });
    const attemptSet = progress?.currentAttemptSet ?? 1;
    const [usedInSet, open, last, passed] = await Promise.all([
      this.prisma.quizAttempt.count({ where: { studentId, quizId: quiz.id, attemptSet } }),
      this.prisma.quizAttempt.findFirst({ where: { studentId, quizId: quiz.id, status: 'OPEN' }, select: { id: true } }),
      this.prisma.quizAttempt.findFirst({ where: { studentId, quizId: quiz.id, status: 'SUBMITTED' }, orderBy: { submittedAt: 'desc' } }),
      this.prisma.quizAttempt.findFirst({ where: { studentId, quizId: quiz.id, passed: true }, select: { id: true } }),
    ]);
    const gate = attemptGate({
      status: progress?.status ?? null,
      questionCount: quiz._count.questions,
      hasOpenAttempt: !!open,
      usedInSet,
      attemptsPerSet: quiz.attemptsPerSet,
    });
    const blockedReason: AttemptBlock | null = gate.kind === 'BLOCKED' ? gate.reason : gate.kind === 'LOCK_NOW' ? 'QUIZ_LOCKED' : null;
    return {
      lessonState: lesson.state,
      questionCount: quiz._count.questions,
      passingScore: quiz.passingScore,
      attemptsPerSet: quiz.attemptsPerSet,
      attemptSet,
      attemptsUsed: usedInSet,
      attemptsLeft: attemptsLeft(usedInSet, quiz.attemptsPerSet),
      canStart: gate.kind === 'START',
      blockedReason,
      openAttemptId: open?.id ?? null,
      lastAttempt: last
        ? { id: last.id, attemptSet: last.attemptSet, attemptNumber: last.attemptNumber, scorePercent: last.scorePercent!, passed: last.passed!, submittedAt: last.submittedAt! }
        : null,
      passedAttemptId: passed?.id ?? null,
    };
  }

  /** P5-2: resumes the open attempt, or starts (and counts) the next one of the set. */
  async start(studentId: string, lessonId: string): Promise<{ attempt: OpenAttemptView; resumed: boolean }> {
    await this.learning.lesson(studentId, lessonId);
    type Outcome = { readonly blocked: AttemptBlock } | { readonly attemptId: string; readonly resumed: boolean };
    const outcome = await this.prisma.$transaction(async (tx): Promise<Outcome> => {
      const progress = await this.lockProgress(tx, studentId, lessonId);
      const quiz = await this.quizOf(tx, lessonId);
      const open = await tx.quizAttempt.findFirst({ where: { studentId, quizId: quiz.id, status: 'OPEN' } });
      const usedInSet = progress ? await tx.quizAttempt.count({ where: { studentId, quizId: quiz.id, attemptSet: progress.currentAttemptSet } }) : 0;
      const gate = attemptGate({
        status: progress?.status ?? null,
        questionCount: quiz._count.questions,
        hasOpenAttempt: !!open,
        usedInSet,
        attemptsPerSet: quiz.attemptsPerSet,
      });
      switch (gate.kind) {
        case 'BLOCKED':
          return { blocked: gate.reason };
        case 'LOCK_NOW':
          // The admin lowered attemptsPerSet below what this set already used: lock as if the last attempt failed.
          await this.lockQuiz(tx, studentId, lessonId);
          return { blocked: 'QUIZ_LOCKED' };
        case 'RESUME':
          return { attemptId: open!.id, resumed: true };
        case 'START': {
          const questions = await tx.question.findMany({ where: { quizId: quiz.id }, select: { id: true, type: true, options: { select: { id: true }, orderBy: { sortOrder: 'asc' } } }, orderBy: { sortOrder: 'asc' } });
          const order = attemptOrder(
            questions.map((q) => ({ id: q.id, type: q.type, optionIds: q.options.map((o) => o.id) })),
            quiz.shuffleQuestions,
            (n) => randomInt(n),
          );
          const created = await tx.quizAttempt.create({
            data: {
              studentId,
              lessonId,
              quizId: quiz.id,
              attemptSet: progress!.currentAttemptSet,
              attemptNumber: gate.attemptNumber,
              passingScore: quiz.passingScore,
              attemptsPerSet: quiz.attemptsPerSet,
              questionOrder: order.questionOrder,
              optionOrder: order.optionOrder,
              startedAt: this.clock.now(),
            },
            select: { id: true },
          });
          return { attemptId: created.id, resumed: false };
        }
      }
    });
    if ('blocked' in outcome) throw blocked(outcome.blocked);
    const attempt = await this.view(studentId, outcome.attemptId);
    return { attempt: attempt as OpenAttemptView, resumed: outcome.resumed };
  }

  /** P5-2, P5-3, P5-5, P5-6: grade on the server, store answers, update the lesson — atomically. */
  async submit(studentId: string, attemptId: string, answers: readonly QuizAnswerDto[]): Promise<AttemptResultView> {
    const head = await this.prisma.quizAttempt.findFirst({ where: { id: attemptId, studentId }, select: { lessonId: true } });
    if (!head) throw attemptNotFound();
    await this.learning.lesson(studentId, head.lessonId);

    const problems: ErrorDetail[] = [];
    const submitted = new Map<string, string[]>();
    for (const a of answers) {
      if (submitted.has(a.questionId)) problems.push({ field: `answers.${a.questionId}`, issue: 'is answered more than once' });
      submitted.set(a.questionId, a.optionIds);
    }
    if (problems.length) throw new AppException('VALIDATION_ERROR', 'Some answers are invalid.', HttpStatus.BAD_REQUEST, problems);

    const rewards = await this.prisma.$transaction(async (tx): Promise<RewardSummary> => {
      await this.lockProgress(tx, studentId, head.lessonId);
      const attempt = await tx.quizAttempt.findFirst({ where: { id: attemptId, studentId } });
      if (!attempt) throw attemptNotFound();
      if (attempt.status !== 'OPEN') throw new AppException('ATTEMPT_SUBMITTED', 'This attempt was already submitted.', HttpStatus.CONFLICT);

      const questions = await this.attemptQuestions(tx, attempt.questionOrder, attempt.optionOrder);
      const graded = gradeAttempt(
        questions.map((q) => ({
          id: q.id,
          type: q.type,
          points: q.points,
          optionIds: q.options.map((o) => o.id),
          correctOptionIds: q.options.filter((o) => o.isCorrect).map((o) => o.id),
        })),
        submitted,
        attempt.passingScore,
      );
      if (!graded.ok) throw new AppException('VALIDATION_ERROR', 'Some answers are invalid.', HttpStatus.BAD_REQUEST, graded.problems);
      const r = graded.result;

      await tx.quizAnswer.createMany({ data: r.answers.map((a) => ({ attemptId, ...a })) });
      const now = this.clock.now();
      await tx.quizAttempt.update({
        where: { id: attemptId },
        data: { status: 'SUBMITTED', submittedAt: now, pointsEarned: r.pointsEarned, pointsTotal: r.pointsTotal, scorePercent: r.scorePercent, passed: r.passed },
      });
      const effect = submitEffect(r.passed, attempt.attemptNumber, attempt.attemptsPerSet);
      if (effect === 'LOCK_QUIZ') await this.lockQuiz(tx, studentId, attempt.lessonId);
      if (effect === 'COMPLETE_LESSON') {
        await tx.lessonProgress.update({ where: { studentId_lessonId: { studentId, lessonId: attempt.lessonId } }, data: { status: 'COMPLETED', completedAt: now } });
      }

      // Phase 6: XP, missions and achievements in the same transaction; the profile lock
      // serialises this student's awards (taken after the LessonProgress lock, always).
      const before = await this.gamification.lockStudent(tx, studentId);
      const items =
        effect === 'COMPLETE_LESSON'
          ? await this.gamification.lessonCompletedItems(tx, studentId, { lessonId: attempt.lessonId, firstTry: attempt.attemptSet === 1 && attempt.attemptNumber === 1 })
          : [];
      const events = effect === 'COMPLETE_LESSON' ? (['QUIZ_SUBMITTED', 'LESSON_COMPLETED'] as const) : (['QUIZ_SUBMITTED'] as const);
      return this.gamification.afterEvent(tx, studentId, before, events, items, now);
    });
    const result = (await this.view(studentId, attemptId)) as AttemptResultView;
    return { ...result, rewards };
  }

  /** The student's own attempt (404 for anyone else's); its lesson must still be reachable. */
  async get(studentId: string, attemptId: string): Promise<AttemptView> {
    const head = await this.prisma.quizAttempt.findFirst({ where: { id: attemptId, studentId }, select: { lessonId: true } });
    if (!head) throw attemptNotFound();
    await this.learning.lesson(studentId, head.lessonId);
    return this.view(studentId, attemptId);
  }

  private async view(studentId: string, attemptId: string): Promise<AttemptView> {
    const a = await this.prisma.quizAttempt.findFirst({ where: { id: attemptId, studentId }, include: { answers: true } });
    if (!a) throw attemptNotFound();
    const questions = await this.attemptQuestions(this.prisma, a.questionOrder, a.optionOrder);
    const base: AttemptBase = {
      id: a.id,
      lessonId: a.lessonId,
      attemptSet: a.attemptSet,
      attemptNumber: a.attemptNumber,
      attemptsPerSet: a.attemptsPerSet,
      passingScore: a.passingScore,
      startedAt: a.startedAt,
    };
    if (a.status === 'OPEN') return { ...base, status: 'OPEN', questions: questions.map(studentQuestion) };

    const progress = await this.prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: a.lessonId } } });
    const usedInSet = await this.prisma.quizAttempt.count({ where: { studentId, quizId: a.quizId, attemptSet: progress.currentAttemptSet } });
    const byQuestion = new Map(a.answers.map((x) => [x.questionId, x]));
    const reveal = a.passed === true;
    return {
      ...base,
      status: 'SUBMITTED',
      submittedAt: a.submittedAt!,
      pointsEarned: a.pointsEarned!,
      pointsTotal: a.pointsTotal!,
      scorePercent: a.scorePercent!,
      passed: a.passed!,
      lessonState: progress.status,
      attemptsLeft: progress.status === 'VIDEO_WATCHED' ? attemptsLeft(usedInSet, a.attemptsPerSet) : 0,
      rewards: null,
      questions: questions.map((q) => {
        const answer = byQuestion.get(q.id);
        const shown = studentQuestion(q);
        return {
          ...shown,
          options: reveal ? q.options.map((o) => ({ id: o.id, text: o.text, correct: o.isCorrect })) : shown.options,
          selectedOptionIds: answer?.selectedOptionIds ?? [],
          answeredCorrectly: answer?.isCorrect ?? false,
          pointsAwarded: answer?.pointsAwarded ?? 0,
          ...(reveal ? { explanation: q.explanation } : {}),
        };
      }),
    };
  }

  /**
   * The attempt's questions in its stored order, options in its stored order. If the quiz was
   * edited under the attempt (questions or options no longer match) → 409 QUIZ_CHANGED.
   */
  private async attemptQuestions(db: Tx | PrismaService, questionOrder: string[], optionOrderJson: Prisma.JsonValue): Promise<QuestionRow[]> {
    const optionOrder = optionOrderJson as Record<string, string[]>;
    const rows = await db.question.findMany({ where: { id: { in: questionOrder } }, select: QUESTION_SELECT });
    const byId = new Map(rows.map((q) => [q.id, q]));
    return questionOrder.map((id) => {
      const q = byId.get(id);
      const wanted = optionOrder[id] ?? [];
      if (!q || q.options.length !== wanted.length) throw quizChanged();
      const options = new Map(q.options.map((o) => [o.id, o]));
      const ordered = wanted.map((oid) => options.get(oid));
      if (ordered.some((o) => !o)) throw quizChanged();
      return { ...q, options: ordered as QuestionRow['options'] };
    });
  }

  private async quizOf(db: Tx | PrismaService, lessonId: string) {
    const quiz = await db.quiz.findUnique({
      where: { lessonId },
      select: { id: true, passingScore: true, attemptsPerSet: true, shuffleQuestions: true, _count: { select: { questions: true } } },
    });
    if (!quiz) throw new AppException('NOT_FOUND', 'This lesson has no quiz.', HttpStatus.NOT_FOUND);
    return quiz;
  }

  /** P5-8: every quiz write for a student and lesson holds this row lock. null = no progress row (video never started). */
  private async lockProgress(tx: Tx, studentId: string, lessonId: string) {
    const rows = await tx.$queryRaw<{ status: string }[]>`SELECT "status" FROM "LessonProgress" WHERE "studentId" = ${studentId}::uuid AND "lessonId" = ${lessonId}::uuid FOR UPDATE`;
    if (rows.length === 0) return null;
    return tx.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId } } });
  }

  /** P5-5: lock the quiz and move to the next set, which is also the next watch cycle. */
  private async lockQuiz(tx: Tx, studentId: string, lessonId: string) {
    await tx.lessonProgress.update({
      where: { studentId_lessonId: { studentId, lessonId } },
      data: { status: 'QUIZ_LOCKED', currentAttemptSet: { increment: 1 } },
    });
  }
}

function studentQuestion(q: QuestionRow): StudentQuestion {
  return {
    id: q.id,
    type: q.type,
    multiple: !isSingleAnswer(q.type),
    prompt: q.prompt,
    codeSnippet: q.codeSnippet,
    codeLanguage: q.codeLanguage,
    imageUrl: q.imageUrl,
    imageAlt: q.imageAlt,
    points: q.points,
    options: q.options.map((o) => ({ id: o.id, text: o.text })),
  };
}
