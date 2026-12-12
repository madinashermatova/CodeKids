import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  LucideBot,
  LucideCat,
  LucideDynamicIcon,
  LucideFlame,
  LucidePawPrint,
  LucideRocket,
  LucideUserRound,
  LucideIconInput,
} from '@lucide/angular';

/** Avatar themes from docs/PROJECT_SPEC.md §5. */
export type CkAvatarTheme =
  | 'robot'
  | 'coder-boy'
  | 'coder-girl'
  | 'fox'
  | 'cat'
  | 'astronaut'
  | 'dragon';

export type CkAvatarSize = 'sm' | 'md' | 'lg' | 'xl';

// PLACEHOLDER artwork: themed gradient + Lucide glyph. Replaced by original 3D-style
// avatar illustrations once the asset pipeline is approved (docs/DESIGN_SYSTEM.md).
const THEME_ICON: Record<CkAvatarTheme, LucideIconInput> = {
  robot: LucideBot,
  'coder-boy': LucideUserRound,
  'coder-girl': LucideUserRound,
  fox: LucidePawPrint,
  cat: LucideCat,
  astronaut: LucideRocket,
  dragon: LucideFlame,
};

const ICON_SIZE: Record<CkAvatarSize, number> = { sm: 16, md: 20, lg: 28, xl: 40 };

@Component({
  selector: 'ck-avatar',
  imports: [LucideDynamicIcon],
  template: `
    <svg [lucideIcon]="icon()" [size]="iconSize()" [strokeWidth]="2" aria-hidden="true" />
    @if (level() !== null) {
      <span class="level ck-num" aria-hidden="true">{{ level() }}</span>
    }
  `,
  styleUrl: './avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'ariaLabel()',
    '[class]': '"theme-" + theme() + " size-" + size()',
  },
})
export class Avatar {
  readonly theme = input<CkAvatarTheme>('robot');
  /** Public display name, used for the accessible label. */
  readonly name = input.required<string>();
  readonly size = input<CkAvatarSize>('md');
  /** Optional level shown as a small corner badge. */
  readonly level = input<number | null>(null);

  protected readonly icon = computed(() => THEME_ICON[this.theme()]);
  protected readonly iconSize = computed(() => ICON_SIZE[this.size()]);
  protected readonly ariaLabel = computed(() => {
    const lvl = this.level();
    return lvl === null ? `${this.name()} avatar` : `${this.name()} avatar, level ${lvl}`;
  });
}
