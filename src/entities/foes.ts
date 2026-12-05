import Phaser from 'phaser';
import { CHIRP, DEPTH, ESHOT, FACING, FOES, MOVE, SCROLL, SWEEP, WIDTH, type FoeKind } from '../config';
import type { Part } from '../parts';
import { rim } from '../sprites';
import type { Terrain } from '../terrain';
import type { EShot, Sweep } from './shots';

/** Which part each firing enemy plays. */
export const PART_OF: Partial<Record<FoeKind, Part>> = { thumper: 'kick', ticker: 'hat', clapper: 'snare', sweeper: 'bass', stepper: 'arp' };

export interface Foe {
  kind: FoeKind;
  hp: number;
  x: number;
  y: number;
  /** Chirps: the centre line they weave about, and their phase. Others: the height they were placed at. */
  y0: number;
  ph: number;
  age: number;
  /** Seconds left of the white flash from a hit. */
  hurt: number;
  /** White for the half-beat before it fires. */
  warn: boolean;
  /** Thumpers and Steppers sit on the floor or hang from the ceiling. */
  side?: 'floor' | 'ceil';
  /** Chirps: the formation they belong to. */
  form?: number;
  /** Flying the other way (in from the left, while the world scrolls backwards). */
  rev?: boolean;
  /** A machine's turret: the slot of the bar (0-15) its step light fires it on. */
  seq?: number;
  img: Phaser.GameObjects.Image;
  dead?: boolean;
}

/** What an enemy needs to know to move and aim. */
export interface Field {
  craft: { x: number; y: number };
  terrain: Terrain;
  /** The world's scroll: 1 forwards, -1 backwards. */
  dir: number;
}

export function makeFoe(scene: Phaser.Scene, kind: FoeKind, x: number, y: number, extra: Partial<Foe> = {}): Foe {
  const face = FACING[kind] ?? {};
  const img = scene.add.image(x, y, rim(kind)).setDepth(DEPTH.foes).setScale(FOES[kind].sc).setAngle(face.angle ?? 0);
  // Hanging from the ceiling mirrors it top to bottom on screen: a quarter-turned sprite flips across its own x.
  // Flying the other way, a quarter-turned sprite turns the other way; any other is mirrored left to right.
  const ceil = extra.side === 'ceil', turned = Math.abs(face.angle ?? 0) === 90, rev = !!extra.rev;
  if (rev && turned) img.setAngle(-(face.angle ?? 0));
  img.setFlipY(!!face.flipY !== (ceil && !turned)).setFlipX((ceil && turned) !== (rev && turned) || (rev && !turned));
  return { kind, hp: FOES[kind].hp, x, y, y0: y, ph: 0, age: 0, hurt: 0, warn: false, img, ...extra };
}

/** A flock of Chirps, in a line from just off the right edge. */
export function chirpFlock(scene: Phaser.Scene, y: number, form: number, rev = false): Foe[] {
  return Array.from({ length: 5 }, (_, n) =>
    makeFoe(scene, 'chirp', rev ? -12 - n * CHIRP.gap : WIDTH + 12 + n * CHIRP.gap, y, { ph: n * 0.7, form, rev }));
}

/** Sets a floor or ceiling enemy on the terrain. */
export function ground(f: Foe, terrain: Terrain) {
  if (f.side === 'floor') f.y = terrain.floorY(f.x) - 7;
  else if (f.side === 'ceil') f.y = terrain.ceilY(f.x) + 7;
}

/** Each kind's flight. Flyers going the other way mirror theirs; floor and ceiling ones move with the world. */
export function moveFoe(f: Foe, dt: number, field: Field) {
  const c = field.craft, way = f.rev ? -1 : 1;
  switch (f.kind) {
    case 'chirp':
      f.x -= CHIRP.speed * way * dt;
      f.y = f.y0 + CHIRP.wave * Math.sin(f.ph + f.age * CHIRP.rate);
      return;
    case 'ticker': {
      // Drifts towards your height, with a mosquito's wobble.
      const m = MOVE.ticker;
      f.x -= m.speed * way * dt;
      f.y0 += Phaser.Math.Clamp(c.y - f.y0, -m.track * dt, m.track * dt);
      f.y = f.y0 + m.wobble * Math.sin(f.age * 7);
      return;
    }
    case 'clapper':
      f.x -= MOVE.clapper.speed * way * dt;
      f.y = f.y0 + MOVE.clapper.bob * Math.sin(f.age * 1.6);
      return;
    case 'sweeper': {
      // Glides in, holds its place, then leaves.
      const m = MOVE.sweeper;
      if (f.age > m.hold) f.x -= m.leave * dt;
      else if (f.x > m.holdX) f.x = Math.max(m.holdX, f.x - m.enter * dt);
      f.y = f.y0 + 6 * Math.sin(f.age * 0.8);
      return;
    }
    case 'stepper':
      f.x -= (SCROLL * field.dir + MOVE.stepper.walk * way) * dt;
      ground(f, field.terrain);
      return;
    case 'carrier':
      f.x -= MOVE.carrier.speed * way * dt;
      f.y = f.y0 + MOVE.carrier.bob * Math.sin(f.age * 1.2);
      return;
    default:
      f.x -= SCROLL * field.dir * dt;
      ground(f, field.terrain);
  }
}

/**
 * An enemy's shot for its part, at step `step` of the bar (`abs`, the absolute sixteenth, dates a sweep): every
 * shot aimed where the craft is now.
 */
export function fireFoe(f: Foe, step: number, abs: number, field: Field): { shots: EShot[]; sweep?: Sweep } {
  const c = field.craft, a = Math.atan2(c.y - f.y, c.x - f.x);
  const vel = (ang: number, v: number) => ({ vx: Math.cos(ang) * v, vy: Math.sin(ang) * v });
  switch (f.kind) {
    case 'thumper':
      return { shots: [{ kind: 'ring', x: f.x, y: f.y, ...vel(a, ESHOT.ring.speed), r: ESHOT.ring.r }] };
    case 'ticker': {
      const { n, gap, speed, r } = ESHOT.needle;
      // In a line along the aim: the first leads, the others follow `gap` px behind each other.
      return { shots: Array.from({ length: n }, (_, k) => ({ kind: 'needle' as const, x: f.x - Math.cos(a) * gap * k, y: f.y - Math.sin(a) * gap * k, ...vel(a, speed), r })) };
    }
    case 'clapper':
      return { shots: ESHOT.square.fan.map((d) => ({ kind: 'square' as const, x: f.x, y: f.y, ...vel(a + d, ESHOT.square.speed), r: ESHOT.square.r })) };
    case 'stepper': {
      // Thrown to land on the craft: the three of a bar take a little longer each, so they spread.
      const { flight, gravity, r } = ESHOT.tri;
      const T = flight * (1 + (step - 12) * 0.12), g = f.side === 'ceil' ? -gravity : gravity;
      const vx = (c.x - f.x) / T, vy = (c.y - f.y - 0.5 * g * T * T) / T;
      return { shots: [{ kind: 'tri', x: f.x, y: f.y, vx, vy, g, r }] };
    }
    case 'sweeper': {
      // Turns through `arc` across where the craft is now, alternating direction.
      const dir = Math.floor(abs / 32) % 2 ? 1 : -1;
      return { shots: [], sweep: { foe: f, start: abs, a0: a - (dir * SWEEP.arc) / 2, a1: a + (dir * SWEEP.arc) / 2, angle: a - (dir * SWEEP.arc) / 2, solid: false } };
    }
    default:
      return { shots: [] };
  }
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
