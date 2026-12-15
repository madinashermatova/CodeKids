import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { Clock } from '../src/learning/clock';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 4 task 4.3: server-validated video progress (P4-2). A test clock stands in for real
 * time, so "10 seconds later" is exact. The video is 95 s → 10 segments; 90% → 9 needed.
 */
class TestClock extends Clock {
  private t = new Date('2026-12-15T10:00:00Z').getTime();
  override now(): Date {
    return new Date(this.t);
  }
  advance(seconds: number): void {
    this.t += seconds * 1000;
  }
}

const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const OTHER = { username: 'bek.t', password: 'green-lake-77' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };

describe('Video progress API (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clock = new TestClock();
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  let lessons: string[];
  const login = async (who: typeof STUDENT) => (await http().post('/api/v1/auth/login').send(who).expect(200)).body.data.accessToken as string;
  const beat = (lessonId: string, position: unknown, t = token) =>
    http().post(`/api/v1/lessons/${lessonId}/video/heartbeat`).set('Authorization', `Bearer ${t}`).send({ position });
  const progress = (lessonId: string, t = token) => http().get(`/api/v1/lessons/${lessonId}/video/progress`).set('Authorization', `Bearer ${t}`);
  /** Heartbeats every `step` seconds of real time, moving `step × rate` through the video. */
  async function watch(lessonId: string, from: number, to: number, step = 10, rate = 1) {
    let pos = from;
    let last = (await beat(lessonId, pos).expect(200)).body.data;
    while (pos < to) {
      clock.advance(step);
      pos = Math.min(to, pos + step * rate);
      last = (await beat(lessonId, pos).expect(200)).body.data;
    }
    return last;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue(rateLimits)
      .overrideProvider(Clock)
      .useValue(clock)
      .compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    clock.advance(3600); // previous anchors are far in the past
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    for (const [who, name] of [[STUDENT, 'Aziza K.'], [OTHER, 'Bek T.']] as const) {
      await prisma.user.create({
        data: { username: who.username, passwordHash: await hasher.hash(who.password), role: 'STUDENT', studentProfile: { create: { firstName: name, lastName: 'X', publicDisplayName: name } } },
      });
    }
    await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } });
    studentId = (await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } })).id;
    const course = await prisma.course.create({ data: { slug: 'js', title: 'JS', status: 'PUBLISHED', publishedAt: new Date() } });
    const mod = await prisma.module.create({ data: { courseId: course.id, title: 'M', sortOrder: 0, status: 'PUBLISHED' } });
    lessons = [];
    for (const i of [0, 1]) {
      const l = await prisma.lesson.create({
        data: {
          moduleId: mod.id,
          title: `L${i}`,
          sortOrder: i,
          status: 'PUBLISHED',
          video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } },
        },
      });
      lessons.push(l.id);
    }
    token = await login(STUDENT);
  });

  afterAll(async () => {
    await app.close();
  });

  it('reading progress creates nothing; honest watching marks the video watched', async () => {
    expect((await progress(lessons[0]).expect(200)).body.data).toEqual({
      cycle: 1,
      segmentCount: 10,
      coveredSegments: 0,
      requiredSegments: 9,
      coverage: 0,
      watched: false,
      resumeAt: 0,
      lessonState: 'AVAILABLE',
    });
    expect(await prisma.lessonProgress.count()).toBe(0);

    let p = await watch(lessons[0], 0, 50);
    expect(p).toMatchObject({ coveredSegments: 5, watched: false, resumeAt: 50, lessonState: 'VIDEO_IN_PROGRESS' });
    p = await watch(lessons[0], 50, 90);
    expect(p).toMatchObject({ coveredSegments: 9, coverage: 0.9, watched: true, lessonState: 'VIDEO_WATCHED' });

    const row = await prisma.lessonProgress.findUniqueOrThrow({ where: { studentId_lessonId: { studentId, lessonId: lessons[0] } } });
    expect(row).toMatchObject({ status: 'VIDEO_WATCHED', timeSpentSeconds: 90, completedAt: null });
    expect(row.videoWatchedAt).not.toBeNull();
    // Watched is not completed: the next lesson stays locked (P4-3).
    expect((await beat(lessons[1], 0).expect(403)).body.error.code).toBe('LESSON_LOCKED');
  });

  it('seeking to the end earns nothing', async () => {
    await beat(lessons[0], 0).expect(200);
    clock.advance(10);
    const p = (await beat(lessons[0], 95).expect(200)).body.data;
    expect(p).toMatchObject({ coveredSegments: 0, watched: false, resumeAt: 0 }); // near the end → resume from start
  });

  it('a burst of fake heartbeats earns nothing; faster than 2× earns nothing', async () => {
    await beat(lessons[0], 0).expect(200);
    for (let pos = 5; pos <= 95; pos += 5) {
      clock.advance(1);
      await beat(lessons[0], pos).expect(200);
    }
    expect((await progress(lessons[0])).body.data.coveredSegments).toBe(0);

    clock.advance(60);
    const fast = await watch(lessons[0], 0, 90, 10, 3); // 30 s of video every 10 s
    expect(fast.coveredSegments).toBe(0);
    clock.advance(60);
    const ok = await watch(lessons[0], 0, 95, 10, 2);
    expect(ok).toMatchObject({ coveredSegments: 10, watched: true });
  });

  it('rewatching the same part is not counted twice; pauses do not credit time', async () => {
    await watch(lessons[0], 0, 30);
    await watch(lessons[0], 0, 30);
    clock.advance(600); // left the tab paused
    const p = (await beat(lessons[0], 40).expect(200)).body.data;
    expect(p.coveredSegments).toBe(3);
    const row = await prisma.lessonProgress.findFirstOrThrow({ where: { studentId } });
    // 30 s first time; the rewind beat came at once (ignored), then 20 s of rewatching.
    expect(row.timeSpentSeconds).toBe(50);
  });

  it('progress belongs to each student', async () => {
    await watch(lessons[0], 0, 90);
    const other = await login(OTHER);
    expect((await progress(lessons[0], other).expect(200)).body.data).toMatchObject({ coveredSegments: 0, lessonState: 'AVAILABLE' });
  });

  it('validates the body and the lesson', async () => {
    for (const position of [-1, 'ten', null, 99999, Number.NaN]) {
      expect((await beat(lessons[0], position).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    }
    await http().post(`/api/v1/lessons/${lessons[0]}/video/heartbeat`).set('Authorization', `Bearer ${token}`).send({ position: 1, extra: true }).expect(400);
    await beat('019b0000-0000-7000-8000-000000000000', 1).expect(404);
    await prisma.video.delete({ where: { lessonId: lessons[1] } });
    await prisma.lessonProgress.create({ data: { studentId, lessonId: lessons[0], status: 'COMPLETED', videoWatchedAt: new Date(), completedAt: new Date() } });
    expect((await beat(lessons[1], 1).expect(404)).body.error.message).toBe('This lesson has no video.');
  });

  it('a completed lesson keeps its status while rewatched', async () => {
    await prisma.lessonProgress.create({ data: { studentId, lessonId: lessons[0], status: 'COMPLETED', videoWatchedAt: new Date(), completedAt: new Date() } });
    const p = await watch(lessons[0], 0, 90);
    expect(p).toMatchObject({ watched: true, lessonState: 'COMPLETED' });
  });

  it('the admin cannot remove a video students have watched (409 VIDEO_IN_USE)', async () => {
    await watch(lessons[0], 0, 20);
    await prisma.lesson.update({ where: { id: lessons[0] }, data: { status: 'ARCHIVED' } });
    const admin = await login(ADMIN);
    const res = await http().delete(`/api/v1/admin/lessons/${lessons[0]}/video`).set('Authorization', `Bearer ${admin}`).expect(409);
    expect(res.body.error.code).toBe('VIDEO_IN_USE');
  });

  it('only students', async () => {
    await http().post(`/api/v1/lessons/${lessons[0]}/video/heartbeat`).send({ position: 1 }).expect(401);
    const admin = await login(ADMIN);
    await beat(lessons[0], 1, admin).expect(403);
  });
});
