import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideLogOut, LucideSparkles, LucideX } from '@lucide/angular';
import { STUDENT_NAV } from '../student-layout/student-nav';

/** Student navigation: static sidebar ≥1024px, slide-in drawer below. */
@Component({
  selector: 'ck-student-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideDynamicIcon, TranslocoPipe],
  templateUrl: './student-sidebar.html',
  styleUrl: './student-sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentSidebar {
  readonly open = input(false);
  readonly signingOut = input(false);
  readonly closeRequested = output<void>();
  readonly signOutRequested = output<void>();

  private readonly closeBtn = viewChild.required<ElementRef<HTMLButtonElement>>('closeBtn');

  protected readonly nav = STUDENT_NAV;
  protected readonly icons = { close: LucideX, logo: LucideSparkles, signOut: LucideLogOut };

  constructor() {
    // Drawer opened: move keyboard focus into it (the page behind is inert).
    afterRenderEffect(() => {
      if (this.open()) this.closeBtn().nativeElement.focus();
    });
  }
}
