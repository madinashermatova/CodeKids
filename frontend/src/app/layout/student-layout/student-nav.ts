import {
  LucideBookOpen,
  LucideCirclePlay,
  LucideGamepad2,
  LucideIconInput,
  LucideLayoutDashboard,
  LucideMedal,
  LucideTrophy,
  LucideUserRound,
} from '@lucide/angular';

export interface StudentNavItem {
  readonly label: string;
  /** Shorter label for the bottom tab bar. */
  readonly shortLabel: string;
  readonly path: string;
  readonly icon: LucideIconInput;
  /** Shown in the compact bottom tab bar on small screens. */
  readonly inTabBar: boolean;
}

/** Student sidebar navigation (docs/PROJECT_SPEC.md §11.1). */
export const STUDENT_NAV: readonly StudentNavItem[] = [
  { label: 'Dashboard', shortLabel: 'Home', path: '/dashboard', icon: LucideLayoutDashboard, inTabBar: true },
  { label: 'My Courses', shortLabel: 'Courses', path: '/courses', icon: LucideBookOpen, inTabBar: true },
  { label: 'Video Lessons', shortLabel: 'Lessons', path: '/lessons', icon: LucideCirclePlay, inTabBar: false },
  { label: 'Coding Games', shortLabel: 'Games', path: '/games', icon: LucideGamepad2, inTabBar: true },
  { label: 'Leaderboard', shortLabel: 'Ranks', path: '/leaderboard', icon: LucideTrophy, inTabBar: true },
  { label: 'Rewards', shortLabel: 'Rewards', path: '/rewards', icon: LucideMedal, inTabBar: false },
  { label: 'My Profile', shortLabel: 'Profile', path: '/profile', icon: LucideUserRound, inTabBar: true },
];
