import {
  LucideBookOpen,
  LucideGamepad2,
  LucideIconInput,
  LucideLayoutDashboard,
  LucideMedal,
  LucideTrophy,
  LucideUserRound,
} from '@lucide/angular';

export interface StudentNavItem {
  /** Translation keys (dictionaries in src/app/i18n). */
  readonly labelKey: string;
  /** Shorter label for the bottom tab bar. */
  readonly shortLabelKey: string;
  readonly path: string;
  readonly icon: LucideIconInput;
  /** Shown in the compact bottom tab bar on small screens. */
  readonly inTabBar: boolean;
}

/** Student sidebar navigation (docs/PROJECT_SPEC.md §11.1). */
export const STUDENT_NAV: readonly StudentNavItem[] = [
  { labelKey: 'nav.dashboard', shortLabelKey: 'navShort.dashboard', path: '/dashboard', icon: LucideLayoutDashboard, inTabBar: true },
  { labelKey: 'nav.courses', shortLabelKey: 'navShort.courses', path: '/courses', icon: LucideBookOpen, inTabBar: true },
  { labelKey: 'nav.games', shortLabelKey: 'navShort.games', path: '/games', icon: LucideGamepad2, inTabBar: true },
  { labelKey: 'nav.leaderboard', shortLabelKey: 'navShort.leaderboard', path: '/leaderboard', icon: LucideTrophy, inTabBar: true },
  { labelKey: 'nav.rewards', shortLabelKey: 'navShort.rewards', path: '/rewards', icon: LucideMedal, inTabBar: false },
  { labelKey: 'nav.profile', shortLabelKey: 'navShort.profile', path: '/profile', icon: LucideUserRound, inTabBar: true },
];
