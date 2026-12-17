import { Injectable, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { merge } from 'rxjs';
import { filter } from 'rxjs/operators';
import { ApiError } from '../api/api-error';
import { LanguageService } from './language.service';
import { timeAgo } from '../../shared/format/time-ago';

export type TranslateParams = Record<string, string | number>;

/**
 * Translation for TypeScript code (computed texts, messages built in services). Every method reads a
 * signal that changes when the language or a dictionary changes, so a `computed()` that calls it
 * updates by itself. Templates should simply use the `transloco` pipe.
 */
@Injectable({ providedIn: 'root' })
export class Translator {
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly version = signal(0);

  constructor() {
    merge(
      this.transloco.langChanges$,
      this.transloco.events$.pipe(filter((e) => e.type === 'translationLoadSuccess')),
    ).subscribe(() => this.version.update((v) => v + 1));
  }

  /** Text for a key; the key itself when no dictionary has it. */
  t(key: string, params?: TranslateParams): string {
    this.version();
    return this.transloco.translate(key, params);
  }

  /** Text for a key, or `fallback` when the key does not exist (e.g. a new server-side achievement). */
  tryT(key: string, fallback: string, params?: TranslateParams): string {
    const text = this.t(key, params);
    return text === key ? fallback : text;
  }

  /**
   * Counted text: picks `<key>.one|few|many|other` by the language's plural rules (Russian has
   * three forms, English and Uzbek two). `{{count}}` is filled in automatically.
   */
  plural(key: string, count: number, params: TranslateParams = {}): string {
    const category = new Intl.PluralRules(this.language.tag()).select(count);
    const all = { ...params, count };
    const exact = this.t(`${key}.${category}`, all);
    return exact === `${key}.${category}` ? this.t(`${key}.other`, all) : exact;
  }

  /** "5 minutes ago" in the active language. */
  ago(iso: string): string {
    this.version();
    return timeAgo(iso, Date.now(), this.language.tag());
  }

  /** Friendly text for a failed API call, chosen by its stable `code` (never the server's English message). */
  error(err: unknown, fallbackKey = 'errors.generic'): string {
    const code = err instanceof ApiError ? err.code : null;
    return code ? this.tryT(`errors.codes.${code}`, this.t(fallbackKey)) : this.t(fallbackKey);
  }
}
