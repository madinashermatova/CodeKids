import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../../core/api/api';

// Shapes of /api/v1/admin content endpoints (docs/API.md "Admin — content").
export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type CourseTrack = 'HTML' | 'CSS' | 'JAVASCRIPT' | 'TYPESCRIPT' | 'GIT' | 'GITHUB' | 'COMPUTER_LITERACY';
export type VideoProvider = 'MP4_URL' | 'YOUTUBE';

export interface CourseSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly level: CourseLevel;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly publishedAt: string | null;
  readonly moduleCount: number;
  readonly lessonCount: number;
  readonly updatedAt: string;
}

export interface CourseRef {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly status: ContentStatus;
}

export interface LessonOutline {
  readonly id: string;
  readonly title: string;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly estimatedMinutes: number;
  readonly xpReward: number;
  readonly hasVideo: boolean;
  readonly quizQuestionCount: number | null;
}

export interface ModuleOutline {
  readonly id: string;
  readonly courseId: string;
  readonly title: string;
  readonly description: string;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly lessons: LessonOutline[];
}

export interface CourseDetail {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly level: CourseLevel;
  readonly track: CourseTrack | null;
  readonly coverImageUrl: string | null;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly publishedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly prerequisites: CourseRef[];
  readonly requiredBy: CourseRef[];
  readonly modules: ModuleOutline[];
}

export interface Playback {
  readonly kind: 'file' | 'embed';
  readonly src: string;
}

export interface LessonVideo {
  readonly provider: VideoProvider;
  readonly providerRef: string;
  readonly durationSeconds: number;
  readonly segmentSeconds: number;
  readonly requiredCoverage: number;
  readonly playback: Playback;
  readonly updatedAt: string;
}

export interface LessonDetail {
  readonly id: string;
  readonly moduleId: string;
  readonly courseId: string;
  readonly moduleTitle: string;
  readonly courseTitle: string;
  readonly title: string;
  readonly description: string;
  readonly objectives: string[];
  readonly estimatedMinutes: number;
  readonly xpReward: number;
  readonly status: ContentStatus;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly video: LessonVideo | null;
  readonly quiz: { readonly passingScore: number; readonly attemptsPerSet: number; readonly questionCount: number } | null;
}

export interface CourseInput {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly level: CourseLevel;
  readonly track: CourseTrack | null;
  readonly coverImageUrl: string | null;
}

export interface LessonInput {
  readonly title: string;
  readonly description: string;
  readonly objectives: string[];
  readonly estimatedMinutes: number;
  readonly xpReward: number;
}

export interface VideoInput {
  readonly provider: VideoProvider;
  readonly url: string;
  readonly durationSeconds: number;
  readonly segmentSeconds: number;
  readonly requiredCoverage: number;
}

export interface VideoPreview {
  readonly provider: VideoProvider;
  readonly providerRef: string;
  readonly playback: Playback;
}

const A = `${API_BASE}/admin`;
export const CONTENT_URLS = {
  courses: `${A}/courses`,
  course: (id: string) => `${A}/courses/${id}`,
  module: (id: string) => `${A}/modules/${id}`,
  lesson: (id: string) => `${A}/lessons/${id}`,
  videoPreview: `${A}/videos/preview`,
} as const;

/** HTTP layer for courses, modules, lessons and lesson videos. */
@Injectable({ providedIn: 'root' })
export class ContentApi {
  private readonly http = inject(HttpClient);

  private data<T>(o: Observable<ApiResponse<T>>): Observable<T> {
    return o.pipe(map((r) => r.data));
  }

  // courses
  courses(): Observable<CourseSummary[]> {
    return this.data(this.http.get<ApiResponse<CourseSummary[]>>(CONTENT_URLS.courses));
  }
  course(id: string): Observable<CourseDetail> {
    return this.data(this.http.get<ApiResponse<CourseDetail>>(CONTENT_URLS.course(id)));
  }
  createCourse(input: Partial<CourseInput>): Observable<CourseDetail> {
    return this.data(this.http.post<ApiResponse<CourseDetail>>(CONTENT_URLS.courses, input));
  }
  updateCourse(id: string, input: Partial<CourseInput>): Observable<CourseDetail> {
    return this.data(this.http.patch<ApiResponse<CourseDetail>>(CONTENT_URLS.course(id), input));
  }
  reorderCourses(ids: string[]): Observable<CourseSummary[]> {
    return this.data(this.http.put<ApiResponse<CourseSummary[]>>(`${CONTENT_URLS.courses}/order`, { ids }));
  }
  setPrerequisites(id: string, prerequisiteIds: string[]): Observable<CourseDetail> {
    return this.data(this.http.put<ApiResponse<CourseDetail>>(`${CONTENT_URLS.course(id)}/prerequisites`, { prerequisiteIds }));
  }
  courseStatus(id: string, action: 'publish' | 'archive'): Observable<CourseDetail> {
    return this.data(this.http.post<ApiResponse<CourseDetail>>(`${CONTENT_URLS.course(id)}/${action}`, null));
  }
  deleteCourse(id: string): Observable<void> {
    return this.http.delete<void>(CONTENT_URLS.course(id));
  }

  // modules
  createModule(courseId: string, title: string): Observable<ModuleOutline> {
    return this.data(this.http.post<ApiResponse<ModuleOutline>>(`${CONTENT_URLS.course(courseId)}/modules`, { title }));
  }
  updateModule(id: string, input: { title?: string; description?: string }): Observable<ModuleOutline> {
    return this.data(this.http.patch<ApiResponse<ModuleOutline>>(CONTENT_URLS.module(id), input));
  }
  reorderModules(courseId: string, ids: string[]): Observable<ModuleOutline[]> {
    return this.data(this.http.put<ApiResponse<ModuleOutline[]>>(`${CONTENT_URLS.course(courseId)}/modules/order`, { ids }));
  }
  moduleStatus(id: string, action: 'publish' | 'archive'): Observable<ModuleOutline> {
    return this.data(this.http.post<ApiResponse<ModuleOutline>>(`${CONTENT_URLS.module(id)}/${action}`, null));
  }
  deleteModule(id: string): Observable<void> {
    return this.http.delete<void>(CONTENT_URLS.module(id));
  }

  // lessons
  lesson(id: string): Observable<LessonDetail> {
    return this.data(this.http.get<ApiResponse<LessonDetail>>(CONTENT_URLS.lesson(id)));
  }
  createLesson(moduleId: string, title: string): Observable<LessonDetail> {
    return this.data(this.http.post<ApiResponse<LessonDetail>>(`${CONTENT_URLS.module(moduleId)}/lessons`, { title }));
  }
  updateLesson(id: string, input: Partial<LessonInput>): Observable<LessonDetail> {
    return this.data(this.http.patch<ApiResponse<LessonDetail>>(CONTENT_URLS.lesson(id), input));
  }
  reorderLessons(moduleId: string, ids: string[]): Observable<LessonOutline[]> {
    return this.data(this.http.put<ApiResponse<LessonOutline[]>>(`${CONTENT_URLS.module(moduleId)}/lessons/order`, { ids }));
  }
  lessonStatus(id: string, action: 'publish' | 'archive'): Observable<LessonDetail> {
    return this.data(this.http.post<ApiResponse<LessonDetail>>(`${CONTENT_URLS.lesson(id)}/${action}`, null));
  }
  deleteLesson(id: string): Observable<void> {
    return this.http.delete<void>(CONTENT_URLS.lesson(id));
  }

  // video
  previewVideo(provider: VideoProvider, url: string): Observable<VideoPreview> {
    return this.data(this.http.post<ApiResponse<VideoPreview>>(CONTENT_URLS.videoPreview, { provider, url }));
  }
  setVideo(lessonId: string, input: VideoInput): Observable<LessonDetail> {
    return this.data(this.http.put<ApiResponse<LessonDetail>>(`${CONTENT_URLS.lesson(lessonId)}/video`, input));
  }
  removeVideo(lessonId: string): Observable<void> {
    return this.http.delete<void>(`${CONTENT_URLS.lesson(lessonId)}/video`);
  }
}

/** Moves one item up (-1) or down (+1); returns the new id order, or null at the edge. */
export function moved<T extends { id: string }>(items: readonly T[], index: number, step: -1 | 1): string[] | null {
  const target = index + step;
  if (target < 0 || target >= items.length) return null;
  const ids = items.map((i) => i.id);
  [ids[index], ids[target]] = [ids[target], ids[index]];
  return ids;
}
