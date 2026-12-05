import type Phaser from 'phaser';
import { REST_BAR } from '../../stages/form';
import { Boss, DARK, WHITE, type Calls, type Point, type Volley } from './base';

const TAP = 0xc8d4ff;
/** The copies sit this far above and below; each repeats the boss's attack this many sixteenths later. */
const COPY_DY = [-58, 58];
const DELAY = [4, 8];

/**
 * Stage III's boss, the Repeater: a core in nested delay taps, with copies of itself above and below that fire what
 * it fired a beat later (phrase 2: a second copy, two beats later). The copies can't be hurt and don't stop shots.
 */
export class Repeater extends Boss {
  static readonly CALLS: Calls = {
    1: [{ 0: ['rings'], 8: ['rings'] }, { 2: ['needles'], 10: ['needles'] }, { 0: ['sweep'] }],
    // Phrase 2's needles are one call, so with its two copies it plays a round.
    2: [{ 0: ['rings'], 8: ['fan'] }, { 2: ['needles'] }, { 0: ['sweep'], 8: ['rings'] }],
  };
  protected readonly calls = Repeater.CALLS;
  protected shield = 26;
  /** Each copy: where it is (it moves with the boss), as a sweep's owner too. */
  readonly copies = COPY_DY.map((dy) => {
    const boss = this;
    return {
      get x() {
        return boss.x;
      },
      get y() {
        return boss.y + dy;
      },
      get dead() {
        return boss.dead;
      },
    };
  });
  /** Repeats waiting: the sixteenth, which copy, and the attack. */
  private pending: { at: number; copy: number; atk: string }[] = [];

  protected fire(atk: string, i: number, abs: number, craft: Point, out: Volley) {
    this.play(atk, this, i, abs, craft, out);
    // The second copy (phrase 2) repeats everything but the sweep and the fan: three lines, or three fans, at once
    // would be too many.
    const copies = this.phrase === 2 && atk !== 'sweep' && atk !== 'fan' ? 2 : 1;
    for (let c = 0; c < copies; c++) this.pending.push({ at: abs + DELAY[c], copy: c, atk });
  }

  private play(atk: string, from: (typeof this.copies)[number] | Boss, i: number, abs: number, craft: Point, out: Volley) {
    if (atk === 'rings') this.rings(out, from, craft, i, 3, 0.3);
    else if (atk === 'needles') this.needles(out, from, craft, i);
    else if (atk === 'fan') this.fan(out, from, craft, i);
    else this.sweep(out, from, craft, abs);
  }

  /** The copies' repeats come due; none in the rest bar, when the band drops to the kick. */
  protected after(abs: number, i: number, craft: Point, out: Volley) {
    const due = this.pending.filter((p) => p.at === abs);
    this.pending = this.pending.filter((p) => p.at > abs);
    if (this.open) return;
    for (const p of due) this.play(p.atk, this.copies[p.copy], i, abs, craft, out);
  }

  protected upcoming(abs: number) {
    return super.upcoming(abs) || (this.where(abs).pb !== REST_BAR && this.pending.some((p) => p.at === abs));
  }

  /** Nested squares turning slowly, the copies dotted at half strength; open, the squares spread and dot. */
  protected drawBody(g: Phaser.GameObjects.Graphics, time: number) {
    const o = this.openness;
    this.cables(g, time, this.x + 22, TAP);
    const square = (cx: number, cy: number, r: number, a: number, solid: boolean, alpha: number) => {
      const pts = [0, 1, 2, 3, 4].map((k) => ({ x: cx + Math.cos(a + (k * Math.PI) / 2) * r, y: cy + Math.sin(a + (k * Math.PI) / 2) * r }));
      if (!solid) {
        for (let k = 0; k < 4; k++) {
          for (let u = 0; u < 1; u += 0.12) g.fillStyle(TAP, alpha).fillRect(pts[k].x + (pts[k + 1].x - pts[k].x) * u - 0.5, pts[k].y + (pts[k + 1].y - pts[k].y) * u - 0.5, 1, 1);
        }
        return;
      }
      g.lineStyle(this.warn ? 2.6 : 2.2, DARK, 1).strokePoints(pts as Phaser.Math.Vector2[]);
      g.lineStyle(this.warn ? 1.4 : 0.9, this.warn ? WHITE : TAP, 1).strokePoints(pts as Phaser.Math.Vector2[]);
    };
    for (let k = 0; k < 3; k++) {
      const r = (16 + k * 6) * (1 + 0.4 * o), a = time * (0.4 - k * 0.25) + k;
      square(this.x, this.y, r, a, !this.open, 0.7);
      if (!this.open) for (const c of this.copies.slice(0, this.phrase === 2 ? 2 : 1)) square(c.x, c.y, r * 0.7, a, false, this.warn ? 1 : 0.5);
    }
  }

  protected drawCore(g: Phaser.GameObjects.Graphics) {
    super.drawCore(g, TAP);
  }
}
