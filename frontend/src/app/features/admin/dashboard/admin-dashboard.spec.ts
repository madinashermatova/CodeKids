import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../../core/auth';
import { ADMIN_URLS, AdminDashboard } from '../admin-api';
// Load lazy chunks up front so the first navigation is not slowed by a cold import.
import '../../../layout/admin-layout/admin-layout';
import './admin-dashboard';
import { timeAgo } from './admin-dashboard';

// Backend response shapes (docs/API.md), served by HttpTestingController — not UI sample data.
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const DASHBOARD: AdminDashboard = {
  students: { total: 12, active: 10, inactive: 2, signedInLast7Days: 7, createdLast30Days: 3 },
  content: {
    courses: { draft: 1, published: 2, archived: 0 },
    modules: 4,
    lessons: { total: 9, published: 6 },
    lessonsWithVideo: 8,
    lessonsWithQuiz: 5,
    questions: 40,
  },
  learning: { lessonsCompleted: 14, quizAttempts: 20, quizAttemptsPassed: 13, averageQuizScore: 76.5, quizzesLocked: 2, xpAwarded: 4210, achievementsEarned: 37 },
  recentActivity: [
    { id: 'l-1', action: 'LOGIN_SUCCEEDED', createdAt: new Date().toISOString(), student: { id: 's-1', publicDisplayName: 'Aziza K.' } },
    { id: 'l-2', action: 'STUDENT_PASSWORD_RESET', createdAt: new Date().toISOString(), student: { id: 's-2', publicDisplayName: 'Bobur T.' } },
  ],
  generatedAt: new Date().toISOString(),
};

describe('Admin area', () => {
  async function open(url: string, user: SessionUser = ADMIN) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: user.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    return { harness, http, settle, el: () => harness.fixture.nativeElement as HTMLElement };
  }

  it('shows real counts from the API', async () => {
    const { http, settle, el } = await open('/admin');
    const req = http.expectOne(ADMIN_URLS.dashboard);
    expect(req.request.headers.get('Authorization')).toBe('Bearer t-1');
    req.flush({ data: DASHBOARD });
    await settle();
    const text = el().textContent ?? '';
    expect(text).toContain('Total students');
    expect(el().querySelector('h1')?.textContent).toBe('Dashboard');
    const values = [...el().querySelectorAll('ck-stat-tile .value')].map((v) => v.textContent);
    expect(values).toEqual(['12', '10', '2', '3', '9', '8', '5']);
    expect(text).toContain('7 signed in this week');
    expect(text).toContain('Aziza K. · signed in');
    expect(text).toContain('Bobur T. · password reset');
    const learning = [...el().querySelectorAll('.learning div')].map((d) => `${d.querySelector('dt')?.textContent}: ${d.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim()}`);
    expect(learning).toEqual(['Lessons completed: 14', 'Average quiz score: 76.5 %', 'Quiz attempts: 20 · 13 passed', 'Waiting to rewatch: 2', 'XP earned: 4210', 'Badges earned: 37']);
    expect(text).not.toMatch(/sample|mock/i);
  });

  it('shows a loading state, then an error with a working retry', async () => {
    const { http, settle, el } = await open('/admin');
    expect(el().textContent).toContain('Loading the dashboard');
    http.expectOne(ADMIN_URLS.dashboard).flush(
      { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.', details: [], requestId: 'r' } },
      { status: 500, statusText: 'Error' },
    );
    await settle();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Something went wrong');
    el().querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    http.expectOne(ADMIN_URLS.dashboard).flush({ data: DASHBOARD });
    await settle();
    expect(el().querySelector('[role="alert"]')).toBeNull();
  });

  it('says so when there is no activity yet', async () => {
    const { http, settle, el } = await open('/admin');
    http.expectOne(ADMIN_URLS.dashboard).flush({ data: { ...DASHBOARD, recentActivity: [] } });
    await settle();
    expect(el().textContent).toContain('No activity yet');
  });

  it('navigates between sections and marks the active one', async () => {
    const { http, harness, settle, el } = await open('/admin/students');
    http.expectNone(ADMIN_URLS.dashboard);
    await settle();
    expect(el().querySelector('h1')?.textContent).toBe('Students');
    const active = el().querySelectorAll('.nav-link.active');
    expect([...active].map((a) => a.textContent?.trim())).toEqual(['Students']);
    expect(active[0].getAttribute('aria-current')).toBe('page');
    await harness.navigateByUrl('/admin');
    http.expectOne(ADMIN_URLS.dashboard).flush({ data: DASHBOARD });
    await settle();
    expect([...el().querySelectorAll('.nav-link.active')].map((a) => a.textContent?.trim())).toEqual(['Dashboard']);
  });

  it('signs out from the sidebar', async () => {
    const { http, settle, el } = await open('/admin/courses');
    el().querySelector<HTMLButtonElement>('.sign-out')!.click();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('a student is sent away from every admin page', async () => {
    const { http } = await open('/admin/students', STUDENT);
    http.expectNone(ADMIN_URLS.dashboard);
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });
});

describe('timeAgo', () => {
  it('formats past times in words', () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    expect(timeAgo('2026-12-14T11:59:30Z', now)).toBe('30 seconds ago');
    expect(timeAgo('2026-12-14T11:55:00Z', now)).toBe('5 minutes ago');
    expect(timeAgo('2026-12-13T12:00:00Z', now)).toBe('yesterday');
    expect(timeAgo('2026-11-01T12:00:00Z', now)).toBe('last month');
  });
});
