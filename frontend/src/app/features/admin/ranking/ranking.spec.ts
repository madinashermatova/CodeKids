import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../../core/auth';
import '../../../layout/admin-layout/admin-layout';
import './ranking-settings-page';
import { RANKING_URL, RankingSettings } from './ranking-api';

// GET/PUT /admin/ranking-settings shapes (docs/API.md), served by HttpTestingController.
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const DEFAULTS: RankingSettings = {
  weightQuality: 40, weightProgress: 30, weightConsistency: 20, weightAchievements: 10,
  courseWeightQuality: 45, courseWeightProgress: 35, courseWeightConsistency: 20,
  weeklyLessonTarget: 5, monthlyLessonTarget: 20,
  factorFirstAttempt: 100, factorSecondAttempt: 85, factorLaterAttempt: 70, factorAfterRewatch: 60,
};

describe('Admin ranking settings', () => {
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
    await harness.navigateByUrl('/admin/ranking');
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    await settle();
    http.expectOne(RANKING_URL).flush({ data: { ...DEFAULTS, updatedAt: '2026-12-16T00:00:00Z' } });
    await settle();
    const el = () => harness.fixture.nativeElement as HTMLElement;
    const type = async (field: keyof RankingSettings, value: string) => {
      const input = el().querySelector<HTMLInputElement>(`#rk-${field}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };
    const saveBtn = () => [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Save settings'))!;
    return { http, settle, el, type, saveBtn };
  }

  it('loads the settings; the save button waits for a valid change', async () => {
    const { el, saveBtn } = await open();
    expect(el().querySelector<HTMLInputElement>('#rk-weightQuality')!.value).toBe('40');
    expect([...el().querySelectorAll('.sum')].map((s) => s.textContent?.trim())).toEqual(['Total 100 %', 'Total 100 %']);
    expect(saveBtn().disabled).toBe(true); // nothing changed yet
    expect(el().querySelector('a[href="/admin/ranking"]')).not.toBeNull(); // nav item
  });

  it('shows sums and factor order while typing and blocks invalid settings', async () => {
    const { el, type, saveBtn } = await open();
    await type('weightQuality', '50');
    expect(el().querySelector('.sum.bad')?.textContent).toContain('Total 110 %');
    expect(el().querySelector('.issues')?.textContent).toContain('Board weights add up to 110 %');
    await type('factorLaterAttempt', '90');
    expect(el().querySelector('.issues')?.textContent).toContain('must not reward more attempts');
    expect(saveBtn().disabled).toBe(true);
  });

  it('saves a valid change with all fields and confirms it', async () => {
    const { http, settle, el, type, saveBtn } = await open();
    await type('weightQuality', '50');
    await type('weightAchievements', '0');
    expect(saveBtn().disabled).toBe(false);
    saveBtn().click();
    const req = http.expectOne({ method: 'PUT', url: RANKING_URL });
    expect(req.request.body).toEqual({ ...DEFAULTS, weightQuality: 50, weightAchievements: 0 });
    req.flush({ data: { ...DEFAULTS, weightQuality: 50, weightAchievements: 0, updatedAt: '2026-12-16T01:00:00Z' } });
    await settle();
    expect(el().querySelector('[role=status]')?.textContent).toContain('Leaderboards use the new settings now');
    expect(saveBtn().disabled).toBe(true);
  });

  it('shows the server’s reasons when it refuses', async () => {
    const { http, settle, el, type, saveBtn } = await open();
    await type('weeklyLessonTarget', '6');
    saveBtn().click();
    http.expectOne({ method: 'PUT', url: RANKING_URL }).flush(
      { error: { code: 'VALIDATION_ERROR', message: 'Some settings are invalid.', details: [{ field: 'weights', issue: 'must add up to 100 % (now 90 %)' }], requestId: 'r' } },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();
    expect(el().querySelector('ck-problem-notice')?.textContent).toContain('Some settings are invalid.');
  });
});
