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
const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s';

describe('Admin — lesson videos (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  let lessonId: string;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const auth = (r: request.Test, token = admin) => r.set('Authorization', `Bearer ${token}`);
  const put = (url: string, body: object) => auth(http().put(API + url)).send(body);
  const post = (url: string, body: object = {}) => auth(http().post(API + url)).send(body);
  const del = (url: string) => auth(http().delete(API + url));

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
    await http().put(`${API}/lessons/${lessonId}/video`).send({}).expect(401);
    await auth(http().put(`${API}/lessons/${lessonId}/video`), student).send({ provider: 'YOUTUBE', url: YT, durationSeconds: 60 }).expect(403);
    await auth(http().post(`${API}/videos/preview`), student).send({ provider: 'YOUTUBE', url: YT }).expect(403);
  });

  it('previews a pasted link without saving', async () => {
    const res = (await post('/videos/preview', { provider: 'YOUTUBE', url: YT }).expect(200)).body.data;
    expect(res).toEqual({
      provider: 'YOUTUBE',
      providerRef: 'dQw4w9WgXcQ',
      playback: { kind: 'embed', src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&enablejsapi=1' },
    });
    const bad = await post('/videos/preview', { provider: 'MP4_URL', url: 'http://cdn.example.org/a.mp4' }).expect(400);
    expect(bad.body.error.details).toEqual([{ field: 'url', issue: 'must use https://' }]);
    expect(await prisma.video.count()).toBe(0);
  });

  it('attaches a YouTube video with defaults and shows it on the lesson', async () => {
    const lesson = (await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: YT, durationSeconds: 754 }).expect(200)).body.data;
    expect(lesson.video).toMatchObject({
      provider: 'YOUTUBE',
      providerRef: 'dQw4w9WgXcQ',
      durationSeconds: 754,
      segmentSeconds: 10,
      requiredCoverage: 0.9,
      playback: { kind: 'embed' },
    });
    const outline = (await auth(http().get(`${API}/courses/${lesson.courseId}`)).expect(200)).body.data.modules[0].lessons[0];
    expect(outline.hasVideo).toBe(true);
    const log = await prisma.auditLog.findFirst({ where: { action: 'VIDEO_ATTACHED' } });
    expect(log).toMatchObject({ entityType: 'Lesson', entityId: lessonId, metadata: { provider: 'YOUTUBE' } });
  });

  it('replaces it with an MP4 file in place (one video per lesson)', async () => {
    await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: YT, durationSeconds: 60 }).expect(200);
    const lesson = (
      await put(`/lessons/${lessonId}/video`, {
        provider: 'MP4_URL',
        url: 'https://cdn.example.org/lessons/tags.mp4#t=5',
        durationSeconds: 300,
        segmentSeconds: 15,
        requiredCoverage: 0.75,
      }).expect(200)
    ).body.data;
    expect(lesson.video).toMatchObject({
      provider: 'MP4_URL',
      providerRef: 'https://cdn.example.org/lessons/tags.mp4',
      segmentSeconds: 15,
      requiredCoverage: 0.75,
      playback: { kind: 'file', src: 'https://cdn.example.org/lessons/tags.mp4' },
    });
    expect(await prisma.video.count()).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: 'VIDEO_REPLACED' } })).toBe(1);
  });

  it('validates the numbers and the link per provider', async () => {
    const res = await put(`/lessons/${lessonId}/video`, {
      provider: 'VIMEO',
      url: '',
      durationSeconds: 0,
      segmentSeconds: 3,
      requiredCoverage: 0.333,
    }).expect(400);
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toEqual(
      expect.arrayContaining(['provider', 'url', 'durationSeconds', 'segmentSeconds', 'requiredCoverage']),
    );
    const wrongHost = await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: 'https://vimeo.com/1234', durationSeconds: 60 }).expect(400);
    expect(wrongHost.body.error.details[0].field).toBe('url');
    await put('/lessons/019b0000-0000-7000-8000-000000000999/video', { provider: 'YOUTUBE', url: YT, durationSeconds: 60 }).expect(404);
  });

  it('removes the video; a missing one is 404', async () => {
    await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: YT, durationSeconds: 60 }).expect(200);
    await del(`/lessons/${lessonId}/video`).expect(204);
    expect(await prisma.video.count()).toBe(0);
    await del(`/lessons/${lessonId}/video`).expect(404);
    expect(await prisma.auditLog.count({ where: { action: 'VIDEO_REMOVED' } })).toBe(1);
  });

  it('does not change the video of a published lesson; archived is fine', async () => {
    await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: YT, durationSeconds: 60 }).expect(200);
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
    await post(`/lessons/${lessonId}/publish`).expect(200);
    const blocked = await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: 'aaaaaaaaaaa', durationSeconds: 60 }).expect(409);
    expect(blocked.body.error.code).toBe('LESSON_PUBLISHED');
    expect((await del(`/lessons/${lessonId}/video`).expect(409)).body.error.code).toBe('LESSON_PUBLISHED');
    await post(`/lessons/${lessonId}/archive`).expect(200);
    await put(`/lessons/${lessonId}/video`, { provider: 'YOUTUBE', url: 'aaaaaaaaaaa', durationSeconds: 60 }).expect(200);
  });
});
