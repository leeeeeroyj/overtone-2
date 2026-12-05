import type Phaser from 'phaser';
import { ESHOT } from '../../config';
import { Boss, DARK, WHITE, type Calls, type Point, type Volley } from './base';

const DECK = 0xffd27a;
/** The column's eight cells, px apart, centred on the core. */
const CELLS = 8, PITCH = 15;

/**
 * Stage IV's boss, the Playhead: a column of eight cells with a step light running down it. Each call is a lit cell
 * firing its programmed shot, one cell per two sixteenths (phrase 2: the light runs double, hopping two cells at a
 * time, down the even cells and then the odd). The column is its shield; only the core, in the middle, opens.
 */
export class Playhead extends Boss {
  /**
   * Phrase 1 runs the light down the column once a bar, every other sixteenth. Phrase 2 runs it twice as fast, firing
   * on every other sixteenth: a ring, then needles.
   */
  static readonly CALLS: Calls = {
    1: [
      { 0: ['ring'], 2: ['ring'], 4: ['ring'], 6: ['ring'], 8: ['ring'], 10: ['ring'], 12: ['ring'], 14: ['ring'] },
      { 2: ['needle'], 6: ['needle'], 10: ['needle'], 14: ['needle'] },
      { 0: ['sweep'], 8: ['square'], 12: ['square'] },
    ],
    2: [
      Object.fromEntries(Array.from({ length: 8 }, (_, k) => [k * 2, [k % 2 ? 'needle' : 'ring']])),
      { 2: ['needle'], 6: ['needle'], 10: ['needle'], 14: ['needle'] },
      { 0: ['sweep'], 4: ['square'], 8: ['square'], 12: ['square'] },
    ],
  };
  protected readonly calls = Playhead.CALLS;
  /** The cell the light is on (drawn white), or -1. */
  lit = -1;

  cellY(k: number) {
    return this.y + (k - (CELLS - 1) / 2) * PITCH;
  }

  /** The cell sixteenth `i` lights: down the column; in phrase 2 down the even cells, then the odd. */
  private cellAt(i: number) {
    return this.phrase === 2 ? (i - (i % 2)) % CELLS + (i >= CELLS ? 1 : 0) : Math.floor(i / 2);
  }

  protected fire(atk: string, i: number, abs: number, craft: Point, out: Volley) {
    const from = { x: this.x - 6, y: this.cellY(this.cellAt(i)) };
    if (atk === 'ring') {
      const a = Math.atan2(craft.y - from.y, craft.x - from.x), v = ESHOT.ring.speed * 0.85;
      out.shots.push({ kind: 'ring', x: from.x, y: from.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: ESHOT.ring.r });
      out.parts.push({ part: 'kick', i });
    } else if (atk === 'needle') this.needles(out, from, craft, i);
    else if (atk === 'square') this.fan(out, from, craft, i);
    else this.sweep(out, this, craft, abs);
  }

  protected after(_abs: number, i: number) {
    this.lit = this.open ? -1 : this.cellAt(i);
  }

  onShield(x: number, y: number, r: number) {
    return !this.open && Math.abs(x - this.x) < 10 + r && Math.abs(y - this.y) < (CELLS / 2) * PITCH + r;
  }

  /** The cells: outlined, the lit one filled white; open, they part from the core and dot. */
  protected drawBody(g: Phaser.GameObjects.Graphics, time: number) {
    const o = this.openness;
    this.cables(g, time, this.x + 10, DECK);
    g.lineStyle(2.2, DARK, 1).lineBetween(this.x, this.cellY(0) - 8, this.x, this.cellY(CELLS - 1) + 8);
    for (let k = 0; k < CELLS; k++) {
      if (k === 3 || k === 4) continue;
      const y = this.cellY(k) + Math.sign(k - 3.5) * o * 10, x = this.x - 6;
      if (this.open) {
        for (let u = 0; u < 12; u += 2) g.fillStyle(DECK, 0.7).fillRect(x + u, y - 5, 1, 1).fillRect(x + u, y + 5, 1, 1);
        continue;
      }
      g.fillStyle(DARK, 1).fillRect(x - 1, y - 6, 14, 12);
      if (k === this.lit) g.fillStyle(WHITE, 1).fillRect(x + 1, y - 4, 10, 8);
      g.lineStyle(this.warn ? 1.4 : 0.9, this.warn ? WHITE : DECK, 1).strokeRect(x, y - 5, 12, 10);
    }
    // The two middle cells are the core's shutters; the light passing them shows as a bar beside the core.
    if (!this.open && (this.lit === 3 || this.lit === 4)) g.fillStyle(WHITE, 1).fillRect(this.x - 16, this.cellY(this.lit) - 3, 3, 6);
  }

  protected drawCore(g: Phaser.GameObjects.Graphics) {
    super.drawCore(g, DECK);
  }
}
