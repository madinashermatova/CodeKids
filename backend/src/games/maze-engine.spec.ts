import { Instr, LIMITS, checkProgram, countBlocks, runProgram, starsFor } from './maze-engine';
import { MAZE_LEVELS, levelByCode } from './maze-levels';

const M: Instr = { op: 'move' };
const L: Instr = { op: 'turnLeft' };
const R: Instr = { op: 'turnRight' };
const rep = (times: number, ...body: Instr[]): Instr => ({ op: 'repeat', times, body });
const until = (...body: Instr[]): Instr => ({ op: 'whileNotGoal', body });
const when = (cond: 'wallAhead' | 'pathAhead' | 'pathLeft' | 'pathRight', then: Instr[], otherwise?: Instr[]): Instr => ({ op: 'if', cond, then, ...(otherwise ? { else: otherwise } : {}) });
const level = (code: string) => levelByCode(code)!;

/** A known optimal solution for every level (P8-3). */
const SOLUTIONS: Record<string, Instr[]> = {
  'maze-01': [M, M, M],
  'maze-02': [M, M, R, M, M, L, M],
  'maze-03': [M, R, M, L, M, R, M],
  'maze-04': [M, R, M, L, M, R, M, L, M, R, M, L, M],
  'maze-05': [rep(7, M)],
  'maze-06': [rep(3, M), R, rep(3, M)],
  'maze-07': [M, rep(3, R, M, L, M)],
  'maze-08': [rep(4, M), R, rep(2, M), R, rep(4, M)],
  'maze-09': [until(M)],
  'maze-10': [until(when('wallAhead', [R], [M]))],
  'maze-11': [until(when('pathAhead', [M], [L]))],
  'maze-12': [until(when('pathRight', [R, M], [when('pathAhead', [M], [L])]))],
};

describe('maze levels (P8-3)', () => {
  it('has 12 levels in order: sequence 1–4, loops 5–8, conditions 9–12', () => {
    expect(MAZE_LEVELS.map((l) => l.code)).toEqual(Array.from({ length: 12 }, (_, i) => `maze-${String(i + 1).padStart(2, '0')}`));
    expect(MAZE_LEVELS.map((l) => l.concept)).toEqual([...Array(4).fill('sequence'), ...Array(4).fill('loops'), ...Array(4).fill('conditions')]);
    for (const l of MAZE_LEVELS) {
      expect(l.grid.join('').split('S')).toHaveLength(2); // exactly one start
      expect(l.grid.join('').split('G')).toHaveLength(2); // exactly one goal
      expect(l.code).toMatch(/^[a-z]+(-[a-z0-9]+)*$/);
    }
  });

  it.each(MAZE_LEVELS.map((l) => l.code))('%s is solved by its optimal program with exactly optimalBlocks blocks', (code) => {
    const l = level(code);
    const checked = checkProgram(SOLUTIONS[code], l);
    expect(checked).toMatchObject({ ok: true, blocks: l.optimalBlocks });
    expect(runProgram(SOLUTIONS[code], l).outcome).toBe('goal');
    expect(starsFor(l.optimalBlocks, l)).toBe(3);
  });
});

describe('maze engine — running (P8-2)', () => {
  it('records frames and stops at the goal', () => {
    const r = runProgram([M, M, M, M, M], level('maze-01'));
    expect(r.outcome).toBe('goal'); // stops as soon as Robo arrives; extra moves never run
    expect(r.frames.map((f) => [f.x, f.y, f.action])).toEqual([[0, 0, 'start'], [1, 0, 'move'], [2, 0, 'move'], [3, 0, 'move']]);
    expect(r.steps).toBe(3);
  });

  it('crashes into walls and the edge, and reports a program that stops early', () => {
    expect(runProgram([M, M, M, M], level('maze-02')).outcome).toBe('crash');
    const crash = runProgram([L, M], level('maze-01'));
    expect(crash.outcome).toBe('crash');
    expect(crash.frames.at(-1)).toEqual({ x: 0, y: 0, dir: 'N', action: 'crash' });
    expect(runProgram([M], level('maze-01')).outcome).toBe('stopped');
  });

  it('endless loops hit the step limit instead of hanging', () => {
    const spin = runProgram([until(L)], level('maze-09'));
    expect(spin.outcome).toBe('limit');
    expect(spin.steps).toBe(LIMITS.maxSteps);
    expect(runProgram([until(L, R)], level('maze-10')).outcome).toBe('limit');
  });

  it('turns change direction without moving; conditions read the grid', () => {
    const r = runProgram([R, R, R, R], level('maze-01'));
    expect(r.frames.map((f) => f.dir)).toEqual(['E', 'S', 'W', 'N', 'E']);
    expect(r.outcome).toBe('stopped');
    // On maze-10 the first wall is three steps ahead.
    expect(runProgram([rep(3, M), when('wallAhead', [R], [M]), M], level('maze-10')).frames.at(-1)).toMatchObject({ x: 3, y: 1 });
  });

  it('is deterministic', () => {
    const p = SOLUTIONS['maze-12'];
    expect(runProgram(p, level('maze-12'))).toEqual(runProgram(p, level('maze-12')));
  });
});

describe('maze engine — checking untrusted programs (P8-2)', () => {
  const l12 = level('maze-12');
  const problems = (input: unknown, l = l12) => {
    const c = checkProgram(input, l);
    return c.ok ? [] : c.problems.map((p) => p.text);
  };

  it('accepts well-formed programs and counts blocks, bodies included', () => {
    expect(countBlocks(SOLUTIONS['maze-12'])).toBe(7);
    expect(checkProgram(JSON.parse(JSON.stringify(SOLUTIONS['maze-12'])), l12)).toMatchObject({ ok: true, blocks: 7 });
  });

  it('refuses anything that is not a known block', () => {
    expect(problems('move()')).toEqual(['program: must be a list of blocks']);
    expect(problems([{ op: 'eval', code: 'alert(1)' }])).toEqual(['program[0]: unknown block']);
    expect(problems([{ op: 'move', code: 'x' }])).toEqual(['program[0]: unexpected field code']);
    expect(problems([null, 5])).toEqual(['program[0]: unknown block', 'program[1]: unknown block']);
    expect(problems([])).toEqual(['program: add at least one block']);
    expect(problems([{ op: 'if', cond: 'nearGoal', then: [M] }])).toEqual(['program[0]: unknown condition']);
  });

  it('only allows the blocks of the level', () => {
    expect(problems([rep(3, M)], level('maze-01'))).toEqual(['program[0]: the "repeat" block is not available in this level']);
    expect(problems([until(M)], level('maze-05'))).toEqual(['program[0]: the "while" block is not available in this level']);
  });

  it('enforces repeat counts, empty bodies, nesting depth and program size', () => {
    const l7 = level('maze-07');
    expect(problems([rep(0, M)], l7)).toEqual(['program[0]: repeat 1–10 times']);
    expect(problems([rep(11, M)], l7)).toEqual(['program[0]: repeat 1–10 times']);
    expect(problems([{ op: 'repeat', times: 2.5, body: [M] }], l7)).toEqual(['program[0]: repeat 1–10 times']);
    expect(problems([rep(2)], l7)).toEqual(['program[0]: put blocks inside the loop']);
    const deep = rep(2, rep(2, rep(2, rep(2, rep(2, rep(2, M))))));
    expect(problems([deep], l7).some((p) => p.includes('nested too deeply'))).toBe(true);
    expect(problems(Array.from({ length: 51 }, () => M), level('maze-01'))).toEqual(['program: at most 50 blocks']);
  });
});

describe('maze engine — stars (P8-5)', () => {
  it('3 at the optimal count, 2 within two more, otherwise 1', () => {
    const l = level('maze-07'); // optimal 6
    expect([5, 6, 7, 8, 9, 30].map((n) => starsFor(n, l))).toEqual([3, 3, 2, 2, 1, 1]);
  });
});
