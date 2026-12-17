import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../../core/auth';
import '../../../layout/admin-layout/admin-layout';
import './analytics-page';
import { ANALYTICS_URL, Analytics } from './analytics-api';

// GET /admin/analytics shape (docs/API.md "Admin — analytics"), served by HttpTestingController.
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(18 + i).padStart(2, '0')}`.replace(/^2026-11-(3[1-9]|[4-9]\d)$/, (_m, d) => `2026-12-${String(Number(d) - 30).padStart(2, '0')}`));
const DATA: Analytics = {
  windowDays: 30,
  activity: days.map((day, i) => ({ day, activeStudents: i === 28 ? 1 : i === 29 ? 2 : 0, lessonsCompleted: i === 28 ? 1 : 0, quizAttempts: i >= 28 ? 2 : 0 })),
  courses: [
    {
      id: 'c-1', slug: 'html', title: 'HTML basics', students: { started: 2, completed: 1 },
      lessons: [
        { id: 'l-1', title: 'Headings', started: 2, completed: 1, quizAttempts: 4, averageScore: 62.5, lockedNow: 1 },
        { id: 'l-2', title: 'Links', started: 1, completed: 0, quizAttempts: 0, averageScore: null, lockedNow: 0 },
      ],
    },
  ],
  hardQuestions: [{ questionId: 'q-1', lessonTitle: 'Headings', prompt: 'Is h1 a heading?', answers: 4, wrongPercent: 50 }],
  games: {
    studentsPlaying: 2,
    levels: Array.from({ length: 12 }, (_, i) => ({ code: `maze-${String(i + 1).padStart(2, '0')}`, number: i + 1, title: `Level ${i + 1}`, solved: i === 0 ? 2 : i === 1 ? 1 : 0, averageStars: i === 0 ? 2 : i === 1 ? 2 : null })),
  },
  inactive: { thresholdDays: 14, total: 2, students: [{ id: 's-1', publicDisplayName: 'Dilya S.', lastActivityAt: null }, { id: 's-2', publicDisplayName: 'Eldor M.', lastActivityAt: '2026-11-20T00:00:00Z' }] },
  generatedAt: '2026-12-17T10:00:00Z',
};

describe('Admin analytics', () => {
  async function open() {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: ADMIN.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: ADMIN } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/analytics');
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    await settle();
    return { http, settle, el: () => harness.fixture.nativeElement as HTMLElement };
  }

  it('shows the activity chart, course table, hardest questions, games and inactive students', async () => {
    const { http, settle, el } = await open();
    expect(el().textContent).toContain('Loading the analytics');
    http.expectOne(ANALYTICS_URL).flush({ data: DATA });
    await settle();
    expect(el().querySelector('a[href="/admin/analytics"]')).not.toBeNull(); // nav item

    const chart = el().querySelector('ck-bar-chart svg')!;
    expect(chart.getAttribute('aria-label')).toBe('Active students per day. Highest value 2.');
    expect(chart.querySelectorAll('rect')).toHaveLength(30);
    expect(chart.querySelectorAll('rect')[29].textContent).toContain('2 active students, 0 lessons completed, 2 quiz attempts');
    expect(el().querySelector('.note')?.textContent).toContain('1 lessons completed and 4 quiz attempts');

    const cells = (i: number) => [...el().querySelectorAll('tbody tr')[i].children].map((c) => c.textContent?.replace(/\s+/g, ' ').trim());
    expect(cells(0)).toEqual(['Headings', '2', '1 (50%)', '4', '62.5 %', '1']);
    expect(cells(1)).toEqual(['Links', '1', '0 (0%)', '0', '—', '0']);
    expect(el().querySelector('.course header')?.textContent).toContain('2 started · 1 completed');

    expect(el().querySelector('.hard')?.textContent).toContain('Is h1 a heading?');
    expect(el().querySelector('.hard .pct')?.textContent).toBe('50% wrong');
    expect(el().querySelectorAll('.levels li')).toHaveLength(12);
    expect(el().querySelector('.levels li:first-child')?.textContent).toContain('2 ★');
    expect(el().querySelector('.levels li:nth-child(3)')?.textContent).toContain('—');
    // Name and "last seen …" are separate flex items; a screen-reader-only comma joins them.
    expect([...el().querySelectorAll('.inactive li')].map((li) => [...li.children].map((c) => c.textContent))).toEqual([
      ['Dilya S.', ', last seen never'],
      ['Eldor M.', expect.stringMatching(/^, last seen /)],
    ]);
  });

  it('explains empty data instead of drawing an empty chart', async () => {
    const { http, settle, el } = await open();
    http.expectOne(ANALYTICS_URL).flush({
      data: { ...DATA, activity: DATA.activity.map((p) => ({ ...p, activeStudents: 0, lessonsCompleted: 0, quizAttempts: 0 })), courses: [], hardQuestions: [], inactive: { thresholdDays: 14, total: 0, students: [] } },
    });
    await settle();
    expect(el().querySelector('ck-bar-chart')).toBeNull();
    expect(el().textContent).toContain('No learning activity in the last 30 days yet.');
    expect(el().textContent).toContain('No published courses yet.');
    expect(el().textContent).toContain('Shown once a question has at least 3 answers');
    expect(el().textContent).toContain('Every active student has been around in the last 14 days.');
  });

  it('shows an error with a retry', async () => {
    const { http, settle, el } = await open();
    http.expectOne(ANALYTICS_URL).flush({ error: { code: 'INTERNAL', message: 'Something went wrong.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Something went wrong.');
    (el().querySelector('[role=alert] button') as HTMLButtonElement).click();
    http.expectOne(ANALYTICS_URL).flush({ data: DATA });
    await settle();
    expect(el().querySelector('ck-bar-chart')).not.toBeNull();
  });
});
