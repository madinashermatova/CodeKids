import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router, UrlTree } from '@angular/router';
import { Role } from './auth.models';
import { LOGIN_PATH, homeFor, safeReturnUrl } from './auth-routes';
import { AuthService } from './auth.service';

/**
 * UX only — the API enforces every rule again. Guards wait for the start-up session restore.
 * Note: inject() must run before the first `await` in each guard.
 */

function loginTree(router: Router, url: string): UrlTree {
  const returnUrl = safeReturnUrl(url);
  return router.createUrlTree([LOGIN_PATH], returnUrl ? { queryParams: { returnUrl } } : {});
}

/** Signed-in users only; others go to /login?returnUrl=… */
export const authGuard: CanActivateFn & CanActivateChildFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready();
  return auth.isAuthenticated() ? true : loginTree(router, state.url);
};

/** Only the given roles; a signed-in user with another role is sent to their own home. */
export function roleGuard(...roles: [Role, ...Role[]]): CanActivateFn & CanActivateChildFn {
  return async (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.ready();
    const user = auth.user();
    if (!user) return loginTree(router, state.url);
    return roles.includes(user.role) ? true : router.parseUrl(homeFor(user.role));
  };
}

/** For the login page: a signed-in user goes straight to their home. */
export const guestGuard: CanActivateFn = async () => {
  // inject() only works before the first await.
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready();
  const user = auth.user();
  return user ? router.parseUrl(homeFor(user.role)) : true;
};
