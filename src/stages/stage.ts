import { TERRAIN, type FoeKind, type Look } from '../config';
import type { SectionName } from './form';
import type { Song } from '../music';
import type { Section } from './form';

/**
 * A spawn: a flock of Chirps or any other enemy at height y, or a floor or ceiling one (Thumpers, Steppers) on its
 * side, each from just off the right edge (the left, while the world scrolls backwards); or a machine on the floor,
 * `turrets` long, `gap` px apart, whose turrets fire as its step light passes them.
 */
export type Spawn =
  | { kind: FoeKind; y: number }
  | { kind: Extract<FoeKind, 'thumper' | 'stepper'>; side: 'floor' | 'ceil' }
  | { kind: 'machine'; turrets: number; gap: number };

/** The floor and ceiling for a bar: the wave's height, how far it stands in, and whether it jumps there at once. */
export interface Shape {
  amp: number;
  inset: number;
  snap?: boolean;
}

/** A stage: its name, song, look, what arrives on each bar of the song form, its boss, and its set piece's rules. */
export interface Stage {
  numeral: string;
  name: string;
  song: Song;
  look: Look;
  /** The look for the drops and the boss, if it changes there. */
  dropLook?: Look;
  spawns: Record<number, Spawn[]>;
  boss: string;
  /** The terrain per bar (the default: TERRAIN.amp by section, at TERRAIN.inset). */
  shape?(sec: Section): Shape;
  /** The world scrolls backwards in these sections, and the enemies you let past come back. */
  reverse?(sec: Section): boolean;
  /** Machines' step light: slots it moves per sixteenth. */
  playhead?(sec: Section): number;
  /** A line under the section's banner as it starts, saying what's new. */
  hints?: Partial<Record<SectionName, string>>;
}

/** Script helpers: a flyer at height y, a Chirp flock, one on the floor or the ceiling, a machine. */
export const at = (kind: Exclude<FoeKind, 'thumper' | 'stepper'>, y: number): Spawn => ({ kind, y });
export const chirp = (y: number) => at('chirp', y);
export const floor = (kind: 'thumper' | 'stepper'): Spawn => ({ kind, side: 'floor' });
export const ceil = (kind: 'thumper' | 'stepper'): Spawn => ({ kind, side: 'ceil' });
export const machine = (turrets: number, gap: number): Spawn => ({ kind: 'machine', turrets, gap });

/** The terrain every stage has unless it shapes its own: the wave's height by section. */
export const plainShape = (sec: Section): Shape => ({ amp: TERRAIN.amp[sec.name] ?? TERRAIN.amp.DROP, inset: TERRAIN.inset });
