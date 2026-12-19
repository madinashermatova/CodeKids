import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';
import { ThemeToggle } from './theme-toggle';
import { provideTestTransloco } from '../i18n/testing';

/** A fake `prefers-color-scheme` query the test can flip. */
function fakeSystem(dark: boolean) {
  let listener: ((e: { matches: boolean }) => void) | null = null;
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query.includes('dark') ? dark : false,
    addEventListener: (_: string, l: (e: { matches: boolean }) => void) => (listener = l),
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  return { change: (matches: boolean) => listener?.({ matches }), restore: () => (window.matchMedia = original) };
}

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    delete document.documentElement.dataset['theme'];
  });

  it('follows the device setting until the child picks a theme', () => {
    const sys = fakeSystem(true);
    const theme = TestBed.inject(ThemeService);
    theme.init();
    expect(theme.current()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    sys.change(false);
    expect(document.documentElement.dataset['theme']).toBe('light');
    sys.restore();
  });

  it('remembers a chosen theme and prefers it to the device setting', () => {
    const sys = fakeSystem(true);
    const theme = TestBed.inject(ThemeService);
    theme.init();
    theme.set('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    sys.change(true);
    expect(document.documentElement.dataset['theme']).toBe('light');
    sys.restore();
    TestBed.resetTestingModule();
    const again = TestBed.inject(ThemeService);
    again.init();
    expect(again.current()).toBe('light');
  });

  it('ignores a stored value that is not a theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    const theme = TestBed.inject(ThemeService);
    theme.init();
    expect(['light', 'dark']).toContain(theme.current());
  });

  it('toggle switches between the two themes', () => {
    const theme = TestBed.inject(ThemeService);
    theme.init();
    theme.set('light');
    theme.toggle();
    expect(theme.current()).toBe('dark');
    theme.toggle();
    expect(theme.current()).toBe('light');
  });
});

describe('ThemeToggle', () => {
  it('names the action it will do and flips the theme on click', async () => {
    await TestBed.configureTestingModule({ imports: [ThemeToggle], providers: [provideTestTransloco()] }).compileComponents();
    const theme = TestBed.inject(ThemeService);
    theme.init();
    theme.set('light');
    const fixture = TestBed.createComponent(ThemeToggle);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Switch to dark mode');
    button.click();
    fixture.detectChanges();
    expect(theme.current()).toBe('dark');
    expect(button.getAttribute('aria-label')).toBe('Switch to light mode');
  });
});
