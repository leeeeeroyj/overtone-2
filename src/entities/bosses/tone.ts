import type Phaser from 'phaser';
import { BOSS } from '../../config';
import { Boss, DARK, WHITE, type Calls, type Point, type Volley } from './base';

/** The rings' waveforms, inner to outer, how many cycles each has round the circle, and how fast it turns. */
const RING_WAVES = [
  { f: (p: number) => Math.sin(p * Math.PI * 2), n: 5, spin: 0.9 },
  { f: (p: number) => (p % 1 < 0.5 ? 1 : -1), n: 6, spin: -0.6 },
  { f: (p: number) => 2 * (p % 1) - 1, n: 7, spin: 0.45 },
  { f: (p: number) => 1 - 4 * Math.abs((p % 1) - 0.5), n: 8, spin: -0.3 },
];
const RING = 0xd4caff;

/**
 * Stage I's boss, the Tone: a core in four turning oscillator rings, each a waveform wrapped round it. Phrase 1
 * plays one part a bar: kick, hats, bass. Phrase 2 layers a second part on each.
 */
export class Tone extends Boss {
  static readonly CALLS: Calls = {
    1: [{ 0: ['rings'], 8: ['rings'] }, { 2: ['needles'], 10: ['needles'] }, { 0: ['sweep'] }],
    2: [
      { 0: ['rings'], 4: ['fan'], 8: ['rings'], 12: ['fan'] },
      { 2: ['needles'], 10: ['needles'], 12: ['throw'], 13: ['throw'], 14: ['throw'] },
      { 0: ['sweep'], 12: ['rings'] },
    ],
  };
  protected readonly calls = Tone.CALLS;

  protected fire(atk: string, i: number, abs: number, craft: Point, out: Volley) {
    const outer = BOSS.rings[3];
    if (atk === 'rings') this.rings(out, this, craft, i, this.phrase === 1 ? 5 : 7);
    else if (atk === 'needles') {
      // From the outer ring's upper and lower left; phrase 1 alternates them, phrase 2 fires both.
      for (const s of this.phrase === 2 ? [-1, 1] : [i < 8 ? -1 : 1]) {
        this.needles(out, { x: this.x + Math.cos(Math.PI + s * 0.8) * outer, y: this.y + Math.sin(Math.PI + s * 0.8) * outer }, craft, i);
      }
    } else if (atk === 'fan') this.fan(out, this, craft, i);
    else if (atk === 'throw') this.throwTri(out, { x: this.x, y: this.y + outer }, craft, i);
    else this.sweep(out, this, craft, abs);
  }

  /** The rings: white and thicker while warning; opened out and dotted in the rest bar (dotted is harmless). */
  protected drawBody(g: Phaser.GameObjects.Graphics, time: number) {
    const { x, y } = this, o = this.openness;
    this.cables(g, time, x + BOSS.rings[3], RING);
    RING_WAVES.forEach((w, k) => {
      const R = BOSS.rings[k] * (1 + (BOSS.open - 1) * o), rot = time * w.spin;
      const pts: { x: number; y: number }[] = [];
      for (let s = 0; s <= 72; s++) {
        const th = (s / 72) * Math.PI * 2;
        const rr = R + 1.3 * w.f((th / (Math.PI * 2)) * w.n + 10 + rot);
        pts.push({ x: x + Math.cos(th) * rr, y: y + Math.sin(th) * rr });
      }
      if (this.open) {
        for (let s = 0; s < pts.length; s += 3) g.fillStyle(RING, 0.7).fillRect(pts[s].x - 0.5, pts[s].y - 0.5, 1, 1);
        return;
      }
      g.lineStyle(this.warn ? 2.6 : 2.2, DARK, 1).strokePoints(pts as Phaser.Math.Vector2[]);
      g.lineStyle(this.warn ? 1.4 : 0.9, this.warn ? WHITE : RING, 1).strokePoints(pts as Phaser.Math.Vector2[]);
    });
  }
}
