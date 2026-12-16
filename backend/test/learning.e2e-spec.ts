import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import type { ContentStatus } from '../src/generated/prisma/enums';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/** Phase 4 task 4.2: student catalogue, course outline and lesson; P4-1, P4-3, P4-4 rules. */
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const OTHER = { username: 'bek.t', password: 'green-lake-77' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const SECRET = /isCorrect|providerRef|passwordHash|"prompt"/;

describe('Student learning API (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  const get = (path: string, t = token) => http().get('/api/v1' + path).set('Authorization', `Bearer ${t}`);
  const login = async (who: typeof STUDENT) => (await http().post('/api/v1/auth/login').send(who).expect(200)).body.data.accessToken as string;

  /** A published course: modules of lessons, each lesson with a YouTube video and a 1-question quiz. */
  async function course(slug: string, modules: { title: string; status?: ContentStatus; lessons: { title: string; status?: ContentStatus }[] }[], status: ContentStatus = 'PUBLISHED') {
    const c = await prisma.course.create({ data: { slug, title: slug.toUpperCase(), status, publishedAt: status === 'PUBLISHED' ? new Date() : null } });
    const lessons: string[] = [];
    for (const [mi, m] of modules.entries()) {
      const mod = await prisma.module.create({ data: { courseId: c.id, title: m.title, sortOrder: mi, status: m.status ?? 'PUBLISHED' } });
      for (const [li, l] of m.lessons.entries()) {
        const lesson = await prisma.lesson.create({
          data: {
            moduleId: mod.id,
            title: l.title,
            sortOrder: li,
            status: l.status ?? 'PUBLISHED',
            estimatedMinutes: 5,
            objectives: ['Know it'],
            video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 120 } },
            quiz: {
              create: {
                questions: {
                  create: {
                    type: 'TRUE_FALSE',
                    prompt: 'Is it?',
                    sortOrder: 0,
                    options: { create: [{ text: 'True', isCorrect: true, sortOrder: 0 }, { text: 'False', isCorrect: false, sortOrder: 1 }] },
                  },
                },
              },
            },
          },
        });
        lessons.push(lesson.id);
      }
    }
    return { id: c.id, lessons };
  }
  const complete = (lessonId: string, who = studentId) =>
    prisma.lessonProgress.create({ data: { studentId: who, lessonId, status: 'COMPLETED', videoWatchedAt: new Date(), completedAt: new Date() } });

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
    for (const [who, name] of [[STUDENT, 'Aziza K.'], [OTHER, 'Bek T.']] as const) {
      await prisma.user.create({
        data: {
          username: who.username,
          passwordHash: await hasher.hash(who.password),
          role: 'STUDENT',
          studentProfile: { create: { firstName: name, lastName: 'X', publicDisplayName: name } },
        },
      });
    }
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    studentId = (await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } })).id;
    token = await login(STUDENT);
  });

  afterAll(async () => {
    await app.close();
  });

  it('the catalogue lists only published courses, with counts and no secrets', async () => {
    await course('html', [
      { title: 'Tags', lessons: [{ title: 'p' }, { title: 'draft', status: 'DRAFT' }] },
      { title: 'Draft module', status: 'DRAFT', lessons: [{ title: 'hidden' }] },
      { title: 'Empty', lessons: [] },
    ]);
    await course('draft-course', [{ title: 'M', lessons: [{ title: 'x' }] }], 'DRAFT');
    await course('old-course', [{ title: 'M', lessons: [{ title: 'x' }] }], 'ARCHIVED');
    const res = await get('/courses').expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      slug: 'html',
      moduleCount: 1,
      lessonCount: 1,
      estimatedMinutes: 5,
      completedLessons: 0,
      started: false,
      completed: false,
      locked: false,
      prerequisites: [],
    });
    expect(JSON.stringify(res.body)).not.toMatch(SECRET);
  });

  it('opens lessons strictly in order; a watched video is not enough (P4-3)', async () => {
    const { lessons } = await course('js', [
      { title: 'A', lessons: [{ title: 'one' }, { title: 'two' }] },
      { title: 'B', lessons: [{ title: 'three' }] },
    ]);
    let c = (await get('/courses/js').expect(200)).body.data;
    expect(c.modules.flatMap((m: { lessons: { state: string }[] }) => m.lessons.map((l) => l.state))).toEqual(['AVAILABLE', 'LOCKED', 'LOCKED']);
    expect(c.nextLessonId).toBe(lessons[0]);

    await prisma.lessonProgress.create({ data: { studentId, lessonId: lessons[0], status: 'VIDEO_WATCHED', videoWatchedAt: new Date() } });
    const locked = await get(`/lessons/${lessons[1]}`).expect(403);
    expect(locked.body.error).toMatchObject({ code: 'LESSON_LOCKED', details: [{ field: 'lesson', issue: 'complete "one" first' }] });

    await prisma.lessonProgress.update({ where: { studentId_lessonId: { studentId, lessonId: lessons[0] } }, data: { status: 'COMPLETED', completedAt: new Date() } });
    c = (await get('/courses/JS').expect(200)).body.data; // slug is case-insensitive
    expect(c.modules[0].lessons.map((l: { state: string }) => l.state)).toEqual(['COMPLETED', 'AVAILABLE']);
    expect(c).toMatchObject({ completedLessons: 1, started: true, nextLessonId: lessons[1] });
    await get(`/lessons/${lessons[1]}`).expect(200);
    await get(`/lessons/${lessons[2]}`).expect(403);
  });

  it('a course stays locked until its published prerequisites are completed (P4-4)', async () => {
    const basics = await course('basics', [{ title: 'M', lessons: [{ title: 'b1' }] }]);
    const adv = await course('advanced', [{ title: 'M', lessons: [{ title: 'a1' }] }]);
    const gone = await course('retired', [{ title: 'M', lessons: [{ title: 'r1' }] }], 'ARCHIVED');
    await prisma.coursePrerequisite.createMany({ data: [{ courseId: adv.id, prerequisiteId: basics.id }, { courseId: adv.id, prerequisiteId: gone.id }] });

    const card = (await get('/courses').expect(200)).body.data.find((c: { slug: string }) => c.slug === 'advanced');
    expect(card).toMatchObject({ locked: true, prerequisites: [{ slug: 'basics', title: 'BASICS', completed: false }] });
    const detail = (await get('/courses/advanced').expect(200)).body.data; // description stays visible
    expect(detail).toMatchObject({ locked: true, nextLessonId: null });
    expect(detail.modules[0].lessons[0].state).toBe('LOCKED');
    const res = await get(`/lessons/${adv.lessons[0]}`).expect(403);
    expect(res.body.error.details).toEqual([{ field: 'course', issue: 'complete "BASICS" first' }]);

    await complete(basics.lessons[0]);
    const after = (await get('/courses').expect(200)).body.data;
    expect(after.find((c: { slug: string }) => c.slug === 'basics').completed).toBe(true);
    expect(after.find((c: { slug: string }) => c.slug === 'advanced').locked).toBe(false);
    await get(`/lessons/${adv.lessons[0]}`).expect(200);
  });

  it('a lesson returns playback, quiz summary and neighbours — never answers or provider refs', async () => {
    const { lessons } = await course('css', [{ title: 'M', lessons: [{ title: 'one' }, { title: 'two' }] }]);
    await complete(lessons[0]);
    const res = await get(`/lessons/${lessons[1]}`).expect(200);
    expect(res.body.data).toMatchObject({
      title: 'two',
      state: 'AVAILABLE',
      objectives: ['Know it'],
      course: { slug: 'css', title: 'CSS' },
      video: {
        provider: 'YOUTUBE',
        playback: { kind: 'embed', src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&enablejsapi=1' },
        durationSeconds: 120,
        segmentSeconds: 10,
        requiredCoverage: 0.9,
      },
      quiz: { questionCount: 1, passingScore: 80, attemptsPerSet: 3 },
      previous: { id: lessons[0], title: 'one', state: 'COMPLETED' },
      next: null,
    });
    expect(JSON.stringify(res.body)).not.toMatch(SECRET);
  });

  it('unpublished, unknown and malformed ids are 404 / 400; progress is per student', async () => {
    const { lessons } = await course('git', [{ title: 'M', lessons: [{ title: 'one' }, { title: 'draft', status: 'DRAFT' }] }]);
    await get(`/lessons/${lessons[1]}`).expect(404);
    await get('/lessons/019b0000-0000-7000-8000-000000000000').expect(404);
    expect((await get('/lessons/not-a-uuid').expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    await get('/courses/nope').expect(404);
    await get('/courses/bad%20slug').expect(404);

    await complete(lessons[0]);
    const other = await login(OTHER);
    const c = (await get('/courses/git', other).expect(200)).body.data;
    expect(c).toMatchObject({ completedLessons: 0, started: false });
  });

  it('the dashboard starts with the first open course and zero stats', async () => {
    await course('css', [{ title: 'M', lessons: [{ title: 'c1' }] }]);
    const html = await course('html', [{ title: 'Tags', lessons: [{ title: 'h1' }, { title: 'h2' }] }]);
    await prisma.coursePrerequisite.create({ data: { courseId: (await prisma.course.findUniqueOrThrow({ where: { slug: 'css' } })).id, prerequisiteId: html.id } });
    await prisma.course.update({ where: { slug: 'css' }, data: { sortOrder: 0 } });
    await prisma.course.update({ where: { slug: 'html' }, data: { sortOrder: 1 } });
    const d = (await get('/me/dashboard').expect(200)).body.data;
    // css comes first in the catalogue but is locked, so html is suggested.
    expect(d.continueLearning).toMatchObject({
      course: { slug: 'html', title: 'HTML' },
      module: { title: 'Tags' },
      lesson: { id: html.lessons[0], title: 'h1', state: 'AVAILABLE', estimatedMinutes: 5 },
      lessonNumber: 1,
      lessonsInCourse: 2,
      lessonsCompleted: 0,
      courseStarted: false,
    });
    expect(d.stats).toEqual({ lessonsCompleted: 0, videosWatched: 0, watchMinutes: 0, coursesStarted: 0, coursesCompleted: 0, quizAttempts: 0, quizzesPassed: 0, averageQuizScore: null });
    expect(JSON.stringify(d)).not.toMatch(SECRET);
  });

  it('the dashboard continues the most recently touched course and counts only real progress', async () => {
    const a = await course('aaa', [{ title: 'A', lessons: [{ title: 'a1' }, { title: 'a2' }] }]);
    const b = await course('bbb', [{ title: 'B', lessons: [{ title: 'b1' }, { title: 'b2', status: 'DRAFT' }] }]);
    const done = await course('done', [{ title: 'D', lessons: [{ title: 'd1' }] }]);
    await complete(done.lessons[0]);
    await complete(a.lessons[0]);
    await prisma.lessonProgress.update({ where: { studentId_lessonId: { studentId, lessonId: a.lessons[0] } }, data: { timeSpentSeconds: 130 } });
    await prisma.lessonProgress.create({ data: { studentId, lessonId: b.lessons[0], status: 'VIDEO_WATCHED', videoWatchedAt: new Date(), timeSpentSeconds: 50 } });
    // Progress on a lesson that is no longer published does not count.
    await prisma.lessonProgress.create({ data: { studentId, lessonId: b.lessons[1], status: 'COMPLETED', videoWatchedAt: new Date(), completedAt: new Date(), timeSpentSeconds: 600 } });

    let d = (await get('/me/dashboard').expect(200)).body.data;
    expect(d.continueLearning).toMatchObject({ course: { slug: 'bbb' }, lesson: { id: b.lessons[0], state: 'VIDEO_WATCHED' }, lessonNumber: 1, lessonsInCourse: 1, courseStarted: true });
    expect(d.stats).toEqual({ lessonsCompleted: 2, videosWatched: 3, watchMinutes: 3, coursesStarted: 3, coursesCompleted: 1, quizAttempts: 0, quizzesPassed: 0, averageQuizScore: null });

    // Touching course aaa again makes it the one to continue.
    await prisma.lessonProgress.create({ data: { studentId, lessonId: a.lessons[1], status: 'VIDEO_IN_PROGRESS' } });
    d = (await get('/me/dashboard').expect(200)).body.data;
    expect(d.continueLearning).toMatchObject({ course: { slug: 'aaa' }, lesson: { id: a.lessons[1], state: 'VIDEO_IN_PROGRESS' }, lessonNumber: 2, lessonsCompleted: 1 });

    // Everything finished: nothing to continue.
    for (const id of [a.lessons[1], b.lessons[0]]) {
      await prisma.lessonProgress.update({ where: { studentId_lessonId: { studentId, lessonId: id } }, data: { status: 'COMPLETED', videoWatchedAt: new Date(), completedAt: new Date() } });
    }
    d = (await get('/me/dashboard').expect(200)).body.data;
    expect(d.continueLearning).toBeNull();
    expect(d.stats.coursesCompleted).toBe(3);

    // Another student's dashboard is their own.
    const other = (await get('/me/dashboard', await login(OTHER)).expect(200)).body.data;
    expect(other.stats.lessonsCompleted).toBe(0);
  });

  it('is for students only', async () => {
    await http().get('/api/v1/courses').expect(401);
    await http().get('/api/v1/me/dashboard').expect(401);
    const admin = await login(ADMIN);
    expect((await get('/courses', admin).expect(403)).body.error.code).toBe('FORBIDDEN');
    expect((await get('/me/dashboard', admin).expect(403)).body.error.code).toBe('FORBIDDEN');
  });
});
