import { SONG_1 } from '../songs/1';
import type { Spawn, Stage } from './stage';

const at = (kind: Exclude<Spawn['kind'], 'thumper' | 'stepper'>, y: number): Spawn => ({ kind, y });
const chirp = (y: number) => at('chirp', y);
const floor = (kind: 'thumper' | 'stepper'): Spawn => ({ kind, side: 'floor' });
const ceil = (kind: 'thumper' | 'stepper'): Spawn => ({ kind, side: 'ceil' });

/**
 * Stage I, Oscillator. Spawns by bar of the song form (intro 0-3, verse 4-19, build 20-27, drop 28-43, break 44-51,
 * build 52-55, drop 56-71); the boss arrives at bar 72. The band arrives one part at a time: the kick (Thumpers) at
 * bar 4, the hats (Tickers) at 10, the snare (Clappers) at 20, the arpeggio (Steppers) at 24 and the bass
 * (Sweepers) on the drop at 28. Carriers bring a Patch at 14, then a Voice, in turn. Sweepers are 12+ bars apart, so
 * only one line sweeps at a time, and the last bars before the boss are clear.
 */
export const STAGE_1: Stage = {
  numeral: 'I',
  name: 'OSCILLATOR',
  song: SONG_1,
  boss: 'THE TONE',
  spawns: {
    0: [chirp(80)], 2: [chirp(150)],
    4: [chirp(110), floor('thumper')], 6: [chirp(70)], 7: [ceil('thumper')], 8: [chirp(150)],
    10: [at('ticker', 80)], 11: [floor('thumper')], 12: [chirp(120)], 13: [at('ticker', 160)], 14: [at('carrier', 110)],
    16: [chirp(80), ceil('thumper')], 17: [at('ticker', 140)], 19: [floor('thumper')],
    20: [at('clapper', 90)], 21: [chirp(150)], 22: [at('ticker', 70), ceil('thumper')], 23: [at('clapper', 160)],
    24: [floor('stepper')], 25: [chirp(100)], 26: [ceil('stepper'), at('ticker', 150)], 27: [chirp(120)],
    28: [at('sweeper', 110), chirp(60)], 30: [floor('thumper'), at('ticker', 160)], 31: [at('clapper', 70)],
    32: [at('carrier', 150)], 33: [floor('stepper')], 34: [chirp(80), ceil('thumper')], 36: [at('clapper', 150), at('ticker', 90)],
    37: [ceil('stepper')], 39: [chirp(160)], 40: [at('sweeper', 130), at('carrier', 90)], 42: [floor('thumper')], 43: [floor('stepper')],
    44: [chirp(90)], 46: [at('carrier', 140)], 47: [chirp(150)], 48: [ceil('stepper')], 50: [chirp(100)],
    52: [at('clapper', 90), at('ticker', 150)], 53: [floor('thumper')], 54: [at('clapper', 150), chirp(110)], 55: [at('ticker', 80)],
    56: [at('sweeper', 100), chirp(160)], 57: [ceil('thumper')], 58: [floor('stepper'), at('ticker', 150)], 59: [at('clapper', 80)],
    60: [at('carrier', 130)], 61: [floor('thumper'), chirp(70)], 62: [ceil('stepper'), at('ticker', 100)], 63: [at('clapper', 150)],
    64: [chirp(120)], 66: [ceil('thumper'), at('ticker', 160)], 67: [chirp(150)], 68: [floor('stepper')],
  },
};

/** The stages in play order. M5 adds II-V. */
export const STAGES: readonly Stage[] = [STAGE_1];
