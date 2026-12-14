import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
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
import { AuthService, CurrentIdentity } from '../../core/auth';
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

  private readonly auth = inject(AuthService);
  /** Real: who is signed in (login result + GET /me). */
  protected readonly identity = inject(CurrentIdentity).identity;
  /** ⚠️ MOCK: level / XP / notifications have no API until Phases 4–5. */
  protected readonly progress = MOCK_CURRENT_STUDENT;
  protected readonly signingOut = signal(false);

  protected readonly drawerOpen = signal(false);
  private readonly menuBtn = viewChild.required<ElementRef<HTMLButtonElement>>('menuBtn');
  private readonly injector = inject(Injector);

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

    // Growing to the desktop layout turns the drawer into the static sidebar: close it so the
    // page is never left inert.
    // (matchMedia is absent in some test environments.)
    const desktop = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 1024px)') : null;
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) this.drawerOpen.set(false);
    };
    desktop?.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => desktop?.removeEventListener('change', onChange));
  }

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    await this.auth.logout();
  }

  protected toggleDrawer(): void {
    this.drawerOpen.update((open) => !open);
  }

  protected closeDrawer(): void {
    if (!this.drawerOpen()) return;
    this.drawerOpen.set(false);
    // Return focus to the control that opened the drawer once the page is no longer inert.
    afterNextRender({ write: () => this.menuBtn().nativeElement.focus() }, { injector: this.injector });
  }

  private readTitle(): string {
    let r = this.route.snapshot;
    while (r.firstChild) r = r.firstChild;
    const title = r.data['title'];
    return typeof title === 'string' ? title : '';
  }
}
