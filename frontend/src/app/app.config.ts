import { MotionService } from './core/theme/motion.service';
import { ThemeService } from './core/theme/theme.service';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { TitleStrategy, provideRouter, withInMemoryScrolling } from '@angular/router';
import { TranslocoService, provideTransloco } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

import { routes } from './app.routes';
import { apiErrorInterceptor } from './core/api/api-error.interceptor';
import { AuthService, authInterceptor } from './core/auth';
import { DEFAULT_LANGUAGE, LANGUAGES, LanguageService, PageTitleStrategy, TranslationLoader } from './core/i18n';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // New page → top of the page; back/forward → previous position.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    // Order matters: authInterceptor is outermost, so it sees errors already turned into ApiError.
    provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
    // Interface language (Phase 11): runtime dictionaries, English is the fallback for any missing key.
    provideTransloco({
      config: {
        availableLangs: [...LANGUAGES],
        defaultLang: DEFAULT_LANGUAGE,
        fallbackLang: DEFAULT_LANGUAGE,
        reRenderOnLangChange: true,
        missingHandler: { useFallbackTranslation: true },
        prodMode: !isDevMode(),
      },
      loader: TranslationLoader,
    }),
    // Choose the language and load its dictionary before the first screen renders (no flash of keys).
    provideAppInitializer(async () => {
      const language = inject(LanguageService);
      language.init();
      inject(ThemeService).init();
      inject(MotionService).init();
      await firstValueFrom(inject(TranslocoService).load(language.current()));
    }),
    // Restore the session from the refresh cookie before the first route is resolved.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
