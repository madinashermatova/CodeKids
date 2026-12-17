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

/** Text for a dictionary key; the page sets it before the editor opens (identity by default, for tests). */
let tr: (key: string) => string = (key) => key;

/** Block texts follow the active language: read when a block is created, so call this before the editor opens. */
export function setBlockTranslator(translate: (key: string) => string): void {
  tr = translate;
}

const conditions = (): [string, Cond][] => [
  [tr('maze.block.wallAhead'), 'wallAhead'],
  [tr('maze.block.pathAhead'), 'pathAhead'],
  [tr('maze.block.pathLeft'), 'pathLeft'],
  [tr('maze.block.pathRight'), 'pathRight'],
];

type BlockSpec = Record<string, unknown> & { type: string };

/** Block definitions with the current language's texts (message0 keeps its %1 placeholders). */
const specs = (): BlockSpec[] => [
  { type: START, message0: tr('maze.block.start'), nextStatement: null, style: 'robo_start', deletable: false, tooltip: tr('maze.block.startTip') },
  { type: 'robo_move', message0: tr('maze.block.move'), previousStatement: null, nextStatement: null, style: 'robo_motion', tooltip: tr('maze.block.moveTip') },
  {
    type: 'robo_turn',
    message0: tr('maze.block.turn'),
    args0: [{ type: 'field_dropdown', name: 'DIR', options: [[tr('maze.block.left'), 'LEFT'], [tr('maze.block.right'), 'RIGHT']] }],
    previousStatement: null,
    nextStatement: null,
    style: 'robo_motion',
    tooltip: tr('maze.block.turnTip'),
  },
  {
    type: 'robo_repeat',
    message0: tr('maze.block.repeat'),
    args0: [{ type: 'field_number', name: 'TIMES', value: 2, min: 1, max: 10, precision: 1 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null,
    nextStatement: null,
    style: 'robo_loop',
    tooltip: tr('maze.block.repeatTip'),
  },
  {
    type: 'robo_until_goal',
    message0: tr('maze.block.until'),
    args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null,
    nextStatement: null,
    style: 'robo_loop',
    tooltip: tr('maze.block.untilTip'),
  },
  {
    type: 'robo_if',
    message0: tr('maze.block.if'),
    args0: [{ type: 'field_dropdown', name: 'COND', options: conditions() }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null,
    nextStatement: null,
    style: 'robo_logic',
    tooltip: tr('maze.block.ifTip'),
  },
  {
    type: 'robo_if_else',
    message0: tr('maze.block.ifElse'),
    args0: [
      { type: 'field_dropdown', name: 'COND', options: conditions() },
      { type: 'input_dummy' },
      { type: 'input_statement', name: 'DO' },
      { type: 'input_statement', name: 'ELSE' },
    ],
    previousStatement: null,
    nextStatement: null,
    style: 'robo_logic',
    tooltip: tr('maze.block.ifElseTip'),
  },
];

let defined = false;

/**
 * Registers the blocks once per page. Each block builds its definition when it is created, so the
 * texts always match the language set by `setBlockTranslator`.
 */
export function defineRoboBlocks(translate?: (key: string) => string): void {
  if (translate) tr = translate;
  if (defined) return;
  defined = true;
  for (const { type } of specs()) {
    Blockly.Blocks[type] = {
      init(this: Blockly.Block) {
        this.jsonInit(specs().find((x) => x.type === type)!);
      },
    };
  }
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
