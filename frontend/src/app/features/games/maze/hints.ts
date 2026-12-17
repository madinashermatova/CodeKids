import { Translator } from '../../../core/i18n/translator';
import type { Outcome } from '../engine/maze-engine';

/** Plain-language feedback after a run (P8-6), in the active language. Never reveals the solution. */
export function hintFor(outcome: Outcome | 'empty', loose: number, i18n: Translator): string {
  const extra = loose > 0 ? ` ${i18n.plural('maze.hint.loose', loose)}` : '';
  switch (outcome) {
    case 'empty':
      return `${i18n.t('maze.hint.empty')}${extra}`;
    case 'crash':
      return `${i18n.t('maze.hint.crash')}${extra}`;
    case 'stopped':
      return `${i18n.t('maze.hint.stopped')}${extra}`;
    case 'limit':
      return `${i18n.t('maze.hint.limit')}${extra}`;
    case 'goal':
      return i18n.t('maze.hint.goal');
  }
}
