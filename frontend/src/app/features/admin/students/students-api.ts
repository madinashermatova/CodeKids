import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../../core/api/api';

// Shapes of /api/v1/admin/students (docs/API.md "Admin — students").
export type StudentLocale = 'uz' | 'ru' | 'en';
export type StudentStatusFilter = 'all' | 'active' | 'inactive';
export type StudentSort = 'createdAt:desc' | 'createdAt:asc' | 'lastName:asc' | 'username:asc' | 'lastLoginAt:desc';

export interface StudentSummary {
  readonly id: string;
  readonly username: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly publicDisplayName: string;
  readonly avatarTheme: string | null;
  readonly isActive: boolean;
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
}

export interface StudentDetail extends StudentSummary {
  readonly birthYear: number | null;
  readonly locale: StudentLocale;
  readonly updatedAt: string;
}

export interface StudentPage {
  readonly data: StudentSummary[];
  readonly meta: { readonly page: number; readonly pageSize: number; readonly total: number };
}

export interface StudentQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search: string;
  readonly status: StudentStatusFilter;
  readonly sort: StudentSort;
}

export interface CreateStudentInput {
  readonly username: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly publicDisplayName?: string;
  readonly birthYear?: number;
  readonly locale?: StudentLocale;
  /** Omit to let the server generate one. */
  readonly password?: string;
}

export type UpdateStudentInput = Partial<Omit<CreateStudentInput, 'password' | 'birthYear'>> & {
  readonly birthYear?: number | null;
};

export interface CreatedStudent {
  readonly student: StudentDetail;
  /** Generated password, shown once. Null when the admin typed it. */
  readonly temporaryPassword: string | null;
}

export const STUDENTS_URL = `${API_BASE}/admin/students`;

@Injectable({ providedIn: 'root' })
export class StudentsApi {
  private readonly http = inject(HttpClient);

  list(q: StudentQuery): Observable<StudentPage> {
    let params = new HttpParams()
      .set('page', q.page)
      .set('pageSize', q.pageSize)
      .set('status', q.status)
      .set('sort', q.sort);
    if (q.search) params = params.set('search', q.search);
    return this.http.get<StudentPage>(STUDENTS_URL, { params });
  }

  get(id: string): Observable<StudentDetail> {
    return this.http.get<ApiResponse<StudentDetail>>(`${STUDENTS_URL}/${id}`).pipe(map((r) => r.data));
  }

  create(input: CreateStudentInput): Observable<CreatedStudent> {
    return this.http.post<ApiResponse<CreatedStudent>>(STUDENTS_URL, input).pipe(map((r) => r.data));
  }

  update(id: string, input: UpdateStudentInput): Observable<StudentDetail> {
    return this.http.patch<ApiResponse<StudentDetail>>(`${STUDENTS_URL}/${id}`, input).pipe(map((r) => r.data));
  }

  setActive(id: string, active: boolean): Observable<StudentDetail> {
    const action = active ? 'activate' : 'deactivate';
    return this.http.post<ApiResponse<StudentDetail>>(`${STUDENTS_URL}/${id}/${action}`, null).pipe(map((r) => r.data));
  }

  resetPassword(id: string, password?: string): Observable<{ temporaryPassword: string | null }> {
    return this.http
      .post<ApiResponse<{ temporaryPassword: string | null }>>(`${STUDENTS_URL}/${id}/reset-password`, password ? { password } : {})
      .pipe(map((r) => r.data));
  }
}
