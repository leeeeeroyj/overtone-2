import type Phaser from 'phaser';
import { HEIGHT, TOP } from '../../config';
import { Boss, DARK, WHITE, type Calls, type Point, type Volley } from './base';

const LENS = 0x9fffd8;
/** Where each curtain's notch falls, as a fraction of the cave's height: it sweeps down and back up. */
const NOTCH = [0.5, 0.35, 0.2, 0.35, 0.5, 0.65, 0.8, 0.65];

/**
 * Stage II's boss, Resonance: a core in a resonant filter's lens. Its call is a wall of squares with a notch in it
 * that sweeps the cave from curtain to curtain (fly through the notch); then needles from the lens's tips, and the
 * bass's sweep. Phrase 2 doubles the walls, fires the second needles from both tips, and adds the arpeggio's throws.
 */
export class Resonance extends Boss {
  static readonly CALLS: Calls = {
    1: [{ 0: ['notch'] }, { 2: ['needles'], 10: ['needles'] }, { 0: ['sweep'], 8: ['notch'] }],
    2: [
      { 0: ['notch'], 8: ['notch'] },
      { 2: ['needles'], 10: ['needles'], 12: ['throw'], 13: ['throw'], 14: ['throw'] },
      { 0: ['sweep'], 8: ['notch'] },
    ],
  };
  protected readonly calls = Resonance.CALLS;
  protected shield = 28;
  private notches = 0;

  protected fire(atk: string, i: number, abs: number, craft: Point, out: Volley) {
    if (atk === 'notch') {
      const f = NOTCH[this.notches++ % NOTCH.length];
      this.curtain(out, this.x - 34, TOP + 30 + f * (HEIGHT - TOP - 60), i);
    } else if (atk === 'needles') {
      for (const s of this.phrase === 2 && i >= 8 ? [-1, 1] : [i < 8 ? -1 : 1]) this.needles(out, { x: this.x, y: this.y + s * 30 }, craft, i);
    } else if (atk === 'throw') this.throwTri(out, { x: this.x, y: this.y + 30 }, craft, i);
    else this.sweep(out, this, craft, abs);
  }

  /** The lens: three nested almond outlines, each a resonant peak mirrored, swelling apart and dotted when open. */
  protected drawBody(g: Phaser.GameObjects.Graphics, time: number) {
    const { x, y } = this, o = this.openness;
    this.cables(g, time, x + 20, LENS);
    for (let k = 0; k < 3; k++) {
      const h = (16 + k * 7) * (1 + 0.5 * o), w = (8 + k * 6) * (1 + 0.4 * o);
      const pts: { x: number; y: number }[] = [];
      for (let s = 0; s <= 40; s++) {
        const th = (s / 40) * Math.PI * 2, q = 1 + 0.25 * Math.sin(time * 3 + k) * Math.exp(-((Math.sin(th) * 3) ** 2));
        pts.push({ x: x + Math.cos(th) * w * q, y: y + Math.sin(th) * h });
      }
      if (this.open) {
        for (let s = 0; s < pts.length; s += 2) g.fillStyle(LENS, 0.7).fillRect(pts[s].x - 0.5, pts[s].y - 0.5, 1, 1);
        continue;
      }
      g.lineStyle(this.warn ? 2.6 : 2.2, DARK, 1).strokePoints(pts as Phaser.Math.Vector2[]);
      g.lineStyle(this.warn ? 1.4 : 0.9, this.warn ? WHITE : LENS, 1).strokePoints(pts as Phaser.Math.Vector2[]);
    }
  }

  protected drawCore(g: Phaser.GameObjects.Graphics) {
    super.drawCore(g, LENS);
  }
}
