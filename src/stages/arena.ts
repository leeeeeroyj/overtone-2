import type { Spawn } from './stage';

/**
 * Dev only (`?arena`): the whole roster on a 16-bar loop, each part brought in alone first, then mixed, with a
 * Carrier every eight bars for Patches and Voices.
 */
export const ARENA: Record<number, Spawn[]> = {
  0: [{ kind: 'carrier', y: 120 }, { kind: 'chirp', y: 80 }],
  2: [{ kind: 'ticker', y: 90 }, { kind: 'ticker', y: 170 }],
  4: [{ kind: 'thumper', side: 'floor' }, { kind: 'thumper', side: 'ceil' }],
  6: [{ kind: 'clapper', y: 110 }],
  8: [{ kind: 'sweeper', y: 120 }, { kind: 'carrier', y: 70 }],
  10: [{ kind: 'stepper', side: 'floor' }, { kind: 'stepper', side: 'ceil' }],
  12: [{ kind: 'chirp', y: 150 }, { kind: 'clapper', y: 170 }],
  14: [{ kind: 'ticker', y: 120 }, { kind: 'stepper', side: 'floor' }],
};
export const ARENA_BARS = 16;
