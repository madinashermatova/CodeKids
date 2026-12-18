import * as Blockly from 'blockly/core';
import en from '../../../i18n/en.json';
import ru from '../../../i18n/ru.json';
import uz from '../../../i18n/uz.json';
import { Instr, checkProgram, runProgram, starsFor } from '../engine/maze-engine';
import { MAZE_LEVELS, levelByCode } from '../engine/maze-levels';
import { START, START_STATE, defineRoboBlocks, toProgram, toolboxFor } from './robo-blocks';

/** English text of a dictionary key such as "maze.block.move". */
const text = (key: string): string => key.split('.').reduce<unknown>((tree, part) => (tree as Record<string, unknown>)[part], en) as string;

/** Workspace → engine JSON on a headless Blockly workspace (no rendering needed). */
describe('Robo blocks', () => {
  beforeAll(() => defineRoboBlocks(text));

  const load = (blocks: object[]) => {
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks } }, ws);
    return ws;
  };
  const chain = (...items: object[]): object | undefined =>
    items.reduceRight<object | undefined>((next, item) => ({ ...item, ...(next ? { next: { block: next } } : {}) }), undefined);
  const move = { type: 'robo_move' };
  const turn = (dir: 'LEFT' | 'RIGHT') => ({ type: 'robo_turn', fields: { DIR: dir } });

  it('starts with only the start block, which means an empty program', () => {
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(START_STATE, ws);
    expect(ws.getTopBlocks(false).map((b) => b.type)).toEqual([START]);
    expect(toProgram(ws)).toEqual({ program: [], loose: 0 });
  });

  it('turns blocks under the start block into engine instructions', () => {
    const ws = load([{ type: START, next: { block: chain(move, turn('RIGHT'), { type: 'robo_repeat', fields: { TIMES: 3 }, inputs: { DO: { block: chain(move, turn('LEFT')) } } }) } }]);
    expect(toProgram(ws).program).toEqual([
      { op: 'move' },
      { op: 'turnRight' },
      { op: 'repeat', times: 3, body: [{ op: 'move' }, { op: 'turnLeft' }] },
    ]);
  });

  it('converts loops and conditions with else branches', () => {
    const ws = load([
      {
        type: START,
        next: {
          block: {
            type: 'robo_until_goal',
            inputs: {
              DO: { block: { type: 'robo_if_else', fields: { COND: 'wallAhead' }, inputs: { DO: { block: turn('RIGHT') }, ELSE: { block: move } } } },
            },
          },
        },
      },
    ]);
    const { program } = toProgram(ws);
    expect(program).toEqual([{ op: 'whileNotGoal', body: [{ op: 'if', cond: 'wallAhead', then: [{ op: 'turnRight' }], else: [{ op: 'move' }] }] }]);
    // The same JSON passes the engine's check and solves level 10.
    const level = levelByCode('maze-10')!;
    expect(checkProgram(program, level)).toMatchObject({ ok: true, blocks: 4 });
    expect(runProgram(program, level).outcome).toBe('goal');
  });

  it('ignores blocks that are not attached to the start block, and counts them', () => {
    const ws = load([{ type: START, next: { block: move } }, { type: 'robo_move', x: 300, y: 300 }, { type: 'robo_turn', x: 300, y: 400 }]);
    expect(toProgram(ws)).toEqual({ program: [{ op: 'move' }], loose: 2 });
  });

  it('offers only the blocks the level allows', () => {
    const types = (allowed: Parameters<typeof toolboxFor>[0]) =>
      (toolboxFor(allowed) as { contents: { type: string }[] }).contents.map((c) => c.type);
    expect(types(['move'])).toEqual(['robo_move']);
    expect(types(['move', 'turn', 'while', 'if'])).toEqual(['robo_move', 'robo_turn', 'robo_until_goal', 'robo_if', 'robo_if_else']);
  });

  it('creates every block with its uz and ru texts (each translation keeps all %n placeholders)', () => {
    const lookup = (dict: object) => (key: string): string => key.split('.').reduce<unknown>((tree, part) => (tree as Record<string, unknown>)[part], dict) as string;
    try {
      for (const dict of [uz, ru]) {
        defineRoboBlocks(lookup(dict));
        const ws = new Blockly.Workspace();
        for (const type of [START, 'robo_move', 'robo_turn', 'robo_repeat', 'robo_until_goal', 'robo_if', 'robo_if_else']) {
          expect(() => ws.newBlock(type)).not.toThrow();
        }
        ws.dispose();
      }
    } finally {
      defineRoboBlocks(text);
    }
  });

  describe('all 12 levels, built from blocks like a child would', () => {
    const M: Instr = { op: 'move' };
    const L: Instr = { op: 'turnLeft' };
    const R: Instr = { op: 'turnRight' };
    const rep = (times: number, ...body: Instr[]): Instr => ({ op: 'repeat', times, body });
    const until = (...body: Instr[]): Instr => ({ op: 'whileNotGoal', body });
    const when = (cond: 'wallAhead' | 'pathAhead' | 'pathLeft' | 'pathRight', then: Instr[], otherwise?: Instr[]): Instr => ({ op: 'if', cond, then, ...(otherwise ? { else: otherwise } : {}) });
    /** Known optimal solutions, same as the engine spec (kept here so this spec stands alone). */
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

    /** Engine instruction → Blockly block, the inverse of toProgram. */
    const block = (i: Instr): object => {
      const seq = (items: readonly Instr[]): object | undefined => chain(...items.map(block));
      switch (i.op) {
        case 'move': return move;
        case 'turnLeft': return turn('LEFT');
        case 'turnRight': return turn('RIGHT');
        case 'repeat': return { type: 'robo_repeat', fields: { TIMES: i.times }, inputs: { DO: { block: seq(i.body) } } };
        case 'whileNotGoal': return { type: 'robo_until_goal', inputs: { DO: { block: seq(i.body) } } };
        case 'if':
          return i.else
            ? { type: 'robo_if_else', fields: { COND: i.cond }, inputs: { DO: { block: seq(i.then) }, ELSE: { block: seq(i.else) } } }
            : { type: 'robo_if', fields: { COND: i.cond }, inputs: { DO: { block: seq(i.then) } } };
      }
    };

    it.each(MAZE_LEVELS.map((l) => l.code))('%s: blocks → program → Robo reaches the flag with 3 stars', (code) => {
      const level = levelByCode(code)!;
      const ws = load([{ type: START, next: { block: chain(...SOLUTIONS[code].map(block)) } }]);
      const { program, loose } = toProgram(ws);
      expect(loose).toBe(0);
      expect(program).toEqual(SOLUTIONS[code]);
      const checked = checkProgram(program, level);
      expect(checked).toMatchObject({ ok: true, blocks: level.optimalBlocks });
      expect(runProgram(program, level).outcome).toBe('goal');
      expect(starsFor(level.optimalBlocks, level)).toBe(3);
    });

    it('every block a solution uses is offered by its level toolbox', () => {
      const offered = (code: string) => (toolboxFor(levelByCode(code)!.blocks) as { contents: { type: string }[] }).contents.map((c) => c.type);
      const usedBy = (items: readonly Instr[]): string[] =>
        items.flatMap((i) => (i.op === 'move' ? ['robo_move'] : i.op === 'turnLeft' || i.op === 'turnRight' ? ['robo_turn'] : i.op === 'repeat' ? ['robo_repeat', ...usedBy(i.body)] : i.op === 'whileNotGoal' ? ['robo_until_goal', ...usedBy(i.body)] : [i.else ? 'robo_if_else' : 'robo_if', ...usedBy(i.then), ...usedBy(i.else ?? [])]));
      for (const l of MAZE_LEVELS) {
        const have = offered(l.code);
        for (const type of usedBy(SOLUTIONS[l.code])) expect(have, `${l.code} needs ${type}`).toContain(type);
      }
    });
  });
});
