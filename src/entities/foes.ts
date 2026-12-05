import Phaser from 'phaser';
import { CHIRP, DEPTH, FACING, FOES, WIDTH, type FoeKind } from '../config';
import type { Part } from '../parts';
import { rim } from '../sprites';

/** Which part each firing enemy plays. */
export const PART_OF: Partial<Record<FoeKind, Part>> = { thumper: 'kick' };

export interface Foe {
  kind: FoeKind;
  hp: number;
  x: number;
  y: number;
  /** Chirps: the centre line they weave about, and their phase. */
  y0: number;
  ph: number;
  age: number;
  /** Seconds left of the white flash from a hit. */
  hurt: number;
  /** White for the half-beat before it fires. */
  warn: boolean;
  /** Thumpers sit on the floor or hang from the ceiling. */
  side?: 'floor' | 'ceil';
  /** Chirps: the formation they belong to. */
  form?: number;
  img: Phaser.GameObjects.Image;
  dead?: boolean;
}

export function makeFoe(scene: Phaser.Scene, kind: FoeKind, x: number, y: number, extra: Partial<Foe> = {}): Foe {
  const face = FACING[kind] ?? {};
  const img = scene.add.image(x, y, rim(kind)).setDepth(DEPTH.foes).setScale(FOES[kind].sc).setAngle(face.angle ?? 0);
  img.setFlipY(!!face.flipY !== (extra.side === 'ceil'));
  return { kind, hp: FOES[kind].hp, x, y, y0: y, ph: 0, age: 0, hurt: 0, warn: false, img, ...extra };
}

/** A flock of Chirps, in a line from just off the right edge. */
export function chirpFlock(scene: Phaser.Scene, y: number, form: number): Foe[] {
  return Array.from({ length: 5 }, (_, n) => makeFoe(scene, 'chirp', WIDTH + 12 + n * CHIRP.gap, y, { ph: n * 0.7, form }));
}

/** White while warning or just hit (a fill tint keeps the sprite's shape). */
export function syncFoeImage(f: Foe) {
  const white = f.warn || f.hurt > 0;
  f.img.setPosition(Math.round(f.x), Math.round(f.y));
  if (white !== (f.img.tintMode === Phaser.TintModes.FILL)) {
    if (white) f.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else f.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }
}
