import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * Original CodeKids mascot: a friendly round robot. Pure SVG drawn with design tokens,
 * decorative (aria-hidden). Placeholder until the approved 3D asset set exists.
 */
@Component({
  selector: 'ck-mascot',
  template: `
    <svg viewBox="0 0 160 160" [attr.width]="size()" [attr.height]="size()" aria-hidden="true">
      <defs>
        <linearGradient [attr.id]="uid + '-body'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--ck-white)" />
          <stop offset="1" stop-color="var(--ck-blue-100)" />
        </linearGradient>
        <linearGradient [attr.id]="uid + '-face'" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="var(--ck-navy-950)" />
          <stop offset="1" stop-color="var(--ck-blue-600)" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="150" rx="42" ry="6" fill="var(--ck-navy-950)" opacity="0.18" />
      <!-- antenna -->
      <line x1="80" y1="22" x2="80" y2="38" stroke="var(--ck-blue-100)" stroke-width="5" stroke-linecap="round" />
      <circle class="bulb" cx="80" cy="18" r="8" fill="var(--ck-amber-400)" />
      <!-- arms -->
      <rect class="arm-l" x="18" y="92" width="20" height="34" rx="10" [attr.fill]="'url(#' + uid + '-body)'" />
      <rect x="122" y="92" width="20" height="34" rx="10" [attr.fill]="'url(#' + uid + '-body)'" />
      <!-- body -->
      <rect x="40" y="96" width="80" height="48" rx="20" [attr.fill]="'url(#' + uid + '-body)'" />
      <circle cx="80" cy="120" r="9" fill="var(--ck-blue-400)" />
      <!-- head -->
      <rect x="28" y="36" width="104" height="70" rx="30" [attr.fill]="'url(#' + uid + '-body)'" />
      <rect x="40" y="47" width="80" height="48" rx="22" [attr.fill]="'url(#' + uid + '-face)'" />
      <!-- eyes + smile -->
      <ellipse class="eye" cx="63" cy="68" rx="7" ry="9" fill="var(--ck-cyan-500)" />
      <ellipse class="eye" cx="97" cy="68" rx="7" ry="9" fill="var(--ck-cyan-500)" />
      <path d="M68 82 Q80 91 92 82" fill="none" stroke="var(--ck-cyan-500)" stroke-width="4" stroke-linecap="round" />
      <circle cx="50" cy="84" r="5" fill="var(--ck-rose-400)" opacity="0.6" />
      <circle cx="110" cy="84" r="5" fill="var(--ck-rose-400)" opacity="0.6" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    .arm-l {
      transform-box: fill-box;
      transform-origin: 50% 10%;
      animation: wave 2.4s var(--ck-ease-out) 0.6s 2;
    }
    .bulb {
      animation: glow 2s ease-in-out infinite alternate;
    }
    @keyframes wave {
      0%, 100% { transform: rotate(0); }
      25% { transform: rotate(28deg); }
      50% { transform: rotate(-6deg); }
      75% { transform: rotate(22deg); }
    }
    @keyframes glow {
      to { opacity: 0.55; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Mascot {
  readonly size = input(140);
  /** Unique prefix so gradient ids never clash when several mascots render. */
  protected readonly uid = `ck-mascot-${nextId++}`;
}
