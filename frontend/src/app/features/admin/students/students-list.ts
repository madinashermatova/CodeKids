import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideCircleAlert,
  LucideDynamicIcon,
  LucideRefreshCw,
  LucideSearch,
  LucideUserPlus,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Badge, Button } from '../../../shared/ui';
import { timeAgo } from '../dashboard/admin-dashboard';
import { StudentPage, StudentQuery, StudentSort, StudentStatusFilter, StudentsApi } from './students-api';

const PAGE_SIZE = 20;
const STATUSES: readonly StudentStatusFilter[] = ['all', 'active', 'inactive'];
const SORTS: readonly { value: StudentSort; label: string }[] = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'lastName:asc', label: 'Last name A–Z' },
  { value: 'username:asc', label: 'Username A–Z' },
  { value: 'lastLoginAt:desc', label: 'Recently signed in' },
];

/** Reads the list query from the URL, so filters survive reloads and the back button. */
export function queryFrom(params: ParamMap): StudentQuery {
  const page = Number(params.get('page'));
  const status = params.get('status') as StudentStatusFilter;
  const sort = params.get('sort') as StudentSort;
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: PAGE_SIZE,
    search: (params.get('search') ?? '').slice(0, 64),
    status: STATUSES.includes(status) ? status : 'all',
    sort: SORTS.some((s) => s.value === sort) ? sort : 'createdAt:desc',
  };
}

/** Admin → Students: searchable, filterable, paginated table (GET /admin/students). */
@Component({
  selector: 'ck-students-list',
  imports: [RouterLink, Badge, Button, LucideDynamicIcon],
  templateUrl: './students-list.html',
  styleUrl: './students-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentsListPage {
  private readonly api = inject(StudentsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly sorts = SORTS;
  protected readonly icons = {
    add: LucideUserPlus,
    search: LucideSearch,
    prev: LucideChevronLeft,
    next: LucideChevronRight,
    alert: LucideCircleAlert,
    retry: LucideRefreshCw,
  };

  protected readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly q = computed(() => queryFrom(this.query()));
  protected readonly page = signal<StudentPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly searchText = signal('');

  protected readonly range = computed(() => {
    const p = this.page();
    if (!p || p.meta.total === 0) return null;
    const from = (p.meta.page - 1) * p.meta.pageSize + 1;
    return { from, to: from + p.data.length - 1, total: p.meta.total };
  });
  protected readonly hasNext = computed(() => {
    const p = this.page();
    return !!p && p.meta.page * p.meta.pageSize < p.meta.total;
  });
  protected readonly filtered = computed(() => this.q().search !== '' || this.q().status !== 'all');

  private request: Subscription | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const q = this.q();
      untracked(() => {
        this.searchText.set(q.search);
        this.load(q);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.request?.unsubscribe();
      clearTimeout(this.searchTimer);
    });
  }

  protected reload(): void {
    this.load(this.q());
  }

  protected onSearch(value: string): void {
    this.searchText.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.navigate({ search: value.trim() || null, page: null }), 300);
  }

  protected onStatus(value: string): void {
    this.navigate({ status: value === 'all' ? null : value, page: null });
  }

  protected onSort(value: string): void {
    this.navigate({ sort: value === 'createdAt:desc' ? null : value, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  protected clearFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  protected lastSeen(iso: string | null): string {
    return iso ? timeAgo(iso) : 'Never';
  }

  protected date(iso: string): string {
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  private navigate(params: Record<string, string | number | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }

  private load(q: StudentQuery): void {
    this.request?.unsubscribe(); // a newer query wins
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api.list(q).subscribe({
      next: (page) => {
        this.page.set(page);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(e instanceof ApiError ? e.message : 'Could not load students.');
        this.loading.set(false);
      },
    });
  }
}
