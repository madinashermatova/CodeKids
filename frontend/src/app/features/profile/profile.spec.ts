import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AUTH_URLS, AuthService, CurrentIdentity, Me, SessionUser, authInterceptor } from '../../core/auth';
import { COURSES_URL, CourseCard } from '../courses/learning-api';
import { DASHBOARD_URL } from '../student-dashboard/dashboard-api';
import { ProfilePage } from './profile-page';

// Backend response shapes (docs/API.md "/me", "Student — dashboard", "Student — learning"),
// served by HttpTestingController — not UI sample data.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const ME: Me = {
  id: 's-1',
  username: 'aziza.k',
  role: 'STUDENT',
  lastLoginAt: null,
  profile: { firstName: 'Aziza', lastName: 'Karimova', publicDisplayName: 'Aziza K.', avatarConfig: { theme: 'fox' }, locale: 'en' },
};
const card = (over: Partial<CourseCard>): CourseCard => ({
  id: 'c-1',
  slug: 'html-basics',
  title: 'HTML Basics',
  description: '',
  level: 'BEGINNER',
  track: null,
  coverImageUrl: null,
  moduleCount: 1,
  lessonCount: 4,
  estimatedMinutes: 40,
  completedLessons: 1,
  started: true,
  completed: false,
  locked: false,
  prerequisites: [],
  ...over,
});

describe('Student profile page', () => {
  async function open() {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const identity = TestBed.inject(CurrentIdentity);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne(AUTH_URLS.login).flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    await new Promise((r) => setTimeout(r));
    http.expectOne(AUTH_URLS.me).flush({ data: ME });
    await new Promise((r) => setTimeout(r));
    const fixture = TestBed.createComponent(ProfilePage);
    await fixture.whenStable();
    http.expectOne(DASHBOARD_URL).flush({ data: { continueLearning: null, stats: { lessonsCompleted: 1, videosWatched: 2, watchMinutes: 30, coursesStarted: 1, coursesCompleted: 0, quizAttempts: 0, quizzesPassed: 0, averageQuizScore: null } } });
    http.expectOne(COURSES_URL).flush({ data: [card({}), card({ id: 'c-2', slug: 'css', title: 'CSS', started: false })] });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { http, fixture, el, identity };
  }

  it('shows who the student is, real stats and only started courses', async () => {
    const { el } = await open();
    expect(el.querySelector('h2')?.textContent).toBe('Aziza K.');
    expect(el.querySelector('.who')?.textContent).toContain('Aziza Karimova');
    expect(el.querySelector('.who')?.textContent).toContain('@aziza.k');
    expect(el.querySelector('.hint')?.textContent).toContain('Ask your teacher');
    expect(el.querySelectorAll('.stats ck-stat-tile')).toHaveLength(5);
    expect(el.querySelector('.stats')?.textContent).toContain('No quiz attempts yet');
    const courses = [...el.querySelectorAll('.courses li a')].map((a) => a.textContent);
    expect(courses).toEqual(['HTML Basics']);
    // No editable name or password fields (P4-6). The only input is the animations switch (Phase 15).
    expect(el.querySelector('input:not([role="switch"])')).toBeNull();
    expect(el.querySelectorAll('input').length).toBe(1);
  });

  it('saves the chosen avatar on the server and updates the identity', async () => {
    const { http, fixture, el, identity } = await open();
    const radios = [...el.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    expect(radios).toHaveLength(7);
    expect(el.querySelector('[role=radio][aria-checked=true]')?.textContent).toContain('Fox');
    radios.find((b) => b.textContent?.includes('Dragon'))!.click();
    await fixture.whenStable();
    const req = http.expectOne(AUTH_URLS.avatar);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ theme: 'dragon' });
    req.flush({ data: { ...ME, profile: { ...ME.profile!, avatarConfig: { theme: 'dragon' } } } });
    await fixture.whenStable();
    expect(identity.identity().avatarTheme).toBe('dragon');
    expect(el.querySelector('.save-state')?.textContent).toContain('Avatar saved!');
  });

  it('rolls back and explains when saving fails', async () => {
    const { http, fixture, el, identity } = await open();
    [...el.querySelectorAll<HTMLButtonElement>('[role=radio]')].find((b) => b.textContent?.includes('Cat'))!.click();
    await fixture.whenStable();
    http.expectOne(AUTH_URLS.avatar).flush({ error: { code: 'INTERNAL', message: 'Something went wrong.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(identity.identity().avatarTheme).toBe('fox');
    expect(el.querySelector('[role=radio][aria-checked=true]')?.textContent).toContain('Fox');
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Could not save your avatar. Please try again.');
  });
});
