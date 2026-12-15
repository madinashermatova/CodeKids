import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../../core/api/api';

// Shapes of GET /api/v1/admin/audit-logs (docs/API.md "Admin — audit log").
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface AuditEntry {
  readonly id: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string | null;
  readonly entityLabel: string | null;
  readonly actor: { readonly id: string; readonly username: string; readonly role: string } | null;
  readonly ip: string | null;
  readonly metadata: JsonValue;
  readonly createdAt: string;
}

export interface AuditPage {
  readonly data: AuditEntry[];
  readonly meta: { readonly page: number; readonly pageSize: number; readonly total: number };
}

export interface AuditQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly actorId: string;
  /** yyyy-mm-dd, inclusive. */
  readonly from: string;
  readonly to: string;
}

export interface AuditFilters {
  readonly actions: string[];
  readonly entityTypes: string[];
}

export const AUDIT_URL = `${API_BASE}/admin/audit-logs`;

@Injectable({ providedIn: 'root' })
export class AuditApi {
  private readonly http = inject(HttpClient);

  list(q: AuditQuery): Observable<AuditPage> {
    let params = new HttpParams().set('page', q.page).set('pageSize', q.pageSize);
    for (const key of ['action', 'entityType', 'entityId', 'actorId', 'from', 'to'] as const) {
      if (q[key]) params = params.set(key, q[key]);
    }
    return this.http.get<AuditPage>(AUDIT_URL, { params });
  }

  filters(): Observable<AuditFilters> {
    return this.http.get<ApiResponse<AuditFilters>>(`${AUDIT_URL}/filters`).pipe(map((r) => r.data));
  }
}

/** "STUDENT_PASSWORD_RESET" → "Student password reset". */
export function actionLabel(action: string): string {
  const s = action.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Metadata as short "key: value" lines for the details row. */
export function metadataLines(meta: JsonValue): string[] {
  if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) return meta === null ? [] : [JSON.stringify(meta)];
  return Object.entries(meta).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}`);
}
