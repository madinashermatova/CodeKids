import { INestApplication } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { listRoutes } from './support/routes';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 3 admin access sweep: every /admin route, found from controller metadata (so routes
 * added later are covered automatically), is SUPER_ADMIN-only, refuses students and
 * deactivated admins before touching the request, and admin reads never leak secrets.
 */
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const SECRET_PATTERN = /passwordHash|tokenHash|refreshToken|\$argon2/;

describe('Admin access sweep (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const adminRoutes = () => listRoutes(app).filter((r) => r.path.startsWith('/admin'));
  const call = (method: string, path: string, token: string) =>
    http()[method.toLowerCase() as 'get']('/api/v1' + path.replace(/:[^/]+/g, randomUUID()))
      .set('Authorization', `Bearer ${token}`)
      .send({});
  const login = async (who: { username: string; password: string }) =>
    (await http().post('/api/v1/auth/login').send(who).expect(200)).body.data.accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, DiscoveryModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue(rateLimits)
      .compile();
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('every /admin route is declared SUPER_ADMIN-only and none is public', () => {
    const routes = adminRoutes();
    expect(routes.length).toBeGreaterThanOrEqual(40); // the scan really sees the admin API
    const wrong = routes.filter((r) => r.isPublic || JSON.stringify(r.roles) !== JSON.stringify(['SUPER_ADMIN'])).map((r) => r.key);
    expect(wrong).toEqual([]);
  });

  it('every /admin route answers 403 FORBIDDEN to a student, before validation or lookups', async () => {
    const token = await login(STUDENT);
    for (const r of adminRoutes()) {
      const res = await call(r.method, r.path, token);
      expect({ route: r.key, status: res.status, code: res.body.error?.code }).toEqual({ route: r.key, status: 403, code: 'FORBIDDEN' });
    }
    // Nothing was written on the student's behalf.
    expect(await prisma.course.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: { notIn: ['LOGIN_SUCCEEDED'] } } })).toBe(0);
  });

  it('a deactivated admin is shut out of every /admin route at once', async () => {
    const token = await login(ADMIN);
    await prisma.user.update({ where: { username: ADMIN.username }, data: { isActive: false } });
    for (const r of adminRoutes()) {
      const res = await call(r.method, r.path, token);
      expect({ route: r.key, status: res.status }).toEqual({ route: r.key, status: 401 });
    }
  });

  it('admin reads return 200 and never contain password hashes or tokens', async () => {
    const token = await login(ADMIN);
    // Some real content so list endpoints are not empty.
    const auth = { Authorization: `Bearer ${token}` };
    const course = (await http().post('/api/v1/admin/courses').set(auth).send({ slug: 'web-basics', title: 'Web basics' }).expect(201)).body.data;
    const mod = (await http().post(`/api/v1/admin/courses/${course.id}/modules`).set(auth).send({ title: 'HTML' }).expect(201)).body.data;
    const lesson = (await http().post(`/api/v1/admin/modules/${mod.id}/lessons`).set(auth).send({ title: 'Tags' }).expect(201)).body.data;
    await http()
      .post(`/api/v1/admin/lessons/${lesson.id}/quiz/questions`)
      .set(auth)
      .send({ type: 'TRUE_FALSE', prompt: 'HTML is a language.', options: [{ text: 'True', isCorrect: true }, { text: 'False', isCorrect: false }] })
      .expect(201);
    const student = await prisma.user.findUniqueOrThrow({ where: { username: STUDENT.username } });
    const ids: Record<string, string> = { courseId: course.id, moduleId: mod.id, lessonId: lesson.id };

    const reads = adminRoutes().filter((r) => r.method === 'GET');
    expect(reads.length).toBeGreaterThanOrEqual(8);
    for (const r of reads) {
      // ":id" means the item named by the segment before it (students/:id, modules/:id…).
      const byCollection: Record<string, string> = { students: student.id, courses: course.id, modules: mod.id, lessons: lesson.id };
      const path = r.path.replace(/\/([a-z-]+)\/:([^/]+)/g, (_, coll: string, name: string) => `/${coll}/${name === 'id' ? (byCollection[coll] ?? randomUUID()) : (ids[name] ?? randomUUID())}`);
      const res = await http().get('/api/v1' + path).set(auth);
      expect({ route: r.key, status: res.status }).toEqual({ route: r.key, status: 200 });
      expect(JSON.stringify(res.body)).not.toMatch(SECRET_PATTERN);
    }
  });
});
