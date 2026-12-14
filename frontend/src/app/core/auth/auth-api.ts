import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../api/api';
import { AuthResult, LoginCredentials, Me } from './auth.models';

export const AUTH_URLS = {
  login: `${API_BASE}/auth/login`,
  refresh: `${API_BASE}/auth/refresh`,
  logout: `${API_BASE}/auth/logout`,
  me: `${API_BASE}/me`,
} as const;

/** Thin HTTP layer for the auth endpoints. The refresh cookie is httpOnly and same-origin. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(credentials: LoginCredentials): Observable<AuthResult> {
    return this.http.post<ApiResponse<AuthResult>>(AUTH_URLS.login, credentials).pipe(map((r) => r.data));
  }

  refresh(): Observable<AuthResult> {
    return this.http.post<ApiResponse<AuthResult>>(AUTH_URLS.refresh, null).pipe(map((r) => r.data));
  }

  logout(): Observable<void> {
    return this.http.post<void>(AUTH_URLS.logout, null);
  }

  me(): Observable<Me> {
    return this.http.get<ApiResponse<Me>>(AUTH_URLS.me).pipe(map((r) => r.data));
  }
}
