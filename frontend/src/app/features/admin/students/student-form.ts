import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Button } from '../../../shared/ui';
import { FieldErrors } from '../shared/form-errors';
import { CreateStudentInput, StudentDetail, StudentLocale } from './students-api';

/** Same limits as the API (backend DTOs); the server re-checks everything. */
export const USERNAME_RE = /^[A-Za-z0-9._-]{3,32}$/;
const NAME_RE = /^[\p{L}\p{M}]+(?:[ '’ʻ‘`-][\p{L}\p{M}]+)*$/u;
const THIS_YEAR = new Date().getFullYear();

export type StudentFormValue = Omit<CreateStudentInput, 'birthYear'> & { readonly birthYear?: number | null };

/**
 * Create / edit form for a student account. Emits only what the admin filled in; the parent
 * calls the API and passes back server field errors.
 */
@Component({
  selector: 'ck-student-form',
  imports: [ReactiveFormsModule, Button],
  templateUrl: './student-form.html',
  styleUrl: './student-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentForm {
  readonly mode = input<'create' | 'edit'>('create');
  readonly initial = input<StudentDetail | null>(null);
  readonly busy = input(false);
  readonly serverErrors = input<FieldErrors>({});
  readonly submitted = output<StudentFormValue>();

  protected readonly thisYear = THIS_YEAR;
  protected readonly typePassword = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(NAME_RE)]],
    lastName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(NAME_RE)]],
    username: ['', [Validators.required, Validators.pattern(USERNAME_RE)]],
    publicDisplayName: ['', [Validators.minLength(2), Validators.maxLength(40)]],
    birthYear: ['', [Validators.min(2000), Validators.max(THIS_YEAR), Validators.pattern(/^\d{4}$/)]],
    locale: ['uz' as StudentLocale],
    password: ['', [Validators.minLength(8), Validators.maxLength(128)]],
  });

  constructor() {
    effect(() => {
      const s = this.initial();
      if (!s) return;
      this.form.reset({
        firstName: s.firstName,
        lastName: s.lastName,
        username: s.username,
        publicDisplayName: s.publicDisplayName,
        birthYear: s.birthYear === null ? '' : String(s.birthYear),
        locale: s.locale,
        password: '',
      });
    });
  }

  protected setTypePassword(on: boolean): void {
    this.typePassword.set(on);
    if (!on) this.form.controls.password.reset('');
  }

  /** Client-side problem for a field once touched, else the server's message. */
  protected problem(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (c.touched && c.errors) {
      if (c.errors['required']) return 'This field is required.';
      if (name === 'username') return 'Use 3–32 letters, digits, dots, underscores or hyphens.';
      if (name === 'firstName' || name === 'lastName') return 'Use letters, spaces, apostrophes and hyphens (up to 60).';
      if (name === 'publicDisplayName') return 'Use 2–40 characters.';
      if (name === 'birthYear') return `Enter a year between 2000 and ${THIS_YEAR}.`;
      if (name === 'password') return 'Use at least 8 characters.';
    }
    return this.serverErrors()[name] ?? null;
  }

  protected submit(): void {
    if (this.typePassword() && !this.form.controls.password.value) {
      this.form.controls.password.setErrors({ required: true });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const year = v.birthYear.trim() ? Number(v.birthYear) : null;
    const display = v.publicDisplayName.trim();
    if (this.mode() === 'create') {
      this.submitted.emit({
        username: v.username.trim(),
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        locale: v.locale,
        ...(display ? { publicDisplayName: display } : {}),
        ...(year !== null ? { birthYear: year } : {}),
        ...(this.typePassword() ? { password: v.password } : {}),
      });
    } else {
      this.submitted.emit({
        username: v.username.trim(),
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        locale: v.locale,
        birthYear: year,
        ...(display ? { publicDisplayName: display } : {}),
      });
    }
  }
}
