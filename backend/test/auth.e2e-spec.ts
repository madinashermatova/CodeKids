import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { ROTATION_GRACE_MS } from '../src/auth/session.service';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

const ORIGIN = 'http://localhost:4200';
const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };
const ADMIN = { username: 'admin', password: 'correct-horse-staple' };

/** Extracts the ck_refresh cookie value and its attributes from a response. */
function refreshCookie(res: request.Response): { value: string; raw: string } | null {
  const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('ck_refresh='));
  if (!raw) return null;
  return { value: raw.split(';')[0].slice('ck_refresh='.length), raw };
}

describe('Auth (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const rateLimits = new ResettableThrottlerStorage();
  let studentId: string;
  const http = () => request(app.getHttpServer());

  const login = (creds = STUDENT) => http().post('/api/v1/auth/login').send(creds);
  const refresh = (token: string, origin: string | null = ORIGIN) => {
    const r = http().post('/api/v1/auth/refresh').set('Cookie', `ck_refresh=${token}`);
    return origin ? r.set('Origin', origin) : r;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    const student = await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await hasher.hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
      },
    });
    studentId = student.id;
    await prisma.user.create({
      data: { username: ADMIN.username, passwordHash: await hasher.hash(ADMIN.password), role: 'SUPER_ADMIN' },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('login', () => {
    it('returns an access token, the user, and a hardened refresh cookie', async () => {
      const res = await login().expect(200);
      expect(res.body.data).toMatchObject({
        expiresIn: 900,
        user: { id: studentId, username: STUDENT.username, role: 'STUDENT', displayName: 'Aziza K.' },
      });
      expect(res.body.data.accessToken.split('.')).toHaveLength(3);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);

      const cookie = refreshCookie(res)!;
      expect(cookie.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(cookie.raw).toMatch(/HttpOnly/);
      expect(cookie.raw).toMatch(/SameSite=Strict/);
      expect(cookie.raw).toMatch(/Path=\/api\/v1\/auth/);

      // Only the hash is stored.
      const session = await prisma.session.findFirstOrThrow({ where: { userId: studentId } });
      expect(session.refreshTokenHash).not.toBe(cookie.value);
      expect(await prisma.auditLog.count({ where: { action: 'LOGIN_SUCCEEDED', entityId: studentId } })).toBe(1);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: studentId } })).lastLoginAt).not.toBeNull();
    });

    it('accepts the username case-insensitively', async () => {
      await login({ ...STUDENT, username: 'AZIZA.K' }).expect(200);
    });

    it('gives the same generic error for a wrong password and an unknown user', async () => {
      const wrong = await login({ ...STUDENT, password: 'wrong-password' }).expect(401);
      const unknown = await login({ username: 'nobody', password: 'whatever-123' }).expect(401);
      for (const res of [wrong, unknown]) {
        expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
        expect(res.body.error.message).toBe('Username or password is incorrect.');
        expect(refreshCookie(res)).toBeNull();
      }
      const failures = await prisma.auditLog.findMany({ where: { action: 'LOGIN_FAILED' } });
      expect(failures.map((f) => (f.metadata as { reason: string }).reason).sort()).toEqual(['bad_password', 'unknown_user']);
      expect(JSON.stringify(failures)).not.toContain('wrong-password');
    });

    it('reports a disabled account only after a correct password', async () => {
      await prisma.user.update({ where: { id: studentId }, data: { isActive: false } });
      expect((await login({ ...STUDENT, password: 'wrong-password' }).expect(401)).body.error.code).toBe('INVALID_CREDENTIALS');
      expect((await login().expect(403)).body.error.code).toBe('ACCOUNT_DISABLED');
    });

    it('validates the body and rejects extra fields', async () => {
      const res = await http().post('/api/v1/auth/login').send({ username: 'x', password: 'y'.repeat(129), role: 'SUPER_ADMIN' }).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual(['password', 'role']);
    });
  });

  describe('access guard and /me', () => {
    it('is default-deny: /me needs a valid bearer token', async () => {
      expect((await http().get('/api/v1/me').expect(401)).body.error.code).toBe('UNAUTHENTICATED');
      await http().get('/api/v1/me').set('Authorization', 'Bearer not.a.jwt').expect(401);
      await http().get('/api/v1/health').expect(200); // @Public
    });

    it('returns the own profile without private secrets', async () => {
      const { accessToken } = (await login().expect(200)).body.data;
      const res = await http().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(200);
      expect(res.body.data).toMatchObject({
        id: studentId,
        role: 'STUDENT',
        profile: { firstName: 'Aziza', publicDisplayName: 'Aziza K.', locale: 'uz' },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|refreshTokenHash|argon2/);
    });

    it('a student changes only their avatar theme (P4-6)', async () => {
      const { accessToken } = (await login().expect(200)).body.data;
      const put = (body: object, token = accessToken) => http().put('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`).send(body);
      const res = await put({ theme: 'dragon' }).expect(200);
      expect(res.body.data.profile).toMatchObject({ firstName: 'Aziza', publicDisplayName: 'Aziza K.', avatarConfig: { theme: 'dragon' } });

      // Unknown themes and any other field are rejected; nothing changes.
      expect((await put({ theme: 'mickey' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
      await put({ theme: 'fox', firstName: 'Hacker' }).expect(400);
      await put({ theme: 'fox', avatarConfig: { x: 1 } }).expect(400);
      const me = (await http().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(200)).body.data;
      expect(me.profile).toMatchObject({ firstName: 'Aziza', avatarConfig: { theme: 'dragon' } });

      await http().put('/api/v1/me/avatar').send({ theme: 'fox' }).expect(401);
      const admin = (await login(ADMIN).expect(200)).body.data.accessToken;
      expect((await put({ theme: 'fox' }, admin).expect(403)).body.error.code).toBe('FORBIDDEN');
    });

    it('a student chooses the interface language; only en, uz and ru, only their own (P11-3)', async () => {
      const { accessToken } = (await login().expect(200)).body.data;
      const other = await prisma.user.findUniqueOrThrow({ where: { username: ADMIN.username } });
      const put = (body: object, token = accessToken) => http().put('/api/v1/me/locale').set('Authorization', `Bearer ${token}`).send(body);
      const before = await prisma.studentProfile.findMany({ select: { userId: true, locale: true }, orderBy: { userId: 'asc' } });

      for (const locale of ['ru', 'uz', 'en']) {
        const res = await put({ locale }).expect(200);
        expect(res.body.data.profile.locale).toBe(locale);
        const me = (await http().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(200)).body.data;
        expect(me.profile).toMatchObject({ locale, firstName: 'Aziza', avatarConfig: expect.anything() });
      }

      // Anything else is refused and changes nothing.
      for (const bad of [{ locale: 'de' }, { locale: 'RU' }, { locale: '' }, { locale: null }, {}, { locale: 'ru', firstName: 'Hacker' }]) {
        expect((await put(bad).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
      }
      const after = await prisma.studentProfile.findMany({ select: { userId: true, locale: true }, orderBy: { userId: 'asc' } });
      expect(after.filter((p) => before.find((b) => b.userId === p.userId)?.locale !== p.locale)).toHaveLength(1); // only Aziza's moved, and the failed attempts left her on 'en'
      expect((await prisma.studentProfile.findFirstOrThrow({ where: { firstName: 'Aziza' } })).locale).toBe('en');

      await http().put('/api/v1/me/locale').send({ locale: 'ru' }).expect(401);
      const admin = (await login(ADMIN).expect(200)).body.data.accessToken;
      expect((await put({ locale: 'ru' }, admin).expect(403)).body.error.code).toBe('FORBIDDEN');
      expect(other.role).toBe('SUPER_ADMIN');
    });

    it('rejects a token signed with another key or a forged role', async () => {
      const { accessToken } = (await login().expect(200)).body.data;
      const [h, p] = accessToken.split('.');
      const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
      const forged = Buffer.from(JSON.stringify({ ...claims, role: 'SUPER_ADMIN' })).toString('base64url');
      await http().get('/api/v1/me').set('Authorization', `Bearer ${h}.${forged}.${accessToken.split('.')[2]}`).expect(401);
      const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      await http().get('/api/v1/me').set('Authorization', `Bearer ${none}.${p}.`).expect(401);
    });

    it('cuts off access tokens immediately when the account is deactivated', async () => {
      const { accessToken } = (await login().expect(200)).body.data;
      await prisma.user.update({ where: { id: studentId }, data: { isActive: false } });
      await http().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(401);
    });
  });

  describe('refresh rotation', () => {
    it('rotates the refresh token and keeps the absolute expiry', async () => {
      const first = refreshCookie(await login().expect(200))!;
      const before = await prisma.session.findFirstOrThrow({ where: { userId: studentId } });

      const res = await refresh(first.value).expect(200);
      const second = refreshCookie(res)!;
      expect(second.value).not.toBe(first.value);
      expect(res.body.data.user.displayName).toBe('Aziza K.');

      const sessions = await prisma.session.findMany({ where: { familyId: before.familyId }, orderBy: { createdAt: 'asc' } });
      expect(sessions).toHaveLength(2);
      expect(sessions[0].revokedAt).not.toBeNull();
      expect(sessions[1].revokedAt).toBeNull();
      expect(sessions[1].expiresAt.getTime()).toBe(before.expiresAt.getTime());
    });

    it('tolerates a concurrent refresh with the same token (two tabs)', async () => {
      const first = refreshCookie(await login().expect(200))!;
      const [a, b] = await Promise.all([refresh(first.value), refresh(first.value)]);
      expect([a.status, b.status]).toEqual([200, 200]);
    });

    it('detects reuse of a rotated token and revokes the whole family', async () => {
      const first = refreshCookie(await login().expect(200))!;
      const res = await refresh(first.value).expect(200);
      const { accessToken } = res.body.data;
      const second = refreshCookie(res)!;

      // Pretend the rotation happened longer ago than the grace window (attacker replays later).
      await prisma.session.updateMany({
        where: { userId: studentId, revokedAt: { not: null } },
        data: { revokedAt: new Date(Date.now() - ROTATION_GRACE_MS - 1000) },
      });

      const reuse = await refresh(first.value).expect(401);
      expect(refreshCookie(reuse)?.raw).toMatch(/Expires=Thu, 01 Jan 1970/);
      expect(await prisma.session.count({ where: { userId: studentId } })).toBe(0);
      expect(await prisma.auditLog.count({ where: { action: 'REFRESH_TOKEN_REUSE_DETECTED' } })).toBe(1);

      // The legitimate holder is logged out too, including the current access token.
      await refresh(second.value).expect(401);
      await http().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(401);
    });

    it('rejects an expired session with SESSION_EXPIRED', async () => {
      const first = refreshCookie(await login().expect(200))!;
      await prisma.session.updateMany({ where: { userId: studentId }, data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await refresh(first.value).expect(401)).body.error.code).toBe('SESSION_EXPIRED');
    });

    it('requires the frontend Origin and a cookie', async () => {
      const first = refreshCookie(await login().expect(200))!;
      expect((await refresh(first.value, 'https://evil.example').expect(403)).body.error.code).toBe('FORBIDDEN');
      await refresh(first.value, null).expect(403);
      await http().post('/api/v1/auth/refresh').set('Origin', ORIGIN).expect(401);
      await refresh('garbage').expect(401);
    });
  });

  describe('logout', () => {
    it('deletes the session family, clears the cookie and kills the access token', async () => {
      const res = await login().expect(200);
      const { accessToken } = res.body.data;
      const cookie = refreshCookie(res)!;

      const out = await http().post('/api/v1/auth/logout').set('Origin', ORIGIN).set('Cookie', `ck_refresh=${cookie.value}`).expect(204);
      expect(refreshCookie(out)?.raw).toMatch(/Expires=Thu, 01 Jan 1970/);
      expect(await prisma.session.count({ where: { userId: studentId } })).toBe(0);
      await http().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(401);
      await refresh(cookie.value).expect(401);
      expect(await prisma.auditLog.count({ where: { action: 'LOGOUT' } })).toBe(1);
    });

    it('logging out one device leaves other devices signed in', async () => {
      const phone = refreshCookie(await login().expect(200))!;
      const laptop = refreshCookie(await login().expect(200))!;
      await http().post('/api/v1/auth/logout').set('Origin', ORIGIN).set('Cookie', `ck_refresh=${phone.value}`).expect(204);
      await refresh(laptop.value).expect(200);
    });

    it('is idempotent without a cookie', async () => {
      await http().post('/api/v1/auth/logout').set('Origin', ORIGIN).expect(204);
    });
  });
});
