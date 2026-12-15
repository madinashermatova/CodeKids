import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface Problem {
  readonly message: string;
  readonly items: readonly string[];
}

/** An API failure with its per-item reasons (e.g. what is missing before publishing). */
@Component({
  selector: 'ck-problem-notice',
  template: `
    <div class="ck-notice error" role="alert">
      <div>
        <p>{{ problem().message }}</p>
        @if (problem().items.length) {
          <ul>
            @for (item of problem().items; track $index) { <li>{{ item }}</li> }
          </ul>
        }
      </div>
    </div>
  `,
  styles: `ul { margin: var(--ck-space-1) 0 0; padding-left: var(--ck-space-5); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProblemNotice {
  readonly problem = input.required<Problem>();
}
