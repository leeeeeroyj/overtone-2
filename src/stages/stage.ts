import type { FoeKind } from '../config';
import type { Song } from '../music';

/**
 * A spawn: a flock of Chirps or any other enemy at height y, or a floor or ceiling one (Thumpers, Steppers) on its
 * side. Each comes in from just off the right edge.
 */
export type Spawn = { kind: FoeKind; y: number } | { kind: Extract<FoeKind, 'thumper' | 'stepper'>; side: 'floor' | 'ceil' };

/** A stage: its name, its song, what arrives on each bar of the song form, and its boss's name. */
export interface Stage {
  numeral: string;
  name: string;
  song: Song;
  spawns: Record<number, Spawn[]>;
  boss: string;
}
