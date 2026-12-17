import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { STUDENT_LIMITS } from '../src/common/student-limit';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 10 task 10.2: per-student limits on the write routes. Everything shares one IP here,
 * which is the point — the limit follows the student, not the address.
 */
const PW = 'river-blue-42';

describe('Per-student rate limits (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let aziza: string;
  let bobur: string;
  const login = async (username: string) => (await http().post('/api/v1/auth/login').send({ username, password: PW }).expect(200)).body.data.accessToken as string;
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function student(username: string, name: string) {
    await prisma.user.create({
      data: { username, passwordHash: await new PasswordHasher().hash(PW), role: 'STUDENT', studentProfile: { create: { firstName: name, lastName: 'X', publicDisplayName: name } } },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ThrottlerStorage).useValue(rateLimits).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
    await resetTestDatabase(prisma);
    await student('aziza.k', 'Aziza K.');
    await student('bobur.t', 'Bobur T.');
  });

  beforeEach(async () => {
    rateLimits.reset();
    aziza = await login('aziza.k');
    bobur = await login('bobur.t');
    rateLimits.reset(); // logins are not what is measured here
  });

  afterAll(async () => {
    await app.close();
  });

  /** Sends `n` requests; returns the status codes. */
  async function burst(n: number, send: () => request.Test) {
    const codes: number[] = [];
    for (let i = 0; i < n; i++) codes.push((await send()).status);
    return codes;
  }

  it('limits avatar changes per student and tells the client when to retry', async () => {
    const { limit } = STUDENT_LIMITS.profile;
    const put = (t: string) => http().put('/api/v1/me/avatar').set(as(t)).send({ theme: 'fox' });
    const codes = await burst(limit, () => put(aziza));
    expect(codes.every((c) => c === 200)).toBe(true);

    const blocked = await put(aziza);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatchObject({ code: 'RATE_LIMITED', message: 'You are doing that too fast. Please wait a moment and try again.' });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(Number(blocked.headers['retry-after'])).toBeLessThanOrEqual(60);

    // Same IP, another student: not affected. Reading is not limited either.
    expect((await put(bobur)).status).toBe(200);
    await http().get('/api/v1/me').set(as(aziza)).expect(200);
  });

  it('limits video heartbeats, quiz starts and quiz submits (counted before any lookup)', async () => {
    const lesson = randomUUID();
    const beat = () => http().post(`/api/v1/lessons/${lesson}/video/heartbeat`).set(as(aziza)).send({ position: 5 });
    const codes = await burst(STUDENT_LIMITS.heartbeat.limit, beat);
    expect(codes.every((c) => c !== 429)).toBe(true); // 404: unknown lesson, but within the limit
    expect((await beat()).status).toBe(429);

    const start = () => http().post(`/api/v1/lessons/${lesson}/quiz/attempts`).set(as(aziza));
    expect((await burst(STUDENT_LIMITS.quizStart.limit, start)).every((c) => c !== 429)).toBe(true);
    expect((await start()).status).toBe(429);

    const submit = () => http().post(`/api/v1/attempts/${randomUUID()}/submit`).set(as(aziza)).send({ answers: [] });
    expect((await burst(STUDENT_LIMITS.quizSubmit.limit, submit)).every((c) => c !== 429)).toBe(true);
    expect((await submit()).status).toBe(429);

    // The limits are separate buckets: starting quizzes did not use up Bobur's or her other routes.
    expect((await http().post(`/api/v1/lessons/${lesson}/video/heartbeat`).set(as(bobur)).send({ position: 5 })).status).not.toBe(429);
  });

  it('limits game runs per student', async () => {
    const run = (t: string) => http().post('/api/v1/games/maze/levels/maze-01/runs').set(as(t)).send({ program: [{ op: 'move' }, { op: 'move' }, { op: 'move' }] });
    const codes = await burst(STUDENT_LIMITS.gameRun.limit, () => run(aziza));
    expect(codes.every((c) => c !== 429)).toBe(true);
    expect((await run(aziza)).status).toBe(429);
    expect((await run(bobur)).status).not.toBe(429);
  });

  it('does not limit anonymous or unauthenticated requests here (they get 401 first)', async () => {
    const codes = await burst(STUDENT_LIMITS.heartbeat.limit + 5, () => http().post(`/api/v1/lessons/${randomUUID()}/video/heartbeat`).send({ position: 1 }));
    expect(codes.every((c) => c === 401)).toBe(true);
  });
});
