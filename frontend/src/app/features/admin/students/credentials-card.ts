import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { LucideCheck, LucideCopy, LucideDynamicIcon, LucideKeyRound } from '@lucide/angular';
import { Button } from '../../../shared/ui';

/**
 * Shows a generated password exactly once (it is not stored anywhere readable). The admin
 * copies or writes it down and hands it to the student.
 */
@Component({
  selector: 'ck-credentials-card',
  imports: [Button, LucideDynamicIcon],
  template: `
    <section class="card" role="status" aria-labelledby="cred-title">
      <h2 id="cred-title"><svg [lucideIcon]="icons.key" [size]="20" /> {{ heading() }}</h2>
      <p class="ck-muted">Give these to the student now. The password is shown <strong>only once</strong>.</p>
      <dl>
        <dt>Username</dt>
        <dd class="mono">{{ username() }}</dd>
        <dt>Password</dt>
        <dd class="mono password">{{ password() }}</dd>
      </dl>
      <button ckButton variant="secondary" size="sm" type="button" (click)="copy()">
        <svg [lucideIcon]="copied() ? icons.done : icons.copy" [size]="16" />
        {{ copied() ? 'Copied' : 'Copy username and password' }}
      </button>
    </section>
  `,
  styles: `
    .card { display: grid; gap: var(--ck-space-3); justify-items: start; padding: var(--ck-space-5); border: 2px solid var(--ck-color-success); border-radius: var(--ck-radius-card); background: var(--ck-tint-success); }
    h2 { display: flex; align-items: center; gap: var(--ck-space-2); font-size: var(--ck-text-lg); }
    dl { display: grid; grid-template-columns: auto 1fr; gap: var(--ck-space-2) var(--ck-space-4); margin: 0; }
    dt { color: var(--ck-color-text-muted); }
    dd { margin: 0; }
    .mono { font-family: var(--ck-font-mono); }
    .password { font-size: var(--ck-text-lg); font-weight: var(--ck-weight-bold); letter-spacing: 0.02em; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CredentialsCard {
  readonly username = input.required<string>();
  readonly password = input.required<string>();
  readonly heading = input('Account ready');
  protected readonly copied = signal(false);
  protected readonly icons = { key: LucideKeyRound, copy: LucideCopy, done: LucideCheck };

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`Username: ${this.username()}\nPassword: ${this.password()}`);
      this.copied.set(true);
    } catch {
      this.copied.set(false); // clipboard blocked: the text is still on screen to write down
    }
  }
}
