import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CK_AVATAR_THEMES, type CkAvatarTheme } from '../../shared/ui/avatar/avatar-themes';
import { LanguageService } from '../i18n/language.service';
import { Language, isLanguage } from '../i18n/languages';
import { AuthApi } from './auth-api';
import { Me } from './auth.models';
import { AuthService } from './auth.service';

/** Who is signed in, as the UI shows it. Real data (login result + GET /api/v1/me). */
export interface StudentIdentity {
  readonly displayName: string;
  readonly firstName: string;
  readonly avatarTheme: CkAvatarTheme;
}

const AVATAR_THEMES: ReadonlySet<string> = new Set(CK_AVATAR_THEMES.map((t) => t.theme));

const isAvatarTheme = (v: unknown): v is CkAvatarTheme => typeof v === 'string' && AVATAR_THEMES.has(v);

/**
 * Loads GET /me once per signed-in user and exposes the identity the layout and pages render.
 * Until /me arrives it falls back to the login result (display name), so nothing flickers.
 */
@Injectable({ providedIn: 'root' })
export class CurrentIdentity {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AuthApi);
  private readonly language = inject(LanguageService);
  private savingLanguage = false;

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
    // A language chosen in the switcher by a signed-in student is saved on the account, so every
    // device agrees. If saving fails the choice still works on this device.
    effect(() => {
      const chosen = this.language.current();
      const me = this.me();
      untracked(() => {
        if (me?.profile && me.profile.locale !== chosen && !this.savingLanguage) void this.saveLanguage(chosen);
      });
    });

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

  private async saveLanguage(locale: Language): Promise<void> {
    this.savingLanguage = true;
    try {
      this.me.set(await firstValueFrom(this.api.setLocale(locale)));
    } catch {
      /* kept locally; the next sign-in applies the account's value */
    } finally {
      this.savingLanguage = false;
    }
  }

  async load(): Promise<void> {
    try {
      this.loadFailed.set(false);
      const me = await firstValueFrom(this.api.me());
      this.me.set(me);
      // The account language wins over the device's after sign-in (P11-3).
      const locale = me.profile?.locale;
      if (isLanguage(locale)) this.language.applyAccount(locale);
    } catch {
      // Non-fatal: the display name from the login result is still shown.
      this.loadFailed.set(true);
    }
  }
}
