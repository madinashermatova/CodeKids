import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import type { LessonState } from '../../courses/learning-api';
import { API_BASE, ApiResponse } from '../../../core/api/api';
import type { StudentProgress as XpProgress } from '../../rewards/rewards-api';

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

/** GET /admin/students/:id/progress (docs/API.md "Admin — students", task 4.8). */
export interface StudentProgress {
  readonly stats: {
    readonly lessonsCompleted: number;
    readonly videosWatched: number;
    readonly watchMinutes: number;
    readonly coursesStarted: number;
    readonly coursesCompleted: number;
    readonly quizAttempts: number;
    readonly quizzesPassed: number;
    readonly averageQuizScore: number | null;
  };
  readonly lastActivityAt: string | null;
  /** XP, level, badges and today's missions — the student's own /me/progress view (6.7). */
  readonly xp: XpProgress;
  readonly courses: readonly {
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly lessonCount: number;
    readonly completedLessons: number;
    readonly started: boolean;
    readonly completed: boolean;
    readonly locked: boolean;
    readonly lessons: readonly {
      readonly id: string;
      readonly title: string;
      readonly moduleTitle: string;
      readonly state: LessonState;
      readonly timeSpentSeconds: number;
      readonly startedAt: string | null;
      readonly videoWatchedAt: string | null;
      readonly completedAt: string | null;
      readonly updatedAt: string | null;
      /** Quiz attempts for this lesson (5.5); null when there are none. */
      readonly quiz: LessonQuizSummary | null;
    }[];
  }[];
}

export interface LessonQuizSummary {
  readonly attempts: number;
  readonly attemptSet: number;
  readonly bestScore: number | null;
  readonly lastScore: number | null;
  readonly passed: boolean;
  readonly lastAttemptAt: string;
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

  progress(id: string): Observable<StudentProgress> {
    return this.http.get<ApiResponse<StudentProgress>>(`${STUDENTS_URL}/${id}/progress`).pipe(map((r) => r.data));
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
