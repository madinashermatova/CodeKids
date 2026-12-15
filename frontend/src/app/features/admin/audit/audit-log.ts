import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { LucideChevronLeft, LucideChevronRight, LucideCircleAlert, LucideDynamicIcon, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Button } from '../../../shared/ui';
import { timeAgo } from '../dashboard/admin-dashboard';
import { AuditApi, AuditEntry, AuditFilters, AuditPage, AuditQuery, actionLabel, metadataLines } from './audit-api';

const PAGE_SIZE = 50;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const WORD = /^[A-Za-z_]{1,64}$/;

/** Reads the filters from the URL so they survive reloads and can be linked to. */
export function auditQueryFrom(params: ParamMap): AuditQuery {
  const page = Number(params.get('page'));
  const pick = (key: string, re: RegExp) => {
    const v = params.get(key) ?? '';
    return re.test(v) ? v : '';
  };
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: PAGE_SIZE,
    action: pick('action', WORD),
    entityType: pick('entityType', WORD),
    entityId: (params.get('entityId') ?? '').slice(0, 64),
    actorId: pick('actorId', UUID),
    from: pick('from', DAY),
    to: pick('to', DAY),
  };
}

/** Admin → Audit log: read-only, newest first, filterable (GET /admin/audit-logs). */
@Component({
  selector: 'ck-audit-log',
  imports: [RouterLink, Button, LucideDynamicIcon],
  templateUrl: './audit-log.html',
  styleUrl: './audit-log.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogPage {
  private readonly api = inject(AuditApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly icons = { prev: LucideChevronLeft, next: LucideChevronRight, alert: LucideCircleAlert, retry: LucideRefreshCw };
  protected readonly label = actionLabel;
  protected readonly lines = metadataLines;
  protected readonly ago = timeAgo;

  protected readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly q = computed(() => auditQueryFrom(this.query()));
  protected readonly page = signal<AuditPage | null>(null);
  protected readonly filters = signal<AuditFilters>({ actions: [], entityTypes: [] });
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const q = this.q();
    return !!(q.action || q.entityType || q.entityId || q.actorId || q.from || q.to);
  });
  /** A filter set by clicking a row (one item or one person), shown as a removable chip. */
  protected readonly focus = computed(() => {
    const q = this.q();
    const first = this.page()?.data[0];
    if (q.entityId) return { kind: 'entity' as const, text: `${q.entityType || 'Item'} ${first?.entityId === q.entityId && first.entityLabel ? `“${first.entityLabel}”` : q.entityId}` };
    if (q.actorId) return { kind: 'actor' as const, text: `by ${first?.actor?.id === q.actorId ? first.actor.username : q.actorId}` };
    return null;
  });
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

  private request: Subscription | null = null;

  constructor() {
    effect(() => {
      const q = this.q();
      untracked(() => this.load(q));
    });
    const sub = this.api.filters().subscribe({ next: (f) => this.filters.set(f), error: () => undefined });
    inject(DestroyRef).onDestroy(() => {
      this.request?.unsubscribe();
      sub.unsubscribe();
    });
  }

  protected reload(): void {
    this.load(this.q());
  }

  protected set(key: 'action' | 'entityType' | 'from' | 'to', value: string): void {
    this.navigate({ [key]: value || null, page: null });
  }

  protected onlyEntity(e: AuditEntry): void {
    this.navigate({ entityType: e.entityType, entityId: e.entityId, actorId: null, action: null, page: null });
  }

  protected onlyActor(e: AuditEntry): void {
    if (e.actor) this.navigate({ actorId: e.actor.id, entityId: null, page: null });
  }

  protected clearFocus(): void {
    this.navigate({ entityId: null, actorId: null, page: null });
  }

  protected clearFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  protected when(iso: string): string {
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  /** Admin pages exist for courses; other items are shown by name only. */
  protected linkFor(e: AuditEntry): string[] | null {
    return e.entityType === 'Course' && e.entityId && e.entityLabel ? ['/admin/courses', e.entityId] : null;
  }

  private navigate(params: Record<string, string | number | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }

  private load(q: AuditQuery): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api.list(q).subscribe({
      next: (page) => {
        this.page.set(page);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(e instanceof ApiError ? e.message : 'Could not load the audit log.');
        this.loading.set(false);
      },
    });
  }
}
