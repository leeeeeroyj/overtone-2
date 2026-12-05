import Phaser from 'phaser';
import { BOSS, DEPTH, ESHOT, SWEEP, WIDTH } from '../config';
import { phraseBar, REST_BAR } from '../stages/form';
import type { EShot, Sweep } from './shots';

/** The Tone's attacks, each a part of the band with that part's shot and sound. */
export type Attack = 'rings' | 'needles' | 'fan' | 'throw' | 'sweep';

/**
 * The duet's call, per phrase (1 above half health, 2 at or below): for each call bar, the steps it attacks on.
 * Phrase 1 plays one part a bar: kick, hats, bass. Phrase 2 layers a second part on each.
 */
export const CALLS: Record<1 | 2, Record<number, Attack[]>[]> = {
  1: [{ 0: ['rings'], 8: ['rings'] }, { 2: ['needles'], 10: ['needles'] }, { 0: ['sweep'] }],
  2: [
    { 0: ['rings'], 4: ['fan'], 8: ['rings'], 12: ['fan'] },
    { 2: ['needles'], 10: ['needles'], 12: ['throw'], 13: ['throw'], 14: ['throw'] },
    { 0: ['sweep'], 12: ['rings'] },
  ],
};

/** The rings' waveforms, inner to outer, how many cycles each has round the circle, and how fast it turns. */
const RING_WAVES = [
  { f: (p: number) => Math.sin(p * Math.PI * 2), n: 5, spin: 0.9 },
  { f: (p: number) => (p % 1 < 0.5 ? 1 : -1), n: 6, spin: -0.6 },
  { f: (p: number) => 2 * (p % 1) - 1, n: 7, spin: 0.45 },
  { f: (p: number) => 1 - 4 * Math.abs((p % 1) - 0.5), n: 8, spin: -0.3 },
];
const RING = 0xd4caff;
const DARK = 0x07060c;
const WHITE = 0xffffff;

/**
 * Stage I's boss, the Tone: a core in four turning oscillator rings. It plays a four-bar phrase with the band: three
 * bars of call (each attack warned by the whole boss going white for the half-beat before), then the rest bar, when
 * the rings open and only the core takes damage. Everything it does is timed by `step`, called on each sixteenth.
 */
export class Tone {
  x = WIDTH + 40;
  y: number;
  hp: number = BOSS.hp;
  phrase: 1 | 2 = 1;
  /** In the rest bar: the rings are open and the core takes damage. */
  open = false;
  /** 0 shut to 1 open, eased, for drawing. */
  openness = 0;
  warn = false;
  hurt = 0;
  age = 0;
  dead = false;
  private sweeps = 0;
  readonly img: Phaser.GameObjects.Image;

  /** `start`: the absolute sixteenth the boss section starts on. */
  constructor(scene: Phaser.Scene, readonly start: number, private readonly y0: number) {
    this.y = y0;
    this.img = scene.add.image(this.x, this.y, 'core').setScale(2).setDepth(DEPTH.foes);
  }

  /** Bar of the phrase (-1 for the entrance) and step of the bar, for absolute sixteenth `abs`. */
  where(abs: number) {
    const k = abs - this.start;
    return { pb: phraseBar(Math.floor(k / 16)), i: ((k % 16) + 16) % 16 };
  }

  attacksAt(abs: number): Attack[] {
    const { pb, i } = this.where(abs);
    return pb < 0 || pb === REST_BAR ? [] : (CALLS[this.phrase][pb][i] ?? []);
  }

  /**
   * One sixteenth: the phrase (chosen at each phrase's start), open or shut, the warning, and the attacks on this
   * step, aimed at the craft. `attacks` names them, so the stage can play each part's sound; `opened` is true on the
   * step the core opens.
   */
  step(abs: number, craft: { x: number; y: number }): { shots: EShot[]; sweep?: Sweep; attacks: Attack[]; opened: boolean } {
    const { pb, i } = this.where(abs);
    if (pb === 0 && i === 0) this.phrase = this.hp <= BOSS.hp / 2 ? 2 : 1;
    const wasOpen = this.open;
    this.open = pb === REST_BAR;
    this.warn = this.attacksAt(abs + 1).length + this.attacksAt(abs + 2).length > 0;
    const attacks = this.attacksAt(abs);
    const shots: EShot[] = [];
    let sweep: Sweep | undefined;
    const a = Math.atan2(craft.y - this.y, craft.x - this.x);
    const vel = (ang: number, v: number) => ({ vx: Math.cos(ang) * v, vy: Math.sin(ang) * v });
    const outer = BOSS.rings[3];
    for (const atk of attacks) {
      if (atk === 'rings') {
        const n = this.phrase === 1 ? 5 : 7;
        for (let k = 0; k < n; k++) shots.push({ kind: 'ring', x: this.x, y: this.y, ...vel(a + (k - (n - 1) / 2) * 0.22, ESHOT.ring.speed), r: ESHOT.ring.r });
      } else if (atk === 'needles') {
        // From the outer ring's upper and lower left; phrase 1 alternates them, phrase 2 fires both.
        const sides = this.phrase === 2 ? [-1, 1] : [i < 8 ? -1 : 1];
        for (const s of sides) {
          const ex = this.x + Math.cos(Math.PI + s * 0.8) * outer, ey = this.y + Math.sin(Math.PI + s * 0.8) * outer;
          const b = Math.atan2(craft.y - ey, craft.x - ex), { n, gap, speed, r } = ESHOT.needle;
          for (let k = 0; k < n; k++) shots.push({ kind: 'needle', x: ex - Math.cos(b) * gap * k, y: ey - Math.sin(b) * gap * k, ...vel(b, speed), r });
        }
      } else if (atk === 'fan') {
        for (const d of ESHOT.square.fan) shots.push({ kind: 'square', x: this.x, y: this.y, ...vel(a + d, ESHOT.square.speed), r: ESHOT.square.r });
      } else if (atk === 'throw') {
        // Thrown from under the rings to land on the craft, like a Stepper's.
        const { flight, gravity, r } = ESHOT.tri, x = this.x, y = this.y + outer;
        const T = flight * (1 + (i - 12) * 0.12);
        shots.push({ kind: 'tri', x, y, vx: (craft.x - x) / T, vy: (craft.y - y - 0.5 * gravity * T * T) / T, g: gravity, r });
      } else {
        const dir = this.sweeps++ % 2 ? 1 : -1;
        sweep = { foe: this, start: abs, a0: a - (dir * SWEEP.arc) / 2, a1: a + (dir * SWEEP.arc) / 2, angle: a - (dir * SWEEP.arc) / 2, solid: false };
      }
    }
    return { shots, sweep, attacks, opened: this.open && !wasOpen };
  }

  /** Glides in to its place, then bobs. */
  move(dt: number) {
    this.age += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    this.x = Math.max(BOSS.x, this.x - Math.max(20, (this.x - BOSS.x) * 2.2) * dt);
    this.y = this.y0 + BOSS.bob * Math.sin(this.age * 0.7);
    this.openness = Phaser.Math.Clamp(this.openness + (this.open ? 4 : -4) * dt, 0, 1);
  }

  /** Is (x, y), radius r, on the open core? */
  onCore(x: number, y: number, r: number) {
    return this.open && Math.hypot(x - this.x, y - this.y) < BOSS.core + r;
  }

  /** Is (x, y), radius r, on the shut rings (which soak up shots)? */
  onShield(x: number, y: number, r: number) {
    return !this.open && Math.hypot(x - this.x, y - this.y) < BOSS.rings[3] + r;
  }

  /**
   * The rings, each a waveform wrapped round the core and turning; white and thicker while warning; opened out and
   * dotted in the rest bar (dotted is harmless, as on the Sweeper's line). Shut, the core is covered by two shutters
   * that part as it opens. Cables run from the rings to the right edge: it's wired into the synth.
   */
  draw(g: Phaser.GameObjects.Graphics, time: number) {
    const { x, y } = this, o = this.openness;
    for (let k = 0; k < 4; k++) {
      const cy = y + (k - 1.5) * 6;
      g.lineStyle(1.5, DARK, 1).lineBetween(x + BOSS.rings[3], cy, WIDTH + 2, cy + Math.sin(time * 0.8 + k) * 4);
      g.lineStyle(0.6, RING, 0.6).lineBetween(x + BOSS.rings[3], cy, WIDTH + 2, cy + Math.sin(time * 0.8 + k) * 4);
    }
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
    // The shutters: two half-discs over the core that slide apart as it opens.
    const r = BOSS.core + 1, gap = o * (r + 2);
    if (o < 1) {
      for (const s of [-1, 1]) {
        const sy = y + s * gap;
        g.fillStyle(DARK, 1).slice(x, sy, r, s < 0 ? Math.PI : 0, s < 0 ? Math.PI * 2 : Math.PI).fillPath();
        g.lineStyle(0.8, this.warn ? WHITE : RING, 1).beginPath().arc(x, sy, r, s < 0 ? Math.PI : 0, s < 0 ? Math.PI * 2 : Math.PI).strokePath();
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
}
