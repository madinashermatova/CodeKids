import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../../core/auth';
// Load lazy chunks up front so the first navigation is not slowed by a cold import.
import '../../../layout/admin-layout/admin-layout';
import './courses-list';
import './course-create';
import './course-detail';
import './lesson-edit';
import { CONTENT_URLS, CourseDetail, CourseSummary, LessonDetail, moved } from './content-api';
import { slugify } from './content-status';
import { formatDuration } from './video-editor';

// Backend response shapes (docs/API.md), served by HttpTestingController — not UI sample data.
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const C1 = '019b0000-0000-7000-8000-0000000000c1';
const C2 = '019b0000-0000-7000-8000-0000000000c2';
const M1 = '019b0000-0000-7000-8000-0000000000a1';
const M2 = '019b0000-0000-7000-8000-0000000000a2';
const L1 = '019b0000-0000-7000-8000-0000000000b1';
const T = '2026-12-15T10:00:00.000Z';

const summary = (id: string, title: string, sortOrder: number, status: CourseSummary['status'] = 'DRAFT'): CourseSummary => ({
  id, slug: title.toLowerCase().replace(/ /g, '-'), title, level: 'BEGINNER', status, sortOrder, publishedAt: null, moduleCount: 0, lessonCount: 0, updatedAt: T,
});
const COURSE: CourseDetail = {
  id: C1, slug: 'web-basics', title: 'Web basics', description: '', level: 'BEGINNER', coverImageUrl: null, status: 'DRAFT', sortOrder: 0,
  publishedAt: null, createdAt: T, updatedAt: T, prerequisites: [], requiredBy: [],
  modules: [
    { id: M1, courseId: C1, title: 'HTML', description: '', status: 'DRAFT', sortOrder: 0,
      lessons: [{ id: L1, title: 'Tags', status: 'DRAFT', sortOrder: 0, estimatedMinutes: 10, xpReward: 50, hasVideo: true, quizQuestionCount: null }] },
    { id: M2, courseId: C1, title: 'CSS', description: '', status: 'DRAFT', sortOrder: 1, lessons: [] },
  ],
};
const LESSON: LessonDetail = {
  id: L1, moduleId: M1, courseId: C1, moduleTitle: 'HTML', courseTitle: 'Web basics', title: 'Tags', description: '', objectives: ['Know tags'],
  estimatedMinutes: 10, xpReward: 50, status: 'DRAFT', sortOrder: 0, createdAt: T, updatedAt: T, video: null, quiz: null,
};
const YT_PLAYBACK = { kind: 'embed' as const, src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&enablejsapi=1' };

describe('Admin courses', () => {
  async function open(url: string) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: 'admin', password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: ADMIN } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    const el = () => harness.fixture.nativeElement as HTMLElement;
    const button = (text: string) => {
      const b = [...el().querySelectorAll<HTMLButtonElement>('button, a')].find((x) => x.textContent?.trim() === text || x.getAttribute('aria-label') === text);
      if (!b) throw new Error(`no button "${text}"`);
      return b;
    };
    const type = (selector: string, value: string) => {
      const input = el().querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
    };
    return { http, settle, el, button, type };
  }

  const err = (code: string, message: string, details: { field: string; issue: string }[] = [], status = 409) =>
    [{ error: { code, message, details, requestId: 'r' } }, { status, statusText: 'Error' }] as const;

  it('lists courses and reorders them with the arrows', async () => {
    const { http, settle, el, button } = await open('/admin/courses');
    http.expectOne(CONTENT_URLS.courses).flush({ data: [summary(C1, 'Web basics', 0, 'PUBLISHED'), summary(C2, 'JS start', 1)] });
    await settle();
    expect([...el().querySelectorAll('.row .title')].map((a) => a.textContent)).toEqual(['Web basics', 'JS start']);
    expect(el().querySelector('.row ck-badge')?.textContent).toBe('Published');
    expect(button('Move Web basics up').disabled).toBe(true);
    button('Move JS start up').click();
    const req = http.expectOne({ method: 'PUT', url: `${CONTENT_URLS.courses}/order` });
    expect(req.request.body).toEqual({ ids: [C2, C1] });
    req.flush({ data: [summary(C2, 'JS start', 0), summary(C1, 'Web basics', 1)] });
    await settle();
    expect([...el().querySelectorAll('.row .title')].map((a) => a.textContent)).toEqual(['JS start', 'Web basics']);
  });

  it('shows an empty catalogue honestly', async () => {
    const { http, settle, el } = await open('/admin/courses');
    http.expectOne(CONTENT_URLS.courses).flush({ data: [] });
    await settle();
    expect(el().textContent).toContain('No courses yet');
  });

  it('creates a course with a URL name taken from the title', async () => {
    const { http, settle, button, type } = await open('/admin/courses/new');
    await settle();
    type('#cf-title', 'Web Basics: HTML & CSS');
    expect((document.querySelector('#cf-slug') as HTMLInputElement).value).toBe('web-basics-html-css');
    button('Create course').click();
    const req = http.expectOne({ method: 'POST', url: CONTENT_URLS.courses });
    expect(req.request.body).toEqual({ title: 'Web Basics: HTML & CSS', slug: 'web-basics-html-css', level: 'BEGINNER', description: '' });
    req.flush({ data: { ...COURSE, id: C2 } });
    await settle();
    expect(TestBed.inject(Router).url).toBe(`/admin/courses/${C2}`);
  });

  it('shows a taken URL name next to its field', async () => {
    const { http, settle, el, button, type } = await open('/admin/courses/new');
    await settle();
    type('#cf-title', 'Web basics');
    button('Create course').click();
    http.expectOne({ method: 'POST', url: CONTENT_URLS.courses }).flush(...err('SLUG_TAKEN', 'Another course already uses this URL name.', [{ field: 'slug', issue: 'is already taken' }]));
    await settle();
    expect(el().querySelector('#cf-slug')!.closest('.ck-field')!.textContent).toContain('Is already taken.');
  });

  describe('course page', () => {
    async function openCourse(course: CourseDetail = COURSE) {
      const ctx = await open(`/admin/courses/${C1}`);
      ctx.http.expectOne(CONTENT_URLS.course(C1)).flush({ data: course });
      ctx.http.expectOne(CONTENT_URLS.courses).flush({ data: [summary(C1, 'Web basics', 0), summary(C2, 'HTML first', 1, 'PUBLISHED')] });
      await ctx.settle();
      return ctx;
    }

    it('shows modules with lessons and what each lesson still needs', async () => {
      const { el } = await openCourse();
      expect([...el().querySelectorAll('.module h3')].map((h) => h.textContent)).toEqual(['HTML', 'CSS']);
      const lesson = el().querySelector('.lesson')!;
      expect(lesson.querySelector('a')!.getAttribute('href')).toBe(`/admin/courses/${C1}/lessons/${L1}`);
      expect(lesson.querySelector('.ok')?.textContent?.trim()).toBe('Video');
    });

    it('lists why it cannot be published', async () => {
      const { http, settle, el } = await openCourse();
      el().querySelector<HTMLButtonElement>('.head ck-status-actions button')!.click();
      http.expectOne({ method: 'POST', url: `${CONTENT_URLS.course(C1)}/publish` }).flush(
        ...err('PUBLISH_REQUIREMENTS', 'This course cannot be published yet.', [{ field: 'modules', issue: 'needs at least one published module with a published lesson' }]),
      );
      await settle();
      const alert = el().querySelector('ck-problem-notice [role="alert"]')!.textContent!;
      expect(alert).toContain('This course cannot be published yet.');
      expect(alert).toContain('Needs at least one published module with a published lesson.');
    });

    it('adds a module and a lesson, then reloads the course', async () => {
      const { http, settle, el, button, type } = await openCourse();
      type('#new-module', 'JavaScript');
      await settle();
      button('Add module').click();
      const req = http.expectOne({ method: 'POST', url: `${CONTENT_URLS.course(C1)}/modules` });
      expect(req.request.body).toEqual({ title: 'JavaScript' });
      req.flush({ data: {} });
      await settle();
      http.expectOne(CONTENT_URLS.course(C1)).flush({ data: COURSE });
      await settle();
      expect((el().querySelector('#new-module') as HTMLInputElement).value).toBe('');

      type(`#new-lesson-${M2}`, 'Selectors');
      await settle();
      [...el().querySelectorAll<HTMLButtonElement>('.module')][1].querySelector<HTMLButtonElement>('.add button')!.click();
      expect(http.expectOne({ method: 'POST', url: `${CONTENT_URLS.module(M2)}/lessons` }).request.body).toEqual({ title: 'Selectors' });
    });

    it('moves modules with one request carrying the new order', async () => {
      const { http, button } = await openCourse();
      button('Move CSS up').click();
      expect(http.expectOne({ method: 'PUT', url: `${CONTENT_URLS.course(C1)}/modules/order` }).request.body).toEqual({ ids: [M2, M1] });
    });

    it('asks before deleting a draft module', async () => {
      const { http, settle, el } = await openCourse();
      const actions = el().querySelectorAll('.module ck-status-actions')[1];
      [...actions.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Delete'))!.click();
      await settle();
      http.expectNone({ method: 'DELETE', url: CONTENT_URLS.module(M2) });
      expect(actions.textContent).toContain('cannot be undone');
      [...actions.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Delete')!.click();
      http.expectOne({ method: 'DELETE', url: CONTENT_URLS.module(M2) }).flush(null, { status: 204, statusText: 'No Content' });
    });

    it('saves prerequisites and shows a cycle error', async () => {
      const { http, settle, el, button } = await openCourse();
      const box = el().querySelector<HTMLInputElement>('.prereqs input')!;
      box.click();
      await settle();
      button('Save prerequisites').click();
      const req = http.expectOne({ method: 'PUT', url: `${CONTENT_URLS.course(C1)}/prerequisites` });
      expect(req.request.body).toEqual({ prerequisiteIds: [C2] });
      req.flush(...err('PREREQUISITE_CYCLE', 'These prerequisites would make courses depend on each other in a loop.', [{ field: 'prerequisiteIds', issue: '"HTML first" already depends on this course' }]));
      await settle();
      expect(el().textContent).toContain('"HTML first" already depends on this course.');
    });
  });

  describe('lesson page', () => {
    async function openLesson(lesson: LessonDetail = LESSON) {
      const ctx = await open(`/admin/courses/${C1}/lessons/${L1}`);
      ctx.http.expectOne(CONTENT_URLS.lesson(L1)).flush({ data: lesson });
      await ctx.settle();
      return ctx;
    }

    it('edits details with one objective per line', async () => {
      const { http, settle, el, button } = await openLesson();
      expect(el().querySelector('.crumbs')?.textContent).toContain('Web basics');
      const obj = el().querySelector<HTMLTextAreaElement>('#le-obj')!;
      obj.value = 'Know tags\n\n  Write   a heading  ';
      obj.dispatchEvent(new Event('input'));
      button('Save changes').click();
      const req = http.expectOne({ method: 'PATCH', url: CONTENT_URLS.lesson(L1) });
      expect(req.request.body.objectives).toEqual(['Know tags', 'Write a heading']);
      req.flush({ data: { ...LESSON, objectives: ['Know tags', 'Write a heading'] } });
      await settle();
      expect(el().textContent).toContain('Changes saved.');
    });

    it('checks a YouTube link, previews it in a no-cookie frame and saves the video', async () => {
      const { http, settle, el, button, type } = await openLesson();
      type('#ve-url', 'https://youtu.be/dQw4w9WgXcQ');
      button('Check link').click();
      const check = http.expectOne({ method: 'POST', url: CONTENT_URLS.videoPreview });
      expect(check.request.body).toEqual({ provider: 'YOUTUBE', url: 'https://youtu.be/dQw4w9WgXcQ' });
      check.flush({ data: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', playback: YT_PLAYBACK } });
      await settle();
      expect(el().querySelector('iframe')?.getAttribute('src')).toBe(YT_PLAYBACK.src);

      type('#ve-min', '12');
      type('#ve-sec', '34');
      button('Save video').click();
      const save = http.expectOne({ method: 'PUT', url: `${CONTENT_URLS.lesson(L1)}/video` });
      expect(save.request.body).toEqual({ provider: 'YOUTUBE', url: 'https://youtu.be/dQw4w9WgXcQ', durationSeconds: 754, segmentSeconds: 10, requiredCoverage: 0.9 });
      save.flush({
        data: { ...LESSON, video: { provider: 'YOUTUBE', providerRef: 'dQw4w9WgXcQ', durationSeconds: 754, segmentSeconds: 10, requiredCoverage: 0.9, playback: YT_PLAYBACK, updatedAt: T } },
      });
      await settle();
      expect(el().querySelector('.facts')?.textContent).toContain('12:34');
      expect(el().querySelector('.checklist .ok')?.textContent?.trim()).toBe('Video');
    });

    it('shows a bad link next to the field and needs a length', async () => {
      const { http, settle, el, button, type } = await openLesson();
      button('Save video').click();
      await settle();
      http.expectNone({ method: 'PUT', url: `${CONTENT_URLS.lesson(L1)}/video` });
      expect(el().textContent).toContain('Enter the length');
      el().querySelectorAll<HTMLInputElement>('input[name="ve-provider"]')[1].click();
      await settle();
      type('#ve-url', 'http://cdn.example.org/a.mp4');
      button('Check link').click();
      http.expectOne(CONTENT_URLS.videoPreview).flush(...err('VALIDATION_ERROR', 'The video address is not valid.', [{ field: 'url', issue: 'must use https://' }], 400));
      await settle();
      expect(el().querySelector('#ve-url')!.closest('.ck-field')!.textContent).toContain('Must use https://.');
    });

    it('locks the video of a published lesson', async () => {
      const { el } = await openLesson({
        ...LESSON,
        status: 'PUBLISHED',
        video: { provider: 'MP4_URL', providerRef: 'https://cdn.example.org/a.mp4', durationSeconds: 60, segmentSeconds: 10, requiredCoverage: 0.9, playback: { kind: 'file', src: 'https://cdn.example.org/a.mp4' }, updatedAt: T },
        quiz: { passingScore: 80, attemptsPerSet: 3, questionCount: 4 },
      });
      expect(el().querySelector('video')?.getAttribute('src')).toBe('https://cdn.example.org/a.mp4');
      expect(el().textContent).toContain('its video is locked');
      expect([...el().querySelectorAll('button')].some((b) => b.textContent?.includes('Change video'))).toBe(false);
      expect(el().textContent).toContain('4 questions · pass at 80%');
    });

    it('never frames a host other than youtube-nocookie', async () => {
      const { http, settle, el, button, type } = await openLesson();
      type('#ve-url', 'dQw4w9WgXcQ');
      button('Check link').click();
      http.expectOne(CONTENT_URLS.videoPreview).flush({ data: { provider: 'YOUTUBE', providerRef: 'x', playback: { kind: 'embed', src: 'https://evil.example/embed/x' } } });
      await settle();
      expect(el().querySelector('iframe')).toBeNull();
      expect(el().textContent).toContain('This video host is not allowed.');
    });
  });
});

describe('content helpers', () => {
  it('slugify follows the API rule', () => {
    expect(slugify('  Oʻzbek tili: Kirish! ')).toBe('ozbek-tili-kirish');
    expect(slugify('Café & Crème')).toBe('cafe-creme');
    expect(slugify('---')).toBe('');
  });

  it('moved swaps neighbours and stops at the edges', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(moved(items, 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moved(items, 2, 1)).toBeNull();
  });

  it('formatDuration', () => {
    expect(formatDuration(754)).toBe('12:34');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(5)).toBe('0:05');
  });
});
