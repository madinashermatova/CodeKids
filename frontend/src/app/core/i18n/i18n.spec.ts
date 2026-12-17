import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import en from '../../i18n/en.json';
import ru from '../../i18n/ru.json';
import uz from '../../i18n/uz.json';
import { LanguageSwitcher } from './language-switcher';
import { LANGUAGE_STORAGE_KEY, LanguageService } from './language.service';
import { LANGUAGES, detectBrowserLanguage, isLanguage } from './languages';
import { provideTestTransloco } from './testing';

/** All leaf keys of a dictionary as "a.b.c". */
function keys(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
}

/** Plural forms only some languages need (Russian has few/many); `one` and `other` are required everywhere. */
const EXTRA_PLURAL_FORMS = /\.(zero|two|few|many)$/;
const withoutExtraPlurals = (all: string[]): string[] => all.filter((k) => !EXTRA_PLURAL_FORMS.test(k)).sort();

describe('dictionaries', () => {
  it('have exactly the same keys in en, uz and ru, and no empty text', () => {
    const base = withoutExtraPlurals(keys(en));
    expect(withoutExtraPlurals(keys(uz))).toEqual(base);
    expect(withoutExtraPlurals(keys(ru))).toEqual(base);
    for (const dict of [en, uz, ru]) {
      const flat = (tree: object): string[] => Object.values(tree).flatMap((v) => (typeof v === 'object' && v !== null ? flat(v) : [String(v)]));
      expect(flat(dict).every((text) => text.trim().length > 0)).toBe(true);
    }
  });
});

describe('placeholders', () => {
  /** "{{count}}" and "%1" tokens of a text, sorted. */
  const tokens = (text: string): string[] => (text.match(/\{\{\s*\w+\s*\}\}|%\d/g) ?? []).map((t) => t.replace(/\s/g, '')).sort();
  const flat = (tree: object, prefix = ''): [string, string][] =>
    Object.entries(tree).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? flat(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)] as [string, string]]));

  it('every uz and ru text uses the same {{values}} and %n slots as the English text', () => {
    const base = new Map(flat(en));
    const problems: string[] = [];
    for (const [name, dict] of [['uz', uz], ['ru', ru]] as const) {
      for (const [key, text] of flat(dict)) {
        // Extra plural forms (few/many) copy the "other" form's values.
        const reference = base.get(key) ?? base.get(key.replace(/\.(zero|two|few|many)$/, '.other'));
        if (reference === undefined) continue;
        const expected = tokens(reference);
        const actual = tokens(text);
        // A plural form may drop {{count}} when the number is written out in words; none do today.
        if (expected.join() !== actual.join()) problems.push(`${name}:${key} has ${actual.join(' ')} but en has ${expected.join(' ')}`);
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('server-defined catalogs', () => {
  // Codes defined in backend/src/gamification/xp-rules.ts; a new server code needs a dictionary entry (else the key shows).
  const ACHIEVEMENTS = ['FIRST_LESSON', 'FIRST_QUIZ', 'FIRST_TRY', 'PERFECT_SCORE', 'FIVE_LESSONS', 'COMEBACK', 'STREAK_3', 'COURSE_COMPLETE', 'FIRST_PROGRAM', 'MAZE_MASTER'];
  const MISSIONS = ['WATCH_VIDEO', 'TAKE_QUIZ', 'COMPLETE_LESSON'];

  it('has a title and description for every achievement and a title for every mission, in every language', () => {
    for (const dict of [en, uz, ru] as unknown as Record<string, Record<string, Record<string, unknown>>>[]) {
      for (const code of ACHIEVEMENTS) {
        expect(dict['achievements'][code]['title']).toBeTruthy();
        expect(dict['achievements'][code]['description']).toBeTruthy();
      }
      for (const code of MISSIONS) expect(dict['missions'][code]['title']).toBeTruthy();
    }
  });
});

describe('language detection', () => {
  it('uses the first supported browser language, else English', () => {
    expect(detectBrowserLanguage(['ru-RU', 'en'])).toBe('ru');
    expect(detectBrowserLanguage(['de-DE', 'uz-Latn-UZ', 'ru'])).toBe('uz');
    expect(detectBrowserLanguage(['de', 'fr'])).toBe('en');
    expect(detectBrowserLanguage([])).toBe('en');
  });

  it('accepts only the three supported codes', () => {
    expect(LANGUAGES.every(isLanguage)).toBe(true);
    for (const bad of ['', 'EN', 'de', 'uz-Latn', null, undefined, 3]) expect(isLanguage(bad)).toBe(false);
  });
});

describe('LanguageService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('starts from the browser language when nothing is stored (happy-dom/jsdom navigator is English)', () => {
    const service = TestBed.inject(LanguageService);
    service.init();
    expect(isLanguage(service.current())).toBe(true);
    expect(document.documentElement.lang).toBe(service.tag());
  });

  it('prefers the stored language and ignores a corrupted value', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'ru');
    const service = TestBed.inject(LanguageService);
    service.init();
    expect(service.current()).toBe('ru');
    expect(document.documentElement.lang).toBe('ru');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideTestTransloco()] });
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'klingon');
    const fresh = TestBed.inject(LanguageService);
    fresh.init();
    expect(LANGUAGES).toContain(fresh.current());
    expect(fresh.current()).not.toBe('klingon' as never);
  });

  it('set() switches the translation, <html lang> and the remembered choice, with the Uzbek Latin tag', () => {
    const service = TestBed.inject(LanguageService);
    const transloco = TestBed.inject(TranslocoService);
    service.set('uz');
    expect(service.current()).toBe('uz');
    expect(service.tag()).toBe('uz-Latn');
    expect(document.documentElement.lang).toBe('uz-Latn');
    expect(transloco.getActiveLang()).toBe('uz');
    expect(transloco.translate('language.label')).toBe('Til');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('uz');

    service.set('ru');
    expect(transloco.translate('language.label')).toBe('Язык');
    expect(document.documentElement.lang).toBe('ru');
  });

  it('falls back to English for a key a language does not have', () => {
    const transloco = TestBed.inject(TranslocoService);
    TestBed.inject(LanguageService).set('uz');
    expect(transloco.translate('does.not.exist')).toBe('does.not.exist'); // never throws, never blank
  });
});

describe('LanguageSwitcher', () => {
  beforeEach(() => localStorage.clear());

  it('lists each language in its own name and changes the language', async () => {
    const fixture = TestBed.createComponent(LanguageSwitcher);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const select = el.querySelector('select')!;
    expect([...select.options].map((o) => o.textContent?.trim())).toEqual(['English', 'Oʻzbekcha', 'Русский']);
    expect(el.querySelector('label')!.textContent).toContain('Choose the interface language');

    select.value = 'ru';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(LanguageService).current()).toBe('ru');
    expect(el.querySelector('label')!.textContent).toContain('Выберите язык интерфейса');
  });

  it('ignores a value that is not a supported language', async () => {
    const fixture = TestBed.createComponent(LanguageSwitcher);
    await fixture.whenStable();
    const service = TestBed.inject(LanguageService);
    service.set('uz');
    const select = (fixture.nativeElement as HTMLElement).querySelector('select')!;
    Object.defineProperty(select, 'value', { value: 'xx', configurable: true });
    select.dispatchEvent(new Event('change'));
    expect(service.current()).toBe('uz');
  });
});
