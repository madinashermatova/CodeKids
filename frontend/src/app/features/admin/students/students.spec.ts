import { provideTestTransloco } from '../../../core/i18n/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../../core/auth';
// Load lazy chunks up front so the first navigation is not slowed by a cold import.
import '../../../layout/admin-layout/admin-layout';
import './students-list';
import './student-create';
import './student-detail';
import { queryFrom } from './students-list';
import { STUDENTS_URL, StudentDetail, StudentSummary } from './students-api';

// Backend response shapes (docs/API.md), served by HttpTestingController — not UI sample data.
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const ID = '019b0000-0000-7000-8000-000000000001';
const SUMMARY: StudentSummary = {
  id: ID,
  username: 'aziza.k',
  firstName: 'Aziza',
  lastName: 'Karimova',
  publicDisplayName: 'Aziza K.',
  avatarTheme: null,
  isActive: true,
  lastLoginAt: null,
  createdAt: '2026-12-01T10:00:00Z',
};
const DETAIL: StudentDetail = { ...SUMMARY, birthYear: 2014, locale: 'uz', updatedAt: '2026-12-01T10:00:00Z' };
const listUrl = (r: { url: string }) => r.url === STUDENTS_URL;

describe('Admin students', () => {
  async function open(url: string) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
        provideTestTransloco(), // the global one is dropped by resetTestingModule()
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: ADMIN.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: ADMIN } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    const el = () => harness.fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string) => {
      const input = el().querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
    };
    const click = (text: string) => {
      const b = [...el().querySelectorAll<HTMLButtonElement>('button, a')].find((x) => x.textContent?.trim() === text);
      if (!b) throw new Error(`no button "${text}"`);
      b.click();
    };
    return { harness, http, settle, el, type, click };
  }

  const page = (data: StudentSummary[], total = data.length, p = 1) => ({ data, meta: { page: p, pageSize: 20, total } });

  describe('list', () => {
    it('loads the first page and shows the students', async () => {
      const { http, settle, el } = await open('/admin/students');
      const req = http.expectOne(listUrl);
      expect(req.request.params.toString()).toBe('page=1&pageSize=20&status=all&sort=createdAt:desc');
      req.flush(page([SUMMARY]));
      await settle();
      const row = el().querySelector('tbody tr')!.textContent!;
      expect(row).toContain('Aziza Karimova');
      expect(row).toContain('aziza.k');
      expect(row).toContain('Active');
      expect(row).toContain('Never');
      expect(el().textContent).toContain('Showing 1–1 of 1');
    });

    it('puts search, status, sort and page in the URL and reloads', async () => {
      const { http, settle, el } = await open('/admin/students');
      http.expectOne(listUrl).flush(page([SUMMARY], 45));
      await settle();

      const search = el().querySelector<HTMLInputElement>('#student-search')!;
      search.value = 'aziz';
      search.dispatchEvent(new Event('input'));
      await new Promise((r) => setTimeout(r, 350)); // debounce
      await settle();
      expect(TestBed.inject(Router).url).toBe('/admin/students?search=aziz');
      const r1 = http.expectOne(listUrl);
      expect(r1.request.params.get('search')).toBe('aziz');
      r1.flush(page([SUMMARY], 45));
      await settle();

      const status = el().querySelector<HTMLSelectElement>('#student-status')!;
      status.value = 'inactive';
      status.dispatchEvent(new Event('change'));
      await settle();
      expect(http.expectOne(listUrl).request.params.get('status')).toBe('inactive');

      // Next page keeps the filters
      http.match(listUrl).forEach((r) => r.flush(page([SUMMARY], 45)));
      await settle();
      [...el().querySelectorAll<HTMLButtonElement>('.pager button')].find((b) => b.textContent?.includes('Next'))!.click();
      await settle();
      const r3 = http.expectOne(listUrl);
      expect(r3.request.params.get('page')).toBe('2');
      expect(r3.request.params.get('status')).toBe('inactive');
      expect(r3.request.params.get('search')).toBe('aziz');
    });

    it('shows an empty state that depends on the filters', async () => {
      const first = await open('/admin/students');
      first.http.expectOne(listUrl).flush(page([]));
      await first.settle();
      expect(first.el().textContent).toContain('No students yet');

      TestBed.resetTestingModule();
      const filtered = await open('/admin/students?status=inactive');
      filtered.http.expectOne(listUrl).flush(page([]));
      await filtered.settle();
      expect(filtered.el().textContent).toContain('No students match these filters');
      filtered.click('Clear filters');
      await filtered.settle();
      expect(TestBed.inject(Router).url).toBe('/admin/students');
    });

    it('shows an error with a working retry', async () => {
      const { http, settle, el, click } = await open('/admin/students');
      http.expectOne(listUrl).flush(
        { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.', details: [], requestId: 'r' } },
        { status: 500, statusText: 'Error' },
      );
      await settle();
      expect(el().querySelector('[role="alert"]')?.textContent).toContain('Something went wrong');
      click('Try again');
      http.expectOne(listUrl).flush(page([SUMMARY]));
      await settle();
      expect(el().querySelector('[role="alert"]')).toBeNull();
    });

    it('ignores unknown query values', () => {
      const q = queryFrom(convertToParamMap({ page: '-3', status: 'deleted', sort: 'password:asc' }));
      expect(q).toEqual({ page: 1, pageSize: 20, search: '', status: 'all', sort: 'createdAt:desc' });
    });
  });

  describe('create', () => {
    it('validates on the client before calling the API', async () => {
      const { http, settle, el, click } = await open('/admin/students/new');
      await settle();
      click('Create student');
      await settle();
      http.expectNone(STUDENTS_URL);
      expect(el().querySelectorAll('.ck-field-error').length).toBe(3);
      expect(el().querySelector('#sf-first')!.getAttribute('aria-invalid')).toBe('true');
    });

    it('creates with a generated password and shows it once', async () => {
      const { http, settle, el, type, click } = await open('/admin/students/new');
      await settle();
      type('#sf-first', 'Aziza');
      type('#sf-last', 'Karimova');
      type('#sf-username', 'aziza.k');
      type('#sf-year', '2014');
      click('Create student');
      const req = http.expectOne({ method: 'POST', url: STUDENTS_URL });
      expect(req.request.body).toEqual({ username: 'aziza.k', firstName: 'Aziza', lastName: 'Karimova', locale: 'uz', birthYear: 2014 });
      req.flush({ data: { student: DETAIL, temporaryPassword: 'tiger-cloud-482' } });
      await settle();
      expect(el().textContent).toContain('tiger-cloud-482');
      expect(el().textContent).toContain('shown only once');
      click('Create another');
      await settle();
      expect(el().textContent).not.toContain('tiger-cloud-482');
      expect(el().querySelector('#sf-first')).not.toBeNull();
    });

    it('sends a typed password and never echoes it', async () => {
      const { http, settle, el, type, click } = await open('/admin/students/new');
      await settle();
      type('#sf-first', 'Aziza');
      type('#sf-last', 'Karimova');
      type('#sf-username', 'aziza.k');
      el().querySelectorAll<HTMLInputElement>('input[name="sf-pw-mode"]')[1].click();
      await settle();
      type('#sf-password', 'green-river-77');
      click('Create student');
      const req = http.expectOne({ method: 'POST', url: STUDENTS_URL });
      expect(req.request.body.password).toBe('green-river-77');
      req.flush({ data: { student: DETAIL, temporaryPassword: null } });
      await settle();
      expect(el().textContent).toContain('the password you typed');
      expect(el().textContent).not.toContain('green-river-77');
    });

    it('shows a taken username next to the field', async () => {
      const { http, settle, el, type, click } = await open('/admin/students/new');
      await settle();
      type('#sf-first', 'Aziza');
      type('#sf-last', 'Karimova');
      type('#sf-username', 'aziza.k');
      click('Create student');
      http.expectOne({ method: 'POST', url: STUDENTS_URL }).flush(
        { error: { code: 'USERNAME_TAKEN', message: 'This username is already taken.', details: [{ field: 'username', issue: 'is already taken' }], requestId: 'r' } },
        { status: 409, statusText: 'Conflict' },
      );
      await settle();
      expect(el().textContent).toContain('This username is already taken.');
      const usernameField = el().querySelector('#sf-username')!.closest('.ck-field')!;
      expect(usernameField.textContent).toContain('Is already taken.');
      expect(el().querySelector('#sf-username')!.getAttribute('aria-invalid')).toBe('true');
    });
  });

  describe('detail', () => {
    async function openDetail() {
      const ctx = await open(`/admin/students/${ID}`);
      ctx.http.expectOne(`${STUDENTS_URL}/${ID}`).flush({ data: DETAIL });
      await ctx.settle();
      return ctx;
    }

    it('shows the learning progress per course and lesson, read-only', async () => {
      const { http, settle, el } = await openDetail();
      const lesson = (over: object) => ({ id: 'l', title: 'p', moduleTitle: 'Tags', state: 'LOCKED', timeSpentSeconds: 0, startedAt: null, videoWatchedAt: null, completedAt: null, updatedAt: null, quiz: null, ...over });
      const at = new Date(Date.now() - 2 * 3600_000).toISOString();
      http.expectOne(`${STUDENTS_URL}/${ID}/progress`).flush({
        data: {
          stats: { lessonsCompleted: 1, videosWatched: 1, watchMinutes: 2, coursesStarted: 1, coursesCompleted: 0, quizAttempts: 4, quizzesPassed: 1, averageQuizScore: 70 },
          lastActivityAt: at,
          xp: {
            level: { level: 2, totalXp: 180, levelStartXp: 100, nextLevelXp: 250, progress: 0.53 },
            achievements: [
              { code: 'FIRST_LESSON', title: 'First steps', description: 'Watch your first lesson video.', icon: 'footprints', tier: 'BRONZE', xp: 25, earnedAt: at },
              { code: 'COURSE_COMPLETE', title: 'Course champion', description: 'Complete a whole course.', icon: 'trophy', tier: 'GOLD', xp: 100, earnedAt: null },
            ],
            missions: { day: '2026-12-16', items: [{ code: 'TAKE_QUIZ', title: 'Take a quiz', icon: 'list-checks', xp: 10, completed: true }, { code: 'WATCH_VIDEO', title: 'Watch', icon: 'circle-play', xp: 10, completed: false }] },
            recentXp: [],
          },
          courses: [
            {
              id: 'c-1', slug: 'html', title: 'HTML Basics', lessonCount: 2, completedLessons: 1, started: true, completed: false, locked: false,
              lessons: [
                lesson({ id: 'l-1', title: 'Paragraphs', state: 'COMPLETED', timeSpentSeconds: 125, videoWatchedAt: at, completedAt: at, updatedAt: at, quiz: { attempts: 4, attemptSet: 2, bestScore: 100, lastScore: 100, passed: true, lastAttemptAt: at } }),
                lesson({ id: 'l-2', title: 'Links', state: 'VIDEO_IN_PROGRESS', timeSpentSeconds: 40, updatedAt: at }),
              ],
            },
            { id: 'c-2', slug: 'css', title: 'CSS Colours', lessonCount: 1, completedLessons: 0, started: false, completed: false, locked: true, lessons: [lesson({})] },
          ],
        },
      });
      await settle();
      const panel = el().querySelector('ck-student-progress')!;
      expect(panel.querySelector('.stats')?.textContent).toContain('2 min');
      expect(panel.querySelector('.stats')?.textContent).toContain('avg 70%');
      expect(panel.querySelector('.stats')?.textContent?.replace(/\s+/g, ' ')).toContain('Level2 · 180 XP');
      expect(panel.querySelector('.stats')?.textContent).toContain('1/2');
      // Only earned badges are listed.
      expect([...panel.querySelectorAll('.badge-item > span')].map((b) => b.textContent?.trim())).toEqual(['First steps']);
      expect(panel.querySelector('.stats')?.textContent).toContain('2 hours ago');
      const rows = [...panel.querySelectorAll('tbody tr')].map((r) => r.textContent?.replace(/\s+/g, ' ').trim());
      expect(rows).toHaveLength(2);
      expect(rows[0]).toContain('Paragraphs');
      expect(rows[0]).toContain('Completed');
      expect(rows[0]).toContain('2:05');
      expect(rows[0]).toContain('4 attempts');
      expect(rows[0]).toContain('best 100 % · last 100 %');
      expect(rows[0]).toContain('rewatched 1×');
      expect(rows[1]).toContain('—');
      expect(rows[1]).toContain('Watching');
      expect(panel.querySelector('.not-started')?.textContent).toContain('CSS Colours');
      expect(panel.querySelector('input, button')).toBeNull();
    });

    it('loads the student into the form and saves changes', async () => {
      const { http, settle, el, type, click } = await openDetail();
      expect(el().querySelector('h2')?.textContent).toBe('Aziza Karimova');
      expect(el().querySelector<HTMLInputElement>('#sf-year')!.value).toBe('2014');
      type('#sf-year', '');
      type('#sf-display', 'Aziza Star');
      click('Save changes');
      const req: TestRequest = http.expectOne({ method: 'PATCH', url: `${STUDENTS_URL}/${ID}` });
      expect(req.request.body).toEqual({
        username: 'aziza.k', firstName: 'Aziza', lastName: 'Karimova', locale: 'uz', birthYear: null, publicDisplayName: 'Aziza Star',
      });
      req.flush({ data: { ...DETAIL, birthYear: null, publicDisplayName: 'Aziza Star' } });
      await settle();
      expect(el().textContent).toContain('Changes saved.');
    });

    it('asks before deactivating, then shows the new state', async () => {
      const { http, settle, el, click } = await openDetail();
      click('Deactivate account…');
      await settle();
      http.expectNone(`${STUDENTS_URL}/${ID}/deactivate`);
      expect(el().textContent).toContain('signed out on every device');
      click('Deactivate');
      http.expectOne({ method: 'POST', url: `${STUDENTS_URL}/${ID}/deactivate` }).flush({ data: { ...DETAIL, isActive: false } });
      await settle();
      expect(el().querySelector('.head ck-badge')?.textContent).toBe('Deactivated');
      click('Activate account');
      http.expectOne({ method: 'POST', url: `${STUDENTS_URL}/${ID}/activate` }).flush({ data: DETAIL });
      await settle();
      expect(el().querySelector('.head ck-badge')?.textContent).toBe('Active');
    });

    it('resets the password and shows the generated one once', async () => {
      const { http, settle, el, click } = await openDetail();
      click('Reset password…');
      await settle();
      click('Set new password');
      const req = http.expectOne({ method: 'POST', url: `${STUDENTS_URL}/${ID}/reset-password` });
      expect(req.request.body).toEqual({});
      req.flush({ data: { temporaryPassword: 'maple-comet-215' } });
      await settle();
      expect(el().textContent).toContain('maple-comet-215');
    });

    it('shows the password policy error from the server', async () => {
      const { http, settle, el, click } = await openDetail();
      click('Reset password…');
      await settle();
      el().querySelectorAll<HTMLInputElement>('input[name="pw-mode"]')[1].click();
      await settle();
      const input = el().querySelector<HTMLInputElement>('#reset-pw')!;
      input.value = 'aziza.k-123';
      input.dispatchEvent(new Event('input'));
      click('Set new password');
      const req = http.expectOne({ method: 'POST', url: `${STUDENTS_URL}/${ID}/reset-password` });
      expect(req.request.body).toEqual({ password: 'aziza.k-123' });
      req.flush(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid request.', details: [{ field: 'password', issue: 'must not contain the username' }], requestId: 'r' } },
        { status: 400, statusText: 'Bad Request' },
      );
      await settle();
      expect(el().querySelector('[role="alert"]')?.textContent).toContain('Must not contain the username.');
    });

    it('says when the student does not exist', async () => {
      const { http, settle, el } = await open(`/admin/students/${ID}`);
      http.expectOne(`${STUDENTS_URL}/${ID}`).flush(
        { error: { code: 'NOT_FOUND', message: 'Student not found.', details: [], requestId: 'r' } },
        { status: 404, statusText: 'Not Found' },
      );
      await settle();
      expect(el().querySelector('[role="alert"]')?.textContent).toContain('does not exist');
    });
  });
});
