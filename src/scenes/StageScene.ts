import Phaser from 'phaser';
import { BeatClock } from '../beat';
import {
  CHIRP, DEPTH, ESHOT, FOES, GUN, HEIGHT, PLAY, PLAYER_ANGLE, RENDER_SCALE, SCROLL, TERRAIN, TOP, WIDTH,
  type FoeKind,
} from '../config';
import { Controls, type ControlState } from '../controls';
import { Effects } from '../effects';
import { chirpFlock, makeFoe, PART_OF, syncFoeImage, type Foe } from '../entities/foes';
import { drawEnemyShots, drawPlayerShots, type EShot, type PShot } from '../entities/shots';
import { SpringGrid } from '../grid';
import { loadHi, saveHi } from '../hi';
import { Band, formStep } from '../music';
import { firesAt, warnsAt } from '../parts';
import { Sfx } from '../sfx';
import { bakeSprites } from '../sprites';
import { STAGE_1, type Spawn } from '../stages/1';
import { sectionAt } from '../stages/form';
import { restoreMute, Synth, toggleMute } from '../synth';
import { Spectrum } from '../spectrum';
import { Terrain } from '../terrain';
import { touchControls } from '../touch';
import { fitCamera, REDUCED } from '../view';

const clamp = Phaser.Math.Clamp;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type EchoMode = 'front' | 'back' | 'loose';
/** What a hit cost, top of the ladder first. */
export type HitCost = 'voice' | 'level' | 'echo' | 'ship';

/** What the HUD shows. */
export interface HudState {
  score: number;
  hi: number;
  ships: number;
  section: string;
  sectionBar: number;
  sectionLen: number;
  beatInBar: number;
  over: boolean;
}

/**
 * One stage: the craft, the Echo, the band of enemies firing on their steps, the waveform floor and ceiling, and the
 * spring grid. Everything that keeps time runs from `onStep`, called once per sixteenth of the beat clock, which
 * follows the audio clock; so enemy fire, spawns and the music share one clock.
 */
export class StageScene extends Phaser.Scene {
  beat!: BeatClock;
  synth!: Synth;
  band!: Band;
  sfx!: Sfx;
  controls!: Controls;
  terrain!: Terrain;
  grid!: SpringGrid;
  spectrum!: Spectrum;
  effects!: Effects;

  // The run's state, set afresh in create (Phaser reuses the scene object each time it starts).
  craft!: { x: number; y: number; invuln: number };
  echo!: { mode: EchoMode; x: number; y: number; blink: number };
  voices!: number;
  level!: number;
  score!: number;
  hi!: number;
  ships!: number;
  over!: boolean;
  foes!: Foe[];
  eshots!: EShot[];
  pshots!: PShot[];
  /** Every hit and what it cost (the tests read it). */
  hits!: HitCost[];
  /** Dev: false stops the spawn script (tests set up their own enemies). */
  scripted!: boolean;

  private lastStep!: number;
  private nextExtra!: number;
  private overAt = 0;
  private forms!: Map<number, { killed: number; broken: boolean }>;
  private formId!: number;
  private controlState: ControlState | undefined;
  private scroll!: number;
  private craftImg!: Phaser.GameObjects.Image;
  private echoImg!: Phaser.GameObjects.Image;
  private gfx!: Record<'grid' | 'spectrum' | 'terrain' | 'edge' | 'pshots' | 'glow' | 'eshotGlow' | 'eshots', Phaser.GameObjects.Graphics>;

  constructor() {
    super('stage');
  }

  create() {
    fitCamera(this, RENDER_SCALE);
    bakeSprites(this);
    restoreMute(this);
    this.cameras.main.fadeIn(250);
    this.craft = { x: PLAY.startX, y: (TOP + HEIGHT) / 2, invuln: PLAY.respawn };
    this.echo = { mode: 'front', x: 0, y: 0, blink: 0 };
    this.voices = 0;
    this.level = 1;
    this.score = 0;
    this.hi = loadHi();
    this.ships = PLAY.ships;
    this.over = false;
    this.foes = [];
    this.eshots = [];
    this.pshots = [];
    this.hits = [];
    this.scripted = true;
    this.lastStep = -1;
    this.nextExtra = PLAY.extraShip;
    this.forms = new Map();
    this.formId = 0;
    this.scroll = 0;
    const song = STAGE_1.song;
    this.beat = new BeatClock(song.bpm);
    this.synth = new Synth(this);
    this.band = new Band(this.synth, song);
    this.sfx = new Sfx(this.synth, this.band, this.beat);
    this.controls = new Controls(this);
    this.terrain = new Terrain();
    this.grid = new SpringGrid();
    this.spectrum = new Spectrum(this.synth.analyser);
    this.effects = new Effects(this);
    const g = (depth: number, add = false) => {
      const x = this.add.graphics().setDepth(depth);
      return add ? x.setBlendMode(Phaser.BlendModes.ADD) : x;
    };
    this.gfx = {
      grid: g(DEPTH.grid, true), spectrum: g(DEPTH.spectrum), terrain: g(DEPTH.terrain), edge: g(DEPTH.edge, true), pshots: g(DEPTH.pshots, true),
      glow: g(DEPTH.craft - 1, true), eshotGlow: g(DEPTH.eshotGlow, true), eshots: g(DEPTH.eshots),
    };
    this.craftImg = this.add.image(0, 0, 'player').setAngle(PLAYER_ANGLE).setDepth(DEPTH.craft);
    this.echoImg = this.add.image(0, 0, 'echo').setScale(0.625).setDepth(DEPTH.craft);
    touchControls.show(true);
    this.scene.launch('hud');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      touchControls.show(false);
      this.scene.stop('hud');
    });
  }

  /** The bar of the song form, which loops until the boss arrives (M4). */
  private formBar(bar: number) {
    return Math.floor(formStep(STAGE_1.song, bar * 16) / 16);
  }

  hud(): HudState {
    const bar = Math.floor(this.beat.time / (this.beat.spb * 4));
    const sec = sectionAt(STAGE_1.song.form, this.formBar(Math.max(0, bar)));
    return {
      score: this.score, hi: Math.max(this.hi, this.score), ships: this.ships, section: sec.name, sectionBar: sec.i, sectionLen: sec.len,
      beatInBar: ((this.beat.beat % 4) + 4) % 4, over: this.over,
    };
  }

  update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    const inp = (this.controlState = this.controls.read());
    if (inp.mute) toggleMute(this);
    if (this.over) {
      if (this.time.now > this.overAt && (inp.confirm || inp.back)) this.scene.start('title');
      return;
    }

    this.beat.update(dt, this.synth.running ? this.synth.now : undefined);
    this.band.update(this.beat);
    const s16 = Math.floor((this.beat.time / this.beat.spb) * 4);
    // A jump (a hitch, a test moving the clock) doesn't replay the sixteenths in between.
    if (s16 < this.lastStep || s16 > this.lastStep + 8) this.lastStep = s16 - 1;
    while (this.lastStep < s16) this.onStep(++this.lastStep);

    this.scroll += SCROLL * dt;
    this.terrain.update(dt, this.scroll, this.beat.time, this.beat.env);
    this.flyCraft(inp, dt);
    this.flyEcho(dt);
    this.updateFoes(dt);
    this.updatePlayerShots(dt);
    this.updateEnemyShots(dt);
    this.grid.update(dt, this.scroll);
    this.spectrum.update(dt);
    this.effects.update(dt);
    this.draw();
  }

  // ---- The clock ----

  /** Everything timed: spawns, the section, enemy fire and warnings, and your guns. */
  onStep(step: number) {
    const bar = Math.floor(step / 16), i = step % 16;
    const fb = this.formBar(bar), sec = sectionAt(STAGE_1.song.form, fb);
    if (i === 0) {
      if (this.scripted) for (const sp of STAGE_1.spawns[fb] ?? []) this.spawn(sp);
      this.terrain.target = TERRAIN.amp[sec.name] ?? TERRAIN.amp.VERSE;
    }
    if (i % 4 === 0) {
      if (!REDUCED) for (const f of this.foes) if (f.kind === 'chirp') f.x -= CHIRP.beatHop;
      if (sec.name === 'DROP' && !REDUCED) this.grid.impulse(rnd(60, WIDTH - 60), rnd(TOP + 30, HEIGHT - 30), 40, 70);
    }
    for (const f of this.foes) {
      const part = PART_OF[f.kind];
      if (!part) continue;
      const onScreen = f.x < WIDTH - 6 && f.x > 12 && f.age > this.beat.spb * 0.5;
      if (onScreen && firesAt(part, i, bar)) this.enemyFire(f);
      f.warn = onScreen && warnsAt(part, i, bar);
    }
    // Your guns: a note every sixteenth, the Echo's waveform every eighth.
    const inp = this.controlState;
    if (inp?.fire) {
      const c = this.craft;
      this.pshots.push({ kind: 'note', x: c.x + 8, y: c.y, vx: GUN.note.speed, vy: 0, dmg: GUN.note.dmg });
      if (i % 2 === 0) {
        this.sfx.note();
        const e = this.echo;
        if (e.mode !== 'loose') this.echoFire(e.x, e.y, e.mode === 'back' ? -1 : 1);
      }
    }
  }

  private echoFire(x: number, y: number, dir: number) {
    const L = this.level, n = L >= 3 ? GUN.saw.nL3 : GUN.saw.n;
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * GUN.saw.spread;
      this.pshots.push({ kind: 'saw', x, y, vx: Math.cos(a) * GUN.saw.speed * dir, vy: Math.sin(a) * GUN.saw.speed, dmg: GUN.saw.dmg[L >= 2 ? 1 : 0] });
    }
  }

  private enemyFire(f: Foe) {
    const c = this.craft, a = Math.atan2(c.y - f.y, c.x - f.x);
    if (f.kind === 'thumper') {
      this.eshots.push({ kind: 'ring', x: f.x, y: f.y, vx: Math.cos(a) * ESHOT.ring.speed, vy: Math.sin(a) * ESHOT.ring.speed, r: ESHOT.ring.r });
      this.sfx.thumper();
    }
  }

  // ---- Spawning ----

  spawn(sp: Spawn) {
    if (sp.kind === 'chirp') {
      const id = ++this.formId;
      this.forms.set(id, { killed: 0, broken: false });
      this.foes.push(...chirpFlock(this, sp.y, id));
    } else this.placeFoe('thumper', WIDTH + 12, sp.side);
  }

  /** One enemy at x (a floor or ceiling one sits on the terrain). */
  placeFoe(kind: FoeKind, x: number, side?: 'floor' | 'ceil', y = HEIGHT / 2) {
    const f = makeFoe(this, kind, x, y, side ? { side } : {});
    this.groundFoe(f);
    this.foes.push(f);
    return f;
  }

  private groundFoe(f: Foe) {
    if (f.side === 'floor') f.y = this.terrain.floorY(f.x) - 7;
    else if (f.side === 'ceil') f.y = this.terrain.ceilY(f.x) + 7;
  }

  /** Dev and tests: an empty field, no script, a fresh clock. */
  clearField() {
    for (const f of this.foes) f.img.destroy();
    this.foes = [];
    this.eshots = [];
    this.pshots = [];
    this.scripted = false;
    this.effects.clear();
    this.grid.reset();
  }

  // ---- The craft and the Echo ----

  private flyCraft(inp: ControlState, dt: number) {
    const c = this.craft;
    c.invuln = Math.max(0, c.invuln - dt);
    c.x = clamp(c.x + inp.move.x * PLAY.speed * dt, PLAY.minX, PLAY.maxX);
    c.y = clamp(c.y + inp.move.y * PLAY.speed * dt, TOP + 4, HEIGHT - 4);
    // The edges bounce you back and cost a hit.
    const ceil = this.terrain.ceilY(c.x), floor = this.terrain.floorY(c.x);
    if (c.y < ceil + 5) {
      c.y = ceil + PLAY.bounce;
      this.hit();
    } else if (c.y > floor - 5) {
      c.y = floor - PLAY.bounce;
      this.hit();
    }
  }

  private flyEcho(dt: number) {
    const e = this.echo, c = this.craft;
    if (e.mode === 'front' || e.mode === 'back') {
      e.x = c.x + (e.mode === 'front' ? 11 : -11);
      e.y = c.y;
      return;
    }
    // Loose: it drifts back and blinks until you touch it, then attaches to whichever end touched it.
    e.x = Math.max(6, e.x - 12 * dt);
    e.y += Math.sin(this.beat.time * 3) * 10 * dt;
    e.blink += dt;
    if (e.blink > PLAY.echoRegrab && Math.hypot(c.x - e.x, c.y - e.y) < 11) {
      e.mode = e.x >= c.x ? 'front' : 'back';
      this.sfx.pickup();
      this.effects.ring(e.x, e.y, 2, 40, 0.4);
    }
  }

  /** A hit costs, in order: a Voice, a weapon level, the Echo (knocked loose), a ship. */
  hit() {
    const c = this.craft;
    if (c.invuln > 0 || this.over) return;
    this.grid.impulse(c.x, c.y, 60, 40);
    this.effects.shake(1.5, 0.2);
    const cost: HitCost =
      this.voices > 0 ? 'voice' : this.level > 1 ? 'level' : this.echo.mode !== 'loose' ? 'echo' : 'ship';
    this.hits.push(cost);
    if (cost !== 'ship') {
      if (cost === 'voice') this.voices--;
      else if (cost === 'level') this.level--;
      // Knocked loose, the Echo is flung ahead, out of reach until it has blinked a while.
      else Object.assign(this.echo, { mode: 'loose', blink: 0, x: Math.min(WIDTH - 20, c.x + PLAY.echoKnock), y: clamp(c.y - 10, TOP + 20, HEIGHT - 20) });
      c.invuln = PLAY.invuln;
      this.effects.pop(c.x, c.y - 10, cost === 'voice' ? 'VOICE LOST' : cost === 'level' ? `LEVEL ${this.level}` : 'ECHO LOOSE');
      this.sfx.hit();
      return;
    }
    // A ship: the craft shatters, and you're back on the spot with the Echo, blinking.
    this.sfx.death();
    this.effects.shake(3, 0.5);
    this.effects.shatter('player', c.x, c.y, 1, false, PLAYER_ANGLE);
    this.effects.ring(c.x, c.y, 2, 110, 0.7);
    this.effects.ring(c.x, c.y, 8, 160, 0.9);
    this.grid.impulse(c.x, c.y, 220, 110);
    this.ships--;
    if (this.ships < 0) {
      this.gameOver();
      return;
    }
    c.invuln = PLAY.respawn;
    this.level = 1;
    Object.assign(this.echo, { mode: 'front', blink: 0 });
  }

  private gameOver() {
    this.ships = 0;
    this.over = true;
    this.overAt = this.time.now + PLAY.gameOver * 1000;
    this.band.quiet = true;
    saveHi(this.score);
    this.craftImg.setVisible(false);
    this.echoImg.setVisible(false);
    this.gfx.glow.clear();
  }

  // ---- Enemies ----

  private updateFoes(dt: number) {
    const c = this.craft, e = this.echo;
    for (const f of this.foes) {
      f.age += dt;
      f.hurt = Math.max(0, f.hurt - dt);
      if (f.kind === 'chirp') {
        f.x -= CHIRP.speed * dt;
        f.y = f.y0 + CHIRP.wave * Math.sin(f.ph + f.age * CHIRP.rate);
      } else {
        f.x -= SCROLL * dt;
        this.groundFoe(f);
      }
      const r = FOES[f.kind].r;
      if (Math.hypot(f.x - c.x, f.y - c.y) < r + 3) {
        this.hit();
        this.damage(f, PLAY.ramDamage);
      }
      if (e.mode !== 'loose' && Math.hypot(f.x - e.x, f.y - e.y) < r + 5) this.damage(f, PLAY.echoDps * dt);
      if (f.x < -30) {
        f.dead = true;
        if (f.form) this.forms.get(f.form)!.broken = true;
      }
    }
    this.foes = this.foes.filter((f) => {
      if (f.dead) f.img.destroy();
      return !f.dead;
    });
  }

  damage(f: Foe, d: number) {
    if (f.dead) return;
    f.hp -= d;
    f.hurt = 0.06;
    if (f.hp <= 0) this.kill(f);
  }

  private kill(f: Foe) {
    f.dead = true;
    const pts = FOES[f.kind].pts;
    this.addScore(pts);
    this.effects.pop(f.x, f.y - 8, String(pts));
    this.effects.shatter(f.kind, f.x, f.y, FOES[f.kind].sc, f.img.flipY, f.img.angle);
    this.effects.ring(f.x, f.y, 2, 40, 0.35);
    this.grid.impulse(f.x, f.y, 70, 50);
    this.effects.shake(0.8, 0.12);
    this.sfx.kill();
    if (f.form) {
      const fm = this.forms.get(f.form)!;
      if (++fm.killed === PLAY.chordSize && !fm.broken) {
        this.addScore(PLAY.chordBonus);
        this.effects.pop(f.x, f.y - 18, `CHORD ${PLAY.chordBonus}`);
        this.effects.ring(f.x, f.y, 4, 60, 0.6);
        this.sfx.chordBonus();
      }
    }
  }

  private addScore(n: number) {
    this.score += n;
    if (this.score >= this.nextExtra) {
      this.nextExtra += PLAY.extraShip;
      this.ships++;
      this.effects.pop(this.craft.x, this.craft.y - 12, 'EXTRA SHIP');
    }
  }

  // ---- Shots ----

  private outside(x: number, y: number) {
    return x < -10 || x > WIDTH + 10 || y < this.terrain.ceilY(x) - 2 || y > this.terrain.floorY(x) + 2;
  }

  private updatePlayerShots(dt: number) {
    for (const s of this.pshots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (this.outside(s.x, s.y)) s.dead = true;
      if (s.dead) continue;
      for (const f of this.foes) {
        if (!f.dead && Math.hypot(f.x - s.x, f.y - s.y) < FOES[f.kind].r + 2) {
          this.damage(f, s.dmg);
          s.dead = true;
          this.grid.impulse(s.x, s.y, 12, 20);
          break;
        }
      }
    }
    this.pshots = this.pshots.filter((s) => !s.dead);
  }

  /** Enemy shots: the attached Echo blocks them; otherwise they hit you. */
  private updateEnemyShots(dt: number) {
    const c = this.craft, e = this.echo;
    for (const s of this.eshots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (this.outside(s.x, s.y)) s.dead = true;
      else if (e.mode !== 'loose' && Math.hypot(s.x - e.x, s.y - e.y) < s.r + PLAY.echoR) {
        s.dead = true;
        this.effects.ring(s.x, s.y, 1, 25, 0.2);
      } else if (Math.hypot(s.x - c.x, s.y - c.y) < s.r + PLAY.craftR) {
        s.dead = true;
        this.hit();
      }
    }
    this.eshots = this.eshots.filter((s) => !s.dead);
  }

  // ---- Drawing ----

  private draw() {
    const { gfx, beat } = this;
    const env = REDUCED ? 0 : beat.env;
    const sec = this.hud().section;
    gfx.grid.clear();
    const base = sec === 'DROP' ? 0.2 : sec === 'BUILD' ? 0.16 : 0.11;
    this.grid.draw(gfx.grid, 0x46aaff, base + env * (sec === 'DROP' ? 0.22 : 0.1));
    this.spectrum.draw(gfx.spectrum, this.terrain, 0x46aaff);
    gfx.terrain.clear();
    gfx.edge.clear();
    this.terrain.draw(gfx.terrain, gfx.edge);
    for (const f of this.foes) syncFoeImage(f);
    drawPlayerShots(this.pshots, gfx.pshots);
    drawEnemyShots(this.eshots, gfx.eshotGlow, gfx.eshots, env * 0.8);

    const c = this.craft, e = this.echo;
    const blink = c.invuln > 0 && Math.floor(c.invuln * 10) % 2 === 0;
    this.craftImg.setPosition(Math.round(c.x), Math.round(c.y)).setVisible(!this.over && !blink);
    const echoShown = !this.over && !(e.mode === 'loose' && Math.floor(e.blink * 6) % 2);
    this.echoImg.setPosition(Math.round(e.x), Math.round(e.y)).setVisible(echoShown);
    gfx.glow.clear();
    // A soft glow: rings of light that fade outwards, swelling on the beat.
    if (echoShown) for (const [r, a] of [[8, 0.06], [6, 0.08], [4, 0.12]]) gfx.glow.fillStyle(0xfff0c8, a + env * 0.08).fillCircle(e.x, e.y, r + env * 2);
  }
}
