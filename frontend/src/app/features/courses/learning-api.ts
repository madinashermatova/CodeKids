import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';
import {
  LucideCircleCheck,
  LucideCircleDot,
  LucideCirclePlay,
  LucideIconInput,
  LucideLock,
  LucideRotateCcw,
} from '@lucide/angular';
import { CkTone } from '../../shared/ui';

// Shapes of the student learning API (docs/API.md "Student — learning").
export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type LessonState = 'LOCKED' | 'AVAILABLE' | 'VIDEO_IN_PROGRESS' | 'VIDEO_WATCHED' | 'QUIZ_LOCKED' | 'COMPLETED';

export interface Prerequisite {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly completed: boolean;
}

export interface CourseCard {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly level: CourseLevel;
  readonly coverImageUrl: string | null;
  readonly moduleCount: number;
  readonly lessonCount: number;
  readonly estimatedMinutes: number;
  readonly completedLessons: number;
  readonly started: boolean;
  readonly completed: boolean;
  readonly locked: boolean;
  readonly prerequisites: Prerequisite[];
}

export interface CourseLesson {
  readonly id: string;
  readonly title: string;
  readonly estimatedMinutes: number;
  readonly state: LessonState;
}

export interface CourseView extends CourseCard {
  readonly modules: { readonly id: string; readonly title: string; readonly description: string; readonly lessons: CourseLesson[] }[];
  readonly nextLessonId: string | null;
}

export const COURSES_URL = `${API_BASE}/courses`;

@Injectable({ providedIn: 'root' })
export class LearningApi {
  private readonly http = inject(HttpClient);

  catalog(): Observable<CourseCard[]> {
    return this.http.get<ApiResponse<CourseCard[]>>(COURSES_URL).pipe(map((r) => r.data));
  }

  course(slug: string): Observable<CourseView> {
    return this.http.get<ApiResponse<CourseView>>(`${COURSES_URL}/${encodeURIComponent(slug)}`).pipe(map((r) => r.data));
  }
}

export const LEVEL_LABEL: Record<CourseLevel, string> = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' };

/** How each lesson state is shown: always icon + text, never colour alone. */
export const LESSON_STATE: Record<LessonState, { readonly label: string; readonly icon: LucideIconInput; readonly tone: CkTone }> = {
  LOCKED: { label: 'Locked', icon: LucideLock, tone: 'neutral' },
  AVAILABLE: { label: 'Ready to start', icon: LucideCirclePlay, tone: 'primary' },
  VIDEO_IN_PROGRESS: { label: 'Watching', icon: LucideCircleDot, tone: 'info' },
  VIDEO_WATCHED: { label: 'Quiz next', icon: LucideCircleDot, tone: 'reward' },
  QUIZ_LOCKED: { label: 'Rewatch needed', icon: LucideRotateCcw, tone: 'danger' },
  COMPLETED: { label: 'Completed', icon: LucideCircleCheck, tone: 'success' },
};

/** "1 h 25 min", "40 min". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
