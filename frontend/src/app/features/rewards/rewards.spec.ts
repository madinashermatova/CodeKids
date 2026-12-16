import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
import '../../layout/student-layout/student-layout';
import './rewards-page';
import { PROGRESS_URL, StudentProgress } from './rewards-api';

// GET /me/progress shape (docs/API.md "Student — XP, achievements, missions"), served by
// HttpTestingController — not UI sample data.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const PROGRESS: StudentProgress = {
  level: { level: 10, totalXp: 3300, levelStartXp: 3200, nextLevelXp: null, progress: 1 },
  achievements: [
    { code: 'FIRST_LESSON', title: 'First steps', description: 'Watch your first lesson video.', icon: 'footprints', tier: 'BRONZE', xp: 25, earnedAt: '2026-12-15T10:00:00Z' },
    { code: 'STREAK_3', title: 'Three in a row', description: 'Learn on 3 days in a row.', icon: 'flame', tier: 'GOLD', xp: 75, earnedAt: null },
  ],
  missions: { day: '2026-12-16', items: [{ code: 'TAKE_QUIZ', title: 'Take a quiz', icon: 'list-checks', xp: 10, completed: true }] },
  recentXp: [
    { source: 'MISSION', sourceId: '2026-12-16:TAKE_QUIZ', amount: 10, createdAt: '2026-12-16T09:00:00Z' },
    { source: 'COURSE', sourceId: 'c-1', amount: 300, createdAt: '2026-12-16T08:00:00Z' },
  ],
};

describe('Rewards page', () => {
  async function open() {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/rewards');
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    return { http, settle, el: () => harness.fixture.nativeElement as HTMLElement };
  }

  it('shows every badge (earned and locked), the level, missions and recent XP from the API', async () => {
    const { http, settle, el } = await open();
    http.expectOne(PROGRESS_URL).flush({ data: PROGRESS });
    await settle();
    expect(el().querySelector('h2')?.textContent).toContain('1 of 2');
    const badges = [...el().querySelectorAll('.badges li')];
    expect(badges).toHaveLength(2);
    expect(badges[0].classList.contains('locked')).toBe(false);
    expect(badges[1].classList.contains('locked')).toBe(true);
    expect(badges[1].textContent).toContain('Gold · +75 XP');
    expect(badges[1].textContent).toContain('locked');
    expect(badges[1].querySelector('.medal.locked')).not.toBeNull();
    expect(el().querySelector('ck-level-card')?.textContent).toContain('Top level reached');
    expect(el().querySelector('ck-daily-missions')?.textContent).toContain('1/1 done');
    const xp = [...el().querySelectorAll('.xp li')].map((l) => l.textContent?.replace(/\s+/g, ' ').trim());
    expect(xp[0]).toContain('Mission: Take a quiz');
    expect(xp[1]).toContain('Course completed');
    expect(xp[1]).toContain('+300');
  });

  it('shows an error with a working retry', async () => {
    const { http, settle, el } = await open();
    http.expectOne(PROGRESS_URL).flush({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Error' });
    await settle();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Something went wrong.');
    el().querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    http.expectOne(PROGRESS_URL).flush({ data: PROGRESS });
    await settle();
    expect(el().querySelectorAll('.badges li')).toHaveLength(2);
  });
});
