import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../api/api-error';
import { AuthApi } from './auth-api';
import { AuthResult, AuthStatus, LoginCredentials, SessionUser } from './auth.models';
import { LOGIN_PATH, safeReturnUrl } from './auth-routes';

/** ok = new access token · rejected = the server ended the session · failed = network/server error. */
export type RefreshOutcome = 'ok' | 'rejected' | 'failed';

/**
 * Not a secret: only remembers that this browser probably holds a refresh cookie, so anonymous
 * visitors do not fire a guaranteed-401 refresh on every page load.
 */
const SESSION_HINT_KEY = 'ck_has_session';
const CHANNEL_NAME = 'ck-auth';

/**
 * Client-side session. The access token lives only in memory (never in storage); the refresh
 * token is an httpOnly cookie the browser sends to /api/v1/auth. The backend stays the
 * authority — this state only decides what to show and when to ask for a new token.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);

  private readonly token = signal<string | null>(null);
  private readonly currentUser = signal<SessionUser | null>(null);
  private readonly currentStatus = signal<AuthStatus>('unknown');

  readonly user = this.currentUser.asReadonly();
  readonly status = this.currentStatus.asReadonly();
  readonly isAuthenticated = computed(() => this.currentStatus() === 'authenticated');

  private restoring: Promise<void> | null = null;
  private refreshing: Promise<RefreshOutcome> | null = null;
  private readonly channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null;

  constructor() {
    // Another tab signed out: this tab's refresh cookie is gone too.
    if (this.channel) {
      this.channel.onmessage = (e: MessageEvent<unknown>) => {
        if (e.data === 'logout' && this.isAuthenticated()) {
          this.clear();
          void this.router.navigateByUrl(LOGIN_PATH);
        }
      };
      inject(DestroyRef).onDestroy(() => this.channel?.close());
    }
  }

  accessToken(): string | null {
    return this.token();
  }

  /** Runs once at app start: turns a refresh cookie into a session. Never throws. */
  restoreSession(): Promise<void> {
    this.restoring ??= (async () => {
      if (this.currentStatus() !== 'unknown') return; // already decided (e.g. signed in meanwhile)
      if (!readHint()) {
        this.currentStatus.set('anonymous');
        return;
      }
      await this.refresh();
      if (this.currentStatus() === 'unknown') this.currentStatus.set('anonymous');
    })();
    return this.restoring;
  }

  /** Resolves when the start-up restore has finished (guards wait on this). */
  ready(): Promise<void> {
    return this.restoreSession();
  }

  /** Throws ApiError (e.g. INVALID_CREDENTIALS, ACCOUNT_DISABLED, RATE_LIMITED). */
  async login(credentials: LoginCredentials): Promise<SessionUser> {
    try {
      const result = await firstValueFrom(this.api.login(credentials));
      this.apply(result);
      return result.user;
    } catch (e) {
      throw toApiError(e);
    }
  }

  /**
   * Gets a new access token. Concurrent callers share one request, so parallel 401s cause a
   * single refresh (the backend would otherwise see a rotated token being reused).
   */
  refresh(): Promise<RefreshOutcome> {
    this.refreshing ??= firstValueFrom(this.api.refresh())
      .then((result): RefreshOutcome => {
        this.apply(result);
        return 'ok';
      })
      .catch((e: unknown): RefreshOutcome => {
        const err = toApiError(e);
        if (err.status === 401 || err.status === 403) {
          this.clear();
          return 'rejected';
        }
        return 'failed';
      })
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  /** Signs out on the server (best effort), everywhere in this browser, then goes to login. */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.logout());
    } catch {
      /* the local session is cleared regardless */
    }
    this.clear();
    this.channel?.postMessage('logout');
    await this.router.navigateByUrl(LOGIN_PATH);
  }

  /** The server rejected the session mid-use: clear it and send the user to log in again. */
  async endSession(returnUrl: string = this.router.url): Promise<void> {
    this.clear();
    const target = safeReturnUrl(returnUrl);
    await this.router.navigate([LOGIN_PATH], target ? { queryParams: { returnUrl: target } } : {});
  }

  private apply(result: AuthResult): void {
    this.token.set(result.accessToken);
    this.currentUser.set(result.user);
    this.currentStatus.set('authenticated');
    writeHint(true);
  }

  private clear(): void {
    this.token.set(null);
    this.currentUser.set(null);
    this.currentStatus.set('anonymous');
    writeHint(false);
  }
}

function readHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return true; // storage blocked: just try the refresh
  }
}

function writeHint(on: boolean): void {
  try {
    if (on) localStorage.setItem(SESSION_HINT_KEY, '1');
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    /* storage blocked */
  }
}

