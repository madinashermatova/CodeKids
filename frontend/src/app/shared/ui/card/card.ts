import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

export type CkCardPadding = 'none' | 'sm' | 'md' | 'lg';

/** Surface container. `interactive` adds hover lift for clickable cards. */
@Component({
  selector: 'ck-card',
  template: '<ng-content />',
  styleUrl: './card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': '"pad-" + padding()',
    '[class.interactive]': 'interactive()',
  },
})
export class Card {
  readonly padding = input<CkCardPadding>('md');
  readonly interactive = input(false, { transform: booleanAttribute });
}
