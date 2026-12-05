import type Phaser from 'phaser';
import type { Wave } from './config';

type Pt = { x: number; y: number };

/**
 * Each waveform's glyph, told apart by shape alone: SAW two ramps and drops, SQUARE a pulse, SINE one period.
 * Drawn with a dark outline at scale `k`, centred on (x, y).
 */
export function glyph(g: Phaser.GameObjects.Graphics, wave: Wave, x: number, y: number, color: number, k = 1) {
  const pts = shape(wave).map((q) => ({ x: x + q.x * k, y: y + q.y * k }));
  for (const [w, c] of [[2.2 * k, 0x000000], [k, color]] as const) g.lineStyle(w, c).strokePoints(pts as Phaser.Math.Vector2[]);
}

function shape(wave: Wave): Pt[] {
  switch (wave) {
    case 'saw':
      return [{ x: -4, y: 2.5 }, { x: 0, y: -2.5 }, { x: 0, y: 2.5 }, { x: 4, y: -2.5 }, { x: 4, y: 2.5 }];
    case 'square':
      return [{ x: -4, y: 2.5 }, { x: -2, y: 2.5 }, { x: -2, y: -2.5 }, { x: 2, y: -2.5 }, { x: 2, y: 2.5 }, { x: 4, y: 2.5 }];
    case 'sine':
      return Array.from({ length: 13 }, (_, i) => ({ x: -4 + (i / 12) * 8, y: -2.5 * Math.sin((i / 12) * Math.PI * 2) }));
  }
}

/** The speaker: a cone, with two sound waves when on, or a cross when muted (shape, not colour). */
export function speaker(g: Phaser.GameObjects.Graphics, x: number, y: number, muted: boolean, color: number, k = 1) {
  g.fillStyle(color, 1).fillRect(x - 4 * k, y - 1.5 * k, 2 * k, 3 * k).fillTriangle(x - 2 * k, y - 1.5 * k, x + 1 * k, y - 4 * k, x - 2 * k, y + 1.5 * k);
  g.fillTriangle(x - 2 * k, y + 1.5 * k, x + 1 * k, y - 4 * k, x + 1 * k, y + 4 * k);
  g.lineStyle(0.8 * k, color, 1);
  if (muted) {
    g.lineBetween(x + 2.5 * k, y - 2 * k, x + 5.5 * k, y + 2 * k).lineBetween(x + 2.5 * k, y + 2 * k, x + 5.5 * k, y - 2 * k);
    return;
  }
  for (const r of [3, 5.5]) g.beginPath().arc(x + 1 * k, y, r * k, -0.7, 0.7).strokePath();
}
