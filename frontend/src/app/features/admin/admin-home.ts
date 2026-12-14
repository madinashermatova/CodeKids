import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LucideDynamicIcon, LucideLogOut, LucideShieldCheck } from '@lucide/angular';
import { AuthService } from '../../core/auth';
import { Button, Card } from '../../shared/ui';

/**
 * Admin landing page. Real session data only; the admin tools (students, courses, quizzes)
 * arrive in Phase 3 — the page says so instead of showing dead buttons.
 */
@Component({
  selector: 'ck-admin-home',
  imports: [LucideDynamicIcon, Button, Card],
  template: `
    <main class="wrap">
      <ck-card class="card">
        <span class="icon" aria-hidden="true"><svg [lucideIcon]="icons.shield" [size]="28" /></span>
        <h1>Admin panel</h1>
        <p>Signed in as <strong>{{ auth.user()?.username }}</strong> (Super admin).</p>
        <p class="ck-muted">Student, course and quiz management are built in the next phase.</p>
        <button ckButton variant="secondary" type="button" [disabled]="signingOut()" (click)="signOut()">
          <svg [lucideIcon]="icons.logout" [size]="18" />
          {{ signingOut() ? 'Signing out…' : 'Sign out' }}
        </button>
      </ck-card>
    </main>
  `,
  styles: `
    .wrap { display: grid; place-items: center; min-height: 100dvh; padding: var(--ck-gutter); background: var(--ck-color-bg); }
    .card { width: min(100%, 480px); text-align: center; }
    .icon { display: inline-grid; place-items: center; width: 56px; height: 56px; border-radius: var(--ck-radius-card); background: var(--ck-color-primary-soft); color: var(--ck-color-primary); }
    h1 { margin: var(--ck-space-4) 0 var(--ck-space-2); font: 800 var(--ck-text-2xl) / 1.2 var(--ck-font-display); }
    p { margin: 0 0 var(--ck-space-4); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminHome {
  protected readonly auth = inject(AuthService);
  protected readonly signingOut = signal(false);
  protected readonly icons = { shield: LucideShieldCheck, logout: LucideLogOut };

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    await this.auth.logout();
  }
}
