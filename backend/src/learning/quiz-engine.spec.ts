import {
  attemptGate,
  attemptOrder,
  attemptsLeft,
  gradeAttempt,
  isExactMatch,
  isPassing,
  scorePercent,
  shuffled,
  submitEffect,
  type AttemptGateInput,
  type GradableQuestion,
} from './quiz-engine';

const single = (id: string, correct = `${id}a`, points = 1): GradableQuestion => ({
  id,
  type: 'SINGLE_CHOICE',
  points,
  optionIds: [`${id}a`, `${id}b`, `${id}c`],
  correctOptionIds: [correct],
});
const multi: GradableQuestion = { id: 'm', type: 'MULTIPLE_CHOICE', points: 2, optionIds: ['ma', 'mb', 'mc', 'md'], correctOptionIds: ['ma', 'mc'] };
const answers = (o: Record<string, string[]>) => new Map(Object.entries(o));

describe('quiz engine — scoring (P5-3)', () => {
  it('passes at exactly the passing score, without rounding', () => {
    expect(isPassing(4, 5, 80)).toBe(true); // 80 %
    expect(isPassing(3, 5, 80)).toBe(false); // 60 %
    // 79.99… % must fail even though it would round to 80.
    expect(isPassing(7999, 10000, 80)).toBe(false);
    expect(isPassing(8, 10, 80)).toBe(true);
    expect(isPassing(2, 3, 67)).toBe(false); // 66.7 %
    expect(isPassing(0, 0, 80)).toBe(false);
  });

  it('shows a floored percentage', () => {
    expect(scorePercent(2, 3)).toBe(66);
    expect(scorePercent(5, 5)).toBe(100);
    expect(scorePercent(0, 4)).toBe(0);
  });

  it('multiple-choice is all-or-nothing on the exact set', () => {
    expect(isExactMatch(['ma', 'mc'], ['ma', 'mc'])).toBe(true);
    expect(isExactMatch(['mc', 'ma'], ['ma', 'mc'])).toBe(true);
    expect(isExactMatch(['ma'], ['ma', 'mc'])).toBe(false);
    expect(isExactMatch(['ma', 'mc', 'mb'], ['ma', 'mc'])).toBe(false);
  });

  it('grades a full submission with weighted points', () => {
    const out = gradeAttempt([single('q1'), single('q2'), multi], answers({ q1: ['q1a'], q2: ['q2b'], m: ['mc', 'ma'] }), 80);
    expect(out).toEqual({
      ok: true,
      result: {
        answers: [
          { questionId: 'q1', selectedOptionIds: ['q1a'], isCorrect: true, pointsAwarded: 1 },
          { questionId: 'q2', selectedOptionIds: ['q2b'], isCorrect: false, pointsAwarded: 0 },
          { questionId: 'm', selectedOptionIds: ['mc', 'ma'], isCorrect: true, pointsAwarded: 2 },
        ],
        pointsEarned: 3,
        pointsTotal: 4,
        scorePercent: 75,
        passed: false,
      },
    });
  });

  it('a perfect submission passes; duplicate option ids are collapsed, not double-counted', () => {
    const out = gradeAttempt([single('q1'), multi], answers({ q1: ['q1a', 'q1a'], m: ['ma', 'mc', 'ma'] }), 80);
    expect(out.ok && out.result).toMatchObject({ pointsEarned: 3, pointsTotal: 3, passed: true });
    expect(out.ok && out.result.answers[0].selectedOptionIds).toEqual(['q1a']);
  });

  it('refuses incomplete or forged submissions instead of scoring them', () => {
    const qs = [single('q1'), single('q2'), multi];
    expect(gradeAttempt(qs, answers({ q1: ['q1a'], m: ['ma'] }), 80)).toEqual({ ok: false, problems: [{ field: 'answers.q2', issue: 'answer every question' }] });
    expect(gradeAttempt(qs, answers({ q1: ['q1a'], q2: [], m: ['ma'] }), 80)).toEqual({ ok: false, problems: [{ field: 'answers.q2', issue: 'answer every question' }] });
    const forged = gradeAttempt(qs, answers({ q1: ['q2a'], q2: ['q2a', 'q2b'], m: ['ma'], other: ['x'] }), 80);
    expect(forged).toEqual({
      ok: false,
      problems: [
        { field: 'answers.other', issue: 'is not a question of this attempt' },
        { field: 'answers.q1', issue: 'contains an option of another question' },
        { field: 'answers.q2', issue: 'choose exactly one option' },
      ],
    });
  });

  it('selecting every option of a multiple-choice question is wrong, not a free pass', () => {
    const out = gradeAttempt([multi], answers({ m: ['ma', 'mb', 'mc', 'md'] }), 80);
    expect(out.ok && out.result).toMatchObject({ pointsEarned: 0, passed: false });
  });
});

describe('quiz engine — attempts and sets (P5-2, P5-5, P5-6)', () => {
  const gate = (over: Partial<AttemptGateInput>) =>
    attemptGate({ status: 'VIDEO_WATCHED', questionCount: 3, hasOpenAttempt: false, usedInSet: 0, attemptsPerSet: 3, ...over });

  it('starts attempts 1…N of a set after the video is watched', () => {
    expect(gate({})).toEqual({ kind: 'START', attemptNumber: 1 });
    expect(gate({ usedInSet: 2 })).toEqual({ kind: 'START', attemptNumber: 3 });
  });

  it('never starts a 4th attempt in a 3-attempt set (spec §17.3)', () => {
    expect(gate({ usedInSet: 3 })).toEqual({ kind: 'LOCK_NOW' });
    expect(gate({ usedInSet: 2, attemptsPerSet: 2 })).toEqual({ kind: 'LOCK_NOW' });
  });

  it('an open attempt is resumed, never a second one started', () => {
    expect(gate({ hasOpenAttempt: true, usedInSet: 1 })).toEqual({ kind: 'RESUME' });
    expect(gate({ hasOpenAttempt: true, usedInSet: 3 })).toEqual({ kind: 'RESUME' });
  });

  it('blocks without a watched video, while locked, after passing, or with no questions', () => {
    expect(gate({ status: null })).toEqual({ kind: 'BLOCKED', reason: 'VIDEO_NOT_WATCHED' });
    expect(gate({ status: 'VIDEO_IN_PROGRESS' })).toEqual({ kind: 'BLOCKED', reason: 'VIDEO_NOT_WATCHED' });
    expect(gate({ status: 'QUIZ_LOCKED' })).toEqual({ kind: 'BLOCKED', reason: 'QUIZ_LOCKED' });
    expect(gate({ status: 'COMPLETED' })).toEqual({ kind: 'BLOCKED', reason: 'QUIZ_PASSED' });
    expect(gate({ status: 'COMPLETED', hasOpenAttempt: true })).toEqual({ kind: 'BLOCKED', reason: 'QUIZ_PASSED' });
    expect(gate({ questionCount: 0 })).toEqual({ kind: 'BLOCKED', reason: 'QUIZ_EMPTY' });
  });

  it('a pass completes the lesson; the last failure of a set locks; other failures do nothing', () => {
    expect(submitEffect(true, 3, 3)).toBe('COMPLETE_LESSON');
    expect(submitEffect(false, 1, 3)).toBe('NONE');
    expect(submitEffect(false, 2, 3)).toBe('NONE');
    expect(submitEffect(false, 3, 3)).toBe('LOCK_QUIZ');
    expect(submitEffect(false, 1, 1)).toBe('LOCK_QUIZ');
  });

  it('counts attempts left', () => {
    expect(attemptsLeft(0, 3)).toBe(3);
    expect(attemptsLeft(3, 3)).toBe(0);
    expect(attemptsLeft(4, 3)).toBe(0);
  });
});

describe('quiz engine — order (P5-2)', () => {
  const qs = [
    { id: 'q1', type: 'SINGLE_CHOICE' as const, optionIds: ['a', 'b', 'c'] },
    { id: 'q2', type: 'TRUE_FALSE' as const, optionIds: ['t', 'f'] },
    { id: 'q3', type: 'MULTIPLE_CHOICE' as const, optionIds: ['x', 'y', 'z'] },
  ];

  it('keeps the admin order when shuffling is off', () => {
    expect(attemptOrder(qs, false, () => 0)).toEqual({ questionOrder: ['q1', 'q2', 'q3'], optionOrder: { q1: ['a', 'b', 'c'], q2: ['t', 'f'], q3: ['x', 'y', 'z'] } });
  });

  it('shuffles questions and options with the given source, never true/false options', () => {
    const order = attemptOrder(qs, true, () => 0);
    expect(order.questionOrder).toEqual(['q2', 'q3', 'q1']);
    expect(order.optionOrder).toEqual({ q1: ['b', 'c', 'a'], q2: ['t', 'f'], q3: ['y', 'z', 'x'] });
  });

  it('a shuffle is a permutation and leaves the input alone', () => {
    const input = [1, 2, 3, 4, 5];
    let seed = 7;
    const out = shuffled(input, (n) => (seed = (seed * 31 + 11) % 97) % n);
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
});
