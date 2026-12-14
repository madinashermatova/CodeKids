import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { isApiUrl } from '../api/api';
import { AUTH_URLS } from './auth-api';
import { AuthService } from './auth.service';

const COOKIE_ENDPOINTS: readonly string[] = [AUTH_URLS.login, AUTH_URLS.refresh, AUTH_URLS.logout];

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

const isUnauthorized = (err: unknown) => (err as { status?: unknown } | null)?.status === 401;

/**
 * Adds the Bearer access token to our API calls (never to other hosts). On a 401 it refreshes
 * once and retries once; if the server rejects the refresh, the session ends and the user is
 * sent to the login page. Network failures during refresh do not log the user out.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url) || COOKIE_ENDPOINTS.includes(req.url)) return next(req);

  const auth = inject(AuthService);
  const sentWith = auth.accessToken();

  return next(withToken(req, sentWith)).pipe(
    catchError((err: unknown) => {
      if (!isUnauthorized(err) || !sentWith) return throwError(() => err);

      // Another request already refreshed while this one was in flight: just retry.
      const current = auth.accessToken();
      if (current && current !== sentWith) return next(withToken(req, current));

      return from(auth.refresh()).pipe(
        switchMap((outcome) => {
          if (outcome === 'ok') return next(withToken(req, auth.accessToken()));
          if (outcome === 'rejected') void auth.endSession();
          return throwError(() => err);
        }),
      );
    }),
  );
};
