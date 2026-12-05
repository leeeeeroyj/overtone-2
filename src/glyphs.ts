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
