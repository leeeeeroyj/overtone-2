import type { Look } from '../config';
import { SONG_3 } from '../songs/2-5';
import { at, ceil, chirp, floor, type Stage } from './stage';

const LOOK: Look = { grid: 0x4a5aff, fill: 0x080c22, spectrum: [0x2f4dff, 0x7a5aff, 0xd07aff], edge: 0xf0c8ff, dots: 0xc89aff };

/**
 * Stage III, Delay. What you let past comes back: in each drop the world runs backwards, and every enemy that got
 * past you returns from the left, one a bar, with a few new ones. Your notes fire forwards only, so the drop is the
 * Echo's: fixed behind the craft, it fires back at them. Sweepers don't return (they leave of their own accord).
 */
export const STAGE_3: Stage = {
  numeral: 'III',
  name: 'DELAY',
  song: SONG_3,
  look: LOOK,
  boss: 'THE REPEATER',
  hints: { DROP: 'WHAT GOT PAST COMES BACK · CATCH THE ECHO BEHIND YOU', BOSS: 'EVERY ATTACK COMES TWICE' },
  reverse: (sec) => sec.name === 'DROP',
  spawns: {
    0: [chirp(90)], 2: [chirp(150)],
    4: [floor('thumper'), chirp(110)], 5: [at('ticker', 70)], 6: [chirp(160)], 7: [ceil('thumper')], 8: [at('clapper', 120)],
    9: [chirp(80)], 10: [floor('stepper'), at('ticker', 150)], 12: [at('carrier', 100)], 13: [chirp(140)], 14: [ceil('stepper'), at('clapper', 80)],
    15: [chirp(110)], 16: [floor('thumper'), at('ticker', 160)], 17: [chirp(70)], 18: [at('ticker', 150)], 19: [ceil('thumper')],
    20: [chirp(120)], 21: [floor('stepper')], 22: [at('clapper', 100)], 23: [ceil('thumper')],
    24: [at('ticker', 130)], 25: [chirp(90)], 26: [floor('thumper')],
    29: [chirp(120)], 32: [at('carrier', 110)], 35: [chirp(80)], 38: [at('ticker', 150)], 41: [chirp(140)],
    44: [chirp(100)], 45: [at('ticker', 150)], 46: [at('carrier', 130)], 47: [floor('thumper')], 48: [at('clapper', 80)], 49: [chirp(160)],
    50: [ceil('stepper')], 51: [chirp(110)], 52: [chirp(140), at('ticker', 90)], 53: [floor('stepper')], 54: [chirp(70)],
    57: [chirp(130)], 60: [at('carrier', 100)], 63: [at('clapper', 150)], 66: [chirp(90)],
  },
};
