import type Phaser from 'phaser';

/** An enemy shot. Each kind has its own shape (M2 has the Thumper's ring). */
export interface EShot {
  kind: 'ring';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dead?: boolean;
}

/** One of your shots: notes from the craft, darts from the Echo's SAW. */
export interface PShot {
  kind: 'note' | 'saw';
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  dead?: boolean;
}

const GLOW = 0xff466e;
const DARK = 0x07060c;
const WHITE = 0xffffff;

/**
 * Enemy shots: a soft glow (drawn additively in `glow`), then the shape in solid white over a dark outline (in `g`,
 * which sits above every effect). Hollow shapes are a white stroke; filled ones a white fill.
 */
export function drawEnemyShots(shots: EShot[], glow: Phaser.GameObjects.Graphics, g: Phaser.GameObjects.Graphics, pulse: number) {
  glow.clear();
  g.clear();
  for (const s of shots) {
    if (s.kind === 'ring') {
      glow.fillStyle(GLOW, 0.28).fillCircle(s.x, s.y, 6.5 + pulse);
      g.lineStyle(1.6, DARK, 1).strokeCircle(s.x, s.y, 4 + pulse);
      g.lineStyle(0.9, WHITE, 1).strokeCircle(s.x, s.y, 4 + pulse);
    }
  }
}

/** Your shots: glow only, never white-on-dark, so they can't be mistaken for enemy fire. Drawn additively. */
export function drawPlayerShots(shots: PShot[], g: Phaser.GameObjects.Graphics) {
  g.clear();
  for (const s of shots) {
    if (s.kind === 'note') {
      g.fillStyle(0x78e6ff, 0.35).fillRect(s.x - 4, s.y - 1, 7, 2);
      g.fillStyle(0xdffaff, 1).fillRect(s.x - 3, s.y - 0.5, 5, 1);
    } else {
      // A dart: a sawtooth tooth pointing along its flight.
      const a = Math.atan2(s.vy, s.vx), c = Math.cos(a), sn = Math.sin(a);
      const p = (x: number, y: number) => [s.x + x * c - y * sn, s.y + x * sn + y * c] as const;
      const [ax, ay] = p(-5, 1.5), [bx, by] = p(2, -1.5), [cx, cy] = p(2, 1.5);
      g.lineStyle(2.4, 0x78e6ff, 0.3).beginPath().moveTo(ax, ay).lineTo(bx, by).lineTo(cx, cy).strokePath();
      g.lineStyle(0.8, 0xdffaff, 1).beginPath().moveTo(ax, ay).lineTo(bx, by).lineTo(cx, cy).strokePath();
    }
  }
}
