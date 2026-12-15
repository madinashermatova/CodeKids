import { CycleState, applyHeartbeat, emptyBitmap, hasSegment, requiredSegments, segmentCountOf } from './watch-rules';

const DURATION = 95; // 10 segments of 10 s, the last one 5 s long
const SEG = 10;
const t0 = new Date('2026-12-15T10:00:00Z');
const at = (s: number) => new Date(t0.getTime() + s * 1000);
const fresh = (): CycleState => ({ segmentCount: 10, bitmap: emptyBitmap(10), covered: 0, anchor: null, lastPosition: 0 });
/** Plays a list of [secondsSinceStart, position] heartbeats. */
const play = (beats: [number, number][], s = fresh()) => {
  let credited = 0;
  for (const [time, pos] of beats) {
    const r = applyHeartbeat(s, pos, at(time), SEG, DURATION);
    s = r.state;
    credited += r.creditedSeconds;
  }
  return { s, credited };
};

describe('watch rules', () => {
  it('sizes segments and the watched threshold', () => {
    expect(segmentCountOf(95, 10)).toBe(10);
    expect(segmentCountOf(3, 10)).toBe(1);
    expect(requiredSegments(10, 0.9)).toBe(9);
    expect(requiredSegments(7, 0.9)).toBe(7);
    expect(requiredSegments(10, 0.5)).toBe(5);
  });

  it('credits normal playback, segment by segment, including the short last segment', () => {
    const beats: [number, number][] = [[0, 0]];
    for (let t = 10; t <= 90; t += 10) beats.push([t, t]);
    beats.push([95, 95]);
    const { s, credited } = play(beats);
    expect(s.covered).toBe(10);
    expect(credited).toBe(95);
    expect(s.lastPosition).toBe(95);
  });

  it('the first heartbeat only sets the anchor', () => {
    const { s, credited } = play([[0, 40]]);
    expect(s).toMatchObject({ covered: 0, lastPosition: 40, anchor: { position: 40 } });
    expect(credited).toBe(0);
  });

  it('seeking to the end credits nothing', () => {
    const { s } = play([[0, 0], [10, 95]]);
    expect(s.covered).toBe(0);
    expect(s.lastPosition).toBe(95);
  });

  it('allows up to 2× speed plus tolerance, not more', () => {
    expect(play([[0, 0], [10, 23]]).s.covered).toBe(3); // 23 ≤ 10×2+3
    expect(play([[0, 0], [10, 24]]).s.covered).toBe(0);
  });

  it('ignores heartbeats that come too fast, so tolerance cannot be farmed', () => {
    // 1 s apart, 5 s jumps: every beat is ignored and the anchor stays at 0.
    const beats: [number, number][] = [[0, 0]];
    for (let i = 1; i <= 9; i++) beats.push([i, i * 5]);
    const { s } = play(beats);
    expect(s.covered).toBe(0);
    expect(s.anchor?.position).toBe(25); // only the beat 5 s after the anchor counted (and was too far)
    expect(s.lastPosition).toBe(45); // resume point still follows the player
    expect(play([[10, 50]], s).s.covered).toBe(0); // 25 s of video in 5 s
  });

  it('a long gap (pause, closed tab) credits nothing, then playing resumes credit', () => {
    const { s } = play([[0, 0], [10, 10], [300, 20], [310, 30]]);
    expect(s.covered).toBe(2); // 0–10 and 20–30; 10–20 straddled the gap
  });

  it('rewinding credits nothing but does not lose earlier credit; rewatching is not double counted', () => {
    const { s, credited } = play([[0, 0], [10, 10], [20, 20], [25, 0], [35, 10], [45, 20]]);
    expect(s.covered).toBe(2);
    expect(credited).toBe(40);
    expect(hasSegment(s.bitmap, 0) && hasSegment(s.bitmap, 1) && !hasSegment(s.bitmap, 2)).toBe(true);
  });

  it('clamps positions to the video and never credits past the last segment', () => {
    const { s } = play([[0, 88], [10, 500]]);
    expect(s.lastPosition).toBe(95);
    expect(s.covered).toBe(2); // 88 → 95 (clamped) touches segments 8 and 9
  });
});
