import type Phaser from 'phaser';
import { HEIGHT, TOP } from '../../config';
import { Boss, DARK, WHITE, type Calls, type Point, type Volley } from './base';

const DESK = 0xffe9b0;
/** Where each fader's column stands, px; its width; how long it's dotted, then solid, in sixteenths. */
const FADER_X = [70, 128, 186, 236];
const HALF_W = 7, DOTTED = 8, SOLID = 6;
/** A column reaches this fraction of the cave from its end, so there's always a way round it. */
const REACH = 0.5;

interface Crush {
  fader: number;
  start: number;
  /** From the ceiling down, or the floor up. */
  top: boolean;
}

/**
 * Stage V's boss, the Mixer: a desk of four faders across the cave. On a call a fader's column comes down from the
 * ceiling or up from the floor, dotted for two beats (harmless), then solid for a beat and a half (it hurts); as it
 * lands it plays one part from each boss before it: the Tone's rings, Resonance's notched wall, the Repeater's
 * needles and their repeat, the Playhead's throws. Phrase 2 crushes two at once.
 * Every column lands inside the call bars, so the rest bar stays quiet.
 */
export class Mixer extends Boss {
  /** When each fader starts down; it lands two beats later, always inside the call bars. */
  static readonly CALLS: Calls = {
    1: [{ 0: ['f0'], 8: ['f1'] }, { 0: ['f2'], 8: ['f3'] }, { 0: ['sweep'], 4: ['f1'] }],
    2: [{ 0: ['f0', 'f2'], 8: ['f1', 'f3'] }, { 0: ['f3', 'f1'], 8: ['f2', 'f0'] }, { 0: ['sweep'], 4: ['f0', 'f3'] }],
  };
  protected readonly calls = Mixer.CALLS;
  protected shield = 24;
  private crushes: Crush[] = [];
  private flips = 0;
  /** The sixteenth now, and the parts each fader owes when its column lands. */
  private now = 0;
  private landing: { at: number; fader: number }[] = [];
  private repeats: { at: number; from: Point }[] = [];

  protected fire(atk: string, _i: number, abs: number, craft: Point, out: Volley) {
    if (atk === 'sweep') return this.sweep(out, this, craft, abs);
    const fader = Number(atk[1]);
    this.crushes.push({ fader, start: abs, top: this.flips++ % 2 === 0 });
    this.landing.push({ at: abs + DOTTED, fader });
  }

  /** Columns land and play their parts; the Repeater's needles repeat a beat on. */
  protected after(abs: number, i: number, craft: Point, out: Volley) {
    this.now = abs;
    this.crushes = this.crushes.filter((c) => abs < c.start + DOTTED + SOLID);
    for (const l of this.landing.filter((l) => l.at === abs)) {
      const c = this.crushes.find((c) => c.fader === l.fader && c.start + DOTTED === abs)!;
      const knob = { x: FADER_X[l.fader], y: this.knobY(c) };
      if (l.fader === 0) this.rings(out, knob, craft, i, 5);
      else if (l.fader === 1) this.curtain(out, FADER_X[1] + 20, c.top ? HEIGHT - 40 : TOP + 40, i);
      else if (l.fader === 2) {
        this.needles(out, knob, craft, i);
        this.repeats.push({ at: abs + 4, from: knob });
      } else for (const k of [12, 13, 14]) this.throwTri(out, knob, craft, k);
    }
    this.landing = this.landing.filter((l) => l.at > abs);
    for (const r of this.repeats.filter((r) => r.at === abs)) this.needles(out, r.from, craft, i);
    this.repeats = this.repeats.filter((r) => r.at > abs);
  }

  /** A column starting down is its own warning (dotted); the boss goes white before what fires. */
  protected upcoming(abs: number) {
    return this.attacksAt(abs).includes('sweep') || this.landing.some((l) => l.at === abs) || this.repeats.some((r) => r.at === abs);
  }

  /** The column's end, where its knob is. */
  private knobY(c: Crush) {
    const span = HEIGHT - TOP;
    return c.top ? TOP + span * REACH : HEIGHT - span * REACH;
  }

  /** The column's extent, and whether it's solid now. */
  columns() {
    return this.crushes.map((c) => {
      const k = this.knobY(c);
      return { x: FADER_X[c.fader], top: c.top, y0: c.top ? TOP : k, y1: c.top ? k : HEIGHT, solid: this.now >= c.start + DOTTED };
    });
  }

  hazard(x: number, y: number, r: number) {
    return this.columns().some((c) => c.solid && Math.abs(x - c.x) < HALF_W + r && y > c.y0 - r && y < c.y1 + r);
  }

  /** The faders' tracks; each column dotted then solid (a dark block, white edges, hatched); and the desk. */
  protected drawBody(g: Phaser.GameObjects.Graphics, time: number) {
    const o = this.openness;
    this.cables(g, time, this.x + 18, DESK);
    for (const x of FADER_X) for (let y = TOP + 4; y < HEIGHT; y += 6) g.fillStyle(DESK, 0.25).fillRect(x, y, 1, 2);
    for (const c of this.columns()) {
      const { x, y0, y1 } = c;
      if (!c.solid) {
        g.fillStyle(WHITE, 0.9);
        for (let y = y0; y < y1; y += 4) g.fillRect(x - HALF_W, y, 1, 1).fillRect(x + HALF_W - 1, y, 1, 1);
        continue;
      }
      g.fillStyle(DARK, 1).fillRect(x - HALF_W, y0, HALF_W * 2, y1 - y0);
      g.lineStyle(1, WHITE, 1).strokeRect(x - HALF_W + 0.5, y0 + 0.5, HALF_W * 2 - 1, y1 - y0 - 1);
      g.lineStyle(0.6, WHITE, 0.6);
      for (let y = y0 + 4; y < y1 - 4; y += 6) g.lineBetween(x - HALF_W + 2, y + 3, x + HALF_W - 2, y - 3);
    }
    // The desk round the core: four short faders, their knobs riding the music.
    for (let k = 0; k < 4; k++) {
      const fx = this.x - 15 + k * 10, fy = this.y + Math.sin(time * 2 + k * 1.3) * 10 * (1 - o);
      g.lineStyle(2.2, DARK, 1).lineBetween(fx, this.y - 26, fx, this.y + 26);
      g.lineStyle(0.8, this.warn ? WHITE : DESK, this.open ? 0.4 : 1).lineBetween(fx, this.y - 26, fx, this.y + 26);
      if (!this.open) g.fillStyle(DARK, 1).fillRect(fx - 3, fy - 2, 6, 4).lineStyle(0.8, this.warn ? WHITE : DESK, 1).strokeRect(fx - 3, fy - 2, 6, 4);
    }
  }

  protected drawCore(g: Phaser.GameObjects.Graphics) {
    super.drawCore(g, DESK);
  }
}
