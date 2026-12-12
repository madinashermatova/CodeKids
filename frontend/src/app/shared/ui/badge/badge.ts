import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CkTone } from '../tone';

/** Small pill label for statuses and counts: <ck-badge tone="success">Passed</ck-badge> */
@Component({
  selector: 'ck-badge',
  template: '<ng-content />',
  styleUrl: './badge.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"tone-" + tone()' },
})
export class Badge {
  readonly tone = input<CkTone>('neutral');
}
