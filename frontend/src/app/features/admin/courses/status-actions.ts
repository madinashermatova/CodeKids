import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Button } from '../../../shared/ui';
import { ContentStatus } from './content-api';

export type StatusAction = 'publish' | 'archive' | 'delete';

/**
 * Publish / archive / delete buttons that follow the lifecycle (DRAFT → PUBLISHED → ARCHIVED →
 * PUBLISHED). Archive and delete ask for confirmation inline; the parent calls the API.
 */
@Component({
  selector: 'ck-status-actions',
  imports: [Button],
  template: `
    @switch (confirming()) {
      @case ('archive') {
        <div class="confirm" role="group" [attr.aria-label]="'Archive ' + kind()">
          <p>Archive this {{ kind() }}? Students stop seeing it; their progress is kept. You can publish it again later.</p>
          <div class="row">
            <button ckButton size="sm" type="button" [disabled]="busy()" (click)="fire('archive')">Archive</button>
            <button ckButton size="sm" variant="ghost" type="button" (click)="confirming.set(null)">Cancel</button>
          </div>
        </div>
      }
      @case ('delete') {
        <div class="confirm" role="group" [attr.aria-label]="'Delete ' + kind()">
          <p>Delete this draft {{ kind() }}{{ kind() === 'lesson' ? '' : ' and everything inside it' }}? This cannot be undone.</p>
          <div class="row">
            <button ckButton size="sm" type="button" [disabled]="busy()" (click)="fire('delete')">Delete</button>
            <button ckButton size="sm" variant="ghost" type="button" (click)="confirming.set(null)">Cancel</button>
          </div>
        </div>
      }
      @default {
        <div class="row">
          @if (status() !== 'PUBLISHED') {
            <button ckButton size="sm" type="button" [disabled]="busy()" (click)="fire('publish')">
              {{ status() === 'ARCHIVED' ? 'Publish again' : 'Publish' }}
            </button>
          }
          @if (status() === 'PUBLISHED') {
            <button ckButton size="sm" variant="secondary" type="button" [disabled]="busy()" (click)="confirming.set('archive')">Archive…</button>
          }
          @if (status() === 'DRAFT') {
            <button ckButton size="sm" variant="ghost" type="button" [disabled]="busy()" (click)="confirming.set('delete')">Delete…</button>
          }
        </div>
      }
    }
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; gap: var(--ck-space-2); }
    .confirm { display: grid; gap: var(--ck-space-2); max-width: 420px; padding: var(--ck-space-3); border-radius: var(--ck-radius-control); background: var(--ck-color-surface-muted); font-size: var(--ck-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusActions {
  readonly status = input.required<ContentStatus>();
  readonly kind = input<'course' | 'module' | 'lesson'>('course');
  readonly busy = input(false);
  readonly action = output<StatusAction>();
  protected readonly confirming = signal<'archive' | 'delete' | null>(null);

  protected fire(a: StatusAction): void {
    this.confirming.set(null);
    this.action.emit(a);
  }
}
