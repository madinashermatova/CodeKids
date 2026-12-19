import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideMoon, LucideSun } from '@lucide/angular';
import { ThemeService } from './theme.service';

/** One round button: shows the theme it switches TO (a moon in light mode, a sun in dark mode). */
@Component({
  selector: 'ck-theme-toggle',
  imports: [LucideDynamicIcon, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="toggle" (click)="theme.toggle()" [attr.aria-label]="(theme.current() === 'dark' ? 'theme.toLight' : 'theme.toDark') | transloco">
      <svg [lucideIcon]="theme.current() === 'dark' ? icons.sun : icons.moon" [size]="20" aria-hidden="true" />
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .toggle {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border: 1px solid var(--ck-color-border);
      border-radius: var(--ck-radius-control);
      background: var(--ck-color-surface);
      color: var(--ck-color-text);
      cursor: pointer;
      transition: background-color var(--ck-duration-fast) var(--ck-ease-out), transform var(--ck-duration-fast) var(--ck-ease-out);
    }
    .toggle:hover { background: var(--ck-color-surface-muted); }
    .toggle:active { transform: scale(0.94); }
    .toggle:focus-visible { outline: none; box-shadow: var(--ck-focus-ring); }
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly icons = { sun: LucideSun, moon: LucideMoon };
}
