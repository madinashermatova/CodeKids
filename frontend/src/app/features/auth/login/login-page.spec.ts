import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { authInterceptor } from '../../../core/auth';
// Loaded up front so the lazy route resolves instantly (a cold import can exceed the test timeout).
import './login-page';

// Backend response shapes (docs/API.md), served by HttpTestingController.
const studentResult = {
  data: { accessToken: 't-1', expiresIn: 900, user: { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' } },
};
const adminResult = {
  data: { accessToken: 't-2', expiresIn: 900, user: { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' } },
};
const apiError = (code: string, message: string) => ({ error: { code, message, details: [], requestId: 'r-1' } });

describe('LoginPage', () => {
  async function open(url = '/login') {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const el = harness.routeNativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const type = (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
      await harness.fixture.whenStable();
    };
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    return { harness, el, http, type, submit, settle, router: TestBed.inject(Router) };
  }

  it('renders an accessible sign-in form', async () => {
    const { el } = await open();
    expect(el.querySelector('h1')?.textContent).toBe('Sign in');
    expect(el.querySelector('#username')?.getAttribute('autocomplete')).toBe('username');
    expect(el.querySelector('#password')?.getAttribute('autocomplete')).toBe('current-password');
    expect(el.querySelector('label[for="password"]')).not.toBeNull();
  });

  it('does not call the API when fields are empty and explains why', async () => {
    const { el, http, submit } = await open();
    await submit();
    http.expectNone('/api/v1/auth/login');
    expect(el.querySelector('#username-error')?.textContent).toContain('Enter your username');
    expect(el.querySelector('#username')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('signs a student in and goes to the dashboard', async () => {
    const { http, type, submit, settle, router } = await open();
    type('#username', '  aziza.k ');
    type('#password', 'river-blue-42');
    await submit();
    const req = http.expectOne('/api/v1/auth/login');
    expect(req.request.body).toEqual({ username: 'aziza.k', password: 'river-blue-42' });
    req.flush(studentResult);
    await settle();
    expect(router.url).toBe('/dashboard');
  });

  it('sends the admin to the admin panel', async () => {
    const { http, type, submit, settle, router } = await open();
    type('#username', 'admin');
    type('#password', 'correct-horse-staple');
    await submit();
    http.expectOne('/api/v1/auth/login').flush(adminResult);
    await settle();
    expect(router.url).toBe('/admin');
  });

  it('returns to the page that required sign-in', async () => {
    const { el, http, type, submit, settle, router } = await open('/login?returnUrl=%2Fleaderboard');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Please sign in to continue');
    type('#username', 'aziza.k');
    type('#password', 'river-blue-42');
    await submit();
    http.expectOne('/api/v1/auth/login').flush(studentResult);
    await settle();
    expect(router.url).toBe('/leaderboard');
  });

  it('ignores an external returnUrl', async () => {
    const { http, type, submit, settle, router } = await open('/login?returnUrl=%2F%2Fevil.example');
    type('#username', 'aziza.k');
    type('#password', 'river-blue-42');
    await submit();
    http.expectOne('/api/v1/auth/login').flush(studentResult);
    await settle();
    expect(router.url).toBe('/dashboard');
  });

  it('shows a friendly error, clears the password and keeps the username', async () => {
    const { el, http, type, submit, settle } = await open();
    type('#username', 'aziza.k');
    type('#password', 'wrong-one');
    await submit();
    http.expectOne('/api/v1/auth/login').flush(apiError('INVALID_CREDENTIALS', 'x'), { status: 401, statusText: 'Unauthorized' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('username or password is not right');
    expect(el.querySelector<HTMLInputElement>('#password')!.value).toBe('');
    expect(el.querySelector<HTMLInputElement>('#username')!.value).toBe('aziza.k');
    expect(document.activeElement?.id).toBe('password');
  });

  it('explains rate limiting and disabled accounts in child-friendly words', async () => {
    const { el, http, type, submit, settle } = await open();
    type('#username', 'aziza.k');
    type('#password', 'pw-1');
    await submit();
    http.expectOne('/api/v1/auth/login').flush(apiError('RATE_LIMITED', 'x'), { status: 429, statusText: 'Too Many' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Too many tries');

    type('#password', 'pw-2');
    await submit();
    http.expectOne('/api/v1/auth/login').flush(apiError('ACCOUNT_DISABLED', 'x'), { status: 403, statusText: 'Forbidden' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('ask your teacher');
  });

  it('toggles password visibility', async () => {
    const { harness, el } = await open();
    const toggle = el.querySelector<HTMLButtonElement>('.reveal')!;
    expect(el.querySelector('#password')?.getAttribute('type')).toBe('password');
    toggle.click();
    await harness.fixture.whenStable();
    expect(el.querySelector('#password')?.getAttribute('type')).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Hide password');
  });
});
