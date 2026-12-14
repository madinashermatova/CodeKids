import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockQuizServer } from '../quizzes/mock/mock-quiz-server';
import { QuizAnswers } from '../quizzes/models/quiz.models';
import { QuizSession } from '../quizzes/quiz-session';
import { LessonPage } from './lesson-page';
import { LessonVideo } from './models/lesson.models';
import { WatchTracker, formatClock } from './watch-tracker';

const VIDEO: LessonVideo = {
  provider: 'external-url',
  providerRef: 'test',
  durationSeconds: 100,
  segmentSeconds: 10,
  requiredCoverage: 0.9,
};

const WRONG: QuizAnswers = { q1: ['b'], q2: ['false'], q3: ['a'], q4: ['a'], q5: ['a'], q6: ['a'] };
const RIGHT: QuizAnswers = { q1: ['a'], q2: ['true'], q3: ['c'], q4: ['c', 'a', 'b'], q5: ['c'], q6: ['b'] };

function playFor(t: WatchTracker, seconds: number): void {
  t.play();
  for (let i = 0; i < seconds; i++) t.tick(1);
}

describe('WatchTracker', () => {
  it('credits only segments that were actually played', () => {
    const t = new WatchTracker(VIDEO);
    playFor(t, 25);
    expect(t.segments().filter(Boolean).length).toBe(3);
    expect(t.coveragePercent()).toBe(30);
  });

  it('never credits seeking ahead', () => {
    const t = new WatchTracker(VIDEO);
    t.seek(95);
    expect(t.coverage()).toBe(0);
    t.pause();
    t.tick(5);
    expect(t.coverage()).toBe(0);
  });

  it('meets the 90% requirement only after enough playback, and stops at the end', () => {
    const t = new WatchTracker(VIDEO);
    playFor(t, 80);
    expect(t.requirementMet()).toBe(false);
    playFor(t, 30);
    expect(t.requirementMet()).toBe(true);
    expect(t.playing()).toBe(false);
    expect(t.ended()).toBe(true);
  });

  it('starts a new cycle with no coverage', () => {
    const t = new WatchTracker(VIDEO);
    t.demoMarkAllWatched();
    t.startNewCycle();
    expect(t.cycle()).toBe(2);
    expect(t.coverage()).toBe(0);
    expect(t.position()).toBe(0);
  });

  it('formats clock time', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(725)).toBe('12:05');
  });
});

describe('MockQuizServer (mirrors backend rules)', () => {
  it('refuses attempts until the video is watched', () => {
    const s = new MockQuizServer();
    expect(() => s.submit(RIGHT)).toThrowError('VIDEO_NOT_WATCHED');
  });

  it('passes at 80% and awards XP only once', () => {
    const s = new MockQuizServer();
    s.confirmVideoWatched(1);
    const r = s.submit(RIGHT);
    expect(r.passed).toBe(true);
    expect(r.scorePercent).toBe(100);
    expect(r.xpAwarded).toBe(50);
    expect(r.feedback.every((f) => f.correctOptionIds !== null)).toBe(true);
    expect(() => s.submit(RIGHT)).toThrowError('ALREADY_PASSED');
  });

  it('hides answers and explanations on a failed attempt but gives hints', () => {
    const s = new MockQuizServer();
    s.confirmVideoWatched(1);
    const r = s.submit(WRONG);
    expect(r.passed).toBe(false);
    expect(r.feedback.every((f) => f.correctOptionIds === null && f.explanation === null)).toBe(true);
    expect(r.feedback.filter((f) => !f.correct).every((f) => !!f.hint)).toBe(true);
  });

  it('locks after 3 failed attempts and only a NEW watch cycle unlocks a new set', () => {
    const s = new MockQuizServer();
    s.confirmVideoWatched(1);
    s.submit(WRONG);
    s.submit(WRONG);
    const third = s.submit(WRONG);
    expect(third.status.lockedForRewatch).toBe(true);
    expect(() => s.submit(RIGHT)).toThrowError('VIDEO_NOT_WATCHED');

    // Coverage from the first watch does not count again.
    expect(s.confirmVideoWatched(1).lockedForRewatch).toBe(true);

    const unlocked = s.confirmVideoWatched(2);
    expect(unlocked.lockedForRewatch).toBe(false);
    expect(unlocked.attemptSet).toBe(2);
    expect(unlocked.attemptsUsedInSet).toBe(0);
    expect(s.submit(RIGHT).passed).toBe(true);
  });
});

describe('QuizSession', () => {
  it('cannot start before the video is watched, and submits only when all answered', () => {
    const server = new MockQuizServer();
    const q = new QuizSession(server);
    q.start();
    expect(q.view()).toBe('overview');

    server.confirmVideoWatched(1);
    q.refreshStatus();
    q.start();
    expect(q.view()).toBe('taking');

    const first = q.questions()[0];
    q.select(first, 'a');
    q.submit();
    expect(q.view()).toBe('taking');

    for (const question of q.questions()) {
      for (const id of RIGHT[question.id]) q.select(question, id);
    }
    q.select(first, 'a'); // single-choice: re-selecting keeps one answer
    q.submit();
    expect(q.view()).toBe('result');
    expect(q.result()?.passed).toBe(true);
  });

  it('toggles options on multi-select questions', () => {
    const server = new MockQuizServer();
    server.confirmVideoWatched(1);
    const q = new QuizSession(server);
    q.start();
    const multi = q.questions().find((x) => x.multiSelect)!;
    q.select(multi, 'a');
    q.select(multi, 'b');
    q.select(multi, 'a');
    expect(q.answers()[multi.id]).toEqual(['b']);
  });
});

describe('LessonPage', () => {
  it('renders the lesson with the quiz locked until the video is watched', async () => {
    TestBed.configureTestingModule({ imports: [LessonPage], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(LessonPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1, h2')?.textContent).toContain('Repeat with for loops');
    expect(el.textContent).toContain('Finish the video to unlock the quiz');

    const skip = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Skip video'))!;
    skip.click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Start attempt 1 of 3');
  });
});
