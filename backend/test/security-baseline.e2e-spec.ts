import { INestApplication, RequestMethod } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryModule, DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordHasher } from '../src/auth/password-hasher';
import { IS_PUBLIC } from '../src/auth/public.decorator';
import { PrismaService } from '../src/database/prisma.service';
import { ResettableThrottlerStorage, ThrottlerStorage } from './support/rate-limit';
import { resetTestDatabase } from './support/test-db';

/**
 * Phase 2 security baseline: which routes are public, what a forged or stale access token
 * gets, and that no response carries secrets. Adding a public route makes this suite fail
 * until the allow-list below is updated on purpose.
 */
const PUBLIC_ROUTES = ['GET /health', 'POST /auth/login', 'POST /auth/logout', 'POST /auth/refresh'];

const STUDENT = { username: 'aziza.k', password: 'river-blue-42' };

interface Route {
  readonly key: string;
  readonly method: string;
  readonly path: string;
  readonly isPublic: boolean;
}

function listRoutes(app: INestApplication): Route[] {
  const discovery = app.get(DiscoveryService);
  const scanner = app.get(MetadataScanner);
  const reflector = app.get(Reflector);
  const routes: Route[] = [];
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper;
    if (!instance || !metatype) continue;
    const base = String(Reflect.getMetadata(PATH_METADATA, metatype) ?? '');
    const proto = Object.getPrototypeOf(instance) as object;
    for (const name of scanner.getAllMethodNames(proto)) {
      const handler = (proto as Record<string, unknown>)[name] as (...args: unknown[]) => unknown;
      const sub = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
      if (sub === undefined) continue;
      const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod];
      const path = ('/' + [base, sub].filter((p) => p && p !== '/').join('/')).replace(/\/+/g, '/');
      routes.push({
        key: `${method} ${path}`,
        method,
        path,
        isPublic: reflector.getAllAndOverride<boolean>(IS_PUBLIC, [handler, metatype]) === true,
      });
    }
  }
  return routes.sort((a, b) => a.key.localeCompare(b.key));
}

describe('Security baseline (e2e, test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let secret: string;
  let studentId: string;
  const rateLimits = new ResettableThrottlerStorage();
  const http = () => request(app.getHttpServer());

  /** A real session's claims, so each case changes exactly one thing. */
  async function realClaims() {
    const res = await http().post('/api/v1/auth/login').send(STUDENT).expect(200);
    const token = res.body.data.accessToken as string;
    return { token, claims: jwt.decode(token) as jwt.JwtPayload };
  }
  const me = (token: string) => http().get('/api/v1/me').set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, DiscoveryModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue(rateLimits)
      .compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
    prisma = app.get(PrismaService);
    secret = app.get(ConfigService).getOrThrow<string>('JWT_ACCESS_SECRET');
  });

  beforeEach(async () => {
    rateLimits.reset();
    await resetTestDatabase(prisma);
    const student = await prisma.user.create({
      data: {
        username: STUDENT.username,
        passwordHash: await new PasswordHasher().hash(STUDENT.password),
        role: 'STUDENT',
        studentProfile: { create: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.' } },
      },
    });
    studentId = student.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('route inventory', () => {
    it('only the agreed routes are public', () => {
      const routes = listRoutes(app);
      expect(routes.length).toBeGreaterThan(PUBLIC_ROUTES.length);
      expect(routes.filter((r) => r.isPublic).map((r) => r.key)).toEqual(PUBLIC_ROUTES);
    });

    it('every other route answers 401 to an anonymous caller', async () => {
      const closed = listRoutes(app).filter((r) => !r.isPublic);
      expect(closed.map((r) => r.key)).toContain('GET /me'); // the scan really sees the routes
      for (const r of closed) {
        const path = '/api/v1' + r.path.replace(/:[^/]+/g, randomUUID());
        const res = await http()[r.method.toLowerCase() as 'get'](path);
        expect({ route: r.key, status: res.status, code: res.body.error?.code }).toEqual({
          route: r.key,
          status: 401,
          code: 'UNAUTHENTICATED',
        });
      }
    });
  });

  describe('access token forgery and staleness', () => {
    it('control: an untouched token works', async () => {
      const { token } = await realClaims();
      await me(token).expect(200);
    });

    type Claims = jwt.JwtPayload;
    const sign = (c: Claims, algorithm: jwt.Algorithm = 'HS256') => jwt.sign(c, secret, { algorithm });
    const now = () => Math.floor(Date.now() / 1000);
    const cases: [string, (c: Claims) => string][] = [
      ['expired', (c) => sign({ ...c, exp: now() - 5 })],
      ['wrong issuer', (c) => sign({ ...c, iss: 'someone-else' })],
      ['wrong audience', (c) => sign({ ...c, aud: 'other-app' })],
      ['another algorithm (HS512, same key)', (c) => sign(c, 'HS512')],
      ['no signature (alg none)', (c) => jwt.sign(c, null, { algorithm: 'none' })],
      ['an unknown user', (c) => sign({ ...c, sub: randomUUID() })],
      ['a session family that does not exist', (c) => sign({ ...c, fid: randomUUID() })],
      ['no family id', (c) => sign({ ...c, fid: undefined })],
    ];

    it.each(cases)('rejects a token with %s', async (_case, forge) => {
      const { claims } = await realClaims();
      const res = await me(forge(claims)).expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects a non-Bearer scheme and garbage', async () => {
      const { token } = await realClaims();
      await http().get('/api/v1/me').set('Authorization', `Basic ${token}`).expect(401);
      await http().get('/api/v1/me').set('Authorization', 'Bearer not.a.jwt').expect(401);
      await http().get('/api/v1/me').set('Authorization', 'Bearer').expect(401);
    });

    it('a token stops working as soon as its session is revoked server-side', async () => {
      const { token } = await realClaims();
      await prisma.session.deleteMany({ where: { userId: studentId } });
      await me(token).expect(401);
    });
  });

  describe('responses never carry secrets', () => {
    it('login, refresh and /me expose no hashes or the refresh token', async () => {
      const login = await http().post('/api/v1/auth/login').send(STUDENT).expect(200);
      const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
      const refresh = await http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .set('Origin', app.get(ConfigService).getOrThrow<string>('FRONTEND_ORIGIN'))
        .expect(200);
      const profile = await me(login.body.data.accessToken).expect(200);
      const refreshValue = cookie.split('=')[1];
      for (const body of [login.text, refresh.text, profile.text]) {
        expect(body).not.toMatch(/\$argon2|passwordHash|tokenHash|familyId/i);
        expect(body).not.toContain(refreshValue);
      }
    });
  });
});
