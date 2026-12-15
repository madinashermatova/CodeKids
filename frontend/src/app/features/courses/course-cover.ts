import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideBookOpen, LucideDynamicIcon } from '@lucide/angular';

/** Course cover: the admin's https image, or a token-coloured placeholder panel. Decorative. */
@Component({
  selector: 'ck-course-cover',
  imports: [LucideDynamicIcon],
  template: `
    @if (url(); as src) {
      <img [src]="src" alt="" loading="lazy" referrerpolicy="no-referrer" />
    } @else {
      <svg [lucideIcon]="icon" [size]="40" aria-hidden="true" />
    }
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      aspect-ratio: 16 / 7;
      overflow: hidden;
      background: linear-gradient(135deg, var(--ck-color-primary), var(--ck-color-accent));
      color: var(--ck-color-text-inverse);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseCover {
  readonly url = input<string | null>(null);
  protected readonly icon = LucideBookOpen;
}
