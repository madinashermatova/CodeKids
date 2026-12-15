import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';
import type { LessonState } from '../courses/learning-api';

// Shapes of GET /lessons/:id and the video progress routes (docs/API.md "Student — learning",
// "Student — video progress").
export interface LessonRef {
  readonly id: string;
  readonly title: string;
  readonly state: LessonState;
}

export interface Playback {
  readonly kind: 'file' | 'embed';
  readonly src: string;
}

export interface LessonView {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly objectives: string[];
  readonly estimatedMinutes: number;
  readonly state: LessonState;
  readonly course: { readonly id: string; readonly slug: string; readonly title: string };
  readonly module: { readonly id: string; readonly title: string };
  readonly video: {
    readonly provider: 'MP4_URL' | 'YOUTUBE';
    readonly playback: Playback;
    readonly durationSeconds: number;
    readonly segmentSeconds: number;
    readonly requiredCoverage: number;
  } | null;
  readonly quiz: { readonly questionCount: number; readonly passingScore: number; readonly attemptsPerSet: number } | null;
  readonly previous: LessonRef | null;
  readonly next: LessonRef | null;
}

export interface VideoProgress {
  readonly cycle: number;
  readonly segmentCount: number;
  readonly coveredSegments: number;
  readonly requiredSegments: number;
  readonly coverage: number;
  readonly watched: boolean;
  readonly resumeAt: number;
  readonly lessonState: LessonState;
}

export const LESSON_URLS = {
  lesson: (id: string) => `${API_BASE}/lessons/${id}`,
  progress: (id: string) => `${API_BASE}/lessons/${id}/video/progress`,
  heartbeat: (id: string) => `${API_BASE}/lessons/${id}/video/heartbeat`,
};

@Injectable({ providedIn: 'root' })
export class LessonApi {
  private readonly http = inject(HttpClient);

  lesson(id: string): Observable<LessonView> {
    return this.http.get<ApiResponse<LessonView>>(LESSON_URLS.lesson(id)).pipe(map((r) => r.data));
  }

  progress(id: string): Observable<VideoProgress> {
    return this.http.get<ApiResponse<VideoProgress>>(LESSON_URLS.progress(id)).pipe(map((r) => r.data));
  }

  heartbeat(id: string, position: number): Observable<VideoProgress> {
    return this.http.post<ApiResponse<VideoProgress>>(LESSON_URLS.heartbeat(id), { position }).pipe(map((r) => r.data));
  }
}
