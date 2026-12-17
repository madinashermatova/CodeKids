import { IsIn } from 'class-validator';

/** Interface languages (Phase 11): same values as the `Locale` enum in the database and the frontend. */
export const LOCALES = ['en', 'uz', 'ru'] as const;
export type LocaleCode = (typeof LOCALES)[number];

/** PUT /me/locale — the student's own interface language; nothing else can be changed with it. */
export class LocaleDto {
  @IsIn(LOCALES)
  locale!: LocaleCode;
}
