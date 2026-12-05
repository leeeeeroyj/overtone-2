import Phaser from 'phaser';
import { ATTRACT, attractSeed } from '../attract';
import { BeatClock } from '../beat';
import { COLORS, FACING, PLAYER_ANGLE, RENDER_SCALE, SPRITES, TEXT, WIDTH } from '../config';
import { Controls } from '../controls';
import { speaker } from '../glyphs';
import { loadHi } from '../hi';
import { Band } from '../music';
import { loadReached, newRun } from '../run';
import { TITLE_SONG } from '../songs/title';
import { STAGES } from '../stages';
import { isMuted, restoreMute, Synth, toggleMute } from '../synth';
import { label } from '../text';
import { fitCamera, REDUCED } from '../view';

/** Where the speaker icon sits (top left), and the box that toggles it. */
const SPEAKER = { x: 12, y: 8, w: 18, h: 14 };

/** Every stage's numeral, for the select row (stages not reached yet show but can't be picked). */
const NUMERALS = ['I', 'II', 'III', 'IV', 'V'];

/** The band, in the order the title lines them up. */
const LINEUP = ['chirp', 'ticker', 'thumper', 'clapper', 'sweeper', 'stepper', 'carrier', 'core'] as const;

export class TitleScene extends Phaser.Scene {
  private craft!: Phaser.GameObjects.Image;
  private band: Phaser.GameObjects.Image[] = [];
  private controls!: Controls;
  private prompt!: Phaser.GameObjects.Text;
  private select!: Phaser.GameObjects.Graphics;
  private stageName!: Phaser.GameObjects.Text;
  private numerals!: Phaser.GameObjects.Text[];
  /** The stage to start, and the furthest that can be picked (reached and built). */
  private pick = 0;
  private open = 0;
  /** The title theme: its clock, synth and band (`theme`, for the tests). */
  private beat!: BeatClock;
  private synth!: Synth;
  theme!: Band;
  private icons!: Phaser.GameObjects.Graphics;

  constructor() {
    super('title');
  }

  preload() {
    for (const key of SPRITES) this.load.image(key, `sprites/${key}.png`);
  }

  create() {
    // Attract mode skips the title: straight into a demo.
    if (ATTRACT) return void this.scene.start('stage', { attract: attractSeed() });
    fitCamera(this, RENDER_SCALE);
    this.cameras.main.fadeIn(250);
    const cx = WIDTH / 2;

    // The name, with the 2 in the signal colour, centred as one line.
    const name = label(this, 0, 30, 'OVERTONE', 30, TEXT.ink, { title: true });
    const two = label(this, 0, 30, '2', 30, TEXT.signal, { title: true });
    const gap = 10, left = cx - (name.width + gap + two.width) / 2;
    name.setX(left);
    two.setX(left + name.width + gap);
    label(this, cx, 76, 'FLY THE SIGNAL THROUGH A GIANT SYNTHESIZER', 7, TEXT.dim, { align: 'center' });

    // The craft turns a quarter to fly right, at a whole-pixel 2x.
    this.craft = this.add.image(cx, 116, 'player').setAngle(PLAYER_ANGLE).setScale(2);

    this.add.graphics().lineStyle(0.5, COLORS.dim, 0.5).lineBetween(cx - 150, 150, cx + 150, 150);
    this.band = LINEUP.map((key, i) =>
      this.add.image(cx + (i - (LINEUP.length - 1) / 2) * 34, 166, key).setAngle(FACING[key]?.angle ?? 0).setFlipY(!!FACING[key]?.flipY),
    );
    this.prompt = label(this, cx, 210, '', 8, TEXT.ink, { align: 'center' });
    const hi = loadHi();
    if (hi > 0) label(this, WIDTH - 10, 8, `HI ${hi.toLocaleString('en')}`, 7, TEXT.dim, { align: 'right' });
    // The stage select: every stage reached can be started again (only a run from Stage I sets the high score).
    this.open = Math.min(loadReached(), STAGES.length - 1);
    this.pick = 0;
    this.select = this.add.graphics();
    this.numerals = NUMERALS.map((n, k) => label(this, cx + (k - 2) * 18, 181.5, n, 6, TEXT.ink, { align: 'center' }));
    this.stageName = label(this, cx, 194, '', 6, TEXT.dim, { align: 'center' });
    this.controls = new Controls(this);
    // The speaker toggles the sound; a touch anywhere else starts.
    const onSpeaker = (p: Phaser.Input.Pointer) => {
      const x = p.x / RENDER_SCALE, y = p.y / RENDER_SCALE;
      return Math.abs(x - SPEAKER.x) < SPEAKER.w / 2 && Math.abs(y - SPEAKER.y) < SPEAKER.h / 2;
    };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (onSpeaker(p)) toggleMute(this);
      else if (p.wasTouch) this.start();
    });
    this.icons = this.add.graphics();
    restoreMute(this);
    this.beat = new BeatClock(TITLE_SONG.bpm);
    this.synth = new Synth(this);
    this.theme = new Band(this.synth, TITLE_SONG, true);
  }

  private start() {
    this.theme.quiet = true;
    this.scene.start('stage', { run: newRun(this.pick) });
  }

  /** The numerals in boxes: the picked one filled, others that can be picked outlined, the rest dotted. */
  private drawSelect() {
    const g = this.select.clear(), cx = WIDTH / 2;
    NUMERALS.forEach((_, k) => {
      const x = cx + (k - 2) * 18 - 7, y = 181, w = 14, h = 9;
      if (k === this.pick) g.fillStyle(COLORS.ink, 1).fillRect(x, y, w, h);
      else if (k <= this.open) g.lineStyle(0.6, COLORS.ink, 1).strokeRect(x, y, w, h);
      else for (let d = 0; d < w; d += 2) g.fillStyle(COLORS.dim, 0.6).fillRect(x + d, y, 0.6, 0.6).fillRect(x + d, y + h, 0.6, 0.6);
      this.numerals[k].setColor(k === this.pick ? '#07040f' : k <= this.open ? TEXT.ink : TEXT.dim).setAlpha(k <= this.open ? 1 : 0.5);
    });
    const s = STAGES[this.pick];
    this.stageName.setText(`STAGE ${s.numeral}  ${s.name}${this.pick > 0 ? '  ·  NO HIGH SCORE' : ''}`);
  }

  update(_time: number, deltaMs: number) {
    this.beat.update(Math.min(deltaMs / 1000, 0.05), this.synth.running ? this.synth.now : undefined);
    this.theme.update(this.beat);
    const inp = this.controls.read();
    if (inp.mute) toggleMute(this);
    speaker(this.icons.clear(), SPEAKER.x, SPEAKER.y, isMuted(), COLORS.dim);
    const verb = inp.device === 'touch' ? 'TAP' : inp.device === 'pad' ? 'PRESS A' : 'PRESS ENTER';
    this.prompt.setText(`${verb} TO START`);
    if (inp.nav) this.pick = Phaser.Math.Clamp(this.pick + inp.nav, 0, this.open);
    this.drawSelect();
    if (inp.confirm || inp.fire) {
      this.start();
      return;
    }
    // Everything bobs on the theme's beat: the craft weaves, the band hops on alternate beats (still, under reduced motion).
    if (REDUCED) return;
    const beats = this.beat.time / this.beat.spb;
    this.craft.setY(116 + 3 * Math.sin((beats * Math.PI) / 2));
    this.band.forEach((img, i) => img.setY(166 - 2 * Math.max(0, Math.sin((beats + (i % 2)) * Math.PI))));
  }
}
