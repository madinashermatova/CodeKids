import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { apiErrorInterceptor } from './core/api/api-error.interceptor';
import { AuthService, authInterceptor } from './core/auth';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // New page → top of the page; back/forward → previous position.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    // Order matters: authInterceptor is outermost, so it sees errors already turned into ApiError.
    provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
    // Restore the session from the refresh cookie before the first route is resolved.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
