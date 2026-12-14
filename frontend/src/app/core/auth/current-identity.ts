import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CkAvatarTheme } from '../../shared/ui';
import { AuthApi } from './auth-api';
import { Me } from './auth.models';
import { AuthService } from './auth.service';

/** Who is signed in, as the UI shows it. Real data (login result + GET /api/v1/me). */
export interface StudentIdentity {
  readonly displayName: string;
  readonly firstName: string;
  readonly avatarTheme: CkAvatarTheme;
}

const AVATAR_THEMES: ReadonlySet<string> = new Set<CkAvatarTheme>([
  'robot', 'coder-boy', 'coder-girl', 'fox', 'cat', 'astronaut', 'dragon',
]);

const isAvatarTheme = (v: unknown): v is CkAvatarTheme => typeof v === 'string' && AVATAR_THEMES.has(v);

/**
 * Loads GET /me once per signed-in user and exposes the identity the layout and pages render.
 * Until /me arrives it falls back to the login result (display name), so nothing flickers.
 */
@Injectable({ providedIn: 'root' })
export class CurrentIdentity {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AuthApi);

  readonly me = signal<Me | null>(null);
  readonly loadFailed = signal(false);

  readonly identity = computed<StudentIdentity>(() => {
    const user = this.auth.user();
    const profile = this.me()?.profile ?? null;
    const displayName = profile?.publicDisplayName ?? user?.displayName ?? 'Student';
    return {
      displayName,
      firstName: profile?.firstName ?? displayName,
      avatarTheme: isAvatarTheme(profile?.avatarConfig['theme']) ? profile.avatarConfig['theme'] : 'robot',
    };
  });

  constructor() {
    effect(() => {
      const user = this.auth.user();
      untracked(() => {
        if (!user) {
          this.me.set(null);
        } else if (this.me()?.id !== user.id) {
          void this.load();
        }
      });
    });
  }

  async load(): Promise<void> {
    try {
      this.loadFailed.set(false);
      this.me.set(await firstValueFrom(this.api.me()));
    } catch {
      // Non-fatal: the display name from the login result is still shown.
      this.loadFailed.set(true);
    }
  }
}
