import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  LucideBookOpen,
  LucideCircleAlert,
  LucideCirclePlay,
  LucideClipboardCheck,
  LucideDynamicIcon,
  LucideLibrary,
  LucideRefreshCw,
  LucideUserCheck,
  LucideUserX,
  LucideUsers,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Button, Card, StatTile } from '../../../shared/ui';
import { AdminActivity, AdminApi, AdminDashboard } from '../admin-api';

const ACTION_TEXT: Record<string, string> = {
  LOGIN_SUCCEEDED: 'signed in',
  STUDENT_CREATED: 'account created',
  STUDENT_UPDATED: 'details updated',
  STUDENT_ACTIVATED: 'account activated',
  STUDENT_DEACTIVATED: 'account deactivated',
  STUDENT_PASSWORD_RESET: 'password reset',
};

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "5 minutes ago", "yesterday", … */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['second', 60], ['minute', 60], ['hour', 24], ['day', 7], ['week', 5], ['month', 12]];
  let value = seconds;
  for (const [unit, size] of steps) {
    if (Math.abs(value) < size) return relative.format(value, unit);
    value = Math.round(value / size);
  }
  return relative.format(value, 'year');
}

/** Admin home: real counts from GET /admin/dashboard. No sample data. */
@Component({
  selector: 'ck-admin-dashboard',
  imports: [Card, StatTile, Button, LucideDynamicIcon],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPage {
  private readonly api = inject(AdminApi);

  protected readonly data = signal<AdminDashboard | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly icons = {
    students: LucideUsers,
    active: LucideUserCheck,
    inactive: LucideUserX,
    courses: LucideLibrary,
    lessons: LucideBookOpen,
    video: LucideCirclePlay,
    quiz: LucideClipboardCheck,
    alert: LucideCircleAlert,
    retry: LucideRefreshCw,
  };

  protected readonly courseTotal = computed(() => {
    const c = this.data()?.content.courses;
    return c ? c.draft + c.published + c.archived : 0;
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.data.set(await firstValueFrom(this.api.dashboard()));
    } catch (e) {
      this.error.set(e instanceof ApiError ? e.message : 'Could not load the dashboard.');
    } finally {
      this.loading.set(false);
    }
  }

  protected describe(a: AdminActivity): string {
    return ACTION_TEXT[a.action] ?? a.action.toLowerCase().replaceAll('_', ' ');
  }

  protected ago(iso: string): string {
    return timeAgo(iso);
  }
}
