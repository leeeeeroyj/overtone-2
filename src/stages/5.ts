import type { Look } from '../config';
import { SONG_5 } from '../songs/2-5';
import { at, ceil, chirp, floor, machine, plainShape, type Stage } from './stage';

const LOOK: Look = { grid: 0x6a6a8a, fill: 0x0a0a12, spectrum: [0x5a5a7a, 0x8a8aa8, 0xc0c0d8], edge: 0xd8d8e8, dots: 0xa8a8c0 };
/** The lift: every stage's colours at once. */
const LIFT: Look = { grid: 0xb070ff, fill: 0x100a16, spectrum: [0x8a4dff, 0xffa03d, 0x1fd6b4], edge: 0xfff0b0, dots: 0xffd27a };

/**
 * Stage V, Master. Every part at once: each set piece again, smaller (the cave closes in the first build, a machine
 * rolls through each drop) and every enemy. At the drop the key lifts to major and the colours with it.
 */
export const STAGE_5: Stage = {
  numeral: 'V',
  name: 'MASTER',
  song: SONG_5,
  look: LOOK,
  dropLook: LIFT,
  boss: 'THE MIXER',
  hints: { BOSS: 'DOTTED COLUMNS TURN SOLID' },
  shape(sec) {
    if (sec.name === 'BUILD' && sec.len === 8) return { amp: 3, inset: 16 + (28 * (sec.i + 1)) / sec.len };
    if (sec.name === 'DROP' && sec.i === 0) return { ...plainShape(sec), snap: true };
    return plainShape(sec);
  },
  playhead: (sec) => (sec.name === 'DROP' ? 2 : 1),
  spawns: {
    0: [chirp(100)], 2: [at('ticker', 80)], 3: [chirp(150)],
    4: [floor('thumper')], 5: [at('ticker', 150)], 6: [ceil('stepper')], 7: [at('clapper', 100)], 8: [chirp(160)],
    9: [floor('stepper')], 10: [at('ticker', 90)], 11: [ceil('thumper')], 12: [at('carrier', 120)], 13: [at('clapper', 70)],
    14: [chirp(70)], 15: [ceil('stepper')], 16: [at('sweeper', 110)], 18: [floor('stepper')], 19: [at('clapper', 120)],
    20: [chirp(120)], 21: [at('ticker', 110)], 22: [at('ticker', 125)], 23: [chirp(110)], 24: [floor('thumper')], 25: [at('ticker', 120)],
    28: [machine(6, 64), at('sweeper', 100)], 29: [chirp(60)], 30: [at('ticker', 80)], 31: [ceil('thumper')], 32: [at('carrier', 90)],
    33: [at('clapper', 70)], 34: [chirp(110)], 35: [ceil('stepper')], 36: [at('ticker', 90)], 38: [at('ticker', 80), chirp(130)],
    40: [at('sweeper', 110)], 41: [ceil('thumper')], 42: [chirp(70)], 43: [at('ticker', 100)],
    44: [chirp(100)], 45: [at('ticker', 150)], 46: [at('carrier', 130)], 47: [floor('thumper')], 48: [ceil('stepper')], 49: [chirp(90)], 50: [at('clapper', 150)],
    52: [chirp(90), at('ticker', 150)], 53: [floor('thumper')], 54: [chirp(120)], 55: [at('ticker', 90)],
    56: [machine(5, 72), at('sweeper', 100)], 57: [chirp(60)], 59: [at('clapper', 70)], 60: [at('carrier', 90)],
    61: [chirp(110), at('ticker', 80)], 62: [ceil('stepper')], 64: [chirp(130)], 66: [ceil('thumper'), at('ticker', 70)], 67: [chirp(100)],
  },
};
