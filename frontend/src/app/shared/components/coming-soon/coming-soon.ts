import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LucideDynamicIcon, LucideSparkles } from '@lucide/angular';
import { Card } from '../../ui';

/**
 * Placeholder for sections not built yet. Shown so navigation works in the prototype;
 * each route using it is replaced when its feature is implemented.
 */
@Component({
  selector: 'ck-coming-soon',
  imports: [Card, LucideDynamicIcon],
  template: `
    <ck-card padding="lg" class="box">
      <span class="icon" aria-hidden="true"><svg [lucideIcon]="icon" [size]="28" /></span>
      <h2>{{ title }}</h2>
      <p class="ck-muted">This section is not built yet. It arrives in a later development phase.</p>
    </ck-card>
  `,
  styles: `
    .box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ck-space-3);
      text-align: center;
      max-width: 480px;
      margin: var(--ck-space-12) auto;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border-radius: var(--ck-radius-card);
      background: var(--ck-color-primary-soft);
      color: var(--ck-color-primary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoon {
  protected readonly icon = LucideSparkles;
  protected readonly title: string = inject(ActivatedRoute).snapshot.data['title'] ?? '';
}
