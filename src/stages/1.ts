import type { FoeKind } from '../config';
import { SONG_1 } from '../songs/1';

/**
 * A spawn: a flock of Chirps or any other enemy at height y, or a floor or ceiling one (Thumpers, Steppers) on its
 * side. Each comes in from just off the right edge.
 */
export type Spawn = { kind: FoeKind; y: number } | { kind: Extract<FoeKind, 'thumper' | 'stepper'>; side: 'floor' | 'ceil' };

const chirp = (y: number): Spawn => ({ kind: 'chirp', y });
const floor: Spawn = { kind: 'thumper', side: 'floor' };
const ceil: Spawn = { kind: 'thumper', side: 'ceil' };

/**
 * Stage I, Oscillator. Spawns by bar of the song form (intro 0-3, verse 4-19, build 20-27, drop 28-43, break
 * 44-51, build 52-55, drop 56-71). Flocks are at least four bars apart and Thumpers three, so no more than one
 * flock and three Thumpers share the screen. M2 has the Chirp and the Thumper; M4 writes the full stage.
 */
export const STAGE_1 = {
  song: SONG_1,
  spawns: {
    0: [chirp(80)],
    4: [chirp(150), floor], 7: [ceil], 8: [chirp(110)], 11: [floor], 12: [chirp(150)], 15: [ceil], 16: [chirp(90)], 19: [floor],
    20: [chirp(130)], 22: [ceil], 24: [chirp(120)], 25: [floor],
    28: [chirp(80), ceil], 31: [floor], 32: [chirp(160)], 34: [ceil], 36: [chirp(100)], 37: [floor], 40: [chirp(140), ceil], 43: [floor],
    44: [chirp(120)], 48: [chirp(90)],
    52: [chirp(150), floor], 55: [ceil],
    56: [chirp(110)], 58: [floor], 60: [chirp(150)], 61: [ceil], 64: [chirp(80), floor], 67: [ceil], 68: [chirp(130)], 70: [floor],
  } as Record<number, Spawn[]>,
};
