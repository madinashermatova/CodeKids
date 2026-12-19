import { Translator } from '../../core/i18n/translator';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
// Load lazy chunks up front so the first navigation is not slowed by a cold import.
import '../../layout/student-layout/student-layout';
import './course-catalog';
import './course-page';
import { COURSES_URL, CourseCard, CourseView, duration } from './learning-api';

// Backend response shapes (docs/API.md "Student — learning"), served by HttpTestingController — not UI sample data.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const card = (over: Partial<CourseCard>): CourseCard => ({
  id: 'c-1',
  slug: 'html-basics',
  title: 'HTML Basics',
  description: 'Build your first web page.',
  level: 'BEGINNER',
  track: null,
  coverImageUrl: null,
  moduleCount: 2,
  lessonCount: 4,
  estimatedMinutes: 85,
  completedLessons: 0,
  started: false,
  completed: false,
  locked: false,
  prerequisites: [],
  ...over,
});
const HTML = card({ started: true, completedLessons: 1 });
const CSS = card({ id: 'c-2', slug: 'css', title: 'CSS', locked: true, prerequisites: [{ id: 'c-1', slug: 'html-basics', title: 'HTML Basics', completed: false }] });
const VIEW: CourseView = {
  ...HTML,
  modules: [
    {
      id: 'm-1',
      title: 'Tags',
      description: '',
      lessons: [
        { id: 'l-1', title: 'Paragraphs', estimatedMinutes: 10, state: 'COMPLETED' },
        { id: 'l-2', title: 'Links', estimatedMinutes: 15, state: 'VIDEO_WATCHED' },
        { id: 'l-3', title: 'Images', estimatedMinutes: 20, state: 'LOCKED' },
      ],
    },
  ],
  nextLessonId: 'l-2',
};

describe('Student courses', () => {
  async function open(url: string) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    const el = () => harness.fixture.nativeElement as HTMLElement;
    return { http, settle, el };
  }

  it('lists courses with level, size, progress and locks', async () => {
    const { http, settle, el } = await open('/courses');
    http.expectOne(COURSES_URL).flush({ data: [HTML, CSS] });
    await settle();
    const items = [...el().querySelectorAll('.grid li')];
    expect(items).toHaveLength(2);
    expect(items[0].querySelector('a')?.getAttribute('href')).toBe('/courses/html-basics');
    expect(items[0].textContent).toContain('4 lessons');
    expect(items[0].textContent).toContain('1 h 25 min');
    expect(items[0].textContent).toContain('1 of 4 lessons completed');
    expect(items[0].querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('1');
    expect(items[1].textContent).toContain('Locked');
    expect(items[1].textContent).toContain('Finish HTML Basics first');
  });

  it('"Started" shows only begun courses and explains when there are none', async () => {
    const { http, settle, el } = await open('/courses?show=started');
    http.expectOne(COURSES_URL).flush({ data: [card({})] });
    await settle();
    expect(el().textContent).toContain('You have not started a course yet.');
    [...el().querySelectorAll<HTMLAnchorElement>('.filter a')].find((a) => a.textContent?.includes('All'))!.click();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/courses');
    expect(el().querySelectorAll('.grid li')).toHaveLength(1);
  });

  it('shows an error with a retry', async () => {
    const { http, settle, el } = await open('/courses');
    http.expectOne(COURSES_URL).flush({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Error' });
    await settle();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Something went wrong. Please try again.');
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Try again'))!.click();
    http.expectOne(COURSES_URL);
  });

  it('a course page shows modules, lesson states with text, and what comes next', async () => {
    const { http, settle, el } = await open('/courses/html-basics');
    http.expectOne(`${COURSES_URL}/html-basics`).flush({ data: VIEW });
    await settle();
    expect(el().querySelector('h2')?.textContent).toBe('HTML Basics');
    const rows = [...el().querySelectorAll('.lessons li')];
    expect(rows.map((r) => r.querySelector('ck-badge')?.textContent?.trim())).toEqual(['Completed', 'Quiz next', 'Locked']);
    expect(rows[1].classList).toContain('next');
    expect(el().querySelector('.next')?.textContent).toContain('Up next: Links');
  });

  it('a locked course lists the courses to finish first', async () => {
    const { http, settle, el } = await open('/courses/css');
    http.expectOne(`${COURSES_URL}/css`).flush({ data: { ...CSS, modules: [], nextLessonId: null } });
    await settle();
    const prereq = el().querySelector('.prereq')!;
    expect(prereq.textContent).toContain('Finish these courses first');
    expect(prereq.querySelector('a')?.getAttribute('href')).toBe('/courses/html-basics');
    expect(prereq.textContent).toContain('Not finished yet');
  });

  it('an unknown course says so', async () => {
    const { http, settle, el } = await open('/courses/nope');
    http.expectOne(`${COURSES_URL}/nope`).flush({ error: { code: 'NOT_FOUND', message: 'Course not found.', details: [], requestId: 'r' } }, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(el().textContent).toContain('This course does not exist or is not available yet.');
  });

  it('formats durations', () => {
    expect(duration(40, TestBed.inject(Translator))).toBe('40 min');
    expect(duration(60, TestBed.inject(Translator))).toBe('1 h');
    expect(duration(85, TestBed.inject(Translator))).toBe('1 h 25 min');
  });
});
