import { EnvironmentProviders, importProvidersFrom } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import en from '../../i18n/en.json';
import ru from '../../i18n/ru.json';
import uz from '../../i18n/uz.json';
import { DEFAULT_LANGUAGE } from './languages';

/** Real dictionaries, loaded synchronously, English active: for component specs. */
export function provideTestTransloco(lang: 'en' | 'uz' | 'ru' = DEFAULT_LANGUAGE): EnvironmentProviders[] {
  return [
    importProvidersFrom(
      TranslocoTestingModule.forRoot({
        langs: { en, uz, ru },
        translocoConfig: { availableLangs: ['en', 'uz', 'ru'], defaultLang: lang, fallbackLang: 'en', reRenderOnLangChange: true },
        preloadLangs: true,
      }),
    ),
  ];
}
