import { HEIGHT, PLAY, SWEEP, TOP, WAVE_ORDER, WIDTH } from './config';
import type { ControlState } from './controls';
import type { Boss } from './entities/bosses/base';
import type { Echo } from './entities/echo';
import type { Foe } from './entities/foes';
import type { Pickup } from './entities/pickups';
import type { EShot, Sweep } from './entities/shots';
import { newRun, type Run } from './run';
import { STAGES } from './stages';
import { formBars } from './stages/form';
import type { Terrain } from './terrain';
import type { BeatClock } from './beat';

/** A small seeded random generator (mulberry32), so a seed always gives the same demo. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** What a demo plays: a run (its stage and weapon) and the bar to start from. */
export interface Demo {
  run: Run;
  bar: number;
}

/**
 * The demo for a seed: the stage is the seed's turn through the five, then either a drop (from two bars before it,
 * so the build lands in view) or the boss (from a bar and a half before it). The weapon is picked too, so they show.
 */
export function demoFor(seed: number): Demo {
  const r = random(seed);
  const stage = seed % STAGES.length;
  const form = STAGES[stage].song.form;
  const drops: number[] = [];
  let at = 0;
  for (const [name, len] of form) {
    if (name === 'DROP') drops.push(at);
    at += len;
  }
  const boss = r() < 0.35 || drops.length === 0;
  const bar = boss ? formBars(form) - 1.5 : drops[Math.floor(r() * drops.length)] - 2;
  const run = { ...newRun(stage), eligible: false, wave: WAVE_ORDER[Math.floor(r() * 3)], level: 2 + Math.floor(r() * 2), voices: Math.floor(r() * 3) };
  return { run, bar };
}

/** What the pilot reads of the stage: the same things a player sees. */
export interface PilotView {
  craft: { x: number; y: number };
  echo: Echo;
  foes: Foe[];
  eshots: EShot[];
  sweeps: Sweep[];
  pickups: Pickup[];
  boss: Boss | undefined;
  beat: BeatClock;
  terrain: Terrain;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** How far ahead the pilot looks for shots, s, and the clearance it keeps from them, px. */
const LOOK = 0.6;
const CLEAR = 12;

/**
 * The demo's pilot. It flies the real game through the same inputs a player has: it takes a loose Echo or a
 * pickup, lines up with the nearest enemy ahead (the boss when there is one), and of the heights it could fly to,
 * picks the nearest one clear of every shot's next `LOOK` s, solid sweep line, boss hazard and the frame. It weaves
 * a little so it's never still, sends the Echo out and calls it back, and every eight beats charges for two beats
 * and lets go on the beat for a resonant beam.
 */
export class Pilot {
  private echoBeat = -1;

  constructor(private readonly s: PilotView) {}

  /** How close (px) anything harmful comes to the point (x, y) soon: shots, solid sweeps, the boss's hazards. */
  private danger(x: number, y: number) {
    let near = Infinity;
    for (const e of this.s.eshots) {
      if (e.dead) continue;
      for (let t = 0; t <= LOOK; t += 0.1) {
        const ex = e.x + e.vx * t, ey = e.y + e.vy * t + 0.5 * (e.g ?? 0) * t * t;
        near = Math.min(near, Math.hypot(ex - x, ey - y) - e.r);
      }
    }
    for (const w of this.s.sweeps) {
      if (w.dead || !w.solid) continue;
      const dx = Math.cos(w.angle), dy = Math.sin(w.angle), px = x - w.foe.x, py = y - w.foe.y;
      const along = clamp(px * dx + py * dy, 0, SWEEP.length);
      near = Math.min(near, Math.hypot(px - along * dx, py - along * dy));
    }
    const b = this.s.boss;
    if (b && !b.dead && b.hazard(x, y, CLEAR)) near = 0;
    for (const f of this.s.foes) if (!f.dead && f.x > x - 10 && f.x < x + 30) near = Math.min(near, Math.abs(f.y - y) - 8);
    return near;
  }

  read(): ControlState {
    const s = this.s, c = s.craft, t = s.beat.time, mid = (TOP + HEIGHT) / 2;
    // Home: a little way in from the left, weaving slowly.
    let tx = 90 + Math.sin(t * 0.7) * 24;
    let ty = mid + Math.sin(t * 1.3) * 14;
    const pickup = s.pickups.find((p) => !p.dead && p.x > 20 && p.x < WIDTH - 20);
    const b = s.boss && !s.boss.dead ? s.boss : undefined;
    if (s.echo.mode === 'loose') [tx, ty] = [clamp(s.echo.x, 30, 300), s.echo.y];
    else if (pickup) [tx, ty] = [clamp(pickup.x - 6, 30, 280), pickup.y];
    else if (b) [tx, ty] = [80 + Math.sin(t * 0.7) * 16, b.y];
    else {
      const ahead = s.foes.filter((f) => !f.dead && f.x > c.x + 12 && f.x < WIDTH).sort((p, q) => p.x - c.x + Math.abs(p.y - c.y) * 0.6 - (q.x - c.x + Math.abs(q.y - c.y) * 0.6))[0];
      if (ahead) ty = ahead.y + Math.sin(t * 2.1) * 4;
    }
    // The frame: the tightest ceiling and floor just around the craft.
    let lo = TOP + 6, hi = HEIGHT - 6;
    for (let dx = -8; dx <= 28; dx += 4) {
      lo = Math.max(lo, s.terrain.ceilY(c.x + dx) + 12);
      hi = Math.min(hi, s.terrain.floorY(c.x + dx) - 12);
    }
    if (lo > hi) [lo, hi] = [(lo + hi) / 2, (lo + hi) / 2];
    ty = clamp(ty, lo, hi);
    // Of the heights it could fly to, the nearest to its aim that stays clear; if none does, the clearest.
    const here = this.danger(c.x, c.y);
    let best = ty, bestCost = Infinity;
    for (let y = lo; y <= hi; y += 4) {
      const d = this.danger(c.x, y);
      const cost = Math.abs(y - ty) + Math.abs(y - c.y) * 0.5 + (d < CLEAR ? 1000 - d * 10 : 0);
      if (cost < bestCost) [best, bestCost] = [y, cost];
    }
    const threatened = here < CLEAR * 1.5;
    ty = best;
    tx = clamp(tx, PLAY.minX + 10, 300);
    const move = { x: clamp((tx - c.x) / 24, -1, 1), y: clamp((ty - c.y) / 8, -1, 1) };

    const beat = s.beat.beat;
    const charge = !threatened && (mod(beat, 8) === 4 || mod(beat, 8) === 5);
    let echo = false;
    const b32 = mod(beat, 32);
    if (beat !== this.echoBeat && ((b32 === 18 && s.echo.attached) || (b32 === 26 && (s.echo.mode === 'hover' || s.echo.mode === 'flying')))) {
      this.echoBeat = beat;
      echo = true;
    }
    return { move, fire: true, charge, echo, confirm: false, back: false, mute: false, pause: false, nav: 0, device: 'kbm' };
  }
}
