import { STUDENT_LIMITS } from './student-limit';

describe('student limits', () => {
  it('leave room for honest use', () => {
    // The player sends a heartbeat every 10 s (6 a minute) plus one per event.
    expect(STUDENT_LIMITS.heartbeat.limit).toBeGreaterThanOrEqual(20);
    for (const { ttl, limit } of Object.values(STUDENT_LIMITS)) {
      expect(ttl).toBe(60_000);
      expect(limit).toBeGreaterThanOrEqual(5);
      expect(limit).toBeLessThanOrEqual(60);
    }
  });
});
