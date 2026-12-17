import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../i18n/language.service';
import { AUTH_URLS } from './auth-api';
import { AuthService } from './auth.service';
import { CurrentIdentity } from './current-identity';
import { Me } from './auth.models';

const ME = (locale: string): Me =>
  ({
    id: 'u1',
    username: 'aziza.k',
    role: 'STUDENT',
    profile: { firstName: 'Aziza', lastName: 'K', publicDisplayName: 'Aziza K.', avatarConfig: {}, locale },
  }) as unknown as Me;

describe('CurrentIdentity and the account language (P11-3)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  function setup() {
    // A signed-in student: the identity loads /me for them by itself.
    const user = signal({ id: 'u1', role: 'STUDENT', displayName: 'Aziza K.' });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { user } }],
    });
    const http = TestBed.inject(HttpTestingController);
    const language = TestBed.inject(LanguageService);
    language.init();
    TestBed.inject(CurrentIdentity);
    return { http, language };
  }

  it('applies the account language after loading /me, without writing it back', async () => {
    const { http, language } = setup();
    TestBed.tick();
    http.expectOne(AUTH_URLS.me).flush({ data: ME('ru') });
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
    expect(language.current()).toBe('ru');
    http.expectNone(AUTH_URLS.locale);
    http.verify();
  });

  it('saves a language the student picks in the switcher on the account', async () => {
    const { http, language } = setup();
    TestBed.tick();
    http.expectOne(AUTH_URLS.me).flush({ data: ME('uz') });
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
    expect(language.current()).toBe('uz');

    language.set('en');
    TestBed.tick();
    const req = http.expectOne(AUTH_URLS.locale);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ locale: 'en' });
    req.flush({ data: ME('en') });
    http.verify();
  });
});
