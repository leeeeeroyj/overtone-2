import { TERRAIN, type Look } from '../config';
import { SONG_2 } from '../songs/2-5';
import { at, ceil, chirp, floor, plainShape, type Stage } from './stage';

const LOOK: Look = { grid: 0x1fae8f, fill: 0x05141a, spectrum: [0x1f6fd6, 0x1fb8a0, 0x9fe05a], edge: 0xb8f07a, dots: 0x8fd050 };
/** How far the cave's walls close by the end of a build, px from each edge. */
const CLOSED = 58;

/**
 * Stage II, Filter. Through each build the cave closes as the filter sweeps down, a little each bar; at the drop the
 * walls burst open. Flyers in the builds keep to the middle, where the cave still is. Bars as Stage I's.
 */
export const STAGE_2: Stage = {
  numeral: 'II',
  name: 'FILTER',
  song: SONG_2,
  look: LOOK,
  boss: 'RESONANCE',
  hints: { BUILD: 'THE WALLS CLOSE IN', BOSS: 'FLY THROUGH THE GAP' },
  shape(sec) {
    if (sec.name === 'BUILD') return { amp: 3, inset: TERRAIN.inset + ((CLOSED - TERRAIN.inset) * (sec.i + 1)) / sec.len };
    if (sec.name === 'DROP' && sec.i === 0) return { ...plainShape(sec), snap: true };
    return plainShape(sec);
  },
  spawns: {
    0: [chirp(100)], 2: [chirp(140)],
    4: [floor('thumper'), chirp(80)], 6: [at('ticker', 150)], 7: [ceil('thumper')], 8: [at('clapper', 100)],
    10: [chirp(160), floor('stepper')], 11: [at('ticker', 90)], 12: [at('carrier', 120)], 13: [ceil('stepper')],
    14: [chirp(70), at('clapper', 150)], 16: [floor('thumper'), at('ticker', 110)], 17: [chirp(140)], 18: [ceil('thumper')], 19: [at('ticker', 90)],
    20: [chirp(120)], 21: [at('ticker', 110)], 22: [chirp(130)], 23: [floor('thumper')], 24: [at('clapper', 120)], 25: [chirp(115)], 26: [at('ticker', 125)],
    28: [at('sweeper', 110), chirp(60)], 29: [floor('stepper')], 30: [at('clapper', 160), at('ticker', 80)], 31: [ceil('thumper')],
    32: [at('carrier', 140)], 33: [chirp(100)], 34: [floor('thumper'), at('ticker', 150)], 35: [at('ticker', 70)],
    36: [ceil('stepper'), chirp(160)], 38: [at('ticker', 100), floor('thumper')], 39: [at('clapper', 140)],
    40: [at('sweeper', 130)], 41: [chirp(80)], 42: [ceil('thumper')], 43: [floor('stepper')],
    44: [chirp(100)], 46: [at('carrier', 130)], 47: [chirp(150)], 48: [ceil('stepper')], 50: [chirp(90)],
    52: [chirp(120)], 53: [at('ticker', 115)], 54: [at('clapper', 125)],
    56: [at('sweeper', 100), chirp(160)], 57: [ceil('thumper')], 58: [floor('stepper'), at('ticker', 140)], 59: [at('ticker', 80)],
    60: [at('carrier', 130)], 61: [floor('thumper'), chirp(70)], 62: [ceil('stepper'), at('ticker', 100)], 63: [at('clapper', 150)],
    64: [chirp(120)], 66: [ceil('thumper'), at('ticker', 160)], 67: [chirp(150)], 68: [floor('stepper')],
  },
};
