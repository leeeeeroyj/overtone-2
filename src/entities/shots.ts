import type Phaser from 'phaser';
import { SWEEP } from '../config';

/** An enemy shot. Each part has its own shape: ring (kick), needle (hat), square (snare), triangle (arpeggio). */
export interface EShot {
  kind: 'ring' | 'needle' | 'square' | 'tri';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Triangles fall towards their side, px/s². */
  g?: number;
  dead?: boolean;
}

/**
 * The Sweeper's line, from `start` (the absolute sixteenth it fired on): dotted and harmless for SWEEP.dotted
 * sixteenths, then solid, turning from `a0` to `a1`.
 */
export interface Sweep {
  /** What fires it: a Sweeper or a boss. The line ends if it dies. */
  foe: { x: number; y: number; dead?: boolean };
  start: number;
  a0: number;
  a1: number;
  angle: number;
  solid: boolean;
  dead?: boolean;
}

/** One of your shots: notes from the craft and Voices; from the Echo, the waveform's darts, pulses or strands. */
export interface PShot {
  kind: 'note' | 'saw' | 'square' | 'sine';
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  /** Square pulses: bounces left off the floor and ceiling. */
  bounces?: number;
  /** Sine strands: the line they wind about, their phase, height and how far they've gone. */
  y0?: number;
  ph?: number;
  amp?: number;
  dist?: number;
  dead?: boolean;
}

/** The charge's beam: it sweeps out from x0, piercing, wiping enemy shots in its path. */
export interface Beam {
  x0: number;
  head: number;
  tail: number;
  y: number;
  w: number;
  dmg: number;
  tier: number;
  resonant: boolean;
  /** What it has already hit (each enemy or boss once). */
  hit: Set<object>;
}

const GLOW = 0xff466e;
const DARK = 0x07060c;
const WHITE = 0xffffff;
const CYAN = 0x78e6ff;
const PALE = 0xdffaff;

/** A triangle of radius r pointing along angle a. */
const tri = (x: number, y: number, a: number, r: number) =>
  [0, 2.3, -2.3].map((d) => [x + Math.cos(a + d) * r * (d ? 0.9 : 1.3), y + Math.sin(a + d) * r * (d ? 0.9 : 1.3)] as const);

/** A diamond `len` px from its centre to each point and `w` px to each side, along angle a. */
function sliver(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, len: number, w: number, color: number) {
  const c = Math.cos(a), sn = Math.sin(a);
  g.fillStyle(color, 1);
  g.fillTriangle(x + c * len, y + sn * len, x - sn * w, y + c * w, x + sn * w, y - c * w);
  g.fillTriangle(x - c * len, y - sn * len, x - sn * w, y + c * w, x + sn * w, y - c * w);
}

/**
 * Enemy shots: a soft glow (drawn additively in `glow`), then the shape in solid white over a dark outline (in `g`,
 * which sits above every effect). Hollow shapes are a white stroke; filled ones a white fill.
 */
export function drawEnemyShots(shots: EShot[], sweeps: Sweep[], glow: Phaser.GameObjects.Graphics, g: Phaser.GameObjects.Graphics, pulse: number) {
  glow.clear();
  g.clear();
  for (const s of shots) {
    if (s.kind === 'needle') {
      // A needle's glow is a streak along it, so three in a line read as a line, not a chain of beads.
      const a = Math.atan2(s.vy, s.vx), dx = Math.cos(a) * 3.5, dy = Math.sin(a) * 3.5;
      glow.lineStyle(3.5, GLOW, 0.3).lineBetween(s.x - dx, s.y - dy, s.x + dx, s.y + dy);
    } else glow.fillStyle(GLOW, 0.28).fillCircle(s.x, s.y, s.kind === 'ring' ? 6.5 + pulse : 4.5);
    if (s.kind === 'ring') {
      g.lineStyle(1.6, DARK, 1).strokeCircle(s.x, s.y, 4 + pulse);
      g.lineStyle(0.9, WHITE, 1).strokeCircle(s.x, s.y, 4 + pulse);
    } else if (s.kind === 'needle') {
      // A sliver pointed at both ends (your notes are blunt dashes).
      const a = Math.atan2(s.vy, s.vx);
      sliver(g, s.x, s.y, a, 4.6, 1.7, DARK);
      sliver(g, s.x, s.y, a, 3.6, 0.8, WHITE);
    } else if (s.kind === 'square') {
      g.fillStyle(DARK, 1).fillRect(s.x - 2.5, s.y - 2.5, 5, 5);
      g.fillStyle(WHITE, 1).fillRect(s.x - 1.6, s.y - 1.6, 3.2, 3.2);
    } else {
      const a = Math.atan2(s.vy, s.vx);
      const [o1, o2, o3] = tri(s.x, s.y, a, 3.4), [p1, p2, p3] = tri(s.x, s.y, a, 2.3);
      g.fillStyle(DARK, 1).fillTriangle(o1[0], o1[1], o2[0], o2[1], o3[0], o3[1]);
      g.fillStyle(WHITE, 1).fillTriangle(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    }
  }
  for (const w of sweeps) {
    const { x, y } = w.foe, c = Math.cos(w.angle), sn = Math.sin(w.angle), L = SWEEP.length;
    if (w.solid) {
      glow.lineStyle(5, GLOW, 0.3).lineBetween(x, y, x + c * L, y + sn * L);
      g.lineStyle(3, DARK, 1).lineBetween(x, y, x + c * L, y + sn * L);
      g.lineStyle(1.2, WHITE, 1).lineBetween(x, y, x + c * L, y + sn * L);
    } else {
      // The telegraph: the line it starts on, dotted, and the arc it will turn through, near the Sweeper.
      for (let d = 14; d < L; d += 6) {
        g.fillStyle(DARK, 1).fillRect(x + c * d - 1.2, y + sn * d - 1.2, 2.4, 2.4);
        g.fillStyle(WHITE, 1).fillRect(x + c * d - 0.6, y + sn * d - 0.6, 1.2, 1.2);
      }
      for (let k = 0; k <= 8; k++) {
        const a = w.a0 + ((w.a1 - w.a0) * k) / 8;
        g.fillStyle(WHITE, 0.8).fillRect(x + Math.cos(a) * 30 - 0.5, y + Math.sin(a) * 30 - 0.5, 1, 1);
      }
    }
  }
}

/** Your shots: glow only, never white-on-dark, so they can't be mistaken for enemy fire. Drawn additively. */
export function drawPlayerShots(shots: PShot[], g: Phaser.GameObjects.Graphics) {
  g.clear();
  for (const s of shots) {
    if (s.kind === 'note') {
      g.fillStyle(CYAN, 0.35).fillRect(s.x - 4, s.y - 1, 7, 2);
      g.fillStyle(PALE, 1).fillRect(s.x - 3, s.y - 0.5, 5, 1);
    } else if (s.kind === 'saw') {
      // A dart: a sawtooth tooth pointing along its flight.
      const a = Math.atan2(s.vy, s.vx), c = Math.cos(a), sn = Math.sin(a);
      const p = (x: number, y: number) => [s.x + x * c - y * sn, s.y + x * sn + y * c] as const;
      const [ax, ay] = p(-5, 1.5), [bx, by] = p(2, -1.5), [cx, cy] = p(2, 1.5);
      g.lineStyle(2.4, CYAN, 0.3).beginPath().moveTo(ax, ay).lineTo(bx, by).lineTo(cx, cy).strokePath();
      g.lineStyle(0.8, PALE, 1).beginPath().moveTo(ax, ay).lineTo(bx, by).lineTo(cx, cy).strokePath();
    } else if (s.kind === 'square') {
      // A pulse: a square wave's step, as an open box.
      g.lineStyle(2.4, CYAN, 0.3).strokeRect(s.x - 2.5, s.y - 2.5, 5, 5);
      g.lineStyle(0.8, PALE, 1).strokeRect(s.x - 2, s.y - 2, 4, 4);
    } else {
      // A strand: the last 14 px of its sine curve.
      const pts: { x: number; y: number }[] = [];
      for (let k = 0; k <= 7; k++) {
        const d = Math.max(0, s.dist! - k * 2);
        pts.push({ x: s.x - k * 2 * Math.sign(s.vx), y: s.y0! + s.amp! * Math.sin(s.ph! + d * 0.09) });
      }
      g.lineStyle(2.4, CYAN, 0.3).strokePoints(pts as Phaser.Math.Vector2[]);
      g.lineStyle(0.9, PALE, 1).strokePoints(pts as Phaser.Math.Vector2[]);
    }
  }
}

/** Beams: a glowing bar with a white core and two strands winding round it; a resonant one has rings across it too. */
export function drawBeams(beams: Beam[], g: Phaser.GameObjects.Graphics, time: number) {
  for (const b of beams) {
    const len = b.head - b.tail;
    if (len <= 0) continue;
    const h = b.w / 2;
    g.fillStyle(CYAN, 0.25).fillRect(b.tail, b.y - h, len, b.w);
    g.fillStyle(CYAN, 0.6).fillRect(b.tail, b.y - h * 0.45, len, h * 0.9);
    g.fillStyle(PALE, 1).fillRect(b.tail, b.y - h * 0.18, len, h * 0.36);
    for (const ph of [0, Math.PI]) {
      const pts: { x: number; y: number }[] = [];
      for (let x = b.tail; x <= b.head; x += 1.5) pts.push({ x, y: b.y + h * Math.sin(x * 0.18 - time * 22 + ph) });
      if (pts.length > 1) g.lineStyle(0.75, PALE, 0.7).strokePoints(pts as Phaser.Math.Vector2[]);
    }
    if (b.resonant) {
      const step = 14;
      g.lineStyle(0.6, PALE, 0.9);
      for (let x = b.tail + ((((-time * 120) % step) + step) % step); x < b.head; x += step) g.strokeEllipse(x, b.y, 3.2, 2 * (h + 1));
    }
  }
}
