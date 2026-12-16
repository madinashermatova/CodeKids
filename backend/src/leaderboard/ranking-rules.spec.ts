import {
  BoardContext,
  DEFAULT_SETTINGS as S,
  StudentFacts,
  attemptFactor,
  learningScore,
  periodWindow,
  rankStudents,
  scoreParts,
  settingsProblems,
} from './ranking-rules';

const WEEK: BoardContext = { kind: 'WEEK', lessonTarget: 5, consistencyDays: 7, achievementCount: 8 };
const at = (h: number) => new Date(Date.UTC(2026, 11, 16, h));
const student = (key: string, over: Partial<StudentFacts> = {}): StudentFacts => ({
  key,
  displayName: key,
  passed: [],
  activeDays: 0,
  badges: 0,
  reachedAt: at(10),
  ...over,
});

// The worked examples presented to and approved by the PO (P7-1).
const AZIZA = student('aziza', {
  displayName: 'Aziza K.',
  passed: [
    { scorePercent: 100, attemptSet: 1, attemptNumber: 1 },
    { scorePercent: 100, attemptSet: 1, attemptNumber: 1 },
    { scorePercent: 80, attemptSet: 1, attemptNumber: 2 },
  ],
  activeDays: 4,
  badges: 1,
});
const BEK = student('bek', {
  displayName: 'Bek T.',
  passed: Array.from({ length: 8 }, () => ({ scorePercent: 80, attemptSet: 1, attemptNumber: 3 })),
  activeDays: 2,
});

describe('ranking rules — the approved examples (P7-1)', () => {
  it('Aziza: 3 careful lessons, 4 active days, 1 badge → 684', () => {
    const p = scoreParts(AZIZA, WEEK, S);
    expect(p.quality).toBeCloseTo(0.893, 3);
    expect(p).toMatchObject({ progress: 0.6, achievements: 1 / 3 });
    expect(p.consistency).toBeCloseTo(4 / 7, 6);
    expect(learningScore(p, 'WEEK', S)).toBe(684);
  });

  it('Bek: 8 rushed lessons on the 3rd attempt, 2 active days → 581, below Aziza', () => {
    const p = scoreParts(BEK, WEEK, S);
    expect(p.quality).toBeCloseTo(0.56, 6);
    expect(p.progress).toBe(1); // capped at the weekly target
    expect(learningScore(p, 'WEEK', S)).toBe(581);
    expect(rankStudents([BEK, AZIZA], WEEK, S).map((r) => [r.key, r.rank, r.score])).toEqual([
      ['aziza', 1, 684],
      ['bek', 2, 581],
    ]);
  });
});

describe('ranking rules — parts and normalisation', () => {
  it('attempt factors: 1st 1.0, 2nd 0.85, 3rd and later 0.7, any attempt after a rewatch 0.6', () => {
    expect(attemptFactor({ attemptSet: 1, attemptNumber: 1 }, S)).toBe(1);
    expect(attemptFactor({ attemptSet: 1, attemptNumber: 2 }, S)).toBe(0.85);
    expect(attemptFactor({ attemptSet: 1, attemptNumber: 3 }, S)).toBe(0.7);
    expect(attemptFactor({ attemptSet: 1, attemptNumber: 7 }, S)).toBe(0.7);
    expect(attemptFactor({ attemptSet: 2, attemptNumber: 1 }, S)).toBe(0.6);
  });

  it('every part stays within 0–1 and the score within 0–1000', () => {
    const max = student('max', { passed: Array.from({ length: 50 }, () => ({ scorePercent: 100, attemptSet: 1, attemptNumber: 1 })), activeDays: 99, badges: 99 });
    const p = scoreParts(max, WEEK, S);
    expect(p).toEqual({ quality: 1, progress: 1, consistency: 1, achievements: 1 });
    expect(learningScore(p, 'WEEK', S)).toBe(1000);
    expect(learningScore(scoreParts(student('none'), WEEK, S), 'WEEK', S)).toBe(0);
  });

  it('more lessons beyond the target add nothing; speed is not a part at all', () => {
    const five = student('a', { passed: Array.from({ length: 5 }, () => ({ scorePercent: 100, attemptSet: 1, attemptNumber: 1 })) });
    const ten = student('b', { passed: Array.from({ length: 10 }, () => ({ scorePercent: 100, attemptSet: 1, attemptNumber: 1 })) });
    expect(learningScore(scoreParts(five, WEEK, S), 'WEEK', S)).toBe(learningScore(scoreParts(ten, WEEK, S), 'WEEK', S));
  });

  it('all-time achievements are badges / 8; week and month count at most 3 badges', () => {
    const ALL: BoardContext = { kind: 'ALL_TIME', lessonTarget: 20, consistencyDays: 28, achievementCount: 8 };
    expect(scoreParts(student('x', { badges: 4 }), ALL, S).achievements).toBe(0.5);
    expect(scoreParts(student('x', { badges: 5 }), WEEK, S).achievements).toBe(1);
  });

  it('course boards drop achievements and use the course weights (45/35/20)', () => {
    const COURSE: BoardContext = { kind: 'COURSE', lessonTarget: 4, consistencyDays: 28, achievementCount: 8 };
    const f = student('c', { passed: [{ scorePercent: 100, attemptSet: 1, attemptNumber: 1 }, { scorePercent: 100, attemptSet: 1, attemptNumber: 1 }], activeDays: 7, badges: 8 });
    const p = scoreParts(f, COURSE, S);
    expect(p).toEqual({ quality: 1, progress: 0.5, consistency: 0.25, achievements: null });
    expect(learningScore(p, 'COURSE', S)).toBe(675); // 450 + 175 + 50
  });

  it('uses the configured weights', () => {
    const quality = { ...S, weightQuality: 100, weightProgress: 0, weightConsistency: 0, weightAchievements: 0 };
    expect(learningScore(scoreParts(BEK, WEEK, quality), 'WEEK', quality)).toBe(560);
  });
});

describe('ranking rules — ties (P7-3)', () => {
  const perfect = { scorePercent: 100, attemptSet: 1, attemptNumber: 1 };
  it('equal scores: higher quality first, then more lessons, then earlier, then name', () => {
    // Same score 400 = quality 1.0 × 40 %, but different lesson counts would change P — so build
    // equal scores explicitly with weights that only see quality and progress.
    const s = { ...S, weightQuality: 50, weightProgress: 50, weightConsistency: 0, weightAchievements: 0 };
    const a = student('a', { displayName: 'Zed', passed: [perfect] }); // Q 1.0, P 0.2 → 600
    const b = student('b', { displayName: 'Ann', passed: [{ scorePercent: 80, attemptSet: 1, attemptNumber: 1 }, { scorePercent: 80, attemptSet: 1, attemptNumber: 1 }, { scorePercent: 80, attemptSet: 1, attemptNumber: 1 }] }); // Q 0.8, P 0.6 → 700
    const c = student('c', { displayName: 'Cat', passed: [{ scorePercent: 80, attemptSet: 1, attemptNumber: 1 }, { scorePercent: 80, attemptSet: 1, attemptNumber: 1 }, { scorePercent: 80, attemptSet: 1, attemptNumber: 1 }], reachedAt: at(8) }); // 700, earlier
    const d = student('d', { displayName: 'Bob', passed: [perfect, perfect], reachedAt: at(12) }); // Q 1.0, P 0.4 → 700, higher quality
    expect(rankStudents([a, b, c, d], WEEK, s).map((r) => [r.key, r.score])).toEqual([
      ['d', 700],
      ['c', 700],
      ['b', 700],
      ['a', 600],
    ]);
  });

  it('identical students are ordered by display name, so the order never changes', () => {
    const x = student('k1', { displayName: 'Bekzod', passed: [perfect] });
    const y = student('k2', { displayName: 'Aziza', passed: [perfect] });
    expect(rankStudents([x, y], WEEK, S).map((r) => r.key)).toEqual(['k2', 'k1']);
    expect(rankStudents([y, x], WEEK, S).map((r) => r.key)).toEqual(['k2', 'k1']);
  });
});

describe('ranking rules — periods in Asia/Tashkent (P7-2)', () => {
  it('a week starts on Monday 00:00 Tashkent and counts only the days so far', () => {
    // Wednesday 2026-12-16, 10:00 Tashkent.
    const w = periodWindow('WEEK', new Date('2026-12-16T05:00:00Z'));
    expect(w.from?.toISOString()).toBe('2026-12-13T19:00:00.000Z'); // Mon 14 Dec 00:00 Tashkent
    expect(w.consistencyDays).toBe(3);
    // Sunday 23:30 Tashkent is still the same week; Monday 00:10 starts a new one.
    expect(periodWindow('WEEK', new Date('2026-12-20T18:30:00Z')).consistencyDays).toBe(7);
    const monday = periodWindow('WEEK', new Date('2026-12-20T19:10:00Z'));
    expect(monday.from?.toISOString()).toBe('2026-12-20T19:00:00.000Z');
    expect(monday.consistencyDays).toBe(1);
  });

  it('a month starts on the 1st 00:00 Tashkent; all time looks at the last 28 days', () => {
    const m = periodWindow('MONTH', new Date('2026-12-16T05:00:00Z'));
    expect(m.from?.toISOString()).toBe('2026-11-30T19:00:00.000Z');
    expect(m.consistencyDays).toBe(16);
    const all = periodWindow('ALL_TIME', new Date('2026-12-16T05:00:00Z'));
    expect(all.from).toBeNull();
    expect(all.consistencyDays).toBe(28);
    expect(all.consistencyFrom.toISOString()).toBe('2026-11-18T19:00:00.000Z');
  });
});

describe('ranking rules — settings validation (7.4)', () => {
  it('accepts the defaults and reports every cross-field problem at once', () => {
    expect(settingsProblems(S)).toEqual([]);
    expect(settingsProblems({ ...S, weightQuality: 41, courseWeightConsistency: 10, factorAfterRewatch: 80 }).map((p) => p.field)).toEqual(['weights', 'courseWeights', 'factors']);
    expect(settingsProblems({ ...S, weightQuality: 41 })[0].issue).toContain('now 101 %');
  });
});
