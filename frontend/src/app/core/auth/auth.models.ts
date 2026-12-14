// Mirrors the backend contract in docs/API.md (auth + /me). Keep in sync.

export type Role = 'SUPER_ADMIN' | 'STUDENT';

export interface SessionUser {
  readonly id: string;
  readonly username: string;
  readonly role: Role;
  /** Public display name for students, username for the admin. */
  readonly displayName: string;
}

export interface AuthResult {
  readonly accessToken: string;
  /** Seconds. */
  readonly expiresIn: number;
  readonly user: SessionUser;
}

export interface MeProfile {
  readonly firstName: string;
  readonly lastName: string;
  readonly publicDisplayName: string;
  readonly avatarConfig: Readonly<Record<string, unknown>>;
  readonly locale: 'en' | 'uz' | 'ru';
}

export interface Me {
  readonly id: string;
  readonly username: string;
  readonly role: Role;
  readonly lastLoginAt: string | null;
  /** Null for the admin. */
  readonly profile: MeProfile | null;
}

export interface LoginCredentials {
  readonly username: string;
  readonly password: string;
}

/** unknown = session restore still running (only during app start). */
export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';
