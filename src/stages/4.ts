import type { Look } from '../config';
import { SONG_4 } from '../songs/2-5';
import { at, ceil, chirp, floor, machine, type Stage } from './stage';

const LOOK: Look = { grid: 0xd0702f, fill: 0x140a06, spectrum: [0xc8601f, 0xffa03d, 0xffe07a], edge: 0xffe07a, dots: 0xffb050 };

/**
 * Stage IV, Sequencer. Machines longer than the screen roll in along the floor: a deck of turrets, each on a slot of
 * the bar, and a step light that fires each turret as it passes. In the drops the step light runs double.
 */
export const STAGE_4: Stage = {
  numeral: 'IV',
  name: 'SEQUENCER',
  song: SONG_4,
  look: LOOK,
  boss: 'THE PLAYHEAD',
  hints: { VERSE: 'TURRETS FIRE AS THE LIGHT REACHES THEM', DROP: 'THE LIGHT RUNS DOUBLE' },
  playhead: (sec) => (sec.name === 'DROP' ? 2 : 1),
  spawns: {
    0: [chirp(90)], 2: [chirp(140)],
    4: [machine(6, 64)], 6: [chirp(80)], 8: [at('ticker', 70)], 9: [chirp(110)], 10: [ceil('thumper')], 11: [at('clapper', 90)],
    12: [at('carrier', 110)], 13: [chirp(70)], 14: [ceil('stepper')], 16: [machine(7, 64)], 17: [at('ticker', 80)], 18: [chirp(100)], 19: [at('clapper', 70)],
    20: [chirp(120), ceil('thumper')], 21: [at('ticker', 150)], 22: [at('ticker', 100)], 23: [floor('stepper')], 24: [chirp(80)], 25: [at('ticker', 120)], 26: [ceil('stepper')],
    28: [machine(8, 64), chirp(70)], 30: [at('ticker', 90)], 31: [ceil('thumper')], 32: [at('carrier', 80)], 34: [at('clapper', 100)], 35: [chirp(60)],
    37: [at('sweeper', 100)], 39: [ceil('stepper')], 40: [chirp(90)], 41: [at('ticker', 70)], 42: [at('clapper', 110)],
    44: [chirp(100)], 46: [at('carrier', 130)], 47: [chirp(150)], 48: [ceil('stepper')], 50: [chirp(90)],
    52: [at('clapper', 90), at('ticker', 150)], 53: [floor('thumper')], 54: [chirp(110)],
    56: [machine(7, 64), at('sweeper', 90)], 58: [at('ticker', 70)], 60: [at('carrier', 80)], 62: [chirp(100)], 63: [at('clapper', 70)],
    65: [ceil('stepper')], 66: [chirp(90), at('ticker', 110)], 68: [at('ticker', 100)],
  },
};
