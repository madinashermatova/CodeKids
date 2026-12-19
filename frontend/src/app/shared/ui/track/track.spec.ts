import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { CourseCard } from '../../../features/courses/learning-api';
import { TrackStrip } from '../../../features/student-dashboard/components/track-strip/track-strip';
import { CK_TRACKS, CK_TRACK_ORDER, TrackBadge } from './track';
import en from '../../../i18n/en.json';

const course = (over: Partial<CourseCard>): CourseCard => ({
  id: 'c', slug: 's', title: 'T', description: '', level: 'BEGINNER', track: null, coverImageUrl: null,
  moduleCount: 1, lessonCount: 4, estimatedMinutes: 10, completedLessons: 1, started: true, completed: false, locked: false, prerequisites: [],
  ...over,
});

describe('tracks', () => {
  it('every track has a translated name and a glyph or icon (no brand logos)', () => {
    const names = (en as unknown as { tracks: Record<string, string> }).tracks;
    for (const t of CK_TRACK_ORDER) {
      expect(names[t]).toBeTruthy();
      expect(CK_TRACKS[t].glyph || CK_TRACKS[t].icon).toBeTruthy();
    }
  });

  it('TrackBadge shows the translated name', async () => {
    @Component({ imports: [TrackBadge], template: '<ck-track-badge track="TYPESCRIPT" />' })
    class Host {}
    const f = TestBed.createComponent(Host);
    await f.whenStable();
    expect(f.nativeElement.textContent).toContain('TypeScript');
    expect(f.nativeElement.textContent).toContain('TS');
  });

  it('TrackStrip lists only tracks that have courses, summing real lesson progress', async () => {
    @Component({ imports: [TrackStrip], template: '<ck-track-strip [courses]="courses" />' })
    class Host {
      courses = [course({ track: 'HTML', completedLessons: 2 }), course({ track: 'HTML', lessonCount: 6, completedLessons: 1 }), course({ track: 'GIT' }), course({ track: null })];
    }
    const f = TestBed.createComponent(Host);
    await f.whenStable();
    const rows = [...f.nativeElement.querySelectorAll('li')] as HTMLElement[];
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('HTML');
    expect(rows[0].textContent).toContain('3/10');
    expect(rows[1].textContent).toContain('Git');
  });

  it('TrackStrip is empty when no course has a track', async () => {
    @Component({ imports: [TrackStrip], template: '<ck-track-strip [courses]="courses" />' })
    class Host {
      courses = [course({})];
    }
    const f = TestBed.createComponent(Host);
    await f.whenStable();
    expect(f.nativeElement.querySelector('li')).toBeNull();
  });
});
