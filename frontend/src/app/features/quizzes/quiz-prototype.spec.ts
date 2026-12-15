import { MockQuizServer } from './mock/mock-quiz-server';
import { QuizAnswers } from './models/quiz.models';
import { QuizSession } from './quiz-session';

// ⚠️ Phase 1 quiz prototype (mock server mirroring the planned Phase 5 rules). Moved here from
// the removed lesson prototype spec in task 4.5; replaced by the real quiz engine in Phase 5.
const WRONG: QuizAnswers = { q1: ['b'], q2: ['false'], q3: ['a'], q4: ['a'], q5: ['a'], q6: ['a'] };
const RIGHT: QuizAnswers = { q1: ['a'], q2: ['true'], q3: ['c'], q4: ['c', 'a', 'b'], q5: ['c'], q6: ['b'] };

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

