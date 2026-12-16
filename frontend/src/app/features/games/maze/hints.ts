import type { Outcome } from '../engine/maze-engine';

/** Plain-language feedback after a run (P8-6). Never reveals the solution. */
export function hintFor(outcome: Outcome | 'empty', loose: number): string {
  const extra = loose > 0 ? ` (${loose} ${loose === 1 ? 'block is' : 'blocks are'} not attached under “when Run is pressed” and did not run.)` : '';
  switch (outcome) {
    case 'empty':
      return `Drag blocks from the left and snap them under “when Run is pressed”.${extra}`;
    case 'crash':
      return `Robo bumped into a wall. Try a turn before that step.${extra}`;
    case 'stopped':
      return `Robo stopped before the flag. Add more steps or turns.${extra}`;
    case 'limit':
      return `Robo is going round in circles. Check what the loop does each time.${extra}`;
    case 'goal':
      return 'Robo reached the flag!';
  }
}
