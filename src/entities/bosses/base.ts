import Phaser from 'phaser';
import { BOSS, DEPTH, ESHOT, HEIGHT, SWEEP, TOP, WIDTH } from '../../config';
import type { Part } from '../../parts';
import { phraseBar, REST_BAR } from '../../stages/form';
import type { EShot, Sweep } from '../shots';

/** Each call bar of each phrase (1 above half health, 2 at or below): the attacks on each step. */
export type Calls = Record<1 | 2, Record<number, string[]>[]>;
export interface Point {
  x: number;
  y: number;
}

/** What a boss fires on a sixteenth, and the parts it plays (the stage sounds each). */
export interface Volley {
  shots: EShot[];
  sweeps: Sweep[];
  parts: { part: Part; i: number }[];
}

/** A curtain's drift, px/s. */
const CURTAIN_SPEED = 80;

export const DARK = 0x07060c;
export const WHITE = 0xffffff;

/**
 * A boss: a core that plays a four-bar phrase with the band. After a quiet entrance bar: three bars of call, each
 * attack warned by the boss going white for the half-beat before, then the rest bar, when the band drops to the
 * kick, the core opens and only the core takes damage. The phrase changes at the start of the phrase after half
 * health. Everything it does is timed by `step`, called on each sixteenth. Each boss gives its calls, its attacks
 * and its body.
 */
export abstract class Boss {
  x = WIDTH + 40;
  y: number;
  hp: number;
  readonly maxHp: number;
  phrase: 1 | 2 = 1;
  /** In the rest bar: open, and the core takes damage. */
  open = false;
  /** 0 shut to 1 open, eased, for drawing. */
  openness = 0;
  warn = false;
  hurt = 0;
  age = 0;
  dead = false;
  /** An Echo this close to the open core hurts it (parked inside the boss). */
  readonly park: number = 17;
  readonly img: Phaser.GameObjects.Image;
  protected abstract readonly calls: Calls;
  /** Shut, it soaks up your shots within this radius. */
  protected shield = 30;
  private sweepsFired = 0;

  /** `start`: the absolute sixteenth the boss section starts on. */
  constructor(scene: Phaser.Scene, readonly start: number, protected readonly y0: number, hp: number = BOSS.hp, readonly homeX: number = BOSS.x) {
    this.y = y0;
    this.hp = this.maxHp = hp;
    this.img = scene.add.image(this.x, this.y, 'core').setScale(2).setDepth(DEPTH.foes);
  }

  /** Bar of the phrase (-1 for the entrance) and step of the bar, for absolute sixteenth `abs`. */
  where(abs: number) {
    const k = abs - this.start;
    return { pb: phraseBar(Math.floor(k / 16)), i: ((k % 16) + 16) % 16 };
  }

  attacksAt(abs: number): string[] {
    const { pb, i } = this.where(abs);
    return pb < 0 || pb === REST_BAR ? [] : (this.calls[this.phrase][pb][i] ?? []);
  }

  /** Whether anything fires on `abs` (a boss with attacks of its own scheduling adds them). */
  protected upcoming(abs: number) {
    return this.attacksAt(abs).length > 0;
  }

  /** One sixteenth: the phrase, open or shut, the attacks on it, and the warning for the next two. */
  step(abs: number, craft: Point): Volley & { opened: boolean } {
    const { pb, i } = this.where(abs);
    if (pb === 0 && i === 0) this.phrase = this.hp <= this.maxHp / 2 ? 2 : 1;
    const wasOpen = this.open;
    this.open = pb === REST_BAR;
    const out: Volley = { shots: [], sweeps: [], parts: [] };
    for (const atk of this.attacksAt(abs)) this.fire(atk, i, abs, craft, out);
    this.after(abs, i, craft, out);
    this.warn = this.upcoming(abs + 1) || this.upcoming(abs + 2);
    return { ...out, opened: this.open && !wasOpen };
  }

  protected abstract fire(atk: string, i: number, abs: number, craft: Point, out: Volley): void;

  /** After the step's calls: attacks a boss schedules itself. */
  protected after(_abs: number, _i: number, _craft: Point, _out: Volley) {}

  // ---- The attacks every boss can play: the band's own shots. ----

  /** Kick: `n` hollow rings fanned about the aim. */
  protected rings(out: Volley, from: Point, craft: Point, i: number, n: number, spread = 0.22) {
    const a = Math.atan2(craft.y - from.y, craft.x - from.x);
    for (let k = 0; k < n; k++) {
      const b = a + (k - (n - 1) / 2) * spread;
      out.shots.push({ kind: 'ring', x: from.x, y: from.y, vx: Math.cos(b) * ESHOT.ring.speed, vy: Math.sin(b) * ESHOT.ring.speed, r: ESHOT.ring.r });
    }
    out.parts.push({ part: 'kick', i });
  }

  /** Hats: three needles in a line, aimed. */
  protected needles(out: Volley, from: Point, craft: Point, i: number) {
    const b = Math.atan2(craft.y - from.y, craft.x - from.x), { n, gap, speed, r } = ESHOT.needle;
    for (let k = 0; k < n; k++) {
      out.shots.push({ kind: 'needle', x: from.x - Math.cos(b) * gap * k, y: from.y - Math.sin(b) * gap * k, vx: Math.cos(b) * speed, vy: Math.sin(b) * speed, r });
    }
    out.parts.push({ part: 'hat', i });
  }

  /** Snare: a fan of four squares. */
  protected fan(out: Volley, from: Point, craft: Point, i: number) {
    const a = Math.atan2(craft.y - from.y, craft.x - from.x);
    for (const d of ESHOT.square.fan) {
      out.shots.push({ kind: 'square', x: from.x, y: from.y, vx: Math.cos(a + d) * ESHOT.square.speed, vy: Math.sin(a + d) * ESHOT.square.speed, r: ESHOT.square.r });
    }
    out.parts.push({ part: 'snare', i });
  }

  /** Arpeggio (steps 12-14): a triangle thrown to land on the craft, each a little later. */
  protected throwTri(out: Volley, from: Point, craft: Point, i: number) {
    const { flight, gravity, r } = ESHOT.tri, T = flight * (1 + (i - 12) * 0.12);
    out.shots.push({ kind: 'tri', x: from.x, y: from.y, vx: (craft.x - from.x) / T, vy: (craft.y - from.y - 0.5 * gravity * T * T) / T, g: gravity, r });
    out.parts.push({ part: 'arp', i });
  }

  /**
   * Snare, as a wall: a column of squares from ceiling to floor at x, drifting left, with a notch (a gap 40 px tall)
   * at `notchY` to fly through. The stage drops any that would start inside the terrain.
   */
  protected curtain(out: Volley, x: number, notchY: number, i: number) {
    for (let y = TOP + 10; y < HEIGHT - 6; y += 16) {
      if (Math.abs(y - notchY) < 20) continue;
      out.shots.push({ kind: 'square', x, y, vx: -CURTAIN_SPEED, vy: 0, r: ESHOT.square.r });
    }
    out.parts.push({ part: 'snare', i });
  }

  /** Bass: a line, dotted for a beat, then sweeping through the aim; each sweep turns the other way. */
  protected sweep(out: Volley, from: Point & { dead?: boolean }, craft: Point, abs: number) {
    const a = Math.atan2(craft.y - from.y, craft.x - from.x), dir = this.sweepsFired++ % 2 ? 1 : -1;
    out.sweeps.push({ foe: from, start: abs, a0: a - (dir * SWEEP.arc) / 2, a1: a + (dir * SWEEP.arc) / 2, angle: a - (dir * SWEEP.arc) / 2, solid: false });
  }

  /** Glides in to its place, then bobs. */
  move(dt: number) {
    this.age += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    this.x = Math.max(this.homeX, this.x - Math.max(20, (this.x - this.homeX) * 2.2) * dt);
    this.y = this.y0 + BOSS.bob * Math.sin(this.age * 0.7);
    this.openness = Phaser.Math.Clamp(this.openness + (this.open ? 4 : -4) * dt, 0, 1);
  }

  /** Is (x, y), radius r, on the open core? */
  onCore(x: number, y: number, r: number) {
    return this.open && Math.hypot(x - this.x, y - this.y) < BOSS.core + r;
  }

  /** Is (x, y), radius r, on the shut boss (which soaks up shots)? */
  onShield(x: number, y: number, r: number) {
    return !this.open && Math.hypot(x - this.x, y - this.y) < this.shield + r;
  }

  /** Does anything of the boss's body hurt the craft at (x, y)? Most keep you off with distance alone. */
  hazard(_x: number, _y: number, _r: number) {
    return false;
  }

  draw(g: Phaser.GameObjects.Graphics, time: number) {
    this.drawBody(g, time);
    this.drawCore(g);
  }

  protected abstract drawBody(g: Phaser.GameObjects.Graphics, time: number): void;

  /** Lines from the boss to the right edge: it's wired into the synth. */
  protected cables(g: Phaser.GameObjects.Graphics, time: number, fromX: number, color: number) {
    for (let k = 0; k < 4; k++) {
      const cy = this.y + (k - 1.5) * 6, ey = cy + Math.sin(time * 0.8 + k) * 4;
      g.lineStyle(1.5, DARK, 1).lineBetween(fromX, cy, WIDTH + 2, ey);
      g.lineStyle(0.6, color, 0.6).lineBetween(fromX, cy, WIDTH + 2, ey);
    }
  }

  /** The core: shut, two half-disc shutters cover it, parting as it opens; white while warning or hit. */
  protected drawCore(g: Phaser.GameObjects.Graphics, rim = 0xd4caff) {
    const { x, y } = this, r = BOSS.core + 1, gap = this.openness * (r + 2);
    if (this.openness < 1) {
      for (const s of [-1, 1]) {
        const sy = y + s * gap, a0 = s < 0 ? Math.PI : 0, a1 = s < 0 ? Math.PI * 2 : Math.PI;
        g.fillStyle(DARK, 1).slice(x, sy, r, a0, a1).fillPath();
        g.lineStyle(0.8, this.warn ? WHITE : rim, 1).beginPath().arc(x, sy, r, a0, a1).strokePath();
        g.lineBetween(x - r, sy, x + r, sy);
      }
    }
    const white = this.warn || this.hurt > 0;
    this.img.setPosition(Math.round(x), Math.round(y));
    if (white !== (this.img.tintMode === Phaser.TintModes.FILL)) {
      if (white) this.img.setTint(WHITE).setTintMode(Phaser.TintModes.FILL);
      else this.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
  }

  destroy() {
    this.img.destroy();
  }
}
