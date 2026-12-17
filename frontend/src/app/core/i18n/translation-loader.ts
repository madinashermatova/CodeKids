import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { Language } from './languages';

/** Dictionaries are bundled as lazy chunks: no extra request path, nothing to allow in the CSP. */
const DICTIONARIES: Record<Language, () => Promise<{ default: Translation }>> = {
  en: () => import('../../i18n/en.json'),
  uz: () => import('../../i18n/uz.json'),
  ru: () => import('../../i18n/ru.json'),
};

@Injectable({ providedIn: 'root' })
export class TranslationLoader implements TranslocoLoader {
  async getTranslation(lang: string): Promise<Translation> {
    const load = DICTIONARIES[lang as Language] ?? DICTIONARIES.en;
    return (await load()).default;
  }
}
