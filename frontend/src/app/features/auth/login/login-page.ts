import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  LucideCircleAlert,
  LucideDynamicIcon,
  LucideEye,
  LucideEyeOff,
  LucideInfo,
  LucideLogIn,
} from '@lucide/angular';
import { AuthService, homeFor, safeReturnUrl } from '../../../core/auth';
import { LanguageSwitcher } from '../../../core/i18n';
import { ThemeToggle } from '../../../core/theme';
import { Mascot } from '../../../shared/illustrations/mascot/mascot';
import { Button } from '../../../shared/ui';
import { loginErrorKey } from './login-messages';

/** Sign-in for students and the admin (username + password; accounts are created by the admin). */
@Component({
  selector: 'ck-login-page',
  imports: [ReactiveFormsModule, LucideDynamicIcon, Button, Mascot, LanguageSwitcher, ThemeToggle, TranslocoPipe],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly returnUrl = safeReturnUrl(inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', [Validators.required, Validators.maxLength(64)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);
  /** Shown when a protected page sent the user here. */
  protected readonly needsSignIn = this.returnUrl !== null;

  private readonly passwordInput = viewChild.required<ElementRef<HTMLInputElement>>('passwordInput');

  protected readonly icons = {
    alert: LucideCircleAlert,
    info: LucideInfo,
    show: LucideEye,
    hide: LucideEyeOff,
    signIn: LucideLogIn,
  };

  protected togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  protected async submit(): Promise<void> {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      const user = await this.auth.login({
        username: this.form.controls.username.value.trim(),
        password: this.form.controls.password.value,
      });
      await this.router.navigateByUrl(this.returnUrl ?? homeFor(user.role));
    } catch (e) {
      this.error.set(loginErrorKey(e));
      this.form.controls.password.reset();
      this.passwordInput().nativeElement.focus();
    } finally {
      this.submitting.set(false);
    }
  }

  protected invalid(name: 'username' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }
}
