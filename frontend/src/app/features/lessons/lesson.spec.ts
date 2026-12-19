import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { routes } from '../../app.routes';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
import '../../layout/student-layout/student-layout';
import './lesson-page';
import { COURSES_URL, CourseView } from '../courses/learning-api';
import { QUIZ_URLS, QuizState } from '../quizzes/quiz-api';
import { LESSON_URLS, LessonView, VideoProgress } from './lesson-api';
import { HEARTBEAT_MS, HeartbeatReporter } from './player/heartbeat-reporter';
import { youtubeIdFrom } from './player/youtube-api';

// Backend response shapes (docs/API.md "Student — learning" / "video progress"), served by
// HttpTestingController — not UI sample data.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const LESSON: LessonView = {
  id: 'l-2',
  title: 'Links',
  description: 'Connect pages.',
  objectives: ['Write an <a> tag'],
  estimatedMinutes: 12,
  state: 'VIDEO_IN_PROGRESS',
  course: { id: 'c-1', slug: 'html-basics', title: 'HTML Basics' },
  module: { id: 'm-1', title: 'Tags' },
  video: { provider: 'MP4_URL', playback: { kind: 'file', src: 'https://cdn.example.org/links.mp4' }, durationSeconds: 95, segmentSeconds: 10, requiredCoverage: 0.9 },
  quiz: { questionCount: 5, passingScore: 80, attemptsPerSet: 3 },
  previous: { id: 'l-1', title: 'Paragraphs', state: 'COMPLETED' },
  next: { id: 'l-3', title: 'Images', state: 'LOCKED' },
};
const PROGRESS: VideoProgress = { cycle: 1, segmentCount: 10, coveredSegments: 3, requiredSegments: 9, coverage: 0.3, watched: false, resumeAt: 31, lessonState: 'VIDEO_IN_PROGRESS' };
const QUIZ_STATE: QuizState = {
  lessonState: 'VIDEO_IN_PROGRESS', questionCount: 5, passingScore: 80, attemptsPerSet: 3, attemptSet: 1, attemptsUsed: 0, attemptsLeft: 3,
  canStart: false, blockedReason: 'VIDEO_NOT_WATCHED', openAttemptId: null, lastAttempt: null, passedAttemptId: null,
};
const COURSE: CourseView = {
  id: 'c-1',
  slug: 'html-basics',
  title: 'HTML Basics',
  description: '',
  level: 'BEGINNER',
  track: null,
  coverImageUrl: null,
  moduleCount: 1,
  lessonCount: 3,
  estimatedMinutes: 36,
  completedLessons: 1,
  started: true,
  completed: false,
  locked: false,
  prerequisites: [],
  modules: [
    {
      id: 'm-1',
      title: 'Tags',
      description: '',
      lessons: [
        { id: 'l-1', title: 'Paragraphs', estimatedMinutes: 12, state: 'COMPLETED' },
        { id: 'l-2', title: 'Links', estimatedMinutes: 12, state: 'VIDEO_IN_PROGRESS' },
        { id: 'l-3', title: 'Images', estimatedMinutes: 12, state: 'LOCKED' },
      ],
    },
  ],
  nextLessonId: 'l-2',
};

describe('Student lesson page', () => {
  async function open(url: string) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    const el = () => harness.fixture.nativeElement as HTMLElement;
    return { http, settle, el };
  }

  async function openLesson() {
    const t = await open('/lessons/l-2');
    t.http.expectOne(LESSON_URLS.lesson('l-2')).flush({ data: LESSON });
    await t.settle();
    t.http.expectOne(LESSON_URLS.progress('l-2')).flush({ data: PROGRESS });
    t.http.expectOne(`${COURSES_URL}/html-basics`).flush({ data: COURSE });
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-2')).flush({ data: QUIZ_STATE });
    await t.settle();
    return t;
  }

  it('shows the lesson, the server coverage, the quiz rules and the outline', async () => {
    const { el } = await openLesson();
    expect(el().querySelector('h2')?.textContent).toBe('Links');
    expect(el().querySelector('video')?.getAttribute('src')).toBe('https://cdn.example.org/links.mp4');
    expect(el().querySelector('.watch')?.textContent).toContain('Watch 90% of the video to unlock the quiz');
    expect(el().querySelector('.watch .pct')?.textContent).toBe('30%');
    expect(el().querySelector('ck-quiz-panel')?.textContent).toContain('5 questions · pass with 80% · 3 attempts per round');
    expect(el().querySelector('ck-quiz-panel')?.textContent).toContain('Finish the video to unlock the quiz');
    expect(el().querySelector('.crumbs')?.textContent).toContain('Lesson 2');
    expect(el().querySelector('.next-locked')?.textContent).toContain('Next: Images (finish this lesson first)');
    const outline = [...el().querySelectorAll('.outline li')];
    expect(outline[0].querySelector('a')?.getAttribute('href')).toBe('/lessons/l-1');
    expect(outline[2].querySelector('a')).toBeNull(); // locked lessons are not links
  });

  it('reports playback to the server and shows what the server answers', async () => {
    const { http, settle, el } = await openLesson();
    const video = el().querySelector('video')!;
    Object.defineProperty(video, 'currentTime', { value: 40, configurable: true });
    video.dispatchEvent(new Event('pause'));
    const req = http.expectOne(LESSON_URLS.heartbeat('l-2'));
    expect(req.request.body).toEqual({ position: 40 });
    req.flush({ data: { ...PROGRESS, coveredSegments: 9, coverage: 0.9, watched: true, lessonState: 'VIDEO_WATCHED' } });
    http.expectOne(`${COURSES_URL}/html-basics`).flush({ data: COURSE });
    await settle();
    expect(el().querySelector('.watch')?.textContent).toContain('Video watched');
    // The server unlocked the quiz: the panel asks for its state again.
    http.expectOne(QUIZ_URLS.state('l-2')).flush({ data: { ...QUIZ_STATE, lessonState: 'VIDEO_WATCHED', canStart: true, blockedReason: null } });
    await settle();
    expect(el().querySelector('ck-quiz-panel')?.textContent).toContain('Start attempt 1 of 3');
  });

  it('tells the student when progress is not being saved', async () => {
    const { http, settle, el } = await openLesson();
    const video = el().querySelector('video')!;
    for (let i = 0; i < 2; i++) {
      video.dispatchEvent(new Event('seeked'));
      http.expectOne(LESSON_URLS.heartbeat('l-2')).error(new ProgressEvent('error'));
    }
    await settle();
    expect(el().textContent).toContain('Your watching progress is not being saved right now.');
  });

  it('explains a locked lesson', async () => {
    const { http, settle, el } = await open('/lessons/l-3');
    http
      .expectOne(LESSON_URLS.lesson('l-3'))
      .flush({ error: { code: 'LESSON_LOCKED', message: 'This lesson is locked.', details: [{ field: 'lesson', issue: 'complete "Links" first' }], requestId: 'r' } }, { status: 403, statusText: 'Forbidden' });
    await settle();
    expect(el().textContent).toContain('This lesson is still locked.');
    expect(el().textContent).toContain('Complete “Links” first.');
  });

  it('says when a lesson does not exist', async () => {
    const { http, settle, el } = await open('/lessons/nope');
    http.expectOne(LESSON_URLS.lesson('nope')).flush({ error: { code: 'NOT_FOUND', message: 'Lesson not found.', details: [], requestId: 'r' } }, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(el().textContent).toContain('This lesson does not exist or is not available yet.');
  });
});

describe('HeartbeatReporter', () => {
  it('beats on events and every 10 s while playing, and stops on pause', () => {
    vi.useFakeTimers();
    try {
      let pos = 0;
      const sent: number[] = [];
      const r = new HeartbeatReporter(() => pos, (p) => sent.push(p));
      r.handle({ type: 'play', position: 0 });
      pos = 10;
      vi.advanceTimersByTime(HEARTBEAT_MS);
      pos = 20;
      vi.advanceTimersByTime(HEARTBEAT_MS);
      r.handle({ type: 'pause', position: 21 });
      vi.advanceTimersByTime(HEARTBEAT_MS * 3);
      expect(sent).toEqual([0, 10, 20, 21]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('youtubeIdFrom', () => {
  it('reads the id only from the server-built embed URL', () => {
    expect(youtubeIdFrom('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&enablejsapi=1')).toBe('dQw4w9WgXcQ');
    expect(youtubeIdFrom('https://example.org/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});
