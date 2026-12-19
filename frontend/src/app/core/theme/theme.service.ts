import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'ck.theme';

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/**
 * Single owner of the colour theme (light / dark). Until the child picks one, the device's own setting is
 * followed; a choice is kept in `localStorage` on this device. The theme is the `data-theme` attribute of
 * `<html>`, which switches the design tokens in `styles/_tokens.scss`.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly chosen = signal<Theme | null>(null);
  private readonly system = signal<Theme>('light');

  /** The theme on screen now. */
  readonly current = computed<Theme>(() => this.chosen() ?? this.system());

  /** Reads the stored choice and the device setting, applies the result and follows later device changes. */
  init(): void {
    const view = this.document.defaultView;
    const query = view?.matchMedia?.('(prefers-color-scheme: dark)');
    this.system.set(query?.matches ? 'dark' : 'light');
    query?.addEventListener('change', (e) => {
      this.system.set(e.matches ? 'dark' : 'light');
      this.apply();
    });
    this.chosen.set(this.stored());
    this.apply();
  }

  /** Picks a theme on purpose and remembers it on this device. */
  set(theme: Theme): void {
    this.chosen.set(theme);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
    this.apply();
  }

  toggle(): void {
    this.set(this.current() === 'dark' ? 'light' : 'dark');
  }

  private apply(): void {
    this.document.documentElement.dataset['theme'] = this.current();
  }

  private stored(): Theme | null {
    try {
      const value = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return isTheme(value) ? value : null;
    } catch {
      return null;
    }
  }
}
