/**
 * Robo Maze engine (Phase 8, P8-2). Pure, deterministic TypeScript with no imports, so the
 * SAME file runs in the browser (animation) and on the server (replay before any reward).
 * Student programs are JSON instruction trees — never JavaScript, never eval.
 *
 * ⚠️ Keep identical copies: backend/src/games/maze-engine.ts (canonical) and
 * frontend/src/app/features/games/engine/maze-engine.ts. A backend test fails if they differ.
 */

export type Dir = 'N' | 'E' | 'S' | 'W';
export type Cond = 'wallAhead' | 'pathAhead' | 'pathLeft' | 'pathRight';
export type BlockType = 'move' | 'turn' | 'repeat' | 'while' | 'if';

export type Instr =
  | { readonly op: 'move' }
  | { readonly op: 'turnLeft' }
  | { readonly op: 'turnRight' }
  | { readonly op: 'repeat'; readonly times: number; readonly body: readonly Instr[] }
  | { readonly op: 'whileNotGoal'; readonly body: readonly Instr[] }
  | { readonly op: 'if'; readonly cond: Cond; readonly then: readonly Instr[]; readonly else?: readonly Instr[] };

export interface Level {
  readonly code: string;
  readonly title: string;
  readonly concept: 'sequence' | 'loops' | 'conditions';
  /** Rows top to bottom: '#' wall, '.' floor, 'S' start, 'G' goal. Outside the grid is wall. */
  readonly grid: readonly string[];
  readonly startDir: Dir;
  readonly blocks: readonly BlockType[];
  /** Fewest blocks of a known solution (3 stars). */
  readonly optimalBlocks: number;
  /** Shown before the first run. */
  readonly goal: string;
}

export const LIMITS = { maxSteps: 200, maxDepth: 5, maxBlocks: 50, maxRepeat: 10 } as const;

export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly dir: Dir;
  /** What happened to reach this frame. */
  readonly action: 'start' | 'move' | 'turnLeft' | 'turnRight' | 'crash';
}

export type Outcome =
  /** Reached the goal. */
  | 'goal'
  /** Tried to move into a wall or off the grid. */
  | 'crash'
  /** The program ended away from the goal. */
  | 'stopped'
  /** More than LIMITS.maxSteps steps (e.g. an endless loop). */
  | 'limit';

export interface RunResult {
  readonly outcome: Outcome;
  readonly frames: readonly Frame[];
  readonly steps: number;
}

const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W'];
const DELTA: Record<Dir, readonly [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const left = (d: Dir): Dir => DIRS[(DIRS.indexOf(d) + 3) % 4];
const right = (d: Dir): Dir => DIRS[(DIRS.indexOf(d) + 1) % 4];
const OPS = ['move', 'turnLeft', 'turnRight', 'repeat', 'whileNotGoal', 'if'];
const CONDS: readonly string[] = ['wallAhead', 'pathAhead', 'pathLeft', 'pathRight'];
const BLOCK_OF: Record<string, BlockType> = { move: 'move', turnLeft: 'turn', turnRight: 'turn', repeat: 'repeat', whileNotGoal: 'while', if: 'if' };

function find(level: Level, ch: string): { x: number; y: number } {
  for (let y = 0; y < level.grid.length; y++) {
    const x = level.grid[y].indexOf(ch);
    if (x >= 0) return { x, y };
  }
  throw new Error(`level ${level.code} has no '${ch}'`);
}

function open(level: Level, x: number, y: number): boolean {
  const row = level.grid[y];
  return row !== undefined && x >= 0 && x < row.length && row[x] !== '#';
}

/** Number of blocks in a program (every instruction counts once, bodies included). */
export function countBlocks(program: readonly Instr[]): number {
  let n = 0;
  for (const i of program) {
    n += 1;
    if (i.op === 'repeat' || i.op === 'whileNotGoal') n += countBlocks(i.body);
    if (i.op === 'if') n += countBlocks(i.then) + countBlocks(i.else ?? []);
  }
  return n;
}

/** A reason the program was refused: a dictionary key (maze.problem.*) and its values. */
export interface Problem {
  readonly key: string;
  readonly params?: Readonly<Record<string, string | number>>;
  /** The same reason in English: the server's API answers (docs/API.md) use it as `issue`. */
  readonly text: string;
}

const ENGLISH: Readonly<Record<string, string>> = {
  'maze.problem.notList': '{{where}}: must be a list of blocks',
  'maze.problem.tooDeep': '{{where}}: blocks are nested too deeply (at most {{max}})',
  'maze.problem.unknownBlock': '{{where}}: unknown block',
  'maze.problem.unexpectedField': '{{where}}: unexpected field {{field}}',
  'maze.problem.notAvailable': '{{where}}: the "{{block}}" block is not available in this level',
  'maze.problem.repeatRange': '{{where}}: repeat 1–{{max}} times',
  'maze.problem.unknownCondition': '{{where}}: unknown condition',
  'maze.problem.empty': 'program: add at least one block',
  'maze.problem.tooMany': 'program: at most {{max}} blocks',
  'maze.problem.emptyLoop': '{{where}}: put blocks inside the loop',
  'maze.problem.emptyDo': '{{where}}: put blocks inside "do"',
};

const issue = (key: string, params?: Readonly<Record<string, string | number>>): Problem => ({
  key,
  ...(params ? { params } : {}),
  text: (ENGLISH[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params?.[name] ?? '')),
});

export type Checked = { readonly ok: true; readonly program: Instr[]; readonly blocks: number } | { readonly ok: false; readonly problems: Problem[] };

/**
 * Checks untrusted JSON before it is run (P8-2): only known instructions with the right
 * fields, only the blocks this level allows, at most LIMITS.maxBlocks blocks and
 * LIMITS.maxDepth nesting, repeat counts 1–LIMITS.maxRepeat, no empty loops.
 */
export function checkProgram(input: unknown, level: Level): Checked {
  const problems: Problem[] = [];
  const allowed = new Set(level.blocks);
  const walk = (list: unknown, depth: number, where: string): Instr[] => {
    if (!Array.isArray(list)) {
      problems.push(issue('maze.problem.notList', { where }));
      return [];
    }
    if (depth > LIMITS.maxDepth) {
      problems.push(issue('maze.problem.tooDeep', { where, max: LIMITS.maxDepth }));
      return [];
    }
    const out: Instr[] = [];
    list.forEach((raw, idx) => {
      const at = `${where}[${idx}]`;
      const i = raw as Record<string, unknown> | null;
      const op = i && typeof i === 'object' ? i['op'] : undefined;
      if (typeof op !== 'string' || !OPS.includes(op)) {
        problems.push(issue('maze.problem.unknownBlock', { where: at }));
        return;
      }
      const keys = Object.keys(i!);
      const extra = keys.filter((k) => !['op', 'times', 'body', 'cond', 'then', 'else'].includes(k));
      if (extra.length) problems.push(issue('maze.problem.unexpectedField', { where: at, field: extra[0] }));
      if (!allowed.has(BLOCK_OF[op])) problems.push(issue('maze.problem.notAvailable', { where: at, block: BLOCK_OF[op] }));
      if (op === 'move' || op === 'turnLeft' || op === 'turnRight') out.push({ op });
      else if (op === 'repeat') {
        const times = i!['times'];
        if (!Number.isInteger(times) || (times as number) < 1 || (times as number) > LIMITS.maxRepeat) problems.push(issue('maze.problem.repeatRange', { where: at, max: LIMITS.maxRepeat }));
        const body = walk(i!['body'], depth + 1, `${at}.body`);
        if (Array.isArray(i!['body']) && (i!['body'] as unknown[]).length === 0) problems.push(issue('maze.problem.emptyLoop', { where: at }));
        out.push({ op, times: times as number, body });
      } else if (op === 'whileNotGoal') {
        const body = walk(i!['body'], depth + 1, `${at}.body`);
        if (Array.isArray(i!['body']) && (i!['body'] as unknown[]).length === 0) problems.push(issue('maze.problem.emptyLoop', { where: at }));
        out.push({ op, body });
      } else {
        const cond = i!['cond'];
        if (typeof cond !== 'string' || !CONDS.includes(cond)) problems.push(issue('maze.problem.unknownCondition', { where: at }));
        const then = walk(i!['then'], depth + 1, `${at}.then`);
        if (Array.isArray(i!['then']) && (i!['then'] as unknown[]).length === 0) problems.push(issue('maze.problem.emptyDo', { where: at }));
        const otherwise = i!['else'] === undefined ? undefined : walk(i!['else'], depth + 1, `${at}.else`);
        out.push({ op: 'if', cond: cond as Cond, then, ...(otherwise ? { else: otherwise } : {}) });
      }
    });
    return out;
  };
  const program = walk(input, 1, 'program');
  if (Array.isArray(input) && input.length === 0) problems.push(issue('maze.problem.empty'));
  const blocks = countBlocks(program);
  if (blocks > LIMITS.maxBlocks) problems.push(issue('maze.problem.tooMany', { max: LIMITS.maxBlocks }));
  return problems.length ? { ok: false, problems } : { ok: true, program, blocks };
}

/** Runs a checked program on a level. Every executed instruction is one step. */
export function runProgram(program: readonly Instr[], level: Level): RunResult {
  const start = find(level, 'S');
  const goal = find(level, 'G');
  let x = start.x;
  let y = start.y;
  let dir = level.startDir;
  let steps = 0;
  const frames: Frame[] = [{ x, y, dir, action: 'start' }];
  const atGoal = () => x === goal.x && y === goal.y;
  const aheadOpen = (d: Dir) => open(level, x + DELTA[d][0], y + DELTA[d][1]);
  const test = (c: Cond): boolean =>
    c === 'wallAhead' ? !aheadOpen(dir) : c === 'pathAhead' ? aheadOpen(dir) : c === 'pathLeft' ? aheadOpen(left(dir)) : aheadOpen(right(dir));

  type Stop = 'goal' | 'crash' | 'limit' | null;
  const tick = (): Stop => (++steps > LIMITS.maxSteps ? 'limit' : null);
  const exec = (list: readonly Instr[]): Stop => {
    for (const i of list) {
      const t = tick();
      if (t) return t;
      switch (i.op) {
        case 'move': {
          if (!aheadOpen(dir)) {
            frames.push({ x, y, dir, action: 'crash' });
            return 'crash';
          }
          x += DELTA[dir][0];
          y += DELTA[dir][1];
          frames.push({ x, y, dir, action: 'move' });
          if (atGoal()) return 'goal';
          break;
        }
        case 'turnLeft':
          dir = left(dir);
          frames.push({ x, y, dir, action: 'turnLeft' });
          break;
        case 'turnRight':
          dir = right(dir);
          frames.push({ x, y, dir, action: 'turnRight' });
          break;
        case 'repeat':
          for (let n = 0; n < i.times; n++) {
            const r = exec(i.body);
            if (r) return r;
          }
          break;
        case 'whileNotGoal':
          while (!atGoal()) {
            const r = exec(i.body);
            if (r) return r;
            const t2 = tick(); // each loop check costs a step, so empty progress cannot spin forever
            if (t2) return t2;
          }
          break;
        case 'if': {
          const r = exec(test(i.cond) ? i.then : (i.else ?? []));
          if (r) return r;
          break;
        }
      }
    }
    return null;
  };
  const stop = exec(program);
  const outcome: Outcome = stop ?? (atGoal() ? 'goal' : 'stopped');
  return { outcome, frames, steps: Math.min(steps, LIMITS.maxSteps) };
}

/** P8-5: 3 stars at the optimal block count, 2 within two more blocks, otherwise 1. */
export function starsFor(blocks: number, level: Level): 1 | 2 | 3 {
  if (blocks <= level.optimalBlocks) return 3;
  if (blocks <= level.optimalBlocks + 2) return 2;
  return 1;
}
