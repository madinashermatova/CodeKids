import * as Blockly from 'blockly/core';
import type { BlockType, Cond, Instr } from '../engine/maze-engine';

/**
 * Robo Maze blocks for Blockly (P8-1, P8-2). Original look: block colours come from our design
 * tokens at runtime (no hard-coded colours), simple wording for kids. Blocks never generate
 * JavaScript: `toProgram` turns the workspace into the engine's JSON instructions.
 */

export const START = 'robo_start';

/** Block type ids per allowed level block (a level's `blocks`). */
export const BLOCKS_FOR: Record<BlockType, readonly string[]> = {
  move: ['robo_move'],
  turn: ['robo_turn'],
  repeat: ['robo_repeat'],
  while: ['robo_until_goal'],
  if: ['robo_if', 'robo_if_else'],
};

const CONDITIONS: [string, Cond][] = [
  ['wall ahead', 'wallAhead'],
  ['path ahead', 'pathAhead'],
  ['path on the left', 'pathLeft'],
  ['path on the right', 'pathRight'],
];

let defined = false;

/** Registers the block definitions once per page. */
export function defineRoboBlocks(): void {
  if (defined) return;
  defined = true;
  Blockly.common.defineBlocksWithJsonArray([
    { type: START, message0: 'when Run is pressed', nextStatement: null, style: 'robo_start', deletable: false, tooltip: 'Robo follows the blocks under this one.' },
    { type: 'robo_move', message0: 'move forward', previousStatement: null, nextStatement: null, style: 'robo_motion', tooltip: 'One step forward.' },
    {
      type: 'robo_turn',
      message0: 'turn %1',
      args0: [{ type: 'field_dropdown', name: 'DIR', options: [['left ↺', 'LEFT'], ['right ↻', 'RIGHT']] }],
      previousStatement: null,
      nextStatement: null,
      style: 'robo_motion',
      tooltip: 'Turn on the spot.',
    },
    {
      type: 'robo_repeat',
      message0: 'repeat %1 times %2 %3',
      args0: [{ type: 'field_number', name: 'TIMES', value: 2, min: 1, max: 10, precision: 1 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      style: 'robo_loop',
      tooltip: 'Do the blocks inside several times (1–10).',
    },
    {
      type: 'robo_until_goal',
      message0: 'repeat until the flag %1 %2',
      args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      style: 'robo_loop',
      tooltip: 'Keep doing the blocks inside until Robo reaches the flag.',
    },
    {
      type: 'robo_if',
      message0: 'if %1 %2 do %3',
      args0: [{ type: 'field_dropdown', name: 'COND', options: CONDITIONS }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      style: 'robo_logic',
      tooltip: 'Only do the blocks inside when the check is true.',
    },
    {
      type: 'robo_if_else',
      message0: 'if %1 %2 do %3 else %4',
      args0: [
        { type: 'field_dropdown', name: 'COND', options: CONDITIONS },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
        { type: 'input_statement', name: 'ELSE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'robo_logic',
      tooltip: 'Do the first blocks when the check is true, otherwise the second.',
    },
  ]);
}

/** Toolbox (flyout) with only the blocks this level allows. */
export function toolboxFor(allowed: readonly BlockType[]): Blockly.utils.toolbox.ToolboxDefinition {
  return {
    kind: 'flyoutToolbox',
    contents: allowed.flatMap((b) => BLOCKS_FOR[b]).map((type) => ({ kind: 'block', type })),
  };
}

const cssVar = (name: string, fallbackVar: string): string => {
  const style = getComputedStyle(document.documentElement);
  return (style.getPropertyValue(name) || style.getPropertyValue(fallbackVar)).trim();
};

/** Blockly theme from the design tokens (read at runtime, so the tokens stay the source of truth). */
export function roboTheme(): Blockly.Theme {
  const primary = cssVar('--ck-color-primary', '--ck-blue-600');
  const loop = cssVar('--ck-color-magic', '--ck-color-primary');
  const logic = cssVar('--ck-color-info', '--ck-color-primary');
  const start = cssVar('--ck-color-success', '--ck-color-primary');
  const surface = cssVar('--ck-color-surface', '--ck-white');
  const muted = cssVar('--ck-color-surface-muted', '--ck-color-surface');
  return Blockly.Theme.defineTheme('codekids', {
    name: 'codekids',
    base: Blockly.Themes.Classic,
    blockStyles: {
      robo_start: { colourPrimary: start, colourSecondary: start, colourTertiary: start, hat: 'cap' },
      robo_motion: { colourPrimary: primary, colourSecondary: primary, colourTertiary: primary },
      robo_loop: { colourPrimary: loop, colourSecondary: loop, colourTertiary: loop },
      robo_logic: { colourPrimary: logic, colourSecondary: logic, colourTertiary: logic },
    },
    componentStyles: { workspaceBackgroundColour: muted, flyoutBackgroundColour: surface, flyoutOpacity: 1, scrollbarOpacity: 0.4 },
    fontStyle: { family: 'Plus Jakarta Sans, Inter, sans-serif', weight: '600', size: 12 },
  });
}

export interface ConvertResult {
  readonly program: Instr[];
  /** Blocks on the workspace that are not connected under "when Run is pressed". */
  readonly loose: number;
}

/** Workspace → engine instructions. Only blocks attached under the start block count. */
export function toProgram(workspace: Blockly.Workspace): ConvertResult {
  const start = workspace.getTopBlocks(false).find((b) => b.type === START);
  const chain = (first: Blockly.Block | null): Instr[] => {
    const out: Instr[] = [];
    for (let b = first; b; b = b.getNextBlock()) {
      const inner = (name: string) => chain(b!.getInputTargetBlock(name));
      switch (b.type) {
        case 'robo_move':
          out.push({ op: 'move' });
          break;
        case 'robo_turn':
          out.push({ op: b.getFieldValue('DIR') === 'LEFT' ? 'turnLeft' : 'turnRight' });
          break;
        case 'robo_repeat':
          out.push({ op: 'repeat', times: Number(b.getFieldValue('TIMES')), body: inner('DO') });
          break;
        case 'robo_until_goal':
          out.push({ op: 'whileNotGoal', body: inner('DO') });
          break;
        case 'robo_if':
          out.push({ op: 'if', cond: b.getFieldValue('COND') as Cond, then: inner('DO') });
          break;
        case 'robo_if_else':
          out.push({ op: 'if', cond: b.getFieldValue('COND') as Cond, then: inner('DO'), else: inner('ELSE') });
          break;
      }
    }
    return out;
  };
  const program = start ? chain(start.getNextBlock()) : [];
  const loose = workspace.getTopBlocks(false).filter((b) => b.type !== START).length;
  return { program, loose };
}

/** A fresh workspace state: just the start block. */
export const START_STATE = { blocks: { languageVersion: 0, blocks: [{ type: START, x: 24, y: 24 }] } };
