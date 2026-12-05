import type Phaser from 'phaser';
import { HEIGHT, TERRAIN, TOP, WIDTH, type Look } from './config';

const TAU = Math.PI * 2;

/**
 * The floor and ceiling: one slow waveform, its height and how far it stands in set by the stage for each bar. The
 * same functions draw it and collide with it.
 */
export class Terrain {
  /** The wave's height now, px (eases towards the section's). */
  amp = TERRAIN.amp.INTRO;
  target = TERRAIN.amp.INTRO;
  /** How far the wave's centre lines stand in from the screen's edges, px (eases towards `insetTarget`). */
  inset = TERRAIN.inset;
  insetTarget = TERRAIN.inset;
  scroll = 0;
  time = 0;

  update(dt: number, scroll: number, time: number) {
    this.scroll = scroll;
    this.time = time;
    this.amp += (this.target - this.amp) * Math.min(1, dt * 2);
    this.inset += (this.insetTarget - this.inset) * Math.min(1, dt * 2);
  }

  private wave(x: number) {
    return this.amp * Math.sin((x + this.scroll) * (TAU / TERRAIN.wavelength) + this.time * 0.9);
  }

  /** The ceiling's lower edge at screen x. */
  ceilY(x: number) {
    return TOP + this.inset + this.amp + this.wave(x);
  }

  /** The floor's upper edge at screen x. */
  floorY(x: number) {
    return HEIGHT - this.inset - this.amp + this.wave(x);
  }

  /**
   * The edge's pixel row in each screen column (x + 0.5 sampled): the floor's top row or the ceiling's bottom row, in
   * whole design pixels like the sprites.
   */
  rows(top: boolean) {
    const f = top ? (x: number) => this.ceilY(x) : (x: number) => this.floorY(x);
    return Array.from({ length: WIDTH }, (_, x) => Math.round(f(x + 0.5)));
  }

  /**
   * A solid dark fill with a stepped, glowing pixel edge (`edge`, drawn additively), a softer row of pixels beside it
   * on the play side, and a row of dots that scroll with the world. Each run of columns at one height is one rect.
   */
  draw(fill: Phaser.GameObjects.Graphics, edge: Phaser.GameObjects.Graphics, look: Look) {
    for (const top of [true, false]) {
      const ys = this.rows(top), side = top ? 1 : -1;
      for (let x0 = 0; x0 < WIDTH; ) {
        const y = ys[x0];
        let x1 = x0 + 1;
        while (x1 < WIDTH && ys[x1] === y) x1++;
        const w = x1 - x0;
        fill.fillStyle(look.fill, 1).fillRect(x0, top ? TOP : y, w, top ? y - TOP + 1 : HEIGHT - y);
        edge.fillStyle(look.edge, 0.9).fillRect(x0, y, w, 1);
        edge.fillStyle(look.edge, 0.2).fillRect(x0, y + side, w, 1);
        // A step of more than a pixel gets a vertical run, so the edge stays joined.
        const next = ys[x1];
        if (x1 < WIDTH && Math.abs(next - y) > 1) {
          const a = Math.min(y, next) + 1;
          edge.fillStyle(look.edge, 0.9).fillRect(x1, a, 1, Math.max(y, next) - a);
        }
        x0 = x1;
      }
      edge.fillStyle(look.dots, 0.35);
      for (let x = -(this.scroll % 8); x < WIDTH; x += 8) {
        const c = Math.round(x);
        if (c >= 0) edge.fillRect(c, ys[c] - side * 4, 1, 1);
      }
    }
  }
}
