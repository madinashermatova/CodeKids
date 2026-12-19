import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Badge, CkTone } from '../../../shared/ui';
import { ContentStatus, CourseLevel, CourseTrack } from './content-api';

const STATUS: Record<ContentStatus, { label: string; tone: CkTone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PUBLISHED: { label: 'Published', tone: 'success' },
  ARCHIVED: { label: 'Archived', tone: 'reward' },
};

export const TRACK_LABEL: Record<CourseTrack, string> = {
  HTML: 'HTML',
  CSS: 'CSS',
  JAVASCRIPT: 'JavaScript',
  TYPESCRIPT: 'TypeScript',
  GIT: 'Git',
  GITHUB: 'GitHub',
  COMPUTER_LITERACY: 'Computer basics',
};

export const LEVEL_LABEL: Record<CourseLevel, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};

/** Status pill for courses, modules and lessons. */
@Component({
  selector: 'ck-content-status',
  imports: [Badge],
  template: '<ck-badge [tone]="info().tone">{{ info().label }}</ck-badge>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContentStatusBadge {
  readonly status = input.required<ContentStatus>();
  protected readonly info = computed(() => STATUS[this.status()]);
}

/** "web-basics" from "Web Basics!" — same rule as the API (a-z, 0-9, single hyphens). */
export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[ʻʼ‘’'`]/g, '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}
