import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Translator } from '../../core/i18n/translator';
import { API_BASE, ApiResponse } from '../../core/api/api';
import {
  LucideCircleCheck,
  LucideCircleDot,
  LucideCirclePlay,
  LucideIconInput,
  LucideLock,
  LucideRotateCcw,
} from '@lucide/angular';
import { CkTone, CkTrack } from '../../shared/ui';

// Shapes of the student learning API (docs/API.md "Student — learning").
export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type { CkTrack } from '../../shared/ui';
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
  readonly track: CkTrack | null;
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

/** Translation key of a course level label. */
export const levelKey = (level: CourseLevel): string => `courses.level.${level}`;

/** How each lesson state is shown: always icon + text, never colour alone. */
export const LESSON_STATE: Record<LessonState, { readonly labelKey: string; readonly icon: LucideIconInput; readonly tone: CkTone }> = {
  LOCKED: { labelKey: 'courses.state.LOCKED', icon: LucideLock, tone: 'neutral' },
  AVAILABLE: { labelKey: 'courses.state.AVAILABLE', icon: LucideCirclePlay, tone: 'primary' },
  VIDEO_IN_PROGRESS: { labelKey: 'courses.state.VIDEO_IN_PROGRESS', icon: LucideCircleDot, tone: 'info' },
  VIDEO_WATCHED: { labelKey: 'courses.state.VIDEO_WATCHED', icon: LucideCircleDot, tone: 'reward' },
  QUIZ_LOCKED: { labelKey: 'courses.state.QUIZ_LOCKED', icon: LucideRotateCcw, tone: 'danger' },
  COMPLETED: { labelKey: 'courses.state.COMPLETED', icon: LucideCircleCheck, tone: 'success' },
};

/** "1 h 25 min", "40 min" (unit words come from the active language). */
export function duration(minutes: number, i18n: Translator): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = i18n.t('common.hours', { count: h });
  const mins = i18n.t('common.minutes', { count: m });
  return h ? (m ? `${hours} ${mins}` : hours) : mins;
}
