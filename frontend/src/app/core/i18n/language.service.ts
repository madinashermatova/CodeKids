import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { DEFAULT_LANGUAGE, LANGUAGE_TAGS, Language, detectBrowserLanguage, isLanguage } from './languages';

export const LANGUAGE_STORAGE_KEY = 'ck.language';

/**
 * Single owner of the active interface language. The choice is kept in `localStorage` (before sign-in
 * and as a cache); the account language is applied after sign-in by the auth flow (task 11.3).
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly active = signal<Language>(DEFAULT_LANGUAGE);

  readonly current = this.active.asReadonly();
  /** BCP 47 tag for `Intl` formatters. */
  readonly tag = computed(() => LANGUAGE_TAGS[this.active()]);

  /** Applies the stored language, else the browser's, else English. Call once at start-up. */
  init(): void {
    this.apply(this.stored() ?? detectBrowserLanguage(this.document.defaultView?.navigator.languages ?? []));
  }

  /** Switches the language now and remembers it on this device. */
  set(language: Language): void {
    this.apply(language);
    this.remember(language);
  }

  private remember(language: Language): void {
    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      /* private mode or blocked storage: the choice just is not remembered */
    }
  }

  /**
   * The signed-in student's account language wins over the device's (P11-3). Applied and cached on
   * this device, but not written back: the account already holds it.
   */
  applyAccount(language: Language): void {
    if (language !== this.active()) this.apply(language);
    this.remember(language);
  }

  private apply(language: Language): void {
    this.active.set(language);
    this.transloco.setActiveLang(language);
    this.document.documentElement.lang = LANGUAGE_TAGS[language];
  }

  private stored(): Language | null {
    try {
      const value = this.document.defaultView?.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return isLanguage(value) ? value : null;
    } catch {
      return null;
    }
  }
}
