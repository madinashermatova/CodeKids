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

describe('Admin — content (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const auth = (r: request.Test, token = admin) => r.set('Authorization', `Bearer ${token}`);
  const get = (url: string) => auth(http().get(API + url));
  const post = (url: string, body: object = {}) => auth(http().post(API + url)).send(body);
  const patch = (url: string, body: object) => auth(http().patch(API + url)).send(body);
  const put = (url: string, body: object) => auth(http().put(API + url)).send(body);
  const del = (url: string) => auth(http().delete(API + url));

  const course = async (slug: string, extra: object = {}) => (await post('/courses', { slug, title: `Course ${slug}`, ...extra }).expect(201)).body.data;
  const module_ = async (courseId: string, title = 'Module') => (await post(`/courses/${courseId}/modules`, { title }).expect(201)).body.data;
  const lesson = async (moduleId: string, title = 'Lesson') => (await post(`/modules/${moduleId}/lessons`, { title }).expect(201)).body.data;
  /** Video + quiz with one question, inserted directly (their APIs arrive in 3.6 / 3.8). */
  const makePublishable = async (lessonId: string) => {
    await prisma.video.create({ data: { lessonId, provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 300 } });
    await prisma.quiz.create({
      data: {
        lessonId,
        questions: {
          create: {
            type: 'TRUE_FALSE',
            prompt: 'HTML is a programming language.',
            sortOrder: 0,
            options: { create: [{ text: 'True', isCorrect: false, sortOrder: 0 }, { text: 'False', isCorrect: true, sortOrder: 1 }] },
          },
        },
      },
    });
  };
  /** A course with one published module holding one published lesson. */
  const publishedTree = async (slug: string) => {
    const c = await course(slug);
    const m = await module_(c.id);
    const l = await lesson(m.id);
    await makePublishable(l.id);
    await post(`/lessons/${l.id}/publish`).expect(200);
    await post(`/modules/${m.id}/publish`).expect(200);
    return { course: c, module: m, lesson: l };
  };
  const auditActions = async () => (await prisma.auditLog.findMany({ where: { action: { startsWith: 'CONTENT' } }, orderBy: { createdAt: 'asc' } })).map((a) => `${a.entityType}:${a.action}`);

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('is for the super admin only', async () => {
    const student = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
    await http().get(`${API}/courses`).expect(401);
    await auth(http().get(`${API}/courses`), student).expect(403);
    await auth(http().post(`${API}/courses`), student).send({ slug: 'x-y', title: 'X' }).expect(403);
  });

  describe('courses', () => {
    it('creates, lists and reads a course', async () => {
      const c = await course('web-basics', { description: '  Line one\r\nLine two  ', level: 'BEGINNER', coverImageUrl: 'https://cdn.example.org/web.png' });
      expect(c).toMatchObject({ slug: 'web-basics', status: 'DRAFT', sortOrder: 0, description: 'Line one\nLine two', publishedAt: null, modules: [], prerequisites: [] });
      await course('js-start');
      const list = (await get('/courses').expect(200)).body.data;
      expect(list.map((x: { slug: string; sortOrder: number }) => [x.slug, x.sortOrder])).toEqual([['web-basics', 0], ['js-start', 1]]);
      expect(list[0]).toMatchObject({ moduleCount: 0, lessonCount: 0 });
      expect((await get(`/courses/${c.id}`).expect(200)).body.data.title).toBe('Course web-basics');
    });

    it('validates input and keeps slugs unique (case-insensitive)', async () => {
      const bad = await post('/courses', { slug: 'Web Basics!', title: '   ', coverImageUrl: 'http://x.org/a.png', level: 'EXPERT', extra: 1 }).expect(400);
      const fields = bad.body.error.details.map((d: { field: string }) => d.field);
      expect(fields).toEqual(expect.arrayContaining(['slug', 'title', 'coverImageUrl', 'level', 'extra']));
      await course('web-basics');
      const taken = await post('/courses', { slug: 'WEB-BASICS', title: 'Again' }).expect(409);
      expect(taken.body.error).toMatchObject({ code: 'SLUG_TAKEN', details: [{ field: 'slug', issue: 'is already taken' }] });
    });

    it('stores an optional learning track, validates it and lets the admin clear it', async () => {
      const c = await course('git-basics', { track: 'GIT' });
      expect(c.track).toBe('GIT');
      expect((await course('no-track')).track).toBeNull();
      await post('/courses', { slug: 'bad-track', title: 'Bad', track: 'COBOL' }).expect(400);
      expect((await patch(`/courses/${c.id}`, { track: 'GITHUB' }).expect(200)).body.data.track).toBe('GITHUB');
      expect((await patch(`/courses/${c.id}`, { track: null }).expect(200)).body.data.track).toBeNull();
      expect((await get('/courses').expect(200)).body.data.map((x: { track: string | null }) => x.track)).toEqual([null, null]);
    });

    it('updates only what changed and audits field names', async () => {
      const c = await course('web-basics', { coverImageUrl: 'https://cdn.example.org/web.png' });
      const updated = (await patch(`/courses/${c.id}`, { title: 'Web basics', coverImageUrl: null, level: 'BEGINNER' }).expect(200)).body.data;
      expect(updated).toMatchObject({ title: 'Web basics', coverImageUrl: null });
      await patch(`/courses/${c.id}`, { title: 'Web basics' }).expect(200); // no change, no audit row
      const log = await prisma.auditLog.findMany({ where: { action: 'CONTENT_UPDATED' } });
      expect(log).toHaveLength(1);
      expect(log[0].metadata).toEqual({ fields: ['title', 'coverImageUrl'] });
      await patch(`/courses/${c.id}`, { status: 'PUBLISHED' }).expect(400); // status only via publish/archive
    });

    it('answers 404 for unknown ids and 400 for malformed ones', async () => {
      await get('/courses/019b0000-0000-7000-8000-000000000999').expect(404);
      const bad = await get('/courses/not-a-uuid').expect(400);
      expect(bad.body.error.details).toEqual([{ field: 'id', issue: 'must be a UUID' }]);
    });

    it('reorders the catalogue with the complete list only', async () => {
      const a = await course('aa-course');
      const b = await course('bb-course');
      const c = await course('cc-course');
      const res = (await put('/courses/order', { ids: [c.id, a.id, b.id] }).expect(200)).body.data;
      expect(res.map((x: { slug: string }) => x.slug)).toEqual(['cc-course', 'aa-course', 'bb-course']);
      const stale = await put('/courses/order', { ids: [a.id, b.id] }).expect(409);
      expect(stale.body.error.code).toBe('ORDER_MISMATCH');
    });
  });

  describe('prerequisites', () => {
    it('sets them and shows both directions', async () => {
      const html = await course('html-basics');
      const css = await course('css-basics');
      const js = await course('js-basics');
      const res = (await put(`/courses/${js.id}/prerequisites`, { prerequisiteIds: [html.id, css.id] }).expect(200)).body.data;
      expect(res.prerequisites.map((p: { slug: string }) => p.slug)).toEqual(['html-basics', 'css-basics']);
      expect((await get(`/courses/${html.id}`)).body.data.requiredBy.map((p: { slug: string }) => p.slug)).toEqual(['js-basics']);
      await put(`/courses/${js.id}/prerequisites`, { prerequisiteIds: [] }).expect(200);
      expect((await get(`/courses/${js.id}`)).body.data.prerequisites).toEqual([]);
    });

    it('rejects itself, unknown courses and cycles of any length', async () => {
      const a = await course('aa-course');
      const b = await course('bb-course');
      const c = await course('cc-course');
      expect((await put(`/courses/${a.id}/prerequisites`, { prerequisiteIds: [a.id] }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
      await put(`/courses/${a.id}/prerequisites`, { prerequisiteIds: ['019b0000-0000-7000-8000-000000000999'] }).expect(400);
      await put(`/courses/${b.id}/prerequisites`, { prerequisiteIds: [a.id] }).expect(200); // b needs a
      await put(`/courses/${c.id}/prerequisites`, { prerequisiteIds: [b.id] }).expect(200); // c needs b
      const cycle = await put(`/courses/${a.id}/prerequisites`, { prerequisiteIds: [c.id] }).expect(409); // a needs c → loop
      expect(cycle.body.error).toMatchObject({ code: 'PREREQUISITE_CYCLE', details: [{ field: 'prerequisiteIds', issue: '"Course cc-course" already depends on this course' }] });
      await put(`/courses/${a.id}/prerequisites`, { prerequisiteIds: [b.id] }).expect(409); // 2-cycle
      expect(await prisma.coursePrerequisite.count()).toBe(2);
    });

    it('a published course may only require published courses', async () => {
      const draft = await course('draft-course');
      const { course: live } = await publishedTree('live-course');
      await post(`/courses/${live.id}/publish`).expect(200);
      const res = await put(`/courses/${live.id}/prerequisites`, { prerequisiteIds: [draft.id] }).expect(400);
      expect(res.body.error.details).toEqual([{ field: 'prerequisiteIds', issue: '"Course draft-course" is not published' }]);
    });
  });

  describe('publishing', () => {
    it('a lesson needs a video and a quiz with a question', async () => {
      const c = await course('web-basics');
      const m = await module_(c.id);
      const l = await lesson(m.id);
      const res = await post(`/lessons/${l.id}/publish`).expect(409);
      expect(res.body.error).toMatchObject({
        code: 'PUBLISH_REQUIREMENTS',
        details: [{ field: 'video', issue: 'needs a video' }, { field: 'quiz', issue: 'needs a quiz' }],
      });
      await makePublishable(l.id);
      const ok = (await post(`/lessons/${l.id}/publish`).expect(200)).body.data;
      expect(ok).toMatchObject({ status: 'PUBLISHED', video: { provider: 'YOUTUBE', durationSeconds: 300 }, quiz: { questionCount: 1, passingScore: 80, attemptsPerSet: 3 } });
      await post(`/lessons/${l.id}/publish`).expect(200); // idempotent
      expect((await auditActions()).filter((a) => a === 'Lesson:CONTENT_PUBLISHED')).toHaveLength(1);
    });

    it('a module needs a published lesson; a course a published module and published prerequisites', async () => {
      const c = await course('web-basics');
      const m = await module_(c.id);
      await lesson(m.id);
      expect((await post(`/modules/${m.id}/publish`).expect(409)).body.error.details).toEqual([{ field: 'lessons', issue: 'needs at least one published lesson' }]);
      expect((await post(`/courses/${c.id}/publish`).expect(409)).body.error.details[0].field).toBe('modules');

      const { course: ready } = await publishedTree('ready-course');
      await put(`/courses/${ready.id}/prerequisites`, { prerequisiteIds: [c.id] }).expect(200);
      const blocked = await post(`/courses/${ready.id}/publish`).expect(409);
      expect(blocked.body.error.details).toEqual([{ field: 'prerequisites', issue: 'prerequisite "Course web-basics" is not published' }]);
      await put(`/courses/${ready.id}/prerequisites`, { prerequisiteIds: [] }).expect(200);
      const published = (await post(`/courses/${ready.id}/publish`).expect(200)).body.data;
      expect(published.status).toBe('PUBLISHED');
      expect(published.publishedAt).not.toBeNull();
    });

    it('archive and restore keep the first publish date; drafts cannot be archived', async () => {
      const { course: c } = await publishedTree('web-basics');
      const first = (await post(`/courses/${c.id}/publish`).expect(200)).body.data.publishedAt;
      expect((await post(`/courses/${c.id}/archive`).expect(200)).body.data.status).toBe('ARCHIVED');
      const restored = (await post(`/courses/${c.id}/publish`).expect(200)).body.data;
      expect(restored).toMatchObject({ status: 'PUBLISHED', publishedAt: first });
      const draft = await course('draft-course');
      expect((await post(`/courses/${draft.id}/archive`).expect(409)).body.error.code).toBe('INVALID_STATUS');
    });

    it('a course published courses depend on cannot be archived', async () => {
      const { course: base } = await publishedTree('html-basics');
      await post(`/courses/${base.id}/publish`).expect(200);
      const { course: next } = await publishedTree('js-basics');
      await put(`/courses/${next.id}/prerequisites`, { prerequisiteIds: [base.id] }).expect(200);
      await post(`/courses/${next.id}/publish`).expect(200);
      const res = await post(`/courses/${base.id}/archive`).expect(409);
      expect(res.body.error).toMatchObject({ code: 'REQUIRED_BY_PUBLISHED', details: [{ field: 'requiredBy', issue: 'required by "Course js-basics"' }] });
    });
  });

  describe('deleting (P3-2)', () => {
    it('removes a never-published course with everything inside', async () => {
      const c = await course('web-basics');
      const m = await module_(c.id);
      const l = await lesson(m.id);
      await makePublishable(l.id);
      await del(`/courses/${c.id}`).expect(204);
      expect(await prisma.course.count()).toBe(0);
      expect(await prisma.lesson.count()).toBe(0);
      expect(await prisma.question.count()).toBe(0);
      const deleted = await prisma.auditLog.findFirst({ where: { action: 'CONTENT_DELETED' } });
      expect(deleted).toMatchObject({ entityType: 'Course', entityId: c.id, metadata: { title: 'Course web-basics', slug: 'web-basics' } });
    });

    it('refuses published or archived content and prerequisites in use', async () => {
      const { course: c, module: m, lesson: l } = await publishedTree('web-basics');
      expect((await del(`/lessons/${l.id}`).expect(409)).body.error.code).toBe('NOT_DRAFT');
      expect((await del(`/modules/${m.id}`).expect(409)).body.error.code).toBe('NOT_DRAFT');
      await post(`/lessons/${l.id}/archive`).expect(200);
      await del(`/lessons/${l.id}`).expect(409);

      const base = await course('base-course');
      await put(`/courses/${c.id}/prerequisites`, { prerequisiteIds: [base.id] }).expect(200);
      expect((await del(`/courses/${base.id}`).expect(409)).body.error.code).toBe('REQUIRED_BY');
      expect(await prisma.course.count()).toBe(2);
    });

    it('removes a draft module or lesson only', async () => {
      const c = await course('web-basics');
      const m = await module_(c.id);
      const l1 = await lesson(m.id, 'One');
      await lesson(m.id, 'Two');
      await del(`/lessons/${l1.id}`).expect(204);
      expect((await get(`/modules/${m.id}`)).body.data.lessons.map((l: { title: string }) => l.title)).toEqual(['Two']);
      await del(`/modules/${m.id}`).expect(204);
      expect(await prisma.lesson.count()).toBe(0);
    });
  });

  describe('modules and lessons', () => {
    it('appends in order and shows the outline in the course', async () => {
      const c = await course('web-basics');
      const m1 = await module_(c.id, 'HTML');
      const m2 = await module_(c.id, 'CSS');
      expect([m1.sortOrder, m2.sortOrder]).toEqual([0, 1]);
      const l = (await post(`/modules/${m1.id}/lessons`, {
        title: 'Tags',
        objectives: ['  Know   what a tag is ', 'Write a heading'],
        estimatedMinutes: 15,
        xpReward: 80,
      }).expect(201)).body.data;
      expect(l).toMatchObject({ courseId: c.id, courseTitle: 'Course web-basics', moduleTitle: 'HTML', objectives: ['Know what a tag is', 'Write a heading'], sortOrder: 0, video: null, quiz: null });
      const detail = (await get(`/courses/${c.id}`)).body.data;
      expect(detail.modules.map((m: { title: string }) => m.title)).toEqual(['HTML', 'CSS']);
      expect(detail.modules[0].lessons[0]).toMatchObject({ title: 'Tags', hasVideo: false, quizQuestionCount: null, estimatedMinutes: 15 });
      expect((await get('/courses')).body.data[0]).toMatchObject({ moduleCount: 2, lessonCount: 1 });
    });

    it('validates lesson fields', async () => {
      const c = await course('web-basics');
      const m = await module_(c.id);
      const res = await post(`/modules/${m.id}/lessons`, { title: 'X', objectives: Array(11).fill('ok'), estimatedMinutes: 0, xpReward: 5000 }).expect(400);
      expect(res.body.error.details.map((d: { field: string }) => d.field)).toEqual(expect.arrayContaining(['objectives', 'estimatedMinutes', 'xpReward']));
      await post(`/modules/${m.id}/lessons`, { title: 'X', objectives: ['   '] }).expect(400);
      await post('/modules/019b0000-0000-7000-8000-000000000999/lessons', { title: 'X' }).expect(404);
      await post('/courses/019b0000-0000-7000-8000-000000000999/modules', { title: 'X' }).expect(404);
    });

    it('updates a lesson and a module', async () => {
      const c = await course('web-basics');
      const m = await module_(c.id);
      const l = await lesson(m.id);
      expect((await patch(`/lessons/${l.id}`, { objectives: ['New goal'], xpReward: 0 }).expect(200)).body.data).toMatchObject({ objectives: ['New goal'], xpReward: 0 });
      expect((await patch(`/modules/${m.id}`, { description: 'About HTML' }).expect(200)).body.data.description).toBe('About HTML');
      await patch(`/lessons/${l.id}`, { moduleId: m.id }).expect(400); // moving is not supported via PATCH
    });

    it('reorders modules and lessons in one step, rejecting stale lists', async () => {
      const c = await course('web-basics');
      const [a, b, d] = [await module_(c.id, 'A'), await module_(c.id, 'B'), await module_(c.id, 'C')];
      const mods = (await put(`/courses/${c.id}/modules/order`, { ids: [d.id, a.id, b.id] }).expect(200)).body.data;
      expect(mods.map((m: { title: string; sortOrder: number }) => [m.title, m.sortOrder])).toEqual([['C', 0], ['A', 1], ['B', 2]]);
      expect((await put(`/courses/${c.id}/modules/order`, { ids: [a.id, b.id] }).expect(409)).body.error.code).toBe('ORDER_MISMATCH');

      const other = await course('other-course');
      const foreign = await module_(other.id);
      await put(`/courses/${c.id}/modules/order`, { ids: [d.id, a.id, foreign.id] }).expect(409);
      await put(`/courses/${c.id}/modules/order`, { ids: [a.id, a.id, b.id] }).expect(400); // duplicates

      const l1 = await lesson(a.id, 'One');
      const l2 = await lesson(a.id, 'Two');
      const lessons = (await put(`/modules/${a.id}/lessons/order`, { ids: [l2.id, l1.id] }).expect(200)).body.data;
      expect(lessons.map((l: { title: string }) => l.title)).toEqual(['Two', 'One']);
      // New items still go to the end after a reorder
      expect((await lesson(a.id, 'Three')).sortOrder).toBe(2);
    });

    it('audits every change with the right entity type', async () => {
      const { course: c, module: m } = await publishedTree('web-basics');
      await post(`/courses/${c.id}/publish`).expect(200);
      await put(`/courses/${c.id}/modules/order`, { ids: [m.id] }).expect(200);
      expect(await auditActions()).toEqual([
        'Course:CONTENT_CREATED',
        'Module:CONTENT_CREATED',
        'Lesson:CONTENT_CREATED',
        'Lesson:CONTENT_PUBLISHED',
        'Module:CONTENT_PUBLISHED',
        'Course:CONTENT_PUBLISHED',
        'Module:CONTENT_REORDERED',
      ]);
    });
  });
});
