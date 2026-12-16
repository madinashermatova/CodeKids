import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, inRollback, resetTestDatabase } from './support/test-db';

// Phase 3 content schema: the database is the last line of defence behind the services.
// Every case runs in a rolled-back transaction against the _test database.
type Tx = Prisma.TransactionClient;

async function tree(tx: Tx, slug = 'js-basics') {
  const course = await tx.course.create({ data: { slug, title: 'JavaScript Basics' } });
  const module = await tx.module.create({ data: { courseId: course.id, title: 'Loops', sortOrder: 0 } });
  const lesson = await tx.lesson.create({ data: { moduleId: module.id, title: 'for loops', sortOrder: 0 } });
  const quiz = await tx.quiz.create({ data: { lessonId: lesson.id } });
  const question = await tx.question.create({
    data: { quizId: quiz.id, type: 'SINGLE_CHOICE', prompt: 'How many times?', sortOrder: 0 },
  });
  return { course, module, lesson, quiz, question };
}

describe('content schema constraints (test DB)', () => {
  let prisma: PrismaClient;
  /** Expects `fn` to be rejected by the database, matching `pattern` (constraint name). */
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

  it('creates a full course tree with the documented defaults', async () => {
    await inRollback(prisma, async (tx) => {
      const { course, lesson, quiz } = await tree(tx);
      const video = await tx.video.create({
        data: { lessonId: lesson.id, provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 300 },
      });
      expect(course.status).toBe('DRAFT');
      expect(lesson).toMatchObject({ objectives: [], estimatedMinutes: 10, xpReward: 50 });
      expect(quiz).toMatchObject({ passingScore: 80, attemptsPerSet: 3, shuffleQuestions: false });
      expect(video.segmentSeconds).toBe(10);
      expect(video.requiredCoverage.toString()).toBe('0.9');
    });
  });

  it('course slugs are unique (case-insensitive) and well-formed', async () => {
    await rejects(async (tx) => {
      await tx.course.create({ data: { slug: 'html', title: 'HTML' } });
      await tx.course.create({ data: { slug: 'HTML', title: 'HTML again' } });
    }, /slug/);
    for (const slug of ['Has Space', '-lead', 'trail-', 'double--hyphen', 'x', 'ünicode']) {
      await rejects((tx) => tx.course.create({ data: { slug, title: 'T' } }), /Course_slug_format/);
    }
  });

  it('rejects blank titles and a published course without a publish date', async () => {
    await rejects((tx) => tx.course.create({ data: { slug: 'css', title: '   ' } }), /Course_title_not_blank/);
    await rejects(
      (tx) => tx.course.create({ data: { slug: 'css', title: 'CSS', status: 'PUBLISHED' } }),
      /Course_published_has_date/,
    );
    await inRollback(prisma, async (tx) => {
      await tx.course.create({ data: { slug: 'css', title: 'CSS', status: 'PUBLISHED', publishedAt: new Date() } });
    });
  });

  it('cover images must be https', async () => {
    await rejects(
      (tx) => tx.course.create({ data: { slug: 'css', title: 'CSS', coverImageUrl: 'http://x.example/a.png' } }),
      /Course_coverImageUrl_https/,
    );
    await rejects(
      (tx) => tx.course.create({ data: { slug: 'css', title: 'CSS', coverImageUrl: 'javascript:alert(1)' } }),
      /Course_coverImageUrl_https/,
    );
  });

  it('a course cannot require itself, and a required course cannot be deleted', async () => {
    await rejects(async (tx) => {
      const c = await tx.course.create({ data: { slug: 'html', title: 'HTML' } });
      await tx.coursePrerequisite.create({ data: { courseId: c.id, prerequisiteId: c.id } });
    }, /CoursePrerequisite_not_self/);
    await rejects(async (tx) => {
      const html = await tx.course.create({ data: { slug: 'html', title: 'HTML' } });
      const css = await tx.course.create({ data: { slug: 'css', title: 'CSS' } });
      await tx.coursePrerequisite.create({ data: { courseId: css.id, prerequisiteId: html.id } });
      await tx.course.delete({ where: { id: html.id } });
    }, /CoursePrerequisite_prerequisiteId_fkey|Foreign key/i);
  });

  it('deleting a draft course removes its whole content tree', async () => {
    await inRollback(prisma, async (tx) => {
      const { course, question } = await tree(tx);
      await tx.answerOption.create({ data: { questionId: question.id, text: '3', isCorrect: true, sortOrder: 0 } });
      await tx.course.delete({ where: { id: course.id } });
      expect(await tx.module.count()).toBe(0);
      expect(await tx.lesson.count()).toBe(0);
      expect(await tx.quiz.count()).toBe(0);
      expect(await tx.answerOption.count()).toBe(0);
    });
  });

  it('positions are unique per parent; a reorder swaps them in one transaction', async () => {
    await rejects(async (tx) => {
      const { course } = await tree(tx);
      await tx.module.create({ data: { courseId: course.id, title: 'Dup', sortOrder: 0 } });
    }, /sortOrder/);
    await inRollback(prisma, async (tx) => {
      const { course, module: first } = await tree(tx);
      const second = await tx.module.create({ data: { courseId: course.id, title: 'Functions', sortOrder: 1 } });
      // The pattern the reorder service uses: park the rows above the range, then set final positions.
      await tx.module.updateMany({ where: { courseId: course.id }, data: { sortOrder: { increment: 1_000_000 } } });
      await tx.module.update({ where: { id: second.id }, data: { sortOrder: 0 } });
      await tx.module.update({ where: { id: first.id }, data: { sortOrder: 1 } });
      const order = await tx.module.findMany({ where: { courseId: course.id }, orderBy: { sortOrder: 'asc' } });
      expect(order.map((m) => m.title)).toEqual(['Functions', 'Loops']);
    });
  });

  it('a lesson has at most one video and one quiz', async () => {
    await rejects(async (tx) => {
      const { lesson } = await tree(tx);
      await tx.quiz.create({ data: { lessonId: lesson.id } });
    }, /lessonId/);
  });

  it('lesson limits: minutes, XP and up to 10 objectives', async () => {
    const lesson = (data: Partial<Prisma.LessonUncheckedCreateInput>) => async (tx: Tx) => {
      const { module } = await tree(tx);
      await tx.lesson.create({ data: { moduleId: module.id, title: 'L', sortOrder: 1, ...data } });
    };
    await rejects(lesson({ estimatedMinutes: 0 }), /Lesson_estimatedMinutes_range/);
    await rejects(lesson({ xpReward: -1 }), /Lesson_xpReward_range/);
    await rejects(lesson({ objectives: Array.from({ length: 11 }, (_, i) => `Goal ${i}`) }), /Lesson_objectives_max/);
  });

  it('video reference must match its provider; limits on duration and coverage', async () => {
    const video = (data: Partial<Prisma.VideoUncheckedCreateInput>) => async (tx: Tx) => {
      const { lesson } = await tree(tx);
      await tx.video.create({
        data: { lessonId: lesson.id, provider: 'MP4_URL', providerRef: 'https://cdn.example/v.mp4', durationSeconds: 60, ...data },
      });
    };
    await inRollback(prisma, video({}));
    await rejects(video({ providerRef: 'http://cdn.example/v.mp4' }), /Video_providerRef_format/);
    await rejects(video({ provider: 'YOUTUBE', providerRef: 'https://youtube.com/watch?v=dQw4w9WgXcQ' }), /Video_providerRef_format/);
    await rejects(video({ provider: 'YOUTUBE', providerRef: 'short' }), /Video_providerRef_format/);
    await rejects(video({ durationSeconds: 0 }), /Video_duration_range/);
    await rejects(video({ segmentSeconds: 2 }), /Video_segmentSeconds_range/);
    await rejects(video({ requiredCoverage: 0.3 }), /Video_requiredCoverage_range/);
    await rejects(video({ requiredCoverage: 1.5 }), /Video_requiredCoverage_range|numeric field overflow/);
  });

  it('quiz rules stay within sane limits', async () => {
    const quiz = (data: Partial<Prisma.QuizUncheckedCreateInput>) => async (tx: Tx) => {
      const { module } = await tree(tx);
      const lesson = await tx.lesson.create({ data: { moduleId: module.id, title: 'L2', sortOrder: 1 } });
      await tx.quiz.create({ data: { lessonId: lesson.id, ...data } });
    };
    await rejects(quiz({ passingScore: 0 }), /Quiz_passingScore_range/);
    await rejects(quiz({ passingScore: 101 }), /Quiz_passingScore_range/);
    await rejects(quiz({ attemptsPerSet: 0 }), /Quiz_attemptsPerSet_range/);
  });

  it('questions: images need https and alt text; code language needs code', async () => {
    const question = (data: Partial<Prisma.QuestionUncheckedCreateInput>) => async (tx: Tx) => {
      const { quiz } = await tree(tx);
      await tx.question.create({ data: { quizId: quiz.id, type: 'CODE_READING', prompt: 'Q', sortOrder: 1, ...data } });
    };
    await inRollback(prisma, question({ imageUrl: 'https://img.example/a.png', imageAlt: 'A loop diagram' }));
    await inRollback(prisma, question({ codeSnippet: 'for (;;) {}', codeLanguage: 'javascript' }));
    await rejects(question({ imageUrl: 'https://img.example/a.png' }), /Question_image_https_with_alt/);
    await rejects(question({ imageUrl: 'http://img.example/a.png', imageAlt: 'x' }), /Question_image_https_with_alt/);
    await rejects(question({ codeLanguage: 'javascript' }), /Question_codeLanguage_known/);
    await rejects(question({ codeSnippet: 'x', codeLanguage: 'python' }), /Question_codeLanguage_known/);
    await rejects(question({ prompt: ' ' }), /Question_prompt_not_blank/);
    await rejects(question({ points: 0 }), /Question_points_range/);
  });

  it('answer options need text and a unique position', async () => {
    await rejects(async (tx) => {
      const { question } = await tree(tx);
      await tx.answerOption.create({ data: { questionId: question.id, text: '  ', isCorrect: false, sortOrder: 0 } });
    }, /AnswerOption_text_not_blank/);
    await rejects(async (tx) => {
      const { question } = await tree(tx);
      await tx.answerOption.create({ data: { questionId: question.id, text: 'a', isCorrect: false, sortOrder: 0 } });
      await tx.answerOption.create({ data: { questionId: question.id, text: 'b', isCorrect: true, sortOrder: 0 } });
    }, /sortOrder/);
  });

  it('left no rows behind', async () => {
    expect(await prisma.course.count()).toBe(0);
  });
});
