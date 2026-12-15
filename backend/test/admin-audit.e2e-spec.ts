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

describe('Admin — audit log (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  let adminId: string;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const get = (url: string, token = admin) => http().get(API + url).set('Authorization', `Bearer ${token}`);
  const post = (url: string, body: object) => http().post(API + url).set('Authorization', `Bearer ${admin}`).send(body);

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
    adminId = (await prisma.user.create({ data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' } })).id;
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
    await get('/audit-logs', student).expect(403);
    await get('/audit-logs/filters', student).expect(403);
    await http().get(`${API}/audit-logs`).expect(401);
  });

  it('lists newest first with the actor and a readable entity name', async () => {
    await http().post('/api/v1/auth/login').send({ username: 'admin', password: 'wrong-password-1' }).expect(401);
    const course = (await post('/courses', { slug: 'web-basics', title: 'Web basics' }).expect(201)).body.data;
    const res = await get('/audit-logs').expect(200);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 50, total: 3 });
    expect(res.body.data.map((e: { action: string }) => e.action)).toEqual(['CONTENT_CREATED', 'LOGIN_FAILED', 'LOGIN_SUCCEEDED']);
    const [created, failed] = res.body.data;
    expect(created).toMatchObject({
      action: 'CONTENT_CREATED',
      entityType: 'Course',
      entityId: course.id,
      entityLabel: 'Web basics',
      actor: { id: adminId, username: 'admin', role: 'SUPER_ADMIN' },
    });
    expect(failed).toMatchObject({ action: 'LOGIN_FAILED', entityLabel: 'admin', actor: null, metadata: { reason: 'bad_password' } });
    // Only the documented fields; no password hashes or other user data.
    expect(Object.keys(created).sort()).toEqual(['action', 'actor', 'createdAt', 'entityId', 'entityLabel', 'entityType', 'id', 'ip', 'metadata']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2|\$argon/);
  });

  it('filters by action, entity, actor and dates', async () => {
    const course = (await post('/courses', { slug: 'web-basics', title: 'Web basics' }).expect(201)).body.data;
    await post('/courses', { slug: 'js-start', title: 'JS start' }).expect(201);
    const old = await prisma.auditLog.create({ data: { action: 'LOGOUT', entityType: 'User', entityId: adminId, actorId: adminId, createdAt: new Date('2026-01-10T12:00:00Z') } });

    const byAction = (await get('/audit-logs?action=CONTENT_CREATED').expect(200)).body;
    expect(byAction.meta.total).toBe(2);
    const byEntity = (await get(`/audit-logs?entityType=Course&entityId=${course.id}`).expect(200)).body;
    expect(byEntity.data.map((e: { entityLabel: string }) => e.entityLabel)).toEqual(['Web basics']);
    expect((await get(`/audit-logs?actorId=${adminId}&action=LOGOUT`).expect(200)).body.data[0].id).toBe(old.id);

    const day = (await get('/audit-logs?from=2026-01-10&to=2026-01-10').expect(200)).body;
    expect(day.data.map((e: { id: string }) => e.id)).toEqual([old.id]);
    expect((await get('/audit-logs?to=2026-01-09').expect(200)).body.meta.total).toBe(0);
  });

  it('pages through results', async () => {
    for (let i = 0; i < 5; i++) await post('/courses', { slug: `c-${i}`, title: `Course ${i}` }).expect(201);
    const p1 = (await get('/audit-logs?action=CONTENT_CREATED&pageSize=2').expect(200)).body;
    const p3 = (await get('/audit-logs?action=CONTENT_CREATED&pageSize=2&page=3').expect(200)).body;
    expect(p1.meta).toEqual({ page: 1, pageSize: 2, total: 5 });
    expect(p1.data.map((e: { entityLabel: string }) => e.entityLabel)).toEqual(['Course 4', 'Course 3']);
    expect(p3.data.map((e: { entityLabel: string }) => e.entityLabel)).toEqual(['Course 0']);
  });

  it('rejects bad filters', async () => {
    const res = await get('/audit-logs?pageSize=500&action=drop table&actorId=me&from=yesterday&extra=1').expect(400);
    expect(res.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual(['action', 'actorId', 'extra', 'from', 'pageSize']);
    const order = await get('/audit-logs?from=2026-02-01&to=2026-01-01').expect(400);
    expect(order.body.error.details).toEqual([{ field: 'to', issue: 'must not be before "from"' }]);
    const fake = await get('/audit-logs?from=2026-02-31').expect(400);
    expect(fake.body.error.details).toEqual([{ field: 'from', issue: 'is not a real date' }]);
  });

  it('keeps the label empty for deleted content', async () => {
    const course = (await post('/courses', { slug: 'temp', title: 'Temp' }).expect(201)).body.data;
    await http().delete(`${API}/courses/${course.id}`).set('Authorization', `Bearer ${admin}`).expect(204);
    const rows = (await get(`/audit-logs?entityType=Course&entityId=${course.id}`).expect(200)).body.data;
    expect(rows.map((e: { action: string; entityLabel: string | null }) => [e.action, e.entityLabel])).toEqual([
      ['CONTENT_DELETED', null],
      ['CONTENT_CREATED', null],
    ]);
    expect(rows[0].metadata).toMatchObject({ title: 'Temp' });
  });

  it('lists the actions and entity types that occur, for the filter menus', async () => {
    await post('/courses', { slug: 'web-basics', title: 'Web basics' }).expect(201);
    const f = (await get('/audit-logs/filters').expect(200)).body.data;
    expect(f).toEqual({ actions: ['CONTENT_CREATED', 'LOGIN_SUCCEEDED'], entityTypes: ['Course', 'User'] });
  });
});
