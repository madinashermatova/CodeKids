import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCircleAlert, LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { Button, Card } from '../../../shared/ui';
import { CredentialsCard } from './credentials-card';
import { FieldErrors, formProblem } from '../shared/form-errors';
import { StudentForm, StudentFormValue } from './student-form';
import { CreatedStudent, StudentsApi } from './students-api';

/** Admin → Students → New: create an account, then show the credentials once. */
@Component({
  selector: 'ck-student-create',
  imports: [RouterLink, Card, Button, StudentForm, CredentialsCard, LucideDynamicIcon],
  template: `
    @if (created(); as c) {
      <div class="done">
        @if (c.temporaryPassword) {
          <ck-credentials-card [username]="c.student.username" [password]="c.temporaryPassword" />
        } @else {
          <p class="ck-notice success" role="status">
            Account created for {{ c.student.firstName }}. Give them the username
            <strong>{{ c.student.username }}</strong> and the password you typed.
          </p>
        }
        <div class="links">
          <a ckButton [routerLink]="['..', c.student.id]">Open student</a>
          <button ckButton variant="secondary" type="button" (click)="another()">Create another</button>
          <a ckButton variant="ghost" routerLink="..">Back to students</a>
        </div>
      </div>
    } @else {
      <ck-card padding="lg">
        @if (message(); as m) {
          <p class="ck-notice error" role="alert"><svg [lucideIcon]="alert" [size]="18" /> {{ m }}</p>
        }
        <ck-student-form mode="create" [busy]="busy()" [serverErrors]="errors()" (submitted)="save($event)">
          <a ckButton variant="ghost" routerLink=".." formCancel>Cancel</a>
        </ck-student-form>
      </ck-card>
    }
  `,
  styles: `
    :host { display: block; max-width: 820px; }
    .done { display: grid; gap: var(--ck-space-5); }
    .links { display: flex; flex-wrap: wrap; gap: var(--ck-space-3); }
    .ck-notice.error { margin-bottom: var(--ck-space-5); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentCreatePage {
  private readonly api = inject(StudentsApi);
  protected readonly alert = LucideCircleAlert;
  protected readonly busy = signal(false);
  protected readonly errors = signal<FieldErrors>({});
  protected readonly message = signal<string | null>(null);
  protected readonly created = signal<CreatedStudent | null>(null);

  protected async save(value: StudentFormValue): Promise<void> {
    this.busy.set(true);
    this.errors.set({});
    this.message.set(null);
    try {
      const { birthYear, ...rest } = value;
      this.created.set(await firstValueFrom(this.api.create({ ...rest, ...(birthYear ? { birthYear } : {}) })));
    } catch (e) {
      const p = formProblem(e);
      this.errors.set(p.fields);
      this.message.set(p.message ?? (Object.keys(p.fields).length ? 'Please fix the highlighted fields.' : null));
    } finally {
      this.busy.set(false);
    }
  }

  protected another(): void {
    this.created.set(null); // the password disappears from the page for good
  }
}
