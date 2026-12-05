import type Phaser from 'phaser';
import { COLORS, DEPTH, PICKUP, VOICE, WAVE_ORDER, type Wave } from '../config';
import { glyph } from '../glyphs';

/** A Patch (the crystal: three facets, one per waveform) or a Voice, dropped by a Carrier. */
export interface Pickup {
  kind: 'patch' | 'voice';
  x: number;
  y: number;
  t: number;
  img: Phaser.GameObjects.Image;
  dead?: boolean;
}

export function makePickup(scene: Phaser.Scene, kind: Pickup['kind'], x: number, y: number): Pickup {
  const img = scene.add.image(x, y, kind).setDepth(DEPTH.pickups);
  if (kind === 'patch') img.setAlpha(0.45).setScale(1.5);
  else img.setScale(VOICE.scale);
  return { kind, x, y, t: 0, img };
}

/** The facet level with height y: the one you'd take flying in there. */
export function facetAt(p: Pickup, y: number): Wave {
  const k = Math.round((y - p.y) / PICKUP.facet) + 1;
  return WAVE_ORDER[Math.max(0, Math.min(2, k))];
}

/** Is the craft at (x, y) touching it? A Patch is as tall as its three facets. */
export function touches(p: Pickup, x: number, y: number) {
  const tall = p.kind === 'patch' ? PICKUP.facet * 1.5 : PICKUP.catch;
  return Math.abs(x - p.x) < PICKUP.catch && Math.abs(y - p.y) < tall;
}

/** Drifts with the world, bobbing. */
export function movePickup(p: Pickup, dt: number, dir = 1) {
  p.t += dt;
  p.x -= PICKUP.drift * dir * dt;
  p.y += Math.sin(p.t * 2.5) * 5 * dt;
}

/**
 * A Patch: the crystal behind three facet boxes in a column, SAW / SQUARE / SINE, each with its glyph. The facet
 * level with the craft (`craftY`) is outlined solid, the others dotted. A Voice is its sprite with a soft halo.
 */
export function drawPickup(p: Pickup, g: Phaser.GameObjects.Graphics, craftY: number) {
  const x = Math.round(p.x), y = Math.round(p.y);
  p.img.setPosition(x, y);
  if (p.kind === 'voice') {
    g.fillStyle(COLORS.ink, 0.12).fillCircle(x, y, 7);
    return;
  }
  const on = facetAt(p, craftY);
  WAVE_ORDER.forEach((w, k) => {
    const fy = y + (k - 1) * PICKUP.facet;
    g.fillStyle(0x0c0a1e, 0.85).fillRect(x - 6, fy - 4.5, 12, 9);
    if (w === on) g.lineStyle(1.4, COLORS.ink, 1).strokeRect(x - 6, fy - 4.5, 12, 9);
    else for (let d = 0; d < 42; d += 3) dot(g, x - 6, fy - 4.5, 12, 9, d);
    glyph(g, w, x, fy, COLORS.ink, 0.8);
  });
}

/** One dot `d` px round a rectangle's edge. */
function dot(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, d: number) {
  const [px, py] = d < w ? [x + d, y] : d < w + h ? [x + w, y + d - w] : d < 2 * w + h ? [x + w - (d - w - h), y + h] : [x, y + h - (d - 2 * w - h)];
  g.fillStyle(COLORS.dim, 0.9).fillRect(px - 0.4, py - 0.4, 0.8, 0.8);
}
