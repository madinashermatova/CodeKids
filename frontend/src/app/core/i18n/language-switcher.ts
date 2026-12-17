import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LANGUAGES, LANGUAGE_NAMES, Language, isLanguage } from './languages';
import { LanguageService } from './language.service';

/** Native `<select>`: works with keyboard, screen readers and on phones without extra code. */
@Component({
  selector: 'ck-language-switcher',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="ck-visually-hidden" for="ck-language">{{ 'language.switcher' | transloco }}</label>
    <select id="ck-language" class="ck-input" [value]="language.current()" (change)="choose($event)">
      @for (code of languages; track code) {
        <option [value]="code" [selected]="code === language.current()" [attr.lang]="code === 'uz' ? 'uz-Latn' : code">
          {{ names[code] }}
        </option>
      }
    </select>
  `,
  styles: `
    :host { display: inline-block; }
  `,
})
export class LanguageSwitcher {
  protected readonly language = inject(LanguageService);
  protected readonly languages = LANGUAGES;
  protected readonly names = LANGUAGE_NAMES;

  protected choose(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (isLanguage(value)) this.language.set(value as Language);
  }
}
