import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCircleAlert, LucideDynamicIcon } from '@lucide/angular';
import { catchError, firstValueFrom, map, of, startWith, switchMap } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Badge, Button, Card } from '../../../shared/ui';
import { timeAgo } from '../dashboard/admin-dashboard';
import { CredentialsCard } from './credentials-card';
import { FieldErrors, formProblem } from '../shared/form-errors';
import { StudentForm, StudentFormValue } from './student-form';
import { StudentProgressPanel } from './student-progress';
import { StudentDetail, StudentsApi } from './students-api';

type Load = { state: 'loading' } | { state: 'ready'; student: StudentDetail } | { state: 'error'; message: string; notFound: boolean };
type Confirm = 'none' | 'deactivate' | 'reset';

/** Admin → Students → one student: edit details, activate/deactivate, reset password, progress. */
@Component({
  selector: 'ck-student-detail',
  imports: [RouterLink, Card, Badge, Button, StudentForm, CredentialsCard, StudentProgressPanel, LucideDynamicIcon],
  templateUrl: './student-detail.html',
  styleUrl: './student-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentDetailPage {
  private readonly api = inject(StudentsApi);

  protected readonly icons = { back: LucideArrowLeft, alert: LucideCircleAlert };
  private readonly loaded = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => params.get('id') ?? ''),
      switchMap((id) =>
        this.api.get(id).pipe(
          map((student): Load => ({ state: 'ready', student })),
          catchError((e: unknown) =>
            of<Load>({
              state: 'error',
              message: e instanceof ApiError ? e.message : 'Could not load this student.',
              notFound: e instanceof ApiError && e.status === 404,
            }),
          ),
          startWith<Load>({ state: 'loading' }),
        ),
      ),
    ),
    { initialValue: { state: 'loading' } as Load },
  );
  /** Set after a successful change. */
  protected readonly student = signal<StudentDetail | null>(null);

  protected readonly saving = signal(false);
  protected readonly errors = signal<FieldErrors>({});
  protected readonly message = signal<{ kind: 'success' | 'error'; text: string } | null>(null);

  protected readonly confirm = signal<Confirm>('none');
  protected readonly working = signal(false);
  protected readonly accountError = signal<string | null>(null);
  protected readonly typedPassword = signal('');
  protected readonly typePassword = signal(false);
  protected readonly newPassword = signal<string | null>(null);
  protected readonly passwordSet = signal(false);

  /** The student on screen: the loaded one, replaced by each successful change. */
  protected readonly current = computed(() => {
    const l = this.loaded();
    return this.student() ?? (l.state === 'ready' ? l.student : null);
  });
  protected readonly loadError = computed(() => {
    const l = this.loaded();
    if (l.state !== 'error') return null;
    return l.notFound ? 'This student does not exist (or was removed).' : l.message;
  });

  protected async save(value: StudentFormValue): Promise<void> {
        this.saving.set(true);
    this.errors.set({});
    this.message.set(null);
    try {
      const { password: _ignored, ...changes } = value;
      this.student.set(await firstValueFrom(this.api.update(this.id(), changes)));
      this.message.set({ kind: 'success', text: 'Changes saved.' });
    } catch (e) {
      const p = formProblem(e);
      this.errors.set(p.fields);
      this.message.set({ kind: 'error', text: p.message ?? 'Please fix the highlighted fields.' });
    } finally {
      this.saving.set(false);
    }
  }

  protected ask(what: Confirm): void {
    this.accountError.set(null);
    this.newPassword.set(null);
    this.passwordSet.set(false);
    this.typedPassword.set('');
    this.typePassword.set(false);
    this.confirm.set(what);
  }

  protected async setActive(active: boolean): Promise<void> {
    await this.run(async () => {
      this.student.set(await firstValueFrom(this.api.setActive(this.id(), active)));
    });
  }

  protected async resetPassword(): Promise<void> {
    const typed = this.typePassword() ? this.typedPassword() : undefined;
    if (typed !== undefined && typed.length < 8) {
      this.accountError.set('Use at least 8 characters.');
      return;
    }
    await this.run(async () => {
      const { temporaryPassword } = await firstValueFrom(this.api.resetPassword(this.id(), typed));
      this.newPassword.set(temporaryPassword);
      this.passwordSet.set(temporaryPassword === null);
    });
  }

  protected lastSeen(iso: string | null): string {
    return iso ? timeAgo(iso) : 'never';
  }

  private id(): string {
    const s = this.current();
    if (!s) throw new Error('student not loaded');
    return s.id;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.working.set(true);
    this.accountError.set(null);
    try {
      await action();
      this.confirm.set('none');
    } catch (e) {
      const p = formProblem(e);
      this.accountError.set(p.fields['password'] ?? p.message ?? 'Something went wrong. Please try again.');
    } finally {
      this.working.set(false);
    }
  }
}
