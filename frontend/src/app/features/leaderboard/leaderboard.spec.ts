import { provideTestTransloco } from '../../core/i18n/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
import '../../layout/student-layout/student-layout';
import { COURSES_URL } from '../courses/learning-api';
import { LEADERBOARD_URL } from './leaderboard-api';
import './leaderboard-page';
import { LeaderboardEntry, LeaderboardView } from './models/leaderboard.models';

// GET /api/v1/leaderboard shapes (docs/API.md "Student — leaderboard"), served by
// HttpTestingController — not UI sample data. The UI never ranks: order and scores are the server's.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const row = (rank: number, name: string, score: number, isYou = false): LeaderboardEntry => ({
  rank, publicDisplayName: name, avatarTheme: 'fox', level: 3, xp: 300, badges: 2, score, isYou,
});
const WEEK: LeaderboardView = {
  board: 'WEEK',
  course: null,
  from: '2026-12-13T19:00:00.000Z',
  totalRanked: 6,
  entries: [row(1, 'Timur R.', 912), row(2, 'Malika S.', 870), row(3, 'Bekzod A.', 845), row(4, 'Jasur M.', 700), row(5, 'Aziza K.', 684, true), row(6, 'Bek T.', 581)],
  you: {
    eligible: true,
    row: row(5, 'Aziza K.', 684, true),
    breakdown: { quality: 0.893, progress: 0.6, consistency: 0.571, achievements: 0.333, lessons: 3, weights: { quality: 40, progress: 30, consistency: 20, achievements: 10 } },
    nextAbove: { rank: 4, gap: 16 },
  },
  generatedAt: '2026-12-20T07:00:00.000Z',
};

describe('Leaderboard page (real API)', () => {
  async function open() {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting(), ...provideTestTransloco()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/leaderboard');
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    await settle();
    http.expectOne(COURSES_URL).flush({ data: [{ id: 'c-1', slug: 'html-basics', title: 'HTML Basics' }] });
    const el = () => harness.fixture.nativeElement as HTMLElement;
    return { http, settle, el };
  }
  const boardReq = (http: HttpTestingController) => http.expectOne((r) => r.url === LEADERBOARD_URL);

  it('shows the server ranking: podium, rows, my position, gap and score breakdown', async () => {
    const { http, settle, el } = await open();
    const req = boardReq(http);
    expect(req.request.params.get('period')).toBe('WEEK');
    expect(req.request.params.has('course')).toBe(false);
    req.flush({ data: WEEK });
    await settle();
    expect([...el().querySelectorAll('.place .name')].map((n) => n.textContent?.trim())).toEqual(['Timur R.', 'Malika S.', 'Bekzod A.']);
    expect(el().querySelector('.place .meta')?.textContent).toContain('912 pts');
    expect(el().querySelectorAll('li[ckLeaderboardRow]').length).toBe(3);
    expect(el().querySelector('li[ckLeaderboardRow].me')?.getAttribute('data-rank')).toBe('5');
    expect(el().querySelector('.scope')?.textContent).toContain('This week · 6 students');
    expect(el().querySelector('.me-card')?.textContent).toContain('#5');
    expect(el().querySelector('.hint')?.textContent).toContain('16 more points to reach #4');
    const parts = [...el().querySelectorAll('.breakdown li .part-head')].map((p) => p.textContent?.replace(/\s+/g, ' ').trim());
    expect(parts).toEqual(['Quiz quality89% · weight 40%', 'Progress60% · weight 30%', 'Learning days57% · weight 20%', 'Badges33% · weight 10%']);
    expect(el().textContent).not.toMatch(/sample data|Prototype/i);
  });

  it('asks the server again for another period or a course board', async () => {
    const { http, settle, el } = await open();
    boardReq(http).flush({ data: WEEK });
    await settle();
    [...el().querySelectorAll<HTMLLabelElement>('.seg')].find((l) => l.textContent?.includes('All time'))!.querySelector('input')!.click();
    await settle();
    const all = boardReq(http);
    expect(all.request.params.get('period')).toBe('ALL_TIME');
    all.flush({ data: { ...WEEK, board: 'ALL_TIME' } });
    await settle();
    const select = el().querySelector<HTMLSelectElement>('ck-leaderboard-page select')!;
    select.value = 'html-basics';
    select.dispatchEvent(new Event('change'));
    await settle();
    const course = boardReq(http);
    expect(course.request.params.get('course')).toBe('html-basics');
    course.flush({
      data: { ...WEEK, board: 'COURSE', course: { slug: 'html-basics', title: 'HTML Basics' }, you: { ...WEEK.you, breakdown: { ...WEEK.you.breakdown!, achievements: null, weights: { quality: 45, progress: 35, consistency: 20, achievements: null } } } },
    });
    await settle();
    expect(el().querySelector('.scope')?.textContent).toContain('HTML Basics · course board');
    expect(el().querySelectorAll('.breakdown li').length).toBe(3); // no badges part on course boards
    expect(el().querySelector<HTMLFieldSetElement>('fieldset.periods')!.disabled).toBe(true);
  });

  it('shows the not-yet-ranked state, the empty board and errors with a retry', async () => {
    const { http, settle, el } = await open();
    boardReq(http).flush({ data: { ...WEEK, you: { eligible: false, row: null, breakdown: null, nextAbove: null } } });
    await settle();
    expect(el().querySelector('.me-card')?.textContent).toContain('Complete a lesson in this period to join the board!');
    expect(el().querySelector('.breakdown')).toBeNull();

    [...el().querySelectorAll<HTMLLabelElement>('.seg')].find((l) => l.textContent?.includes('This month'))!.querySelector('input')!.click();
    await settle();
    boardReq(http).flush({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Error' });
    await settle();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Something went wrong.');
    el().querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    await settle();
    boardReq(http).flush({ data: { ...WEEK, board: 'MONTH', totalRanked: 0, entries: [], you: { eligible: false, row: null, breakdown: null, nextAbove: null } } });
    await settle();
    expect(el().textContent).toContain('No one is on this board yet');
  });

  it('renders only public fields', async () => {
    const { http, settle, el } = await open();
    boardReq(http).flush({ data: WEEK });
    await settle();
    expect(el().querySelector('main')?.textContent ?? el().textContent).not.toMatch(/@|password|phone|aziza\.k/i);
  });
});
