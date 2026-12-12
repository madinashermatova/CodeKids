import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

export type CkButtonVariant = 'primary' | 'secondary' | 'ghost' | 'reward';
export type CkButtonSize = 'sm' | 'md' | 'lg';

/**
 * Styles a native <button> or <a>, keeping native semantics and keyboard behaviour.
 * <button ckButton variant="secondary">Text</button>
 */
@Component({
  selector: 'button[ckButton], a[ckButton]',
  template: '<ng-content />',
  styleUrl: './button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ck-button',
    '[class]': '"variant-" + variant() + " size-" + size()',
    '[class.block]': 'block()',
  },
})
export class Button {
  readonly variant = input<CkButtonVariant>('primary');
  readonly size = input<CkButtonSize>('md');
  readonly block = input(false, { transform: booleanAttribute });
}
