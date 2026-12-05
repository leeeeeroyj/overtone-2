import Phaser from 'phaser';
import { BeatClock } from '../beat';
import {
  BOSS, CHARGE, CHIRP, CLEAR, COLORS, DEPTH, FOES, GUN, HEIGHT, PLAY, PLAYER_ANGLE, RENDER_SCALE, RESONANT_WINDOW, SCROLL,
  SWEEP, TOP, VOICE, WAKE, WAVES, WIDTH, type FoeKind, type Look, type Wave,
} from '../config';
import { Controls, type ControlState, type Device } from '../controls';
import { Effects } from '../effects';
import { makeBoss, type Boss } from '../entities/bosses';
import { drawMachines, makeMachine, moveMachines, playheadSlots, type Machine } from '../entities/machines';
import { Echo } from '../entities/echo';
import { chirpFlock, fireFoe, ground, makeFoe, moveFoe, PART_OF, syncFoeImage, type Foe } from '../entities/foes';
import { drawPickup, facetAt, makePickup, movePickup, touches, type Pickup } from '../entities/pickups';
import { drawBeams, drawEnemyShots, drawPlayerShots, type Beam, type EShot, type PShot, type Sweep } from '../entities/shots';
import { SpringGrid } from '../grid';
import { loadHi, saveHi } from '../hi';
import { Band, formStep } from '../music';
import { firesAt, warnsAt } from '../parts';
import { Sfx } from '../sfx';
import { bakeSprites } from '../sprites';
import { newRun, saveReached, type Run } from '../run';
import { DEMO, DEMO_SECS } from '../attract';
import { demoFor, Pilot } from '../pilot';
import { STAGES } from '../stages';
import { ARENA, ARENA_BARS } from '../stages/arena';
import { formBars, sectionAt, type Section } from '../stages/form';
import { plainShape, type Spawn, type Stage } from '../stages/stage';
import { isMuted, restoreMute, Synth, toggleMute } from '../synth';
import { SongAnalyser, Spectrum } from '../spectrum';
import { Terrain } from '../terrain';
import { touchControls } from '../touch';
import { fitCamera, REDUCED } from '../view';

const clamp = Phaser.Math.Clamp;
const TAU = Math.PI * 2;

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
  wave: Wave;
  level: number;
  voices: number;
  /** The section's hint, if the stage gives one, and whether the sound is off. */
  hint: string;
  muted: boolean;
  arena: boolean;
  paused: boolean;
  device: Device;
  /** Game over: the button chosen (0 CONTINUE, 1 TITLE), whether it takes input yet, and the high score. */
  choice: number;
  ready: boolean;
  newHi: boolean;
  eligible: boolean;
  boss: { name: string; health: number; open: boolean } | undefined;
  /** After the boss: the stage cleared, and the bonuses it paid. */
  clear: { stage: string; lines: string[] } | undefined;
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
  /** A player's controls, or in attract mode the pilot. */
  controls!: Pick<Controls, 'read'>;
  /** The demo's seed, in attract mode, and how long (wall clock) it has shown. */
  private attract: number | undefined;
  private demoTime = 0;
  /** Demos started since the page loaded (the attract test counts them). */
  static demos = 0;
  terrain!: Terrain;
  grid!: SpringGrid;
  spectrum!: Spectrum;
  effects!: Effects;

  // The run's state, set afresh in create (Phaser reuses the scene object each time it starts).
  craft!: { x: number; y: number; invuln: number };
  echo!: Echo;
  voices!: number;
  wave!: Wave;
  level!: number;
  score!: number;
  hi!: number;
  ships!: number;
  over!: boolean;
  foes!: Foe[];
  eshots!: EShot[];
  sweeps!: Sweep[];
  pshots!: PShot[];
  beams!: Beam[];
  pickups!: Pickup[];
  /** Seconds the charge has been held, and whether it's held. */
  charge!: { t: number; held: boolean };
  /** The last charge release, for the tests: its tier and whether it was resonant. */
  lastRelease: { tier: number; resonant: boolean } | undefined;
  /** Every hit and what it cost (the tests read it). */
  hits!: HitCost[];
  /** Dev: false stops the spawn script (tests set up their own enemies). */
  scripted!: boolean;
  /** Dev (`?arena`): the whole roster on a loop instead of Stage I's script. */
  arena!: boolean;
  run!: Run;
  stage!: Stage;
  boss: Boss | undefined;
  paused!: boolean;
  /** Game over: the button chosen, and whether this run's score is a new high score. */
  choice!: number;
  newHi!: boolean;
  /** The world's scroll: 1 forwards, -1 backwards (Stage III's drops). */
  dir!: number;
  /** Enemies that got past you (they come back while the world runs backwards), and the machines on the floor. */
  escaped!: Spawn[];
  machines!: Machine[];
  /** The map's colours now. */
  look!: Look;
  /** Seconds since the boss died (-1 before), and the bonus lines the clear panel shows. */
  clearT!: number;
  private clearLines!: string[];

  private lastStep!: number;
  private nextExtra!: number;
  private nextDrop!: Pickup['kind'];
  private overAt = 0;
  private forms!: Map<number, { killed: number; broken: boolean; sentBack?: boolean }>;
  private formId!: number;
  private controlState: ControlState | undefined;
  private device: Device = 'kbm';
  private scroll!: number;
  /** In attract mode, fading out to the next demo. */
  private leaving!: boolean;
  private craftImg!: Phaser.GameObjects.Image;
  private echoImg!: Phaser.GameObjects.Image;
  private voiceImgs!: Phaser.GameObjects.Image[];
  private readonly onHide = () => document.hidden && this.setPaused(true);
  /** A phone turned upright mid-run pauses (the page shows TURN YOUR PHONE SIDEWAYS over the game). */
  private readonly upright = window.matchMedia?.('(orientation: portrait) and (pointer: coarse)');
  private readonly onTurn = () => this.upright?.matches && this.setPaused(true);
  private gfx!: Record<
    'grid' | 'spectrum' | 'terrain' | 'edge' | 'pickups' | 'pshots' | 'beams' | 'boss' | 'glow' | 'charge' | 'eshotGlow' | 'eshots',
    Phaser.GameObjects.Graphics
  >;

  constructor() {
    super('stage');
  }

  /**
   * `run`: the stage to play and what carries into it (a new run from Stage I if left out). `attract`: a demo's
   * seed, which picks the stage, weapon and starting bar, and hands the controls to the pilot.
   */
  create(data: { run?: Run; attract?: number } = {}) {
    this.attract = data.attract;
    const demo = this.attract !== undefined ? demoFor(this.attract) : undefined;
    this.run = data.run ?? demo?.run ?? newRun();
    this.stage = STAGES[this.run.stage];
    saveReached(this.run.stage);
    fitCamera(this, RENDER_SCALE);
    bakeSprites(this);
    restoreMute(this);
    this.cameras.main.fadeIn(250);
    this.craft = { x: PLAY.startX, y: (TOP + HEIGHT) / 2, invuln: PLAY.respawn };
    this.echo = new Echo();
    this.echo.attach('front', this.craft);
    this.voices = this.run.voices;
    this.wave = this.run.wave;
    this.level = this.run.level;
    this.dir = 1;
    this.escaped = [];
    this.machines = [];
    this.look = this.stage.look;
    this.score = this.run.score;
    this.hi = loadHi();
    this.ships = this.run.ships;
    this.over = false;
    this.paused = false;
    this.choice = 0;
    this.newHi = false;
    this.boss = undefined;
    this.clearT = -1;
    this.clearLines = [];
    this.foes = [];
    this.eshots = [];
    this.sweeps = [];
    this.pshots = [];
    this.beams = [];
    this.pickups = [];
    this.charge = { t: 0, held: false };
    this.lastRelease = undefined;
    this.hits = [];
    this.scripted = true;
    this.arena = import.meta.env.DEV && new URLSearchParams(location.search).has('arena');
    this.lastStep = -1;
    this.nextExtra = (Math.floor(this.score / PLAY.extraShip) + 1) * PLAY.extraShip;
    this.nextDrop = 'patch';
    this.forms = new Map();
    this.formId = 0;
    this.scroll = 0;
    this.leaving = false;
    const song = this.stage.song;
    this.beat = new BeatClock(song.bpm);
    // Dev (`?boss`): start two bars before the boss arrives.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('boss')) {
      this.beat.time = (formBars(song.form) - 2) * 4 * this.beat.spb;
      this.lastStep = Math.floor(this.beat.time / this.beat.spb) * 4 - 1;
    }
    if (demo) {
      this.beat.time = demo.bar * 4 * this.beat.spb;
      this.lastStep = Math.floor(this.beat.time / this.beat.spb) * 4 - 1;
    }
    this.synth = new Synth(this);
    this.band = new Band(this.synth, song, this.arena);
    this.sfx = new Sfx(this.synth, this.band, this.beat);
    this.controls = this.attract === undefined ? new Controls(this) : new Pilot(this);
    this.terrain = new Terrain();
    this.grid = new SpringGrid();
    // Attract mode makes no sound, so its spectrum follows the song's notes instead of an analyser.
    this.spectrum = new Spectrum(this.attract === undefined ? this.synth.analyser : new SongAnalyser(song, this.beat, () => this.band.quiet));
    this.effects = new Effects(this);
    const g = (depth: number, add = false) => {
      const x = this.add.graphics().setDepth(depth);
      return add ? x.setBlendMode(Phaser.BlendModes.ADD) : x;
    };
    this.gfx = {
      grid: g(DEPTH.grid, true), spectrum: g(DEPTH.spectrum), terrain: g(DEPTH.terrain), edge: g(DEPTH.edge, true),
      pickups: g(DEPTH.pickups + 1), pshots: g(DEPTH.pshots, true), beams: g(DEPTH.pshots, true), boss: g(DEPTH.foes + 1), glow: g(DEPTH.craft - 1, true),
      charge: g(DEPTH.craft + 1), eshotGlow: g(DEPTH.eshotGlow, true), eshots: g(DEPTH.eshots),
    };
    this.craftImg = this.add.image(0, 0, 'player').setAngle(PLAYER_ANGLE).setDepth(DEPTH.craft);
    this.echoImg = this.add.image(0, 0, 'echo').setScale(0.625).setDepth(DEPTH.craft);
    this.voiceImgs = [0, 1].map(() => this.add.image(0, 0, 'voice').setScale(VOICE.scale).setDepth(DEPTH.craft).setVisible(false));
    touchControls.show(this.attract === undefined);
    this.scene.launch('hud');
    if (demo) {
      // Play the first moments unseen (behind the fade-in), so it opens mid-action.
      StageScene.demos++;
      for (let t = 0; t < DEMO.preroll; t += 1 / 60) this.update(0, 1000 / 60);
      this.demoTime = 0;
    }
    document.addEventListener('visibilitychange', this.onHide);
    this.upright?.addEventListener('change', this.onTurn);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', this.onHide);
      this.upright?.removeEventListener('change', this.onTurn);
      this.sfx.chargeStop();
      touchControls.show(false);
      this.scene.stop('hud');
    });
  }

  /** The bar of the song form (the arena loops it). */
  private formBar(bar: number) {
    return Math.floor(formStep(this.stage.song, bar * 16, this.arena) / 16);
  }

  hud(): HudState {
    const bar = Math.floor(this.beat.time / (this.beat.spb * 4));
    const sec = sectionAt(this.stage.song.form, this.formBar(Math.max(0, bar)));
    const b = this.boss;
    return {
      score: this.score, hi: Math.max(this.hi, this.eligible() ? this.score : 0), ships: this.ships,
      section: sec.name === 'BOSS' ? this.stage.boss : sec.name, sectionBar: sec.i, sectionLen: sec.len,
      beatInBar: ((this.beat.beat % 4) + 4) % 4, over: this.over && this.attract === undefined, wave: this.wave, level: this.level, voices: this.voices, arena: this.arena,
      hint: this.stage.hints?.[sec.name] ?? '', muted: isMuted(),
      paused: this.paused, device: this.device, choice: this.choice, ready: this.over && this.time.now > this.overAt, newHi: this.newHi,
      eligible: this.eligible(), boss: b && !b.dead ? { name: this.stage.boss, health: Math.max(0, b.hp / b.maxHp), open: b.open } : undefined,
      clear: this.clearT >= CLEAR.boom ? { stage: `STAGE ${this.stage.numeral} CLEAR`, lines: this.clearLines } : undefined,
    };
  }

  /** This run can set the high score (and this isn't the dev arena). */
  private eligible() {
    return this.run.eligible && !this.arena;
  }

  update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    // A demo is timed on the wall clock (it's about how long someone watches), and ends at a game over.
    if (this.attract !== undefined && ((this.demoTime += deltaMs / 1000) > DEMO_SECS || this.over)) return this.leave();
    const inp = (this.controlState = this.controls.read());
    this.device = inp.device;
    if (inp.mute) toggleMute(this);
    if (this.paused) {
      if (inp.pause || inp.confirm) this.setPaused(false);
      else if (inp.back) this.leave();
      return;
    }
    if (this.over) return this.overMenu(inp);
    if ((inp.pause || inp.back) && this.clearT < 0) return this.setPaused(true);
    if (this.clearT >= 0 && this.updateClear(dt)) return;

    this.beat.update(dt, this.synth.running ? this.synth.now : undefined);
    this.band.update(this.beat);
    const s16 = Math.floor((this.beat.time / this.beat.spb) * 4);
    // A jump (a hitch, a test moving the clock) doesn't replay the sixteenths in between.
    if (s16 < this.lastStep || s16 > this.lastStep + 8) this.lastStep = s16 - 1;
    while (this.lastStep < s16) this.onStep(++this.lastStep);

    this.scroll += SCROLL * this.dir * dt;
    this.machines = moveMachines(this.machines, dt, this.dir);
    this.terrain.update(dt, this.scroll, this.beat.time);
    this.flyCraft(inp, dt);
    this.updateCharge(inp, dt);
    this.flyEcho(inp, dt);
    this.updateFoes(dt);
    this.updateBoss(dt);
    this.updatePickups(dt);
    this.updatePlayerShots(dt);
    this.updateBeams(dt);
    this.updateEnemyShots(dt);
    this.updateSweeps();
    this.grid.update(dt, this.scroll);
    this.spectrum.update(dt);
    this.effects.update(dt);
    this.draw();
  }

  // ---- The clock ----

  /** Everything timed: spawns, the section, enemy fire and warnings, the Sweepers' lines, and your guns. */
  onStep(step: number) {
    const bar = Math.floor(step / 16), i = step % 16;
    const fb = this.formBar(bar), sec = sectionAt(this.stage.song.form, fb);
    if (i === 0) {
      this.dir = this.stage.reverse?.(sec) ? -1 : 1;
      if (this.scripted) for (const sp of (this.arena ? ARENA[fb % ARENA_BARS] : this.stage.spawns[fb]) ?? []) this.spawn(sp);
      // Running backwards, what got past you comes back, one a bar.
      if (this.scripted && this.dir < 0 && this.escaped.length) this.spawn(this.escaped.shift()!);
      this.shapeTerrain(sec);
      const look = this.stage.dropLook && (sec.name === 'DROP' || sec.name === 'BOSS') ? this.stage.dropLook : this.stage.look;
      if (look !== this.look) this.spectrum.setColors((this.look = look).spectrum);
      if (sec.name === 'BOSS' && this.scripted && !this.boss) {
        this.boss = makeBoss(this.stage.boss, this, (bar - sec.i) * 16, (TOP + HEIGHT) / 2);
        // A demo's boss starts at half health, so it can fall (in its second phrase) before the demo ends.
        if (this.attract !== undefined) this.boss.hp = Math.ceil(this.boss.maxHp / 2);
      }
    }
    if (this.boss && !this.boss.dead) this.bossStep(step);
    if (i % 4 === 0 && !REDUCED) for (const f of this.foes) if (f.kind === 'chirp') f.x -= CHIRP.beatHop * (f.rev ? -1 : 1);
    const lit = (k: number) => this.playheadAt(sec, k % 16);
    for (const f of this.foes) {
      const part = PART_OF[f.kind];
      if (!part) continue;
      const onScreen = f.x < WIDTH - 6 && f.x > 12 && f.age > this.beat.spb * 0.5;
      // A machine's turret fires as the step light reaches its slot; everything else on its part's steps.
      const fires = f.seq !== undefined ? lit(i).includes(f.seq) : firesAt(part, i, bar);
      if (onScreen && fires) this.enemyFire(f, i, step);
      f.warn = onScreen && (f.seq !== undefined ? lit(i + 1).includes(f.seq) || lit(i + 2).includes(f.seq) : warnsAt(part, i, bar));
    }
    // A Sweeper's line goes solid after its dotted beat, and ends after the sweep.
    for (const w of this.sweeps) {
      const k = step - w.start;
      if (k === SWEEP.dotted) this.sfx.sweeper((SWEEP.solid * this.beat.spb) / 4);
      w.solid = k >= SWEEP.dotted;
      if (k >= SWEEP.dotted + SWEEP.solid) w.dead = true;
    }
    this.sweeps = this.sweeps.filter((w) => !w.dead);
    this.fireGuns(i);
  }

  /**
   * Your guns: a note every sixteenth, and the Voices' every eighth, unless you're charging. The attached Echo fires
   * the waveform every eighth; sent out, every quarter.
   */
  private fireGuns(i: number) {
    const inp = this.controlState;
    if (!inp?.fire || this.over) return;
    const c = this.craft, e = this.echo, charging = this.charge.held;
    if (!charging) {
      this.pshots.push({ kind: 'note', x: c.x + 8, y: c.y, vx: GUN.note.speed, vy: 0, dmg: GUN.note.dmg });
      if (i % 2 === 0) {
        this.sfx.note();
        for (const v of this.voicePlaces()) this.pshots.push({ kind: 'note', x: v.x + 5, y: v.y, vx: GUN.note.speed, vy: 0, dmg: GUN.note.dmg });
        if (e.attached) this.echoFire(e.x, e.y, e.mode === 'back' ? -1 : 1);
      }
    }
    if (e.away && i % 4 === 0) this.echoFire(e.x, e.y, 1);
  }

  /** The Echo fires the waveform from where it is, `dir` 1 forwards or -1 back. */
  private echoFire(x: number, y: number, dir: number) {
    const L = this.level - 1;
    if (this.wave === 'saw') {
      const w = WAVES.saw, n = w.n[L];
      for (let k = 0; k < n; k++) {
        const a = (k - (n - 1) / 2) * w.spread;
        this.pshots.push({ kind: 'saw', x, y, vx: Math.cos(a) * w.speed * dir, vy: Math.sin(a) * w.speed, dmg: w.dmg[L] });
      }
    } else if (this.wave === 'square') {
      const w = WAVES.square;
      for (const a of w.angles[L]) {
        for (const s of [-1, 1]) {
          this.pshots.push({ kind: 'square', x, y, vx: Math.cos(a) * w.speed * dir, vy: s * Math.sin(a) * w.speed, dmg: w.dmg[L], bounces: w.bounces[L] });
        }
      }
    } else {
      const w = WAVES.sine;
      for (const ph of [0, Math.PI]) this.pshots.push({ kind: 'sine', x, y, vx: w.speed * dir, vy: 0, dmg: w.dmg[L], y0: y, ph, amp: w.amp[L], dist: 0 });
    }
  }

  private enemyFire(f: Foe, i: number, step: number) {
    const { shots, sweep } = fireFoe(f, i, step, this);
    this.eshots.push(...shots);
    if (sweep) this.sweeps.push(sweep);
    if (f.kind === 'thumper') this.sfx.thumper();
    else if (f.kind === 'ticker') this.sfx.ticker();
    else if (f.kind === 'clapper') this.sfx.clapper();
    else if (f.kind === 'stepper') this.sfx.stepper(i - 12);
  }

  /** The boss's sixteenth: its attacks, each with its part's sound, and the chime as its core opens. */
  private bossStep(step: number) {
    const { shots, sweeps, parts, opened } = this.boss!.step(step, this.craft);
    // Nothing fires from inside the rock (a wall of squares stops at the floor and ceiling).
    const t = this.terrain;
    this.eshots.push(...shots.filter((e) => e.y > t.ceilY(e.x) && e.y < t.floorY(e.x)));
    this.sweeps.push(...sweeps);
    // One sound per part per step, however many emitters played it.
    for (const part of new Set(parts.map((p) => p.part))) {
      if (part === 'kick') this.sfx.thumper();
      else if (part === 'hat') this.sfx.ticker();
      else if (part === 'snare') this.sfx.clapper();
      else if (part === 'arp') this.sfx.stepper((step % 16) - 12);
    }
    if (opened) this.sfx.bossOpen();
  }

  /** The machines' step light: the slots it lights on sixteenth i (two a sixteenth when it runs double). */
  playheadAt(sec: Section, i: number) {
    return playheadSlots(this.stage.playhead?.(sec) ?? 1, i);
  }

  /** The floor and ceiling for the bar; a wall that jumps outwards bursts, shaking the screen. */
  private shapeTerrain(sec: Section) {
    const sh = (this.stage.shape ?? plainShape)(sec);
    const t = this.terrain;
    t.target = sh.amp;
    t.insetTarget = sh.inset;
    if (!sh.snap || sh.inset >= t.inset) return;
    const from = t.inset;
    t.inset = sh.inset;
    for (let x = 8; x < WIDTH; x += 24) {
      for (const y of [t.ceilY(x), t.floorY(x)]) this.effects.ring(x, y, 1, 30, 0.5);
      this.grid.impulse(x, TOP + from, 120, 40);
      this.grid.impulse(x, HEIGHT - from, 120, 40);
    }
    this.effects.shake(3, 0.4);
    this.sfx.burst();
  }

  // ---- Spawning ----

  /** From the right, or (while the world runs backwards) from the left, flying the other way. */
  spawn(sp: Spawn) {
    const rev = this.dir < 0, edge = (pad: number) => (rev ? -pad : WIDTH + pad);
    if (sp.kind === 'machine') {
      const m = makeMachine(sp.turrets, sp.gap);
      this.machines.push(m.deck);
      for (const t of m.turrets) this.placeFoe('thumper', t.x, 'floor', undefined, { seq: t.seq });
    } else if (sp.kind === 'chirp' && 'y' in sp) {
      const id = ++this.formId;
      this.forms.set(id, { killed: 0, broken: false });
      this.foes.push(...chirpFlock(this, sp.y, id, rev));
    } else if ('side' in sp) this.placeFoe(sp.kind, edge(12), sp.side, undefined, { rev });
    else this.placeFoe(sp.kind, edge(sp.kind === 'sweeper' ? 24 : 12), undefined, sp.y, { rev });
  }

  /** One enemy at x (a floor or ceiling one sits on the terrain). */
  placeFoe(kind: FoeKind, x: number, side?: 'floor' | 'ceil', y = HEIGHT / 2, extra: Partial<Foe> = {}) {
    const f = makeFoe(this, kind, x, y, { ...(side ? { side } : {}), ...extra });
    ground(f, this.terrain);
    this.foes.push(f);
    return f;
  }

  /** Dev and tests: an empty field, no script, the charge let go, the Echo on the nose. */
  clearField() {
    for (const f of this.foes) f.img.destroy();
    this.boss?.destroy();
    this.boss = undefined;
    for (const p of this.pickups) p.img.destroy();
    this.foes = [];
    this.eshots = [];
    this.sweeps = [];
    this.pshots = [];
    this.beams = [];
    this.pickups = [];
    this.charge = { t: 0, held: false };
    this.sfx.chargeStop();
    this.echo.attach('front', this.craft);
    this.scripted = false;
    this.effects.clear();
    this.grid.reset();
  }

  // ---- The craft, the Voices and the Echo ----

  private flyCraft(inp: ControlState, dt: number) {
    const c = this.craft;
    c.invuln = Math.max(0, c.invuln - dt);
    const maxX = this.boss && !this.boss.dead ? Math.min(PLAY.maxX, this.boss.x - BOSS.keepOut) : PLAY.maxX;
    c.x = clamp(c.x + inp.move.x * PLAY.speed * dt, PLAY.minX, Math.max(PLAY.minX, maxX));
    c.y = clamp(c.y + inp.move.y * PLAY.speed * dt, TOP + 4, HEIGHT - 4);
    // The wake: flying bends the grid behind the craft, against its flight.
    const m = Math.hypot(inp.move.x, inp.move.y);
    if (m > 0.1 && !REDUCED) {
      const ux = inp.move.x / m, uy = inp.move.y / m;
      this.grid.push(c.x - ux * WAKE.behind, c.y - uy * WAKE.behind, -inp.move.x * WAKE.strength, -inp.move.y * WAKE.strength, WAKE.radius, dt);
    }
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

  /** Where the Voices fly: the first above the craft, the second below. */
  voicePlaces() {
    const c = this.craft;
    return Array.from({ length: this.voices }, (_, k) => ({ x: c.x - 2, y: c.y + (k ? VOICE.offset : -VOICE.offset) }));
  }

  /** ECHO sends it out or calls it back; it hurts what it touches unless it's loose. */
  private flyEcho(inp: ControlState, dt: number) {
    const e = this.echo;
    if (inp.echo && !this.over) {
      const did = e.toggle();
      if (did === 'out') this.sfx.echoOut();
      else if (did === 'back') this.sfx.echoBack();
    }
    if (e.update(dt, this.craft, this.beat.time) === 'caught') {
      this.sfx.pickup();
      this.effects.ring(e.x, e.y, 2, 40, 0.4);
    }
    if (e.mode === 'loose') return;
    for (const f of this.foes) if (Math.hypot(f.x - e.x, f.y - e.y) < FOES[f.kind].r + 5) this.damage(f, PLAY.echoDps * dt);
    // Parked inside the boss's opened inner ring, it hurts the core.
    const b = this.boss;
    if (b && b.open && Math.hypot(b.x - e.x, b.y - e.y) < b.park) this.damageBoss(PLAY.echoDps * dt);
  }

  /** CHARGE held fills a tier per beat; let go, a beam. */
  private updateCharge(inp: ControlState, dt: number) {
    const ch = this.charge;
    if (inp.charge) {
      ch.held = true;
      ch.t += dt;
      this.sfx.chargeTo(this.tier(), this.beat.frac);
    } else if (ch.held) this.release();
  }

  /** Charge tiers filled so far: one per beat held. */
  tier() {
    const beats = this.charge.t / this.beat.spb;
    return CHARGE.tierAt.filter((t) => beats >= t).length;
  }

  /** Lets the charge go: a beam at tier 1+, resonant at tier 2+ inside the window round a beat. */
  release() {
    const c = this.craft, t = this.tier();
    const resonant = t >= CHARGE.resonantTier && this.beat.onBeat(RESONANT_WINDOW);
    if (t > 0) {
      const k = resonant ? CHARGE.resonant : 1;
      this.beams.push({ x0: c.x + 8, head: c.x + 8, tail: c.x + 8, y: c.y, w: CHARGE.width[t] * k, dmg: CHARGE.dmg[t] * k, tier: t, resonant, hit: new Set() });
      if (resonant) {
        this.effects.ring(c.x + 10, c.y, 4, 260, 0.5);
        this.effects.ring(c.x + 10, c.y, 4, 160, 0.6);
        this.effects.shake(1.5, 0.2);
        this.effects.pop(c.x, c.y - 16, 'ON THE BEAT');
        this.grid.impulse(c.x + 20, c.y, 120, 80);
      }
      this.sfx.beam(t, resonant);
    }
    this.lastRelease = { tier: t, resonant };
    this.charge = { t: 0, held: false };
    this.sfx.chargeStop();
  }

  /** A hit costs, in order: a Voice, a weapon level, the Echo (knocked loose, if it's attached), a ship. */
  hit() {
    const c = this.craft;
    if (c.invuln > 0 || this.over) return;
    this.grid.impulse(c.x, c.y, 60, 40);
    this.effects.shake(1.5, 0.2);
    const cost: HitCost = this.voices > 0 ? 'voice' : this.level > 1 ? 'level' : this.echo.attached ? 'echo' : 'ship';
    this.hits.push(cost);
    if (cost !== 'ship') {
      if (cost === 'voice') this.voices--;
      else if (cost === 'level') this.level--;
      // Knocked loose, the Echo is flung ahead, out of reach until it has blinked a while.
      else {
        this.echo.knockLoose(c.x, c.y);
        this.sfx.echoLoose();
      }
      c.invuln = PLAY.invuln;
      this.effects.pop(c.x, c.y - 10, cost === 'voice' ? 'VOICE LOST' : cost === 'level' ? `LEVEL ${this.level}` : 'ECHO LOOSE');
      this.sfx.hit();
      return;
    }
    // A ship: the craft shatters, and you're back on the spot with the Echo, blinking.
    this.sfx.death();
    this.effects.flash(0.15);
    this.effects.shake(3, 0.5);
    this.effects.shatter('player', c.x, c.y, { angle: PLAYER_ANGLE });
    this.effects.ring(c.x, c.y, 2, 110, 0.7);
    this.effects.ring(c.x, c.y, 8, 160, 0.9);
    this.grid.impulse(c.x, c.y, 220, 110);
    this.charge = { t: 0, held: false };
    this.sfx.chargeStop();
    this.ships--;
    if (this.ships < 0) {
      this.gameOver();
      return;
    }
    c.invuln = PLAY.respawn;
    this.level = 1;
    this.echo.attach('front', c);
  }

  private gameOver() {
    this.ships = 0;
    this.over = true;
    this.choice = 0;
    this.overAt = this.time.now + PLAY.gameOver * 1000;
    this.band.quiet = true;
    this.newHi = this.eligible() && saveHi(this.score);
    this.sfx.gameOver();
    if (this.newHi) this.sfx.newHigh(1.6);
    touchControls.show(false);
    this.craftImg.setVisible(false);
    this.echoImg.setVisible(false);
    for (const v of this.voiceImgs) v.setVisible(false);
    this.gfx.glow.clear();
    this.gfx.charge.clear();
  }

  /** Pauses or resumes: everything holds, the music too (the band schedules nothing while paused). */
  setPaused(on: boolean) {
    if (this.attract !== undefined || on === this.paused || (on && (this.over || this.clearT >= 0))) return;
    this.paused = on;
    this.sfx.pause(on);
    // A charge held into the pause is dropped, not released as a surprise beam on resume.
    this.charge = { t: 0, held: false };
    this.sfx.chargeStop();
    touchControls.show(!on);
  }

  /** Back to the title, keeping the score as the high score if this run may set it. In attract mode, the next demo. */
  leave() {
    if (this.attract !== undefined) {
      if (this.leaving) return;
      this.leaving = true;
      const next = this.attract + 1;
      this.cameras.main.fadeOut(200);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ attract: next }));
      return;
    }
    if (this.eligible()) saveHi(this.score);
    this.scene.start('title');
  }

  /** The game-over panel: left and right pick, confirm chooses, Esc or Back goes to the title. */
  private overMenu(inp: ControlState) {
    if (inp.nav) {
      this.choice = (this.choice + inp.nav + 2) % 2;
      this.sfx.tick();
    }
    if (this.time.now < this.overAt) return;
    if (inp.back) this.choose(1);
    else if (inp.confirm) this.choose(this.choice);
  }

  /** CONTINUE: this stage again, the score at zero, and no high score from here on. TITLE. */
  choose(i: number) {
    if (!this.over || this.time.now < this.overAt) return;
    this.sfx.select();
    if (i === 0) this.scene.restart({ run: { ...newRun(this.run.stage), eligible: false } });
    else this.scene.start('title');
  }

  // ---- The boss and the stage clear ----

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b || b.dead) return;
    b.move(dt);
    if (b.hazard(this.craft.x, this.craft.y, PLAY.craftR)) this.hit();
  }

  /** Only the open core takes damage. */
  damageBoss(d: number, resonant = false) {
    const b = this.boss;
    if (!b || b.dead || !b.open) return;
    b.hp -= d;
    b.hurt = 0.06;
    if (b.hp <= 0) this.killBoss(resonant);
  }

  /** The boss bursts, its shots vanish, the band stops; then the clear panel and its bonuses. */
  private killBoss(resonant: boolean) {
    const b = this.boss!, c = this.craft;
    b.dead = true;
    b.destroy();
    this.effects.flash(0.25);
    const pts = BOSS.pts * (resonant ? 2 : 1);
    this.addScore(pts);
    this.clearLines = [`${this.stage.boss}  ${pts.toLocaleString('en')}${resonant ? '  RESONANT' : ''}`];
    if (this.hits.length === 0) {
      this.addScore(BOSS.noHit);
      this.clearLines.push(`NO HIT  ${BOSS.noHit.toLocaleString('en')}`);
    }
    this.effects.pop(b.x, b.y - 30, resonant ? `RESONANT ${pts}` : String(pts));
    this.effects.shatter('core', b.x, b.y, { scale: 2 });
    for (const [r, dr, life] of [[4, 160, 0.8], [10, 240, 1.1], [20, 320, 1.4]]) this.effects.ring(b.x, b.y, r, dr, life);
    this.grid.impulse(b.x, b.y, 320, 160);
    this.effects.shake(4, 0.8);
    for (const s of this.eshots) this.effects.ring(s.x, s.y, 1, 20, 0.3);
    this.eshots = [];
    this.band.quiet = true;
    this.sfx.chargeStop();
    this.sfx.bossDeath();
    c.invuln = 1e9;
    this.clearT = 0;
  }

  /**
   * After the boss: the stinger as the clear panel shows, then the next stage with the run carried over, or (after
   * the last stage there is) the title. True once the scene is leaving.
   */
  private updateClear(dt: number) {
    const was = this.clearT;
    this.clearT += dt;
    if (was < CLEAR.boom && this.clearT >= CLEAR.boom) this.sfx.stageClear();
    if (this.clearT < CLEAR.panel) return false;
    const next = this.run.stage + 1;
    if (this.attract !== undefined) this.leave();
    else if (next < STAGES.length) {
      this.scene.restart({ run: { ...this.run, stage: next, score: this.score, ships: this.ships, wave: this.wave, level: this.level, voices: this.voices } });
    } else {
      saveReached(next);
      this.leave();
    }
    return true;
  }

  // ---- Enemies and pickups ----

  private updateFoes(dt: number) {
    const c = this.craft;
    for (const f of this.foes) {
      f.age += dt;
      f.hurt = Math.max(0, f.hurt - dt);
      moveFoe(f, dt, this);
      if (Math.hypot(f.x - c.x, f.y - c.y) < FOES[f.kind].r + 3) {
        this.hit();
        this.damage(f, PLAY.ramDamage);
      }
      // Off the far edge: the left, or the right for what flies or scrolls rightwards (machines queue off the right).
      if (f.x < -30 || (f.x > WIDTH + 40 && (f.rev || this.dir < 0))) {
        f.dead = true;
        if (f.form) this.forms.get(f.form)!.broken = true;
        // Remember what got past (not the Sweepers, which leave on their own, nor turrets), to send it back.
        // A Chirp flock comes back as one flock, however many of it got past.
        const fm = f.form ? this.forms.get(f.form)! : undefined;
        if (this.stage.reverse && f.x < 0 && !f.rev && f.seq === undefined && f.kind !== 'sweeper' && !fm?.sentBack) {
          if (fm) fm.sentBack = true;
          this.escaped.push(f.side ? { kind: f.kind as 'thumper' | 'stepper', side: f.side } : { kind: f.kind, y: f.y0 });
        }
      }
    }
    this.foes = this.foes.filter((f) => {
      if (f.dead) f.img.destroy();
      return !f.dead;
    });
  }

  damage(f: Foe, d: number, resonant = false) {
    if (f.dead) return;
    f.hp -= d;
    f.hurt = 0.06;
    if (f.hp <= 0) this.kill(f, resonant);
  }

  private kill(f: Foe, resonant: boolean) {
    f.dead = true;
    const big = f.kind === 'sweeper';
    const pts = FOES[f.kind].pts * (resonant ? 2 : 1);
    this.addScore(pts);
    this.effects.pop(f.x, f.y - 8, resonant ? `RESONANT ${pts}` : String(pts));
    this.effects.shatter(f.kind, f.x, f.y, { scale: FOES[f.kind].sc, flipX: f.img.flipX, flipY: f.img.flipY, angle: f.img.angle });
    this.effects.ring(f.x, f.y, 2, big ? 90 : 40, big ? 0.6 : 0.35);
    this.grid.impulse(f.x, f.y, big ? 160 : 70, big ? 90 : 50);
    this.effects.shake(big ? 2 : 0.8, big ? 0.3 : 0.12);
    this.sfx.kill(big);
    if (f.kind === 'carrier') {
      this.pickups.push(makePickup(this, this.nextDrop, f.x, clamp(f.y, TOP + 30, HEIGHT - 30)));
      this.nextDrop = this.nextDrop === 'patch' ? 'voice' : 'patch';
    }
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
      this.sfx.extraShip();
    }
  }

  /** Pickups drift with the world until you fly into one. */
  private updatePickups(dt: number) {
    const c = this.craft;
    for (const p of this.pickups) {
      movePickup(p, dt, this.dir);
      if (touches(p, c.x, c.y)) this.take(p);
      if (p.x < -14 || p.x > WIDTH + 14) p.dead = true;
    }
    this.pickups = this.pickups.filter((p) => {
      if (p.dead) p.img.destroy();
      return !p.dead;
    });
  }

  /** A Patch's facet level with the craft: your own waveform levels up, another switches to it. A Voice joins you. */
  take(p: Pickup) {
    const c = this.craft;
    p.dead = true;
    this.sfx.pickup();
    this.effects.ring(p.x, p.y, 2, 40, 0.4);
    if (p.kind === 'patch') {
      const w = facetAt(p, c.y);
      if (w === this.wave) this.level = Math.min(3, this.level + 1);
      else this.wave = w;
      this.effects.pop(c.x, c.y - 12, `${w.toUpperCase()} L${this.level}`);
    } else if (this.voices < VOICE.max) {
      this.voices++;
      this.effects.pop(c.x, c.y - 12, 'VOICE');
    } else {
      this.addScore(VOICE.fullBonus);
      this.effects.pop(c.x, c.y - 12, String(VOICE.fullBonus));
    }
  }

  // ---- Shots ----

  private outside(x: number, y: number) {
    return x < -10 || x > WIDTH + 10 || y < this.terrain.ceilY(x) - 2 || y > this.terrain.floorY(x) + 2;
  }

  private updatePlayerShots(dt: number) {
    for (const s of this.pshots) {
      s.x += s.vx * dt;
      if (s.kind === 'sine') {
        // Strands wind about their line and pass through the terrain.
        s.dist! += Math.abs(s.vx) * dt;
        s.y = s.y0! + s.amp! * Math.sin(s.ph! + s.dist! * 0.09);
        if (s.x < -10 || s.x > WIDTH + 10) s.dead = true;
      } else {
        s.y += s.vy * dt;
        if (s.kind === 'square' && s.bounces! > 0) {
          // Pulses bounce off the floor and ceiling.
          const ceil = this.terrain.ceilY(s.x), floor = this.terrain.floorY(s.x);
          if (s.y < ceil + 1 || s.y > floor - 1) {
            s.vy = -s.vy;
            s.y = clamp(s.y, ceil + 1, floor - 1);
            s.bounces!--;
          }
        }
        if (this.outside(s.x, s.y)) s.dead = true;
      }
      if (s.dead) continue;
      for (const f of this.foes) {
        if (!f.dead && Math.hypot(f.x - s.x, f.y - s.y) < FOES[f.kind].r + 2) {
          this.damage(f, s.dmg);
          s.dead = true;
          this.grid.impulse(s.x, s.y, 12, 20);
          break;
        }
      }
      // The boss: its open core takes the shot; shut, its rings soak it up.
      const b = this.boss;
      if (s.dead || !b || b.dead) continue;
      if (b.onCore(s.x, s.y, 2)) {
        this.damageBoss(s.dmg);
        s.dead = true;
        this.grid.impulse(s.x, s.y, 16, 24);
      } else if (b.onShield(s.x, s.y, 1)) {
        s.dead = true;
        this.effects.ring(s.x, s.y, 0.5, 14, 0.15);
      }
    }
    this.pshots = this.pshots.filter((s) => !s.dead);
  }

  /** Beams sweep out, piercing every enemy once and wiping enemy shots in their path. */
  private updateBeams(dt: number) {
    for (const b of this.beams) {
      b.head += CHARGE.speed * dt;
      b.tail = Math.max(b.x0, b.head - CHARGE.length);
      const inside = (x: number, y: number, r: number) => x > b.tail - r && x < b.head + r && Math.abs(y - b.y) < b.w / 2 + r;
      for (const f of this.foes) {
        if (f.dead || b.hit.has(f) || !inside(f.x, f.y, FOES[f.kind].r)) continue;
        b.hit.add(f);
        this.damage(f, b.dmg, b.resonant);
      }
      const boss = this.boss;
      if (boss && boss.open && !boss.dead && !b.hit.has(boss) && inside(boss.x, boss.y, BOSS.core)) {
        b.hit.add(boss);
        this.damageBoss(b.dmg, b.resonant);
      }
      for (const s of this.eshots) {
        if (!s.dead && inside(s.x, s.y, s.r)) {
          s.dead = true;
          this.effects.ring(s.x, s.y, 1, 25, 0.2);
        }
      }
    }
    this.beams = this.beams.filter((b) => b.tail < WIDTH + 10);
  }

  /** Enemy shots: the Echo (unless loose) and the Voices block them; otherwise they hit you. */
  private updateEnemyShots(dt: number) {
    const c = this.craft, e = this.echo, voices = this.voicePlaces();
    for (const s of this.eshots) {
      if (s.dead) continue;
      if (s.g) s.vy += s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const blocked = (e.mode !== 'loose' && Math.hypot(s.x - e.x, s.y - e.y) < s.r + PLAY.echoR) || voices.some((v) => Math.hypot(s.x - v.x, s.y - v.y) < s.r + VOICE.r);
      if (this.outside(s.x, s.y)) s.dead = true;
      else if (blocked) {
        s.dead = true;
        this.effects.ring(s.x, s.y, 1, 25, 0.2);
      } else if (Math.hypot(s.x - c.x, s.y - c.y) < s.r + PLAY.craftR) {
        s.dead = true;
        this.hit();
      }
    }
    this.eshots = this.eshots.filter((s) => !s.dead);
  }

  /** A Sweeper's line turns through its arc while solid, and hits what it crosses. */
  private updateSweeps() {
    const c = this.craft, now = (this.beat.time / this.beat.spb) * 4;
    for (const w of this.sweeps) {
      if (w.foe.dead) w.dead = true;
      const u = clamp((now - w.start - SWEEP.dotted) / SWEEP.solid, 0, 1);
      w.angle = w.a0 + (w.a1 - w.a0) * u;
      if (!w.solid || w.dead) continue;
      // The craft's distance from the line segment.
      const dx = Math.cos(w.angle), dy = Math.sin(w.angle), px = c.x - w.foe.x, py = c.y - w.foe.y;
      const along = clamp(px * dx + py * dy, 0, SWEEP.length);
      if (Math.hypot(px - along * dx, py - along * dy) < SWEEP.r + PLAY.craftR) this.hit();
    }
    this.sweeps = this.sweeps.filter((w) => !w.dead);
  }

  // ---- Drawing ----

  draw() {
    const { gfx, beat } = this;
    const env = REDUCED ? 0 : beat.env;
    const sec = this.hud().section;
    gfx.grid.clear();
    this.grid.draw(gfx.grid, this.look.grid, sec === 'DROP' ? 0.3 : sec === 'BUILD' ? 0.25 : 0.2);
    this.spectrum.draw(gfx.spectrum, this.terrain);
    gfx.terrain.clear();
    gfx.edge.clear();
    this.terrain.draw(gfx.terrain, gfx.edge, this.look);
    this.drawMachines();
    for (const f of this.foes) syncFoeImage(f);
    gfx.boss.clear();
    if (this.boss && !this.boss.dead) this.boss.draw(gfx.boss, beat.time);
    gfx.pickups.clear();
    for (const p of this.pickups) drawPickup(p, gfx.pickups, this.craft.y);
    drawPlayerShots(this.pshots, gfx.pshots);
    gfx.beams.clear();
    drawBeams(this.beams, gfx.beams, beat.time);
    drawEnemyShots(this.eshots, this.sweeps, gfx.eshotGlow, gfx.eshots, env * 0.8);

    const c = this.craft, e = this.echo;
    const blink = c.invuln > 0 && Math.floor(c.invuln * 10) % 2 === 0;
    this.craftImg.setPosition(Math.round(c.x), Math.round(c.y)).setVisible(!this.over && !blink);
    this.voicePlaces().forEach((v, k) => this.voiceImgs[k].setPosition(Math.round(v.x), Math.round(v.y)).setVisible(!this.over && !blink));
    for (let k = this.voices; k < this.voiceImgs.length; k++) this.voiceImgs[k].setVisible(false);
    const echoShown = !this.over && !(e.mode === 'loose' && Math.floor(e.blink * 6) % 2);
    this.echoImg.setPosition(Math.round(e.x), Math.round(e.y)).setVisible(echoShown);
    gfx.glow.clear();
    // A soft glow: rings of light that fade outwards, swelling on the beat.
    if (echoShown) for (const [r, a] of [[8, 0.06], [6, 0.08], [4, 0.12]]) gfx.glow.fillStyle(0xfff0c8, a + env * 0.08).fillCircle(e.x, e.y, r + env * 2);
    this.drawCharge();
  }

  /** The machines, their step light where the beat is now. */
  private drawMachines() {
    if (!this.machines.length) return;
    const s16 = Math.floor((this.beat.time / this.beat.spb) * 4);
    const sec = sectionAt(this.stage.song.form, this.formBar(Math.floor(s16 / 16)));
    drawMachines(this.gfx.terrain, this.machines, this.foes, this.terrain, this.look, this.playheadAt(sec, ((s16 % 16) + 16) % 16));
  }

  /**
   * The charge: three arcs round the craft that fill, one per beat held, and a ring closing in on the next beat. When
   * a release would resonate, one solid white ring instead (shape and brightness, not colour).
   */
  private drawCharge() {
    const g = this.gfx.charge.clear(), c = this.craft;
    if (!this.charge.held || this.over) return;
    const t = this.tier();
    if (t >= CHARGE.resonantTier && this.beat.onBeat(RESONANT_WINDOW)) {
      g.lineStyle(2, 0xffffff, 1).strokeCircle(c.x, c.y, 12);
      return;
    }
    for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 + k * (TAU / 3) + 0.15;
      if (k < t) g.lineStyle(1.6, COLORS.ink, 1);
      else g.lineStyle(0.6, COLORS.dim, 0.4);
      g.beginPath().arc(c.x, c.y, 12, a0, a0 + TAU / 3 - 0.3).strokePath();
    }
    if (t < 3) g.lineStyle(0.5, COLORS.ink, 0.5).strokeCircle(c.x, c.y, 12 + 6 * (1 - this.beat.frac));
  }
}
