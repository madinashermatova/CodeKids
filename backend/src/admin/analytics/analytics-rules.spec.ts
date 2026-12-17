import { activitySeries, dayOf, dayStart, isInactive, lastDays, mean1, shorten, wrongPercent } from './analytics-rules';

const at = (iso: string) => new Date(iso);

describe('analytics rules', () => {
  it('uses Tashkent days (UTC+5)', () => {
    expect(dayOf(at('2026-12-16T18:59:59Z'))).toBe('2026-12-16');
    expect(dayOf(at('2026-12-16T19:00:00Z'))).toBe('2026-12-17');
    expect(dayStart('2026-12-17').toISOString()).toBe('2026-12-16T19:00:00.000Z');
  });

  it('lists the last days oldest first, ending today', () => {
    expect(lastDays(at('2026-12-17T10:00:00Z'), 3)).toEqual(['2026-12-15', '2026-12-16', '2026-12-17']);
  });

  it('counts each student once per day and ignores events outside the window', () => {
    const days = ['2026-12-16', '2026-12-17'];
    const series = activitySeries(
      days,
      [{ studentId: 'a', at: at('2026-12-16T10:00:00Z') }, { studentId: 'a', at: at('2026-12-16T11:00:00Z') }],
      [{ studentId: 'a', at: at('2026-12-16T12:00:00Z') }, { studentId: 'b', at: at('2026-12-17T05:00:00Z') }],
      [{ studentId: 'c', at: at('2026-12-16T13:00:00Z') }, { studentId: 'z', at: at('2026-11-01T00:00:00Z') }],
    );
    expect(series).toEqual([
      { day: '2026-12-16', activeStudents: 2, lessonsCompleted: 2, quizAttempts: 1 },
      { day: '2026-12-17', activeStudents: 1, lessonsCompleted: 0, quizAttempts: 1 },
    ]);
  });

  it('rounds rates and means to one decimal', () => {
    expect(wrongPercent(1, 3)).toBe(33.3);
    expect(wrongPercent(0, 0)).toBe(0);
    expect(mean1(66.666)).toBe(66.7);
    expect(mean1(null)).toBeNull();
  });

  it('marks 14 idle days (or no activity at all) as inactive', () => {
    const now = at('2026-12-17T00:00:00Z');
    expect(isInactive(null, now)).toBe(true);
    expect(isInactive(at('2026-12-03T00:00:00Z'), now)).toBe(true);
    expect(isInactive(at('2026-12-03T00:00:01Z'), now)).toBe(false);
  });

  it('shortens long prompts', () => {
    expect(shorten('abc', 5)).toBe('abc');
    expect(shorten('abcdefghij', 5)).toBe('abcd…');
  });
});
