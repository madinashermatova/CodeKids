import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { GamificationService } from '../src/gamification/gamification.service';
import type { ContentStatus } from '../src/generated/prisma/enums';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 6 task 6.3: XP when a quiz is passed (P6-2) — lesson XP, first-try bonus, module and
 * course completion — written in the quiz transaction, never twice (spec §17.6). Missions and
 * achievements (6.4) also pay XP on the same submissions; these tests look at the learning
 * sources only (`learning()`), and at the whole ledger where totals are compared.
 * Course: module A (lessons a1 50 XP, a2 40 XP, a draft lesson), module B (b1 60 XP).
 */
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };

describe('XP awards (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  let token: string;
  let studentId: string;
  let ids: { a1: string; a2: string; b1: string; moduleA: string; moduleB: string; course: string };
  const post = (path: string, body: object = {}) => http().post('/api/v1' + path).set('Authorization', `Bearer ${token}`).send(body);
  const LEARNING = ['LESSON', 'QUIZ_FIRST_TRY', 'MODULE', 'COURSE'];
  const learning = (rewards: { items: { source: string; amount: number }[] }) => rewards.items.filter((i) => LEARNING.includes(i.source));
  const learningLedger = async () => (await ledger()).filter((r) => LEARNING.includes(r.source));
  const ledger = () => prisma.xpTransaction.findMany({ where: { studentId }, orderBy: { createdAt: 'asc' }, select: { source: true, sourceId: true, amount: true } });
  const totalXp = async () => (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: studentId } })).totalXp;

  /** Marks the video watched, then takes one attempt with the right or the wrong answer. */
  async function attempt(lessonId: string, right: boolean) {
    await prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId, lessonId } },
      create: { studentId, lessonId, status: 'VIDEO_WATCHED', videoWatchedAt: new Date() },
      update: {},
    });
    const a = (await post(`/lessons/${lessonId}/quiz/attempts`).expect(201)).body.data;
    const q = await prisma.question.findUniqueOrThrow({ where: { id: a.questions[0].id }, include: { options: true } });
    const option = q.options.find((o) => o.isCorrect === right)!;
    return (await post(`/attempts/${a.id}/submit`, { answers: [{ questionId: q.id, optionIds: [option.id] }] }).expect(200)).body.data;
  }

  async function lesson(moduleId: string, title: string, sortOrder: number, xpReward: number, status: ContentStatus = 'PUBLISHED') {
    const l = await prisma.lesson.create({
      data: {
        moduleId,
        title,
        sortOrder,
        status,
        xpReward,
        video: { create: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 95 } },
        quiz: {
          create: {
            questions: {
              create: { type: 'TRUE_FALSE', prompt: `${title}?`, sortOrder: 0, options: { create: [{ text: 'True', isCorrect: true, sortOrder: 0 }, { text: 'False', isCorrect: false, sortOrder: 1 }] } },
            },
          },
        },
      },
    });
    return l.id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ThrottlerStorage).useValue(rateLimits).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset();
    await resetTestDatabase(prisma);
    const user = await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await new PasswordHasher().hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
      },
    });
    studentId = user.id;
    const course = await prisma.course.create({ data: { slug: 'html', title: 'HTML', status: 'PUBLISHED', publishedAt: new Date() } });
    const moduleA = await prisma.module.create({ data: { courseId: course.id, title: 'A', sortOrder: 0, status: 'PUBLISHED' } });
    const moduleB = await prisma.module.create({ data: { courseId: course.id, title: 'B', sortOrder: 1, status: 'PUBLISHED' } });
    ids = {
      a1: await lesson(moduleA.id, 'a1', 0, 50),
      a2: await lesson(moduleA.id, 'a2', 1, 40),
      b1: await lesson(moduleB.id, 'b1', 0, 60),
      moduleA: moduleA.id,
      moduleB: moduleB.id,
      course: course.id,
    };
    await lesson(moduleA.id, 'draft', 2, 70, 'DRAFT'); // unpublished: never blocks module completion
    token = (await http().post('/api/v1/auth/login').send(STUDENT).expect(200)).body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('a first-try pass pays the lesson XP plus the +20 bonus, in the same response', async () => {
    const r = await attempt(ids.a1, true);
    expect(learning(r.rewards)).toEqual([{ source: 'LESSON', amount: 50 }, { source: 'QUIZ_FIRST_TRY', amount: 20 }]);
    expect(r.rewards.xpAwarded).toBe(r.rewards.items.reduce((s: number, i: { amount: number }) => s + i.amount, 0));
    expect(r.rewards.level.totalXp).toBe(await totalXp());
    expect(await learningLedger()).toEqual([
      { source: 'LESSON', sourceId: ids.a1, amount: 50 },
      { source: 'QUIZ_FIRST_TRY', sourceId: ids.a1, amount: 20 },
    ]);
  });

  it('a failed attempt pays nothing; passing later pays the lesson XP without the bonus', async () => {
    expect(learning((await attempt(ids.a1, false)).rewards)).toEqual([]);
    expect(await learningLedger()).toEqual([]);
    const r = await attempt(ids.a1, true);
    expect(learning(r.rewards)).toEqual([{ source: 'LESSON', amount: 50 }]);
    expect(await learningLedger()).toEqual([{ source: 'LESSON', sourceId: ids.a1, amount: 50 }]);
  });

  it('module and course completion pay +100 and +300 once, with a level-up', async () => {
    await attempt(ids.a1, true);
    const a2 = await attempt(ids.a2, true); // 40 + 20 + module A 100
    expect(learning(a2.rewards)).toEqual([{ source: 'LESSON', amount: 40 }, { source: 'QUIZ_FIRST_TRY', amount: 20 }, { source: 'MODULE', amount: 100 }]);
    const b1 = await attempt(ids.b1, true); // 60 + 20 + module B 100 + course 300
    expect(learning(b1.rewards)).toEqual([
      { source: 'LESSON', amount: 60 },
      { source: 'QUIZ_FIRST_TRY', amount: 20 },
      { source: 'MODULE', amount: 100 },
      { source: 'COURSE', amount: 300 },
    ]);
    expect(b1.rewards.levelBefore).toBeLessThan(b1.rewards.level.level); // level-up
    expect(b1.rewards.level.totalXp).toBe(await totalXp());
    const rows = await ledger();
    expect(rows.filter((r) => r.source === 'MODULE').map((r) => r.sourceId).sort()).toEqual([ids.moduleA, ids.moduleB].sort());
    expect(rows.filter((r) => r.source === 'COURSE')).toEqual([{ source: 'COURSE', sourceId: ids.course, amount: 300 }]);
  });

  it('totalXp always equals the ledger sum', async () => {
    await attempt(ids.a1, false);
    await attempt(ids.a1, true);
    await attempt(ids.a2, true);
    const sum = (await ledger()).reduce((s, r) => s + r.amount, 0);
    expect(await totalXp()).toBe(sum);
  });

  it('the same event never pays twice, even when awarded in parallel (spec §17.6)', async () => {
    const xp = app.get(GamificationService);
    const item = { source: 'LESSON' as const, sourceId: ids.a1, amount: 50 };
    const runs = await Promise.all(
      Array.from({ length: 5 }, () =>
        prisma.$transaction(async (tx) => {
          await xp.lockStudent(tx, studentId);
          return xp.award(tx, studentId, [item, item]);
        }),
      ),
    );
    expect(runs.flat()).toHaveLength(1);
    expect(await totalXp()).toBe(50);
    expect(await prisma.xpTransaction.count()).toBe(1);
    // A later real pass of that lesson adds only the bonus that was not paid yet.
    const r = await attempt(ids.a1, true);
    expect(learning(r.rewards)).toEqual([{ source: 'QUIZ_FIRST_TRY', amount: 20 }]);
    expect(await learningLedger()).toHaveLength(2);
  });

  it('parallel double submit of a passing attempt pays once', async () => {
    await prisma.lessonProgress.create({ data: { studentId, lessonId: ids.a1, status: 'VIDEO_WATCHED', videoWatchedAt: new Date() } });
    const a = (await post(`/lessons/${ids.a1}/quiz/attempts`).expect(201)).body.data;
    const q = await prisma.question.findUniqueOrThrow({ where: { id: a.questions[0].id }, include: { options: true } });
    const body = { answers: [{ questionId: q.id, optionIds: [q.options.find((o) => o.isCorrect)!.id] }] };
    const results = await Promise.all(Array.from({ length: 4 }, () => post(`/attempts/${a.id}/submit`, body)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(await learningLedger()).toHaveLength(2);
    const sum = (await ledger()).reduce((s, r) => s + r.amount, 0);
    expect(await totalXp()).toBe(sum);
    // Missions and achievements of that one submission are paid once too.
    expect((await ledger()).filter((r) => r.source === 'MISSION')).toHaveLength(2);
  });

  it('a lesson worth 0 XP pays no lesson row; re-reading an attempt shows no rewards', async () => {
    await prisma.lesson.update({ where: { id: ids.a1 }, data: { xpReward: 0 } });
    const r = await attempt(ids.a1, true);
    expect(learning(r.rewards)).toEqual([{ source: 'QUIZ_FIRST_TRY', amount: 20 }]);
    const reread = await http().get(`/api/v1/attempts/${r.id}`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(reread.body.data.rewards).toBeNull();
  });
});
