import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideDynamicIcon, LucideLogOut, LucideSparkles, LucideX } from '@lucide/angular';
import { STUDENT_NAV } from '../student-layout/student-nav';

export interface SidebarLevelInfo {
  readonly level: number;
  readonly xp: number;
  readonly xpForNextLevel: number;
}

/** Student navigation: static sidebar ≥1024px, slide-in drawer below. */
@Component({
  selector: 'ck-student-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideDynamicIcon],
  templateUrl: './student-sidebar.html',
  styleUrl: './student-sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentSidebar {
  readonly open = input(false);
  readonly levelInfo = input.required<SidebarLevelInfo>();
  readonly signingOut = input(false);
  readonly closeRequested = output<void>();
  readonly signOutRequested = output<void>();

  private readonly closeBtn = viewChild.required<ElementRef<HTMLButtonElement>>('closeBtn');

  protected readonly nav = STUDENT_NAV;
  protected readonly icons = { close: LucideX, logo: LucideSparkles, signOut: LucideLogOut };

  protected readonly xpPercent = computed(() => {
    const { xp, xpForNextLevel } = this.levelInfo();
    return xpForNextLevel > 0 ? Math.min(100, Math.round((xp / xpForNextLevel) * 100)) : 0;
  });

  constructor() {
    // Drawer opened: move keyboard focus into it (the page behind is inert).
    afterRenderEffect(() => {
      if (this.open()) this.closeBtn().nativeElement.focus();
    });
  }
}
