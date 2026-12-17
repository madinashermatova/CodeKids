/** Interface languages (Phase 11, P11-2). `uz` is Uzbek in Latin script. */
export const LANGUAGES = ['en', 'uz', 'ru'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

/** Each language is shown in its own language, so a child can find theirs whatever the current one is. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  en: 'English',
  uz: 'Oʻzbekcha',
  ru: 'Русский',
};

/** BCP 47 tag for `<html lang>` and `Intl` formatting. */
export const LANGUAGE_TAGS: Readonly<Record<Language, string>> = {
  en: 'en',
  uz: 'uz-Latn',
  ru: 'ru',
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/**
 * First supported language from the browser's preference list ("ru-RU" → ru), otherwise English.
 * Used before sign-in only; after sign-in the account language wins.
 */
export function detectBrowserLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}
