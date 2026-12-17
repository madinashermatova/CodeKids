import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Bar {
  readonly label: string;
  readonly value: number;
  /** Text read out for this bar, e.g. "17 Dec: 2 active students". */
  readonly text: string;
}

const W = 600;
const H = 140;

/**
 * Vertical bar chart drawn as SVG with design tokens (P9-1: no chart library). The picture is
 * described once for screen readers; every bar also carries a <title> tooltip.
 */
@Component({
  selector: 'ck-bar-chart',
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + (H + 24)" role="img" [attr.aria-label]="summary()" preserveAspectRatio="none">
        <line class="grid" x1="0" [attr.x2]="W" [attr.y1]="H" [attr.y2]="H" />
        <line class="grid" x1="0" [attr.x2]="W" y1="0" y2="0" />
        @for (b of shapes(); track b.label) {
          <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="3"><title>{{ b.text }}</title></rect>
        }
        <text class="axis" x="0" [attr.y]="H + 18">{{ bars()[0]?.label }}</text>
        <text class="axis" [attr.x]="W" [attr.y]="H + 18" text-anchor="end">{{ bars()[bars().length - 1]?.label }}</text>
      </svg>
      <figcaption class="ck-muted">Highest day: {{ max() }}</figcaption>
    </figure>
  `,
  styles: `
    figure { margin: 0; }
    svg { display: block; width: 100%; height: auto; max-height: 220px; }
    rect { fill: var(--ck-color-primary); }
    rect:hover { fill: var(--ck-color-primary-hover); }
    .grid { stroke: var(--ck-color-border); stroke-width: 1; }
    .axis { fill: var(--ck-color-text-muted); font-size: 12px; }
    figcaption { margin-top: var(--ck-space-1); font-size: var(--ck-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChart {
  readonly bars = input.required<readonly Bar[]>();
  /** One sentence for assistive technology, e.g. "Active students per day, last 30 days". */
  readonly description = input.required<string>();

  protected readonly W = W;
  protected readonly H = H;
  protected readonly max = computed(() => Math.max(0, ...this.bars().map((b) => b.value)));

  protected readonly shapes = computed(() => {
    const bars = this.bars();
    const max = Math.max(1, this.max());
    const slot = W / Math.max(1, bars.length);
    return bars.map((b, i) => {
      const h = b.value === 0 ? 0 : Math.max(3, (b.value / max) * (H - 6));
      return { label: b.label, text: b.text, x: i * slot + slot * 0.15, w: slot * 0.7, h, y: H - h };
    });
  });

  protected readonly summary = computed(() => `${this.description()}. Highest value ${this.max()}.`);
}
