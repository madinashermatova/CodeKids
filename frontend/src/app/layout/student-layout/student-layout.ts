import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { LucideBell, LucideDynamicIcon, LucideMenu } from '@lucide/angular';
import { filter, map } from 'rxjs';
import { MOCK_CURRENT_STUDENT } from '../../mock/current-student.mock';
import { Avatar } from '../../shared/ui';
import { StudentSidebar } from '../student-sidebar/student-sidebar';
import { STUDENT_NAV } from './student-nav';

/** Student app shell: sidebar (≥1024px), top bar, drawer + bottom tab bar (<1024px). */
@Component({
  selector: 'ck-student-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideDynamicIcon, Avatar, StudentSidebar],
  templateUrl: './student-layout.html',
  styleUrl: './student-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeDrawer()' },
})
export class StudentLayout {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly tabNav = STUDENT_NAV.filter((item) => item.inTabBar);
  protected readonly icons = { bell: LucideBell, menu: LucideMenu };

  // MOCK until Phase 2 session service exists.
  protected readonly student = MOCK_CURRENT_STUDENT;

  protected readonly drawerOpen = signal(false);

  /** Title from the deepest active route's `data.title`. */
  protected readonly pageTitle = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.readTitle()),
    ),
    { initialValue: this.readTitle() },
  );

  constructor() {
    // Close the mobile drawer after any navigation.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.drawerOpen.set(false));
  }

  protected toggleDrawer(): void {
    this.drawerOpen.update((open) => !open);
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  private readTitle(): string {
    let r = this.route.snapshot;
    while (r.firstChild) r = r.firstChild;
    const title = r.data['title'];
    return typeof title === 'string' ? title : '';
  }
}
