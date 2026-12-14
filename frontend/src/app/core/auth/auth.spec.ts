import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom } from 'rxjs';
import { ApiError, toApiError } from '../api/api-error';
import { apiErrorInterceptor } from '../api/api-error.interceptor';
import { AUTH_URLS } from './auth-api';
import { authGuard, guestGuard, roleGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { AuthResult, SessionUser } from './auth.models';
import { safeReturnUrl } from './auth-routes';
import { AuthService } from './auth.service';

// Response shapes copied from the backend contract (docs/API.md) — not mock data for the UI.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const result = (token: string, user: SessionUser = STUDENT): { data: AuthResult } => ({
  data: { accessToken: token, expiresIn: 900, user },
});
const apiError = (code: string, message: string) => ({ error: { code, message, details: [], requestId: 'req-1' } });
const UNAUTHORIZED = { status: 401, statusText: 'Unauthorized' };

@Component({ template: 'page' })
class Page {}

const tick = () => new Promise<void>((r) => setTimeout(r));

describe('core/auth', () => {
  let http: HttpTestingController;
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Page, canActivate: [guestGuard] },
          { path: 'dashboard', component: Page, canActivate: [authGuard] },
          { path: 'lessons', component: Page, canActivate: [authGuard] },
          { path: 'admin', component: Page, canActivate: [authGuard, roleGuard('SUPER_ADMIN')] },
          { path: 'student-only', component: Page, canActivate: [roleGuard('STUDENT')] },
        ]),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  async function signIn(user: SessionUser = STUDENT, token = 'token-1'): Promise<void> {
    const p = auth.login({ username: user.username, password: 'pw' });
    http.expectOne(AUTH_URLS.login).flush(result(token, user));
    await p;
  }

  describe('safeReturnUrl', () => {
    it('accepts in-app paths only', () => {
      expect(safeReturnUrl('/lessons?id=3')).toBe('/lessons?id=3');
      for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'lessons', '/login', '/login?x=1', 42, null]) {
        expect(safeReturnUrl(bad)).toBeNull();
      }
    });
  });

  describe('toApiError', () => {
    it('keeps the backend code, message and request id', async () => {
      const client = TestBed.inject(HttpClient);
      const p = firstValueFrom(client.get('/api/v1/x')).catch((e: unknown) => e);
      http.expectOne('/api/v1/x').flush(apiError('QUIZ_LOCKED', 'Watch again.'), { status: 409, statusText: 'Conflict' });
      const err = (await p) as ApiError;
      expect(err).toBeInstanceOf(ApiError);
      expect(err).toMatchObject({ status: 409, code: 'QUIZ_LOCKED', message: 'Watch again.', requestId: 'req-1' });
    });

    it('maps network failures and unknown bodies to safe messages', () => {
      expect(toApiError(new Error('x')).code).toBe('UNKNOWN_ERROR');
    });

    it('reports a network failure as NETWORK_ERROR', async () => {
      const p = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/x')).catch((e: unknown) => e);
      http.expectOne('/api/v1/x').error(new ProgressEvent('error'));
      expect(((await p) as ApiError).code).toBe('NETWORK_ERROR');
    });
  });

  describe('AuthService', () => {
    it('login keeps the token in memory only and marks the session', async () => {
      await signIn();
      expect(auth.isAuthenticated()).toBe(true);
      expect(auth.user()).toEqual(STUDENT);
      expect(auth.accessToken()).toBe('token-1');
      expect(JSON.stringify({ ...localStorage })).not.toContain('token-1');
      expect(localStorage.getItem('ck_has_session')).toBe('1');
    });

    it('login failures surface as ApiError and leave the user signed out', async () => {
      const p = auth.login({ username: 'aziza.k', password: 'wrong' }).catch((e: unknown) => e);
      http.expectOne(AUTH_URLS.login).flush(apiError('INVALID_CREDENTIALS', 'Username or password is incorrect.'), UNAUTHORIZED);
      expect(((await p) as ApiError).code).toBe('INVALID_CREDENTIALS');
      expect(auth.isAuthenticated()).toBe(false);
    });

    it('restoreSession skips the request when this browser never signed in', async () => {
      await auth.restoreSession();
      http.expectNone(AUTH_URLS.refresh);
      expect(auth.status()).toBe('anonymous');
    });

    it('restoreSession turns a refresh cookie into a session', async () => {
      localStorage.setItem('ck_has_session', '1');
      const p = auth.restoreSession();
      http.expectOne(AUTH_URLS.refresh).flush(result('restored'));
      await p;
      expect(auth.status()).toBe('authenticated');
      expect(auth.accessToken()).toBe('restored');
    });

    it('restoreSession ends anonymous when the cookie is rejected', async () => {
      localStorage.setItem('ck_has_session', '1');
      const p = auth.restoreSession();
      http.expectOne(AUTH_URLS.refresh).flush(apiError('UNAUTHENTICATED', 'Please sign in.'), UNAUTHORIZED);
      await p;
      expect(auth.status()).toBe('anonymous');
      expect(localStorage.getItem('ck_has_session')).toBeNull();
    });

    it('logout clears the session even if the server call fails, then goes to /login', async () => {
      await signIn();
      const p = auth.logout();
      http.expectOne(AUTH_URLS.logout).flush(null, { status: 500, statusText: 'Error' });
      await p;
      expect(auth.isAuthenticated()).toBe(false);
      expect(auth.accessToken()).toBeNull();
      expect(router.url).toBe('/login');
    });

    it('signs this tab out when another tab signs out', async () => {
      await signIn();
      await router.navigateByUrl('/dashboard');
      const otherTab = new BroadcastChannel('ck-auth');
      otherTab.postMessage('logout');
      otherTab.close();
      await new Promise((r) => setTimeout(r, 50));
      expect(auth.isAuthenticated()).toBe(false);
      expect(auth.accessToken()).toBeNull();
      expect(router.url).toBe('/login');
      http.expectNone(AUTH_URLS.logout); // the other tab already ended the server session
    });

    it('ignores unrelated messages on the auth channel', async () => {
      await signIn();
      const otherTab = new BroadcastChannel('ck-auth');
      otherTab.postMessage({ type: 'something-else' });
      otherTab.close();
      await new Promise((r) => setTimeout(r, 50));
      expect(auth.isAuthenticated()).toBe(true);
    });
  });

  describe('authInterceptor', () => {
    it('adds the bearer token to API calls only', async () => {
      await signIn();
      const client = TestBed.inject(HttpClient);
      client.get('/api/v1/me').subscribe();
      client.get('https://cdn.example.com/x.json').subscribe();
      expect(http.expectOne('/api/v1/me').request.headers.get('Authorization')).toBe('Bearer token-1');
      expect(http.expectOne('https://cdn.example.com/x.json').request.headers.has('Authorization')).toBe(false);
    });

    it('never sends the bearer token to the cookie endpoints', async () => {
      await signIn();
      const p = auth.refresh();
      const req = http.expectOne(AUTH_URLS.refresh);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush(result('token-2'));
      expect(await p).toBe('ok');
    });

    it('on 401 refreshes once and retries with the new token', async () => {
      await signIn();
      const p = firstValueFrom(TestBed.inject(HttpClient).get<{ data: string }>('/api/v1/me'));
      http.expectOne('/api/v1/me').flush(apiError('UNAUTHENTICATED', 'x'), UNAUTHORIZED);
      http.expectOne(AUTH_URLS.refresh).flush(result('token-2'));
      await tick();
      const retry = http.expectOne('/api/v1/me');
      expect(retry.request.headers.get('Authorization')).toBe('Bearer token-2');
      retry.flush({ data: 'ok' });
      expect((await p).data).toBe('ok');
    });

    it('parallel 401s share a single refresh request', async () => {
      await signIn();
      const client = TestBed.inject(HttpClient);
      const a = firstValueFrom(client.get('/api/v1/a'));
      const b = firstValueFrom(client.get('/api/v1/b'));
      http.expectOne('/api/v1/a').flush(apiError('UNAUTHENTICATED', 'x'), UNAUTHORIZED);
      http.expectOne('/api/v1/b').flush(apiError('UNAUTHENTICATED', 'x'), UNAUTHORIZED);
      const refreshes: TestRequest[] = http.match(AUTH_URLS.refresh);
      expect(refreshes).toHaveLength(1);
      refreshes[0].flush(result('token-2'));
      await tick();
      http.expectOne('/api/v1/a').flush({});
      http.expectOne('/api/v1/b').flush({});
      await Promise.all([a, b]);
    });

    it('ends the session and redirects with returnUrl when the refresh is rejected', async () => {
      await signIn();
      await router.navigateByUrl('/lessons');
      const p = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/me')).catch((e: unknown) => e);
      http.expectOne('/api/v1/me').flush(apiError('UNAUTHENTICATED', 'x'), UNAUTHORIZED);
      http.expectOne(AUTH_URLS.refresh).flush(apiError('SESSION_EXPIRED', 'Your session has ended.'), UNAUTHORIZED);
      expect(((await p) as ApiError).status).toBe(401);
      await tick();
      expect(auth.isAuthenticated()).toBe(false);
      expect(router.url).toBe('/login?returnUrl=%2Flessons');
    });

    it('keeps the user signed in when the refresh fails because of the network', async () => {
      await signIn();
      const p = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/me')).catch((e: unknown) => e);
      http.expectOne('/api/v1/me').flush(apiError('UNAUTHENTICATED', 'x'), UNAUTHORIZED);
      http.expectOne(AUTH_URLS.refresh).error(new ProgressEvent('error'));
      expect(((await p) as ApiError).status).toBe(401);
      expect(auth.isAuthenticated()).toBe(true);
    });

    it('does not try to refresh for anonymous requests', async () => {
      await auth.restoreSession();
      const p = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/me')).catch((e: unknown) => e);
      http.expectOne('/api/v1/me').flush(apiError('UNAUTHENTICATED', 'x'), UNAUTHORIZED);
      await p;
      http.expectNone(AUTH_URLS.refresh);
    });
  });

  describe('guards', () => {
    it('authGuard sends anonymous users to /login with a returnUrl', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/lessons');
      expect(router.url).toBe('/login?returnUrl=%2Flessons');
    });

    it('authGuard lets a signed-in user through', async () => {
      await signIn();
      await (await RouterTestingHarness.create()).navigateByUrl('/lessons');
      expect(router.url).toBe('/lessons');
    });

    it('roleGuard sends a student away from admin pages to their own home', async () => {
      await signIn(STUDENT);
      await (await RouterTestingHarness.create()).navigateByUrl('/admin');
      expect(router.url).toBe('/dashboard');
    });

    it('roleGuard admits the matching role', async () => {
      await signIn(ADMIN);
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/admin');
      expect(router.url).toBe('/admin');
      await harness.navigateByUrl('/student-only');
      expect(router.url).toBe('/admin');
    });

    it('guestGuard sends a signed-in user from /login to their home', async () => {
      await signIn(STUDENT);
      await (await RouterTestingHarness.create()).navigateByUrl('/login');
      expect(router.url).toBe('/dashboard');
    });
  });
});
