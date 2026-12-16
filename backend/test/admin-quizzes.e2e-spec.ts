import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const API = '/api/v1/admin';

const SINGLE = {
  type: 'SINGLE_CHOICE',
  prompt: '  Which tag makes the   biggest heading? ',
  options: [
    { text: '<h1>', isCorrect: true },
    { text: '<h6>', isCorrect: false },
  ],
};
const CODE = {
  type: 'OUTPUT_PREDICTION',
  prompt: 'What does this print?',
  codeSnippet: 'for (let i = 0; i < 2; i++) {\r\n  console.log(i);\r\n}\r\n\r\n',
  codeLanguage: 'javascript',
  explanation: 'The loop runs for i = 0 and i = 1.',
  points: 2,
  options: [
    { text: '0 1', isCorrect: true },
    { text: '1 2', isCorrect: false },
    { text: '0 1 2', isCorrect: false },
  ],
};

describe('Admin — quizzes (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  let lessonId: string;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const auth = (r: request.Test, token = admin) => r.set('Authorization', `Bearer ${token}`);
  const get = (url: string) => auth(http().get(API + url));
  const put = (url: string, body: object) => auth(http().put(API + url)).send(body);
  const post = (url: string, body: object = {}) => auth(http().post(API + url)).send(body);
  const del = (url: string) => auth(http().delete(API + url));
  const quizUrl = () => `/lessons/${lessonId}/quiz`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ThrottlerStorage).useValue(rateLimits).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await hasher.hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'Karimova', publicDisplayName: 'Aziza K.' } },
      },
    });
    admin = (await http().post('/api/v1/auth/login').send(ADMIN).expect(200)).body.data.accessToken;
    const course = (await post('/courses', { slug: 'web-basics', title: 'Web basics' }).expect(201)).body.data;
    const mod = (await post(`/courses/${course.id}/modules`, { title: 'HTML' }).expect(201)).body.data;
    lessonId = (await post(`/modules/${mod.id}/lessons`, { title: 'Tags' }).expect(201)).body.data.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('is for the super admin only', async () => {
    const student = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
    await auth(http().get(API + quizUrl()), student).expect(403);
    await auth(http().post(`${API}${quizUrl()}/questions`), student).send(SINGLE).expect(403);
    await http().get(API + quizUrl()).expect(401);
  });

  it('reports a lesson without a quiz and an unknown lesson differently', async () => {
    const none = await get(quizUrl()).expect(404);
    expect(none.body.error.message).toBe('This lesson has no quiz yet.');
    const unknown = await get('/lessons/019b0000-0000-7000-8000-000000000000/quiz').expect(404);
    expect(unknown.body.error.message).toBe('Lesson not found.');
    await get('/lessons/nope/quiz').expect(400);
  });

  it('creates the quiz with the spec defaults and changes its settings', async () => {
    const created = (await put(quizUrl(), {}).expect(200)).body.data;
    expect(created).toMatchObject({ lessonId, lessonStatus: 'DRAFT', passingScore: 80, attemptsPerSet: 3, shuffleQuestions: false, totalPoints: 0, questions: [] });
    const changed = (await put(quizUrl(), { passingScore: 70, shuffleQuestions: true }).expect(200)).body.data;
    expect(changed).toMatchObject({ passingScore: 70, attemptsPerSet: 3, shuffleQuestions: true });

    const bad = await put(quizUrl(), { passingScore: 0, attemptsPerSet: 11, extra: 1 }).expect(400);
    expect(bad.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual(['attemptsPerSet', 'extra', 'passingScore']);

    const audit = await prisma.auditLog.findMany({ where: { entityId: lessonId, action: { startsWith: 'QUIZ_' } }, orderBy: { createdAt: 'asc' } });
    expect(audit.map((a) => a.action)).toEqual(['QUIZ_CREATED', 'QUIZ_UPDATED']);
    expect(audit[1].metadata).toEqual({ fields: ['passingScore', 'shuffleQuestions'] });
  });

  it('adds questions (creating the quiz), keeps code formatting and returns answers to the admin', async () => {
    await post(`${quizUrl()}/questions`, SINGLE).expect(201);
    const quiz = (await post(`${quizUrl()}/questions`, CODE).expect(201)).body.data;
    expect(quiz.passingScore).toBe(80);
    expect(quiz.totalPoints).toBe(3);
    expect(quiz.questions.map((q: { sortOrder: number }) => q.sortOrder)).toEqual([0, 1]);
    const [single, code] = quiz.questions;
    expect(single).toMatchObject({ type: 'SINGLE_CHOICE', prompt: 'Which tag makes the   biggest heading?', points: 1, codeSnippet: null, imageUrl: null });
    expect(single.options).toEqual([
      { id: expect.any(String), text: '<h1>', isCorrect: true },
      { id: expect.any(String), text: '<h6>', isCorrect: false },
    ]);
    expect(code.codeSnippet).toBe('for (let i = 0; i < 2; i++) {\n  console.log(i);\n}');
    expect(code).toMatchObject({ codeLanguage: 'javascript', points: 2, explanation: 'The loop runs for i = 0 and i = 1.' });

    const lesson = (await get(`/lessons/${lessonId}`).expect(200)).body.data;
    expect(lesson.quiz).toEqual({ passingScore: 80, attemptsPerSet: 3, questionCount: 2 });
    const actions = (await prisma.auditLog.findMany({ where: { entityId: lessonId }, orderBy: { createdAt: 'asc' } })).map((a) => a.action);
    expect(actions).toEqual(['CONTENT_CREATED', 'QUIZ_CREATED', 'QUESTION_CREATED', 'QUESTION_CREATED']);
  });

  it('checks the rules of each question type', async () => {
    const tf = await post(`${quizUrl()}/questions`, {
      type: 'TRUE_FALSE',
      prompt: 'HTML is a programming language.',
      options: [
        { text: 'True', isCorrect: true },
        { text: 'False', isCorrect: true },
        { text: 'Maybe', isCorrect: false },
      ],
    }).expect(400);
    expect(tf.body.error.details).toEqual([
      { field: 'options', issue: 'a true/false question has exactly two options' },
      { field: 'options', issue: 'mark exactly one option as correct' },
    ]);

    const code = await post(`${quizUrl()}/questions`, { ...CODE, codeSnippet: '   ' }).expect(400);
    expect(code.body.error.details).toEqual([
      { field: 'codeSnippet', issue: 'this question type needs the code to read' },
      { field: 'codeLanguage', issue: 'only makes sense with a code snippet' },
    ]);

    const image = await post(`${quizUrl()}/questions`, { ...SINGLE, imageUrl: 'http://cdn.example.org/a.png' }).expect(400);
    expect(image.body.error.details).toEqual([{ field: 'imageUrl', issue: 'must be an https:// address' }]);
    const alt = await post(`${quizUrl()}/questions`, { ...SINGLE, imageUrl: 'https://cdn.example.org/a.png' }).expect(400);
    expect(alt.body.error.details).toEqual([{ field: 'imageAlt', issue: 'describe the image for students who cannot see it' }]);

    const shape = await post(`${quizUrl()}/questions`, { type: 'ESSAY', prompt: '', points: 11, options: [{ text: ' ', isCorrect: 'yes' }] }).expect(400);
    const fields = shape.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['type', 'prompt', 'points', 'options', 'options.0.text', 'options.0.isCorrect']));

    expect(await prisma.question.count()).toBe(0);
    expect(await prisma.quiz.count()).toBe(0); // nothing half-created
  });

  it('accepts an image question with alt text and a multiple-choice question with several answers', async () => {
    const quiz = (
      await post(`${quizUrl()}/questions`, {
        type: 'MULTIPLE_CHOICE',
        prompt: 'Which of these are shown in the picture?',
        imageUrl: 'https://cdn.example.org/page.png',
        imageAlt: 'A web page with a heading and a list',
        options: [
          { text: 'Heading', isCorrect: true },
          { text: 'List', isCorrect: true },
          { text: 'Table', isCorrect: false },
        ],
      }).expect(201)
    ).body.data;
    expect(quiz.questions[0]).toMatchObject({ imageUrl: 'https://cdn.example.org/page.png', imageAlt: 'A web page with a heading and a list' });
    expect(quiz.questions[0].options.filter((o: { isCorrect: boolean }) => o.isCorrect)).toHaveLength(2);
  });

  it('replaces a question with its options and deletes one', async () => {
    const first = (await post(`${quizUrl()}/questions`, SINGLE).expect(201)).body.data.questions[0];
    await post(`${quizUrl()}/questions`, CODE).expect(201);

    const replaced = (await put(`/questions/${first.id}`, { ...SINGLE, prompt: 'Biggest heading?', options: [{ text: 'h1', isCorrect: false }, { text: 'h2', isCorrect: false }, { text: 'h1 and h2', isCorrect: true }] }).expect(200)).body.data;
    expect(replaced.questions[0]).toMatchObject({ id: first.id, prompt: 'Biggest heading?', sortOrder: 0 });
    expect(replaced.questions[0].options.map((o: { text: string }) => o.text)).toEqual(['h1', 'h2', 'h1 and h2']);
    expect(await prisma.answerOption.count({ where: { questionId: first.id } })).toBe(3);

    const after = (await del(`/questions/${first.id}`).expect(200)).body.data;
    expect(after.questions).toHaveLength(1);
    await del(`/questions/${first.id}`).expect(404);
    await put('/questions/019b0000-0000-7000-8000-000000000000', SINGLE).expect(404);
  });

  it('reorders questions with the full list only', async () => {
    await post(`${quizUrl()}/questions`, SINGLE).expect(201);
    const quiz = (await post(`${quizUrl()}/questions`, CODE).expect(201)).body.data;
    const [a, b] = quiz.questions.map((q: { id: string }) => q.id);
    const moved = (await put(`${quizUrl()}/questions/order`, { ids: [b, a] }).expect(200)).body.data;
    expect(moved.questions.map((q: { id: string }) => q.id)).toEqual([b, a]);
    expect((await put(`${quizUrl()}/questions/order`, { ids: [b] }).expect(409)).body.error.code).toBe('ORDER_MISMATCH');
  });

  it('lets the lesson be published once it has a video and a question, then locks the quiz', async () => {
    await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: 'dQw4w9WgXcQ', durationSeconds: 120 }).expect(200);
    await put(quizUrl(), {}).expect(200);
    const empty = await post(`/lessons/${lessonId}/publish`).expect(409);
    expect(empty.body.error.details).toEqual([{ field: 'quiz', issue: 'the quiz needs at least one question' }]);

    const quiz = (await post(`${quizUrl()}/questions`, SINGLE).expect(201)).body.data;
    await post(`/lessons/${lessonId}/publish`).expect(200);
    expect((await get(quizUrl()).expect(200)).body.data.lessonStatus).toBe('PUBLISHED');

    const qid = quiz.questions[0].id;
    for (const res of [
      await put(quizUrl(), { passingScore: 50 }),
      await post(`${quizUrl()}/questions`, CODE),
      await put(`/questions/${qid}`, SINGLE),
      await del(`/questions/${qid}`),
      await put(`${quizUrl()}/questions/order`, { ids: [qid] }),
      await del(quizUrl()),
    ]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('LESSON_PUBLISHED');
    }
    await put(quizUrl(), { passingScore: 80 }).expect(200); // nothing changes, nothing locked

    await post(`/lessons/${lessonId}/archive`).expect(200);
    await put(quizUrl(), { passingScore: 50 }).expect(200);
  });

  it('deletes the quiz with its questions', async () => {
    await post(`${quizUrl()}/questions`, CODE).expect(201);
    await del(quizUrl()).expect(204);
    expect(await prisma.answerOption.count()).toBe(0);
    await get(quizUrl()).expect(404);
    await del(quizUrl()).expect(404);
  });

  it('caps a quiz at 50 questions', async () => {
    const quiz = await prisma.quiz.create({ data: { lessonId } });
    await prisma.question.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({ quizId: quiz.id, type: 'LOGIC' as const, prompt: `Q${i}`, sortOrder: i })),
    });
    expect((await post(`${quizUrl()}/questions`, SINGLE).expect(409)).body.error.code).toBe('QUIZ_FULL');
  });

  it('freezes the questions once a student has an attempt (QUIZ_IN_USE, P5-7); settings stay editable', async () => {
    const quiz = (await post(`${quizUrl()}/questions`, SINGLE).expect(201)).body.data;
    expect(quiz.attemptCount).toBe(0);
    const qid = quiz.questions[0].id;
    // The lesson was published, a student attempted the quiz, then the lesson was archived for editing.
    const student = await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } });
    const row = await prisma.quiz.findUniqueOrThrow({ where: { lessonId } });
    await prisma.lessonProgress.create({ data: { studentId: student.id, lessonId, status: 'VIDEO_WATCHED', videoWatchedAt: new Date() } });
    await prisma.quizAttempt.create({
      data: { studentId: student.id, lessonId, quizId: row.id, attemptSet: 1, attemptNumber: 1, passingScore: 80, attemptsPerSet: 3, questionOrder: [qid], optionOrder: {} },
    });

    expect((await get(quizUrl()).expect(200)).body.data.attemptCount).toBe(1);
    for (const res of [
      await post(`${quizUrl()}/questions`, CODE),
      await put(`/questions/${qid}`, SINGLE),
      await del(`/questions/${qid}`),
      await put(`${quizUrl()}/questions/order`, { ids: [qid] }),
      await del(quizUrl()),
    ]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('QUIZ_IN_USE');
    }
    expect(await prisma.question.count()).toBe(1);
    expect((await put(quizUrl(), { passingScore: 70, attemptsPerSet: 5 }).expect(200)).body.data).toMatchObject({ passingScore: 70, attemptsPerSet: 5, attemptCount: 1 });
  });
});
