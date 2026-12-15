import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Button, Card } from '../../../shared/ui';
import { FieldErrors, formProblem } from '../shared/form-errors';
import { ContentApi, CourseInput } from './content-api';
import { CourseForm } from './course-form';

/** Admin → Courses → New: creates a DRAFT course, then opens it to add modules. */
@Component({
  selector: 'ck-course-create',
  imports: [RouterLink, Card, Button, CourseForm],
  template: `
    <ck-card padding="lg">
      <p class="ck-muted intro">New courses start as drafts. Students see a course only after you publish it.</p>
      @if (message(); as m) { <p class="ck-notice error" role="alert">{{ m }}</p> }
      <ck-course-form submitLabel="Create course" [busy]="busy()" [serverErrors]="errors()" (submitted)="save($event)">
        <a ckButton variant="ghost" routerLink=".." formCancel>Cancel</a>
      </ck-course-form>
    </ck-card>
  `,
  styles: `
    :host { display: block; max-width: 820px; }
    .intro, .ck-notice { margin-bottom: var(--ck-space-5); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseCreatePage {
  private readonly api = inject(ContentApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly busy = signal(false);
  protected readonly errors = signal<FieldErrors>({});
  protected readonly message = signal<string | null>(null);

  protected async save(input: CourseInput): Promise<void> {
    this.busy.set(true);
    this.errors.set({});
    this.message.set(null);
    try {
      const { coverImageUrl, ...rest } = input;
      const course = await firstValueFrom(this.api.createCourse(coverImageUrl ? input : rest));
      await this.router.navigate(['..', course.id], { relativeTo: this.route });
    } catch (e) {
      const p = formProblem(e);
      this.errors.set(p.fields);
      this.message.set(p.message ?? 'Please fix the highlighted fields.');
    } finally {
      this.busy.set(false);
    }
  }
}
