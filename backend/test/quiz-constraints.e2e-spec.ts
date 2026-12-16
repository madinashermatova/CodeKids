import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, inRollback, resetTestDatabase } from './support/test-db';

// Phase 5 quiz attempt schema (migration 20261215200000_quiz_attempts): the database is the
// last line of defence behind the quiz service. Every case runs in a rolled-back transaction.
type Tx = Prisma.TransactionClient;

async function setup(tx: Tx) {
  const student = await tx.user.create({
    data: { username: 'quiz.kid', passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo', role: 'STUDENT' },
  });
  const course = await tx.course.create({ data: { slug: 'quiz-course', title: 'Course' } });
  const module = await tx.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0 } });
  const lesson = await tx.lesson.create({ data: { moduleId: module.id, title: 'L', sortOrder: 0 } });
  const quiz = await tx.quiz.create({ data: { lessonId: lesson.id } });
  const question = await tx.question.create({
    data: {
      quizId: quiz.id,
      type: 'TRUE_FALSE',
      prompt: 'Is it?',
      sortOrder: 0,
      options: { create: [{ text: 'True', isCorrect: true, sortOrder: 0 }, { text: 'False', isCorrect: false, sortOrder: 1 }] },
    },
    include: { options: true },
  });
  await tx.lessonProgress.create({ data: { studentId: student.id, lessonId: lesson.id, status: 'VIDEO_WATCHED', videoWatchedAt: new Date() } });
  const attempt = (extra: Partial<Prisma.QuizAttemptUncheckedCreateInput> = {}) =>
    tx.quizAttempt.create({
      data: {
        studentId: student.id,
        lessonId: lesson.id,
        quizId: quiz.id,
        attemptSet: 1,
        attemptNumber: 1,
        passingScore: 80,
        attemptsPerSet: 3,
        questionOrder: [question.id],
        optionOrder: { [question.id]: question.options.map((o) => o.id) },
        ...extra,
      },
    });
  const submitted = { status: 'SUBMITTED' as const, submittedAt: new Date(Date.now() + 1000), pointsTotal: 5, pointsEarned: 4, scorePercent: 80, passed: true };
  return { student, lesson, quiz, question, attempt, submitted };
}

describe('quiz attempt schema constraints (test DB)', () => {
  let prisma: PrismaClient;
  const rejects = (fn: (tx: Tx) => Promise<unknown>, pattern: RegExp) =>
    expect(inRollback(prisma, async (tx) => void (await fn(tx)))).rejects.toThrow(pattern);

  beforeAll(async () => {
    prisma = createTestPrisma();
    // Start from an empty test DB: other suites leave their last fixtures behind, and fixed
    // slugs/usernames here would collide with them.
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('stores an open attempt, then a submitted one with an answer', async () => {
    await inRollback(prisma, async (tx) => {
      const { attempt, submitted, question } = await setup(tx);
      const a = await attempt();
      expect(a).toMatchObject({ status: 'OPEN', passed: null, submittedAt: null });
      const done = await tx.quizAttempt.update({ where: { id: a.id }, data: submitted });
      expect(done.passed).toBe(true);
      const ans = await tx.quizAnswer.create({
        data: { attemptId: a.id, questionId: question.id, selectedOptionIds: [question.options[0].id], isCorrect: true, pointsAwarded: 1 },
      });
      expect(ans.isCorrect).toBe(true);
    });
  });

  it('an attempt needs the student’s progress row for that lesson', async () => {
    await rejects(async (tx) => {
      const { attempt, student } = await setup(tx);
      await tx.lessonProgress.delete({ where: { studentId_lessonId: { studentId: student.id, lessonId: (await tx.lesson.findFirstOrThrow()).id } } });
      await attempt();
    }, /foreign key|QuizAttempt_studentId_lessonId_fkey/i);
  });

  it('one attempt number per set, at most one OPEN attempt, never beyond the set size', async () => {
    await rejects(async (tx) => {
      const { attempt, submitted } = await setup(tx);
      await attempt(submitted);
      await attempt(submitted);
    }, /Unique|attemptNumber/);
    await rejects(async (tx) => {
      const { attempt } = await setup(tx);
      await attempt();
      await attempt({ attemptNumber: 2 });
    }, /QuizAttempt_one_open_per_student_quiz/);
    await rejects(async (tx) => (await setup(tx)).attempt({ attemptNumber: 4 }), /QuizAttempt_number_in_set/);
    await rejects(async (tx) => (await setup(tx)).attempt({ attemptSet: 0 }), /QuizAttempt_set_positive/);
    await rejects(async (tx) => (await setup(tx)).attempt({ attemptsPerSet: 11, attemptNumber: 1 }), /QuizAttempt_settings_range/);
    await rejects(async (tx) => (await setup(tx)).attempt({ questionOrder: [] }), /QuizAttempt_questions_present/);
  });

  it('results exist only on submitted attempts, and a failed score cannot be stored as passed', async () => {
    await rejects(async (tx) => (await setup(tx)).attempt({ passed: true }), /QuizAttempt_results_consistent/);
    await rejects(async (tx) => {
      const s = await setup(tx);
      await s.attempt({ ...s.submitted, submittedAt: null });
    }, /QuizAttempt_results_consistent/);
    await rejects(async (tx) => {
      const s = await setup(tx);
      await s.attempt({ ...s.submitted, pointsEarned: 6 });
    }, /QuizAttempt_results_consistent/);
    // 3 of 5 = 60 % < 80 %: "passed" is refused.
    await rejects(async (tx) => {
      const s = await setup(tx);
      await s.attempt({ ...s.submitted, pointsEarned: 3, scorePercent: 60, passed: true });
    }, /QuizAttempt_passed_matches_score/);
    // 4 of 5 = 80 %: "failed" is refused too.
    await rejects(async (tx) => {
      const s = await setup(tx);
      await s.attempt({ ...s.submitted, passed: false });
    }, /QuizAttempt_passed_matches_score/);
    await rejects(async (tx) => {
      const s = await setup(tx);
      await s.attempt({ ...s.submitted, startedAt: new Date(), submittedAt: new Date(Date.now() - 60_000) });
    }, /QuizAttempt_submitted_after_start/);
  });

  it('answers need a selection; points only for correct answers; questions in use cannot be deleted', async () => {
    const answer = async (tx: Tx, extra: Partial<Prisma.QuizAnswerUncheckedCreateInput>) => {
      const s = await setup(tx);
      const a = await s.attempt();
      await tx.quizAnswer.create({ data: { attemptId: a.id, questionId: s.question.id, selectedOptionIds: [s.question.options[0].id], isCorrect: true, pointsAwarded: 1, ...extra } });
      return s;
    };
    await rejects((tx) => answer(tx, { selectedOptionIds: [] }), /QuizAnswer_selection_present/);
    await rejects((tx) => answer(tx, { isCorrect: false, pointsAwarded: 1 }), /QuizAnswer_points_only_if_correct/);
    await rejects((tx) => answer(tx, { pointsAwarded: 11 }), /QuizAnswer_points_range/);
    await rejects(async (tx) => {
      const s = await answer(tx, {});
      await tx.question.delete({ where: { id: s.question.id } });
    }, /foreign key|QuizAnswer_questionId_fkey/i);
    await rejects(async (tx) => {
      const s = await setup(tx);
      await s.attempt();
      await tx.quiz.delete({ where: { id: s.quiz.id } });
    }, /foreign key|QuizAttempt_quizId_fkey/i);
  });
});
