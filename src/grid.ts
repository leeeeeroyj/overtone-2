import type Phaser from 'phaser';
import { GRID, HEIGHT, TOP, WIDTH } from './config';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/**
 * The spring grid behind the action: a lattice of nodes that kills, charges and the kick push around, each pulled
 * back to its rest point and towards its neighbours' displacement, so a push ripples out and settles. It scrolls at
 * half the world's speed; columns leaving on the left come back on the right at rest.
 */
export class SpringGrid {
  readonly cols = Math.ceil(WIDTH / GRID.size) + 2;
  readonly rows = Math.floor((HEIGHT - TOP) / GRID.size) + 1;
  readonly dx: Float32Array;
  readonly dy: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private col = 0;
  /** The world scroll, px. */
  private scroll = 0;

  constructor() {
    const n = this.cols * this.rows;
    this.dx = new Float32Array(n);
    this.dy = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
  }

  private get offset() {
    return ((this.scroll * 0.5) % GRID.size + GRID.size) % GRID.size;
  }

  /** A node's rest position on screen. */
  restX(c: number) {
    return c * GRID.size - this.offset;
  }
  restY(r: number) {
    return TOP + r * GRID.size;
  }

  /** Pushes nodes within `radius` of (x, y) outwards, `strength` px/s at the centre falling to 0 at the rim. */
  impulse(x: number, y: number, strength: number, radius: number) {
    const { cols, rows } = this;
    for (let c = 0; c < cols; c++) {
      const nx = this.restX(c);
      if (Math.abs(nx - x) > radius) continue;
      for (let r = 0; r < rows; r++) {
        const ddx = nx - x, ddy = this.restY(r) - y, d = Math.hypot(ddx, ddy) || 1;
        if (d >= radius) continue;
        const f = strength * (1 - d / radius), i = c * rows + r;
        this.vx[i] += (ddx / d) * f;
        this.vy[i] += (ddy / d) * f;
      }
    }
  }

  /**
   * A steady push for `dt` s, (fx, fy) px/s² at (x, y) falling to 0 at `radius`: the craft's wake, which bends the
   * grid behind it as it flies.
   */
  push(x: number, y: number, fx: number, fy: number, radius: number, dt: number) {
    const { cols, rows } = this;
    for (let c = 0; c < cols; c++) {
      const nx = this.restX(c);
      if (Math.abs(nx - x) > radius) continue;
      for (let r = 0; r < rows; r++) {
        const d = Math.hypot(nx - x, this.restY(r) - y);
        if (d >= radius) continue;
        const f = (1 - d / radius) * dt, i = c * rows + r;
        this.vx[i] += fx * f;
        this.vy[i] += fy * f;
      }
    }
  }

  /** Every node at rest. */
  reset() {
    for (const a of [this.dx, this.dy, this.vx, this.vy]) a.fill(0);
  }

  /** The largest displacement of any node, px (the tests watch it). */
  maxDisplacement() {
    let m = 0;
    for (let i = 0; i < this.dx.length; i++) m = Math.max(m, Math.abs(this.dx[i]), Math.abs(this.dy[i]));
    return m;
  }

  update(dt: number, scroll: number) {
    this.scroll = scroll;
    const { cols, rows, dx, dy, vx, vy } = this;
    const col = Math.floor((scroll * 0.5) / GRID.size);
    // Columns scrolled off the left come back on the right, at rest.
    for (; this.col < col; this.col++) {
      for (const a of [dx, dy, vx, vy]) {
        a.copyWithin(0, rows);
        a.fill(0, (cols - 1) * rows);
      }
    }
    const k = GRID.stiffness, c2 = GRID.coupling, damp = Math.max(0, 1 - GRID.damping * dt);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const i = c * rows + r;
        let ax = 0, ay = 0, n = 0;
        if (c > 0) { ax += dx[i - rows]; ay += dy[i - rows]; n++; }
        if (c < cols - 1) { ax += dx[i + rows]; ay += dy[i + rows]; n++; }
        if (r > 0) { ax += dx[i - 1]; ay += dy[i - 1]; n++; }
        if (r < rows - 1) { ax += dx[i + 1]; ay += dy[i + 1]; n++; }
        vx[i] = (vx[i] + (-k * dx[i] + c2 * (ax / n - dx[i])) * dt) * damp;
        vy[i] = (vy[i] + (-k * dy[i] + c2 * (ay / n - dy[i])) * dt) * damp;
      }
    }
    const m = GRID.maxDisplace;
    for (let i = 0; i < dx.length; i++) {
      dx[i] = clamp(dx[i] + vx[i] * dt, -m, m);
      dy[i] = clamp(dy[i] + vy[i] * dt, -m, m);
    }
  }

  /** Draws the lattice: `base` alpha everywhere, brighter where it's displaced. */
  draw(g: Phaser.GameObjects.Graphics, color: number, base: number) {
    const { cols, rows, dx, dy } = this;
    const px = (c: number, r: number) => this.restX(c) + dx[c * rows + r];
    const py = (c: number, r: number) => this.restY(r) + dy[c * rows + r];
    const glow = (i: number) => Math.min(0.6, (Math.abs(dx[i]) + Math.abs(dy[i])) * 0.09);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = c * rows + r, a = base + glow(i);
        g.lineStyle(0.5, color, a);
        if (c < cols - 1) g.lineBetween(px(c, r), py(c, r), px(c + 1, r), py(c + 1, r));
        if (r < rows - 1) g.lineBetween(px(c, r), py(c, r), px(c, r + 1), py(c, r + 1));
      }
    }
  }
}
