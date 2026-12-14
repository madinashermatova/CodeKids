import { Controller, Get, INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { RATE_LIMITS, RATE_LIMIT_MESSAGE } from '../src/auth/rate-limit';
import { Roles } from '../src/auth/roles.decorator';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

// Test-only routes standing in for the real admin/student endpoints of later phases.
@Roles('SUPER_ADMIN')
@Controller('admin/__test')
class AdminOnlyController {
  @Get()
  ok() {
    return { data: 'admin' };
  }
}

@Controller('admin/__forgot-roles')
class AdminWithoutRolesController {
  @Get()
  ok() {
    return { data: 'should never be reachable' };
  }
}

@Controller('__test/student')
class StudentController {
  @Roles('STUDENT')
  @Get('only')
  studentOnly() {
    return { data: 'student' };
  }

  @Get('any')
  anySignedIn() {
    return { data: 'any' };
  }
}

const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };

describe('Access control and rate limits (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());
  const tokenFor = async (creds: typeof STUDENT) =>
    (await http().post('/api/v1/auth/login').send(creds).expect(200)).body.data.accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [AdminOnlyController, AdminWithoutRolesController, StudentController],
    })
      .overrideProvider(ThrottlerStorage)
      .useValue(rateLimits)
      .compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    rateLimits.reset(); // fresh counters: every test request comes from the same IP
    await resetTestDatabase(prisma);
    const hasher = new PasswordHasher();
    await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await hasher.hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
      },
    });
    await prisma.user.create({
      data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('roles', () => {
    it('admin routes: 401 anonymous, 403 student, 200 admin', async () => {
      await http().get('/api/v1/admin/__test').expect(401);
      const student = await tokenFor(STUDENT);
      const res = await http().get('/api/v1/admin/__test').set('Authorization', `Bearer ${student}`).expect(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      const admin = await tokenFor(ADMIN);
      expect((await http().get('/api/v1/admin/__test').set('Authorization', `Bearer ${admin}`).expect(200)).body.data).toBe('admin');
    });

    it('an /admin controller without @Roles is denied even to the admin', async () => {
      const admin = await tokenFor(ADMIN);
      await http().get('/api/v1/admin/__forgot-roles').set('Authorization', `Bearer ${admin}`).expect(403);
    });

    it('student-only routes reject the admin; unrestricted routes admit any signed-in user', async () => {
      const student = await tokenFor(STUDENT);
      const admin = await tokenFor(ADMIN);
      await http().get('/api/v1/__test/student/only').set('Authorization', `Bearer ${student}`).expect(200);
      await http().get('/api/v1/__test/student/only').set('Authorization', `Bearer ${admin}`).expect(403);
      await http().get('/api/v1/__test/student/any').set('Authorization', `Bearer ${admin}`).expect(200);
      await http().get('/api/v1/__test/student/any').expect(401);
    });

    it('uses the role from the database, not from the token', async () => {
      const token = await tokenFor(ADMIN);
      // A role change takes effect on the next request, without a new token.
      await prisma.user.update({ where: { username: ADMIN.username }, data: { role: 'STUDENT' } });
      await http().get('/api/v1/admin/__test').set('Authorization', `Bearer ${token}`).expect(403);
    });
  });

  describe('login rate limits', () => {
    it(`blocks the ${RATE_LIMITS.loginUser.limit + 1}th attempt for one IP + username`, async () => {
      for (let i = 0; i < RATE_LIMITS.loginUser.limit; i++) {
        await http().post('/api/v1/auth/login').send({ ...STUDENT, password: 'wrong-password' }).expect(401);
      }
      // Even the correct password is refused while blocked.
      const res = await http().post('/api/v1/auth/login').send(STUDENT).expect(429);
      expect(res.body.error).toMatchObject({ code: 'RATE_LIMITED', message: RATE_LIMIT_MESSAGE });
      expect(Number(res.headers['retry-after-loginuser'] ?? res.headers['retry-after'])).toBeGreaterThan(0);

      // Another username from the same IP (a classmate) is not affected.
      await http().post('/api/v1/auth/login').send(ADMIN).expect(200);
      // The username key is case-insensitive.
      await http().post('/api/v1/auth/login').send({ ...STUDENT, username: 'AZIZA.K' }).expect(429);
    });

    it(`caps a whole IP at ${RATE_LIMITS.loginIp.limit} attempts, counting malformed requests`, async () => {
      // Malformed bodies are rejected by validation (fast) but still counted: guards run first.
      for (let i = 0; i < RATE_LIMITS.loginIp.limit; i++) {
        await http().post('/api/v1/auth/login').send({ username: `kid${i}` }).expect(400);
      }
      await http().post('/api/v1/auth/login').send(ADMIN).expect(429);
    });

    it('does not rate-limit ordinary authenticated routes', async () => {
      const token = await tokenFor(STUDENT);
      for (let i = 0; i < 15; i++) {
        await http().get('/api/v1/me').set('Authorization', `Bearer ${token}`).expect(200);
      }
    });
  });
});
