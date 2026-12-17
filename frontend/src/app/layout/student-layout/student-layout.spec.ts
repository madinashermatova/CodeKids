import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AuthService, SessionUser } from '../../core/auth';
import en from '../../i18n/en.json';
import { STUDENT_NAV } from './student-nav';

/** English text of a dictionary key such as "nav.dashboard". */
const text = (key: string): string => key.split('.').reduce<unknown>((tree, part) => (tree as Record<string, unknown>)[part], en) as string;

// Backend response shapes (docs/API.md), served by HttpTestingController.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const ADMIN: SessionUser = { id: 'a-1', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };

describe('StudentLayout', () => {
  async function setup(url: string, user: SessionUser | null = STUDENT) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    if (user) {
      const login = TestBed.inject(AuthService).login({ username: user.username, password: 'pw' });
      http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user } });
      await login;
    }
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return { harness, http, el: harness.routeNativeElement as HTMLElement };
  }

  it('redirects the root URL to the dashboard', async () => {
    const { harness } = await setup('/');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
    expect(harness.routeNativeElement?.querySelector('.page-title')?.textContent).toBe('Dashboard');
  });

  it('renders every student navigation item in the sidebar', async () => {
    const { el } = await setup('/dashboard');
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('nav .nav-link'));
    expect(links.map((a) => a.textContent?.trim())).toEqual(STUDENT_NAV.map((n) => text(n.labelKey)));
  });

  it('marks the active link with aria-current and updates the page title', async () => {
    const { harness, el } = await setup('/leaderboard');
    await harness.fixture.whenStable();
    const active = el.querySelector('.nav-link.active');
    expect(active?.textContent?.trim()).toBe('Leaderboard');
    expect(active?.getAttribute('aria-current')).toBe('page');
    expect(el.querySelector('.page-title')?.textContent).toBe('Leaderboard');
  });

  it('opens and closes the mobile drawer', async () => {
    const { harness, el } = await setup('/dashboard');
    const menuBtn = el.querySelector<HTMLButtonElement>('.menu-btn')!;
    const sidebar = el.querySelector('.sidebar')!;
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    menuBtn.click();
    await harness.fixture.whenStable();
    expect(sidebar.classList).toContain('open');
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    // Focus moves into the drawer; the page behind it is inert.
    expect(document.activeElement).toBe(el.querySelector('.drawer-close'));
    expect((el.querySelector('.main-col') as HTMLElement).inert).toBe(true);
    expect((el.querySelector('.tabbar') as HTMLElement).inert).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await harness.fixture.whenStable();
    expect(sidebar.classList).not.toContain('open');
    expect((el.querySelector('.main-col') as HTMLElement).inert).toBe(false);
    expect(document.activeElement).toBe(menuBtn);
  });

  it('shows only tab-bar items in the bottom navigation', async () => {
    const { el } = await setup('/dashboard');
    const tabs = Array.from(el.querySelectorAll('.tab')).map((t) => t.textContent?.trim());
    expect(tabs).toEqual(STUDENT_NAV.filter((n) => n.inTabBar).map((n) => text(n.shortLabelKey)));
  });

  it('sends anonymous visitors to the login page with a return URL', async () => {
    await setup('/leaderboard', null);
    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fleaderboard');
  });

  it('sends the admin away from student pages', async () => {
    await setup('/dashboard', ADMIN);
    expect(TestBed.inject(Router).url).toBe('/admin');
  });

  it('shows the signed-in identity from /me in the top bar', async () => {
    const { harness, http, el } = await setup('/dashboard');
    http.expectOne('/api/v1/me').flush({
      data: {
        id: 's-1', username: 'aziza.k', role: 'STUDENT', lastLoginAt: null,
        profile: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza Karimova', avatarConfig: { theme: 'fox' }, locale: 'en' },
      },
    });
    await harness.fixture.whenStable();
    expect(el.querySelector('.user-name')?.textContent).toBe('Aziza Karimova');
    expect(el.querySelector('.user-chip ck-avatar')?.getAttribute('aria-label') ?? el.querySelector('.user-chip [aria-label]')?.getAttribute('aria-label')).toContain('Aziza Karimova');
  });

  it('signs out from the sidebar and lands on the login page', async () => {
    const { harness, http, el } = await setup('/dashboard');
    el.querySelector<HTMLButtonElement>('.sign-out')!.click();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
  });
});
