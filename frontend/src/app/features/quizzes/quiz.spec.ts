import { provideTestTransloco } from '../../core/i18n/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
import '../../layout/student-layout/student-layout';
import '../lessons/lesson-page';
import { COURSES_URL } from '../courses/learning-api';
import { LESSON_URLS, LessonView, VideoProgress } from '../lessons/lesson-api';
import { AttemptResult, OpenAttempt, QUIZ_URLS, QuizState } from './quiz-api';

// Backend response shapes (docs/API.md "Student — quiz attempts"), served by
// HttpTestingController — not UI sample data. The UI never grades: every score comes from here.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const LESSON: LessonView = {
  id: 'l-1',
  title: 'Paragraphs',
  description: '',
  objectives: [],
  estimatedMinutes: 10,
  state: 'VIDEO_WATCHED',
  course: { id: 'c-1', slug: 'html', title: 'HTML' },
  module: { id: 'm-1', title: 'Tags' },
  video: { provider: 'MP4_URL', playback: { kind: 'file', src: 'https://cdn.example.org/p.mp4' }, durationSeconds: 95, segmentSeconds: 10, requiredCoverage: 0.9 },
  quiz: { questionCount: 2, passingScore: 80, attemptsPerSet: 3 },
  previous: null,
  next: { id: 'l-2', title: 'Links', state: 'LOCKED' },
};
const PROGRESS: VideoProgress = { cycle: 1, segmentCount: 10, coveredSegments: 10, requiredSegments: 9, coverage: 1, watched: true, resumeAt: 0, lessonState: 'VIDEO_WATCHED' };
const READY: QuizState = {
  lessonState: 'VIDEO_WATCHED', questionCount: 2, passingScore: 80, attemptsPerSet: 3, attemptSet: 1, attemptsUsed: 0, attemptsLeft: 3,
  canStart: true, blockedReason: null, openAttemptId: null, lastAttempt: null, passedAttemptId: null,
};
const Q = (id: string, multiple = false) => ({
  id,
  type: multiple ? ('MULTIPLE_CHOICE' as const) : ('SINGLE_CHOICE' as const),
  multiple,
  prompt: `Question ${id}?`,
  codeSnippet: null,
  codeLanguage: null,
  imageUrl: null,
  imageAlt: null,
  points: 1,
  options: [
    { id: `${id}a`, text: `${id} A` },
    { id: `${id}b`, text: `${id} B` },
  ],
});
const OPEN: OpenAttempt = {
  id: 'at-1', lessonId: 'l-1', status: 'OPEN', attemptSet: 1, attemptNumber: 1, attemptsPerSet: 3, passingScore: 80, startedAt: '2026-12-16T10:00:00Z',
  questions: [Q('q1'), Q('q2', true)],
};
const result = (over: Partial<AttemptResult>): AttemptResult => ({
  id: 'at-1', lessonId: 'l-1', status: 'SUBMITTED', attemptSet: 1, attemptNumber: 1, attemptsPerSet: 3, passingScore: 80,
  startedAt: '2026-12-16T10:00:00Z', submittedAt: '2026-12-16T10:02:00Z', pointsEarned: 1, pointsTotal: 2, scorePercent: 50, passed: false,
  lessonState: 'VIDEO_WATCHED', attemptsLeft: 2, rewards: null,
  questions: [
    { ...Q('q1'), selectedOptionIds: ['q1a'], answeredCorrectly: true, pointsAwarded: 1 },
    { ...Q('q2', true), selectedOptionIds: ['q2b'], answeredCorrectly: false, pointsAwarded: 0 },
  ],
  ...over,
});

describe('Lesson quiz (real API)', () => {
  async function openLesson(state: QuizState = READY) {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting(), ...provideTestTransloco()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/lessons/l-1');
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    http.expectOne(LESSON_URLS.lesson('l-1')).flush({ data: LESSON });
    await settle();
    http.expectOne(LESSON_URLS.progress('l-1')).flush({ data: PROGRESS });
    http.expectOne(`${COURSES_URL}/html`).flush({ data: null });
    await settle();
    http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: state });
    await settle();
    const panel = () => harness.fixture.nativeElement.querySelector('ck-quiz-panel') as HTMLElement;
    const button = (label: string) => [...panel().querySelectorAll('button')].find((b) => b.textContent?.includes(label)) as HTMLButtonElement | undefined;
    return { http, settle, panel, button };
  }

  /** Start → answer both questions → submit; returns the submit request. */
  async function takeAttempt(t: Awaited<ReturnType<typeof openLesson>>) {
    t.button('Start attempt 1 of 3')!.click();
    t.http.expectOne({ method: 'POST', url: QUIZ_URLS.start('l-1') }).flush({ data: OPEN });
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: { ...READY, attemptsUsed: 1, attemptsLeft: 2, canStart: false, openAttemptId: 'at-1' } });
    await t.settle();
    const pick = (id: string) => {
      const input = t.panel().querySelector<HTMLInputElement>(`input[value="${id}"]`)!;
      input.click();
    };
    expect(t.panel().textContent).toContain('Question 1 of 2');
    expect(t.panel().textContent).toContain('Attempt 1 of 3');
    expect(t.panel().querySelector('input[value="q1a"]')?.getAttribute('type')).toBe('radio');
    pick('q1a');
    await t.settle();
    t.button('Next')!.click();
    await t.settle();
    expect(t.panel().querySelector('input[value="q2a"]')?.getAttribute('type')).toBe('checkbox');
    expect(t.button('Submit answers')!.disabled).toBe(true);
    pick('q2a');
    pick('q2b');
    await t.settle();
    t.button('Submit answers')!.click();
    return t.http.expectOne({ method: 'POST', url: QUIZ_URLS.submit('at-1') });
  }

  it('starts, sends every answer at once and shows a failed result without the answer key', async () => {
    const t = await openLesson();
    expect(t.panel().textContent).toContain('Round 1 · attempts');
    const req = await takeAttempt(t);
    expect(req.request.body).toEqual({ answers: [{ questionId: 'q1', optionIds: ['q1a'] }, { questionId: 'q2', optionIds: ['q2a', 'q2b'] }] });
    req.flush({ data: result({}) });
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: { ...READY, attemptsUsed: 1, attemptsLeft: 2 } });
    await t.settle();
    const text = t.panel().textContent ?? '';
    expect(text).toContain('50%');
    expect(text).toContain('1 of 2 correct');
    expect(text).toContain('2 attempts left.');
    expect(text).toContain('Not quite');
    expect(text).not.toContain('Right answer:');
    expect(t.button('Try again')).toBeDefined();
  });

  it('a pass shows the right answers and explanations, then reloads the lesson so the next one opens', async () => {
    const t = await openLesson();
    const req = await takeAttempt(t);
    const passed = result({
      passed: true, scorePercent: 100, pointsEarned: 2, lessonState: 'COMPLETED', attemptsLeft: 0,
      rewards: {
        xpAwarded: 105,
        items: [{ source: 'LESSON', amount: 50 }, { source: 'MISSION', amount: 10 }, { source: 'ACHIEVEMENT', amount: 25 }, { source: 'MISSION', amount: 20 }],
        levelBefore: 1,
        level: { level: 2, totalXp: 130, levelStartXp: 100, nextLevelXp: 250, progress: 0.2 },
        achievements: [{ code: 'FIRST_QUIZ', title: 'Quiz starter', description: 'Pass your first quiz.', icon: 'circle-check-big', tier: 'BRONZE', xp: 25 }],
        missions: [{ code: 'TAKE_QUIZ', title: 'Take a quiz' }],
      },
      questions: [
        { ...Q('q1'), options: [{ id: 'q1a', text: 'q1 A', correct: true }, { id: 'q1b', text: 'q1 B', correct: false }], selectedOptionIds: ['q1a'], answeredCorrectly: true, pointsAwarded: 1, explanation: 'Because A.' },
        { ...Q('q2', true), options: [{ id: 'q2a', text: 'q2 A', correct: true }, { id: 'q2b', text: 'q2 B', correct: true }], selectedOptionIds: ['q2a', 'q2b'], answeredCorrectly: true, pointsAwarded: 1, explanation: null },
      ],
    });
    req.flush({ data: passed });
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: { ...READY, lessonState: 'COMPLETED', canStart: false, blockedReason: 'QUIZ_PASSED', passedAttemptId: 'at-1' } });
    await t.settle();
    // The page reloads the lesson, the video progress and the outline.
    t.http.expectOne(LESSON_URLS.lesson('l-1')).flush({ data: { ...LESSON, state: 'COMPLETED', next: { id: 'l-2', title: 'Links', state: 'AVAILABLE' } } });
    t.http.expectOne(LESSON_URLS.progress('l-1')).flush({ data: { ...PROGRESS, lessonState: 'COMPLETED' } });
    t.http.expectOne(`${COURSES_URL}/html`).flush({ data: null });
    await t.settle();
    const text = t.panel().textContent ?? '';
    expect(text).toContain('you passed');
    expect(text).toContain('Because A.');
    // Rewards come from the server's response (Phase 6).
    expect(text).toContain('+105 XP');
    expect(text).toContain('Level up! You reached Level 2.');
    expect(text).toContain('Quiz starter');
    expect(text).toContain('Lesson completed');
    expect(t.button('Next lesson')).toBeDefined();
  });

  it('after the last failure of a round it asks for a rewatch instead of another try', async () => {
    const t = await openLesson({ ...READY, attemptsUsed: 2, attemptsLeft: 1 });
    t.button('Start attempt 3 of 3')!.click();
    t.http.expectOne(QUIZ_URLS.start('l-1')).flush({ data: { ...OPEN, attemptNumber: 3 } });
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: { ...READY, attemptsUsed: 3, attemptsLeft: 0, canStart: false, openAttemptId: 'at-1' } });
    await t.settle();
    t.panel().querySelector<HTMLInputElement>('input[value="q1b"]')!.click();
    t.button('Next')!.click();
    await t.settle();
    t.panel().querySelector<HTMLInputElement>('input[value="q2a"]')!.click();
    await t.settle();
    t.button('Submit answers')!.click();
    t.http.expectOne(QUIZ_URLS.submit('at-1')).flush({ data: result({ attemptNumber: 3, pointsEarned: 0, scorePercent: 0, lessonState: 'QUIZ_LOCKED', attemptsLeft: 0 }) });
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: { ...READY, lessonState: 'QUIZ_LOCKED', attemptSet: 2, attemptsLeft: 3, canStart: false, blockedReason: 'QUIZ_LOCKED' } });
    await t.settle();
    t.http.expectOne(LESSON_URLS.lesson('l-1')).flush({ data: { ...LESSON, state: 'QUIZ_LOCKED' } });
    t.http.expectOne(LESSON_URLS.progress('l-1')).flush({ data: { ...PROGRESS, cycle: 2, coveredSegments: 0, coverage: 0, watched: false, lessonState: 'QUIZ_LOCKED' } });
    t.http.expectOne(`${COURSES_URL}/html`).flush({ data: null });
    await t.settle();
    expect(t.panel().textContent).toContain("Let's watch the lesson again");
    expect(t.button('Try again')).toBeUndefined();
    expect(t.button('Rewatch video')).toBeDefined();
    // The progress shown is the new watch cycle, from 0 %.
    expect(t.panel().closest('ck-lesson-page')?.querySelector('.watch .pct')?.textContent).toBe('0%');
  });

  it('shows the locked and passed states from the server, and continues an open attempt', async () => {
    let t = await openLesson({ ...READY, lessonState: 'QUIZ_LOCKED', attemptSet: 2, canStart: false, blockedReason: 'QUIZ_LOCKED' });
    expect(t.panel().textContent).toContain('Quiz locked — rewatch the video');
    expect(t.button('Rewatch')).toBeDefined();
    TestBed.resetTestingModule();

    t = await openLesson({ ...READY, attemptsUsed: 1, attemptsLeft: 2, canStart: false, openAttemptId: 'at-1' });
    expect(t.button('Continue attempt 1')).toBeDefined();
    TestBed.resetTestingModule();

    t = await openLesson({ ...READY, lessonState: 'COMPLETED', canStart: false, blockedReason: 'QUIZ_PASSED', passedAttemptId: 'at-1', lastAttempt: { id: 'at-1', attemptSet: 1, attemptNumber: 2, scorePercent: 100, passed: true, submittedAt: '2026-12-16T10:02:00Z' } });
    expect(t.panel().textContent).toContain('Quiz passed · 100%');
    t.button('See answers')!.click();
    t.http.expectOne(QUIZ_URLS.attempt('at-1')).flush({ data: result({ passed: true, scorePercent: 100, pointsEarned: 2, lessonState: 'COMPLETED', attemptsLeft: 0 }) });
    await t.settle();
    expect(t.panel().textContent).toContain('you passed');
  });

  it('shows the server error when starting is refused', async () => {
    const t = await openLesson();
    t.button('Start attempt 1 of 3')!.click();
    t.http.expectOne(QUIZ_URLS.start('l-1')).flush(
      { error: { code: 'QUIZ_LOCKED', message: 'All attempts of this set are used. Watch the video again to unlock new attempts.', details: [], requestId: 'r' } },
      { status: 409, statusText: 'Conflict' },
    );
    await t.settle();
    t.http.expectOne(QUIZ_URLS.state('l-1')).flush({ data: { ...READY, lessonState: 'QUIZ_LOCKED', canStart: false, blockedReason: 'QUIZ_LOCKED' } });
    await t.settle();
    expect(t.panel().querySelector('[role="alert"]')?.textContent).toContain('Watch the video again to unlock new attempts');
    expect(t.panel().textContent).toContain('Quiz locked');
  });
});
