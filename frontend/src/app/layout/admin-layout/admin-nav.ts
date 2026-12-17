import { LucideChartColumn, LucideIconInput, LucideLayoutDashboard, LucideLibrary, LucideScrollText, LucideTrophy, LucideUsers } from '@lucide/angular';

export interface AdminNavItem {
  readonly label: string;
  readonly path: string;
  readonly icon: LucideIconInput;
  /** Exact match for the dashboard root, prefix match for sections. */
  readonly exact: boolean;
}

/** Admin sections (docs/PROJECT_SPEC.md §9). Quizzes are edited inside lessons. */
export const ADMIN_NAV: readonly AdminNavItem[] = [
  { label: 'Dashboard', path: '/admin', icon: LucideLayoutDashboard, exact: true },
  { label: 'Students', path: '/admin/students', icon: LucideUsers, exact: false },
  { label: 'Courses', path: '/admin/courses', icon: LucideLibrary, exact: false },
  { label: 'Analytics', path: '/admin/analytics', icon: LucideChartColumn, exact: false },
  { label: 'Ranking', path: '/admin/ranking', icon: LucideTrophy, exact: false },
  { label: 'Audit log', path: '/admin/audit', icon: LucideScrollText, exact: false },
];
