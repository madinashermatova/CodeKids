import {
  ACHIEVEMENTS,
  LearningFacts,
  MISSIONS,
  XP,
  levelFor,
  longestStreak,
  missionSourceId,
  missionsFor,
  newAchievements,
  tashkentDay,
} from './xp-rules';

const LEVELS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200].map((xpRequired, i) => ({ level: i + 1, xpRequired }));
const NONE: LearningFacts = { videosWatched: 0, lessonsCompleted: 0, coursesCompleted: 0, perfectScore: false, firstTryPass: false, comebackPass: false, activeDays: [], gamesCompleted: 0, gameLevels: 12 };

describe('gamification rules — XP and levels (P6-2, P6-3)', () => {
  it('uses the approved amounts', () => {
    expect(XP).toEqual({ QUIZ_FIRST_TRY: 20, MODULE: 100, COURSE: 300, MISSION: 10, GAME: 15 });
  });

  it('places XP in the right level, including exactly on a threshold', () => {
    expect(levelFor(0, LEVELS)).toEqual({ level: 1, totalXp: 0, levelStartXp: 0, nextLevelXp: 100, progress: 0 });
    expect(levelFor(99, LEVELS).level).toBe(1);
    expect(levelFor(100, LEVELS)).toMatchObject({ level: 2, levelStartXp: 100, nextLevelXp: 250, progress: 0 });
    expect(levelFor(175, LEVELS)).toMatchObject({ level: 2, progress: 0.5 });
    expect(levelFor(3199, LEVELS).level).toBe(9);
  });

  it('stops at the top level with full progress', () => {
    expect(levelFor(3200, LEVELS)).toEqual({ level: 10, totalXp: 3200, levelStartXp: 3200, nextLevelXp: null, progress: 1 });
    expect(levelFor(99999, LEVELS)).toMatchObject({ level: 10, nextLevelXp: null, progress: 1 });
  });

  it('does not depend on the order of the threshold rows', () => {
    expect(levelFor(500, [...LEVELS].reverse())).toEqual(levelFor(500, LEVELS));
  });
});

describe('gamification rules — days and streaks (P6-5)', () => {
  it('counts days in Asia/Tashkent (UTC+5)', () => {
    expect(tashkentDay(new Date('2026-12-16T18:59:59Z'))).toBe('2026-12-16');
    expect(tashkentDay(new Date('2026-12-16T19:00:00Z'))).toBe('2026-12-17'); // midnight in Tashkent
    expect(tashkentDay(new Date('2026-12-31T20:30:00Z'))).toBe('2027-01-01');
  });

  it('finds the longest run of consecutive days, ignoring order and repeats', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(['2026-12-16'])).toBe(1);
    expect(longestStreak(['2026-12-18', '2026-12-16', '2026-12-17', '2026-12-17'])).toBe(3);
    expect(longestStreak(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'])).toBe(3);
    expect(longestStreak(['2026-12-31', '2027-01-01'])).toBe(2);
    expect(longestStreak(['2026-12-16', '2026-12-18'])).toBe(1);
  });
});

describe('gamification rules — achievements (P6-4)', () => {
  it('has ten unique codes with 25–100 XP each (8 learning + 2 coding games)', () => {
    expect(ACHIEVEMENTS).toHaveLength(10);
    expect(new Set(ACHIEVEMENTS.map((a) => a.code)).size).toBe(10);
    for (const a of ACHIEVEMENTS) {
      expect(a.code).toMatch(/^[A-Z][A-Z0-9_]{1,39}$/);
      expect(a.xp).toBeGreaterThanOrEqual(25);
      expect(a.xp).toBeLessThanOrEqual(100);
    }
  });

  it('nothing is earned without activity', () => {
    expect(newAchievements(NONE, new Set())).toEqual([]);
  });

  it('awards each achievement for its own fact', () => {
    const codes = (f: Partial<LearningFacts>) => newAchievements({ ...NONE, ...f }, new Set()).map((a) => a.code);
    expect(codes({ videosWatched: 1 })).toEqual(['FIRST_LESSON']);
    expect(codes({ videosWatched: 1, lessonsCompleted: 1, firstTryPass: true, perfectScore: true })).toEqual(['FIRST_LESSON', 'FIRST_QUIZ', 'FIRST_TRY', 'PERFECT_SCORE']);
    expect(codes({ lessonsCompleted: 4 })).toEqual(['FIRST_QUIZ']);
    expect(codes({ lessonsCompleted: 5 })).toEqual(['FIRST_QUIZ', 'FIVE_LESSONS']);
    expect(codes({ comebackPass: true })).toEqual(['COMEBACK']);
    expect(codes({ activeDays: ['2026-12-14', '2026-12-15'] })).toEqual([]);
    expect(codes({ activeDays: ['2026-12-14', '2026-12-15', '2026-12-16'] })).toEqual(['STREAK_3']);
    expect(codes({ coursesCompleted: 1 })).toEqual(['COURSE_COMPLETE']);
    expect(codes({ gamesCompleted: 1 })).toEqual(['FIRST_PROGRAM']);
    expect(codes({ gamesCompleted: 11 })).toEqual(['FIRST_PROGRAM']);
    expect(codes({ gamesCompleted: 12 })).toEqual(['FIRST_PROGRAM', 'MAZE_MASTER']);
  });

  it('never returns an achievement the student already has', () => {
    const f = { ...NONE, videosWatched: 3, lessonsCompleted: 6 };
    expect(newAchievements(f, new Set(['FIRST_LESSON', 'FIRST_QUIZ'])).map((a) => a.code)).toEqual(['FIVE_LESSONS']);
    expect(newAchievements(f, new Set(['FIRST_LESSON', 'FIRST_QUIZ', 'FIVE_LESSONS']))).toEqual([]);
  });
});

describe('gamification rules — daily missions (P6-5)', () => {
  it('three missions, +10 XP each, one per learning event', () => {
    expect(MISSIONS.map((m) => [m.code, m.xp])).toEqual([['WATCH_VIDEO', 10], ['TAKE_QUIZ', 10], ['COMPLETE_LESSON', 10]]);
    expect(missionsFor('VIDEO_WATCHED').map((m) => m.code)).toEqual(['WATCH_VIDEO']);
    expect(missionsFor('QUIZ_SUBMITTED').map((m) => m.code)).toEqual(['TAKE_QUIZ']);
    expect(missionsFor('LESSON_COMPLETED').map((m) => m.code)).toEqual(['COMPLETE_LESSON']);
  });

  it('a mission pays once per day: the ledger key includes the day', () => {
    expect(missionSourceId('2026-12-16', 'TAKE_QUIZ')).toBe('2026-12-16:TAKE_QUIZ');
    expect(missionSourceId('2026-12-17', 'TAKE_QUIZ')).not.toBe(missionSourceId('2026-12-16', 'TAKE_QUIZ'));
  });
});
