import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Button } from '../../../shared/ui';
import { FieldErrors } from '../shared/form-errors';
import { CourseDetail, CourseInput, CourseLevel, CourseTrack } from './content-api';
import { LEVEL_LABEL, TRACK_LABEL, slugify } from './content-status';

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HTTPS_RE = /^https:\/\/\S+$/;

/** Create / edit form for a course. Limits mirror the API; the server re-checks everything. */
@Component({
  selector: 'ck-course-form',
  imports: [ReactiveFormsModule, Button],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="grid">
        <div class="ck-field">
          <label class="ck-label" for="cf-title">Title</label>
          <input class="ck-input" id="cf-title" formControlName="title" maxlength="120" autocomplete="off"
            (input)="syncSlug()" [attr.aria-invalid]="!!problem('title')" />
          @if (problem('title'); as p) { <p class="ck-field-error" role="alert">{{ p }}</p> }
        </div>
        <div class="ck-field">
          <label class="ck-label" for="cf-slug">URL name</label>
          <input class="ck-input mono" id="cf-slug" formControlName="slug" maxlength="60" autocomplete="off" spellcheck="false"
            (input)="slugTouched = true" [attr.aria-invalid]="!!problem('slug')" aria-describedby="cf-slug-hint" />
          <p class="ck-hint" id="cf-slug-hint">Lower-case letters, digits and hyphens, e.g. web-basics.</p>
          @if (problem('slug'); as p) { <p class="ck-field-error" role="alert">{{ p }}</p> }
        </div>
        <div class="ck-field">
          <label class="ck-label" for="cf-level">Level</label>
          <select class="ck-input" id="cf-level" formControlName="level">
            @for (l of levels; track l.value) { <option [value]="l.value">{{ l.label }}</option> }
          </select>
        </div>
        <div class="ck-field">
          <label class="ck-label" for="cf-track">Track <span class="ck-optional">(optional)</span></label>
          <select class="ck-input" id="cf-track" formControlName="track">
            <option value="">No track</option>
            @for (t of tracks; track t.value) { <option [value]="t.value">{{ t.label }}</option> }
          </select>
        </div>
        <div class="ck-field">
          <label class="ck-label" for="cf-cover">Cover image <span class="ck-optional">(optional)</span></label>
          <input class="ck-input" id="cf-cover" formControlName="coverImageUrl" type="url" maxlength="500" placeholder="https://…"
            [attr.aria-invalid]="!!problem('coverImageUrl')" />
          @if (problem('coverImageUrl'); as p) { <p class="ck-field-error" role="alert">{{ p }}</p> }
        </div>
        <div class="ck-field wide">
          <label class="ck-label" for="cf-description">Description <span class="ck-optional">(optional)</span></label>
          <textarea class="ck-input" id="cf-description" formControlName="description" rows="4" maxlength="2000"></textarea>
          @if (problem('description'); as p) { <p class="ck-field-error" role="alert">{{ p }}</p> }
        </div>
      </div>
      <div class="actions">
        <ng-content select="[formCancel]" />
        <button ckButton type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : submitLabel() }}</button>
      </div>
    </form>
  `,
  styles: `
    form { display: grid; gap: var(--ck-space-6); }
    .grid { display: grid; gap: var(--ck-space-5); grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .wide { grid-column: 1 / -1; }
    textarea.ck-input { padding: var(--ck-space-3); resize: vertical; }
    .mono { font-family: var(--ck-font-mono); }
    .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--ck-space-3); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseForm {
  readonly initial = input<CourseDetail | null>(null);
  readonly busy = input(false);
  readonly serverErrors = input<FieldErrors>({});
  readonly submitLabel = input('Save changes');
  readonly submitted = output<CourseInput>();

  protected readonly levels = (Object.keys(LEVEL_LABEL) as CourseLevel[]).map((value) => ({ value, label: LEVEL_LABEL[value] }));
  protected readonly tracks = (Object.keys(TRACK_LABEL) as CourseTrack[]).map((value) => ({ value, label: TRACK_LABEL[value] }));
  protected slugTouched = false;

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(120)]],
    slug: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(SLUG_RE)]],
    level: ['BEGINNER' as CourseLevel],
    track: ['' as CourseTrack | ''],
    coverImageUrl: ['', [Validators.maxLength(500), Validators.pattern(HTTPS_RE)]],
    description: ['', [Validators.maxLength(2000)]],
  });

  constructor() {
    effect(() => {
      const c = this.initial();
      if (!c) return;
      this.slugTouched = true; // never rewrite an existing URL name automatically
      this.form.reset({ title: c.title, slug: c.slug, level: c.level, track: c.track ?? '', coverImageUrl: c.coverImageUrl ?? '', description: c.description });
    });
  }

  /** While creating, the URL name follows the title until the admin edits it. */
  protected syncSlug(): void {
    if (!this.slugTouched) this.form.controls.slug.setValue(slugify(this.form.controls.title.value));
  }

  protected problem(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (c.touched && c.errors) {
      if (c.errors['required']) return 'This field is required.';
      if (name === 'slug') return 'Use 2–60 lower-case letters, digits and single hyphens.';
      if (name === 'coverImageUrl') return 'Use a full https:// address.';
      return 'This value is too long.';
    }
    return this.serverErrors()[name] ?? null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      title: v.title.trim(),
      slug: v.slug.trim(),
      level: v.level,
      track: v.track || null,
      description: v.description.trim(),
      coverImageUrl: v.coverImageUrl.trim() || null,
    });
  }
}
