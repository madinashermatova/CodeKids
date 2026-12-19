import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideDynamicIcon, LucideLogOut, LucideShieldCheck } from '@lucide/angular';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/auth';
import { ADMIN_NAV } from './admin-nav';
import { ThemeToggle } from '../../core/theme';

/**
 * Admin shell. Desktop-first (P3 plan): static sidebar ≥1024px; below that the sections become
 * a horizontally scrollable bar under the header — no drawer needed for four items.
 */
@Component({
  selector: 'ck-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideDynamicIcon, ThemeToggle],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(AuthService);

  protected readonly nav = ADMIN_NAV;
  protected readonly icons = { logo: LucideShieldCheck, signOut: LucideLogOut };
  protected readonly signingOut = signal(false);

  protected readonly pageTitle = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.readTitle()),
    ),
    { initialValue: this.readTitle() },
  );

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    await this.auth.logout();
  }

  private readTitle(): string {
    let r = this.route.snapshot;
    while (r.firstChild) r = r.firstChild;
    const title = r.data['title'];
    return typeof title === 'string' ? title : '';
  }
}
