import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../../core/auth';
// Load lazy chunks up front so the first navigation is not slowed by a cold import.
import '../../../layout/admin-layout/admin-layout';
import './audit-log';
import { AUDIT_URL, AuditEntry, actionLabel, metadataLines } from './audit-api';
import { auditQueryFrom } from './audit-log';

// Backend response shapes (docs/API.md "Admin — audit log"), served by HttpTestingController — not UI sample data.
const ADMIN: SessionUser = { id: '019b0000-0000-7000-8000-0000000000aa', username: 'admin', role: 'SUPER_ADMIN', displayName: 'admin' };
const COURSE_ID = '019b0000-0000-7000-8000-0000000000c1';
const CREATED: AuditEntry = {
  id: 'e2',
  action: 'CONTENT_CREATED',
  entityType: 'Course',
  entityId: COURSE_ID,
  entityLabel: 'Web basics',
  actor: { id: ADMIN.id, username: 'admin', role: 'SUPER_ADMIN' },
  ip: '127.0.0.1',
  metadata: {},
  createdAt: '2026-12-15T09:00:00.000Z',
};
const FAILED: AuditEntry = {
  id: 'e1',
  action: 'LOGIN_FAILED',
  entityType: 'User',
  entityId: null,
  entityLabel: null,
  actor: null,
  ip: '10.0.0.5',
  metadata: { reason: 'unknown_user' },
  createdAt: '2026-12-15T08:00:00.000Z',
};
const page = (data: AuditEntry[], total = data.length, p = 1) => ({ data, meta: { page: p, pageSize: 50, total } });
const listReq = (r: { url: string }) => r.url === AUDIT_URL;

describe('Admin audit log', () => {
  async function open(url: string) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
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
    http.expectOne(`${AUDIT_URL}/filters`).flush({ data: { actions: ['CONTENT_CREATED', 'LOGIN_FAILED'], entityTypes: ['Course', 'User'] } });
    return { http, settle, el };
  }

  it('shows entries with readable actions, people, items and details', async () => {
    const { http, settle, el } = await open('/admin/audit');
    const req = http.expectOne(listReq);
    expect(req.request.params.get('pageSize')).toBe('50');
    expect(req.request.params.has('action')).toBe(false);
    req.flush(page([CREATED, FAILED]));
    await settle();
    const rows = [...el().querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('.action')?.textContent).toBe('Content created');
    expect(rows[0].querySelector('a')?.getAttribute('href')).toBe(`/admin/courses/${COURSE_ID}`);
    expect(rows[1].textContent).toContain('No signed-in user');
    expect(rows[1].textContent).toContain('reason: unknown_user');
    expect(rows[1].textContent).toContain('IP 10.0.0.5');
    expect([...el().querySelectorAll<HTMLOptionElement>('#audit-action option')].map((o) => o.textContent?.trim())).toEqual([
      'All actions',
      'Content created',
      'Login failed',
    ]);
  });

  it('puts filters in the URL and asks the API with them', async () => {
    const { http, settle, el } = await open('/admin/audit');
    http.expectOne(listReq).flush(page([CREATED]));
    await settle();
    const select = el().querySelector<HTMLSelectElement>('#audit-action')!;
    select.value = 'LOGIN_FAILED';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(TestBed.inject(Router).url).toBe('/admin/audit?action=LOGIN_FAILED');
    const req = http.expectOne(listReq);
    expect(req.request.params.get('action')).toBe('LOGIN_FAILED');
    req.flush(page([]));
    await settle();
    expect(el().textContent).toContain('Nothing matches these filters.');
  });

  it('narrows to one item from its row and can go back', async () => {
    const { http, settle, el } = await open('/admin/audit');
    http.expectOne(listReq).flush(page([CREATED]));
    await settle();
    el().querySelector<HTMLButtonElement>('button[aria-label="History of this Course"]')!.click();
    await settle();
    const req = http.expectOne(listReq);
    expect(req.request.params.get('entityType')).toBe('Course');
    expect(req.request.params.get('entityId')).toBe(COURSE_ID);
    req.flush(page([CREATED]));
    await settle();
    expect(el().querySelector('.chip')?.textContent).toContain('Course “Web basics”');
    el().querySelector<HTMLButtonElement>('.chip-x')!.click();
    await settle();
    expect(http.expectOne(listReq).request.params.has('entityId')).toBe(false);
  });

  it('pages to older entries', async () => {
    const { http, settle, el } = await open('/admin/audit');
    http.expectOne(listReq).flush(page([CREATED, FAILED], 120));
    await settle();
    expect(el().textContent).toContain('Showing 1–2 of 120');
    [...el().querySelectorAll<HTMLButtonElement>('.pager button')].find((b) => b.textContent?.includes('Older'))!.click();
    await settle();
    expect(http.expectOne(listReq).request.params.get('page')).toBe('2');
  });

  it('shows an error with a retry', async () => {
    const { http, settle, el } = await open('/admin/audit');
    http.expectOne(listReq).flush({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Error' });
    await settle();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Something went wrong on our side.');
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Try again'))!.click();
    http.expectOne(listReq);
  });
});

describe('audit helpers', () => {
  it('reads only well-formed filters from the URL', () => {
    const q = auditQueryFrom(convertToParamMap({ page: '3', action: 'LOGIN_FAILED', entityType: 'drop table', actorId: 'me', from: '2026-12-01', to: 'tomorrow' }));
    expect(q).toEqual({ page: 3, pageSize: 50, action: 'LOGIN_FAILED', entityType: '', entityId: '', actorId: '', from: '2026-12-01', to: '' });
  });

  it('labels actions and metadata', () => {
    expect(actionLabel('STUDENT_PASSWORD_RESET')).toBe('Student password reset');
    expect(metadataLines({ fields: ['title', 'slug'], provider: 'YOUTUBE', count: 2 })).toEqual(['fields: title, slug', 'provider: YOUTUBE', 'count: 2']);
    expect(metadataLines({})).toEqual([]);
  });
});
