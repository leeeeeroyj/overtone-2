import Phaser from 'phaser';
import { COLORS, HEIGHT, HUD_SCALE, TEXT, TOP, WIDTH } from '../config';
import type { Device } from '../controls';
import { glyph, speaker } from '../glyphs';
import { toggleMute } from '../synth';
import { label } from '../text';
import { fitCamera } from '../view';
import type { StageScene } from './StageScene';

// HUD units are half a design pixel: the camera zooms by HUD_SCALE.
const U = HUD_SCALE;
const W = WIDTH * U;
const H = HEIGHT * U;
const BAR = TOP * U;

interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  text: Phaser.GameObjects.Text;
  zone: Phaser.GameObjects.Zone;
}

const PAUSE_HINTS: Record<Device, string> = {
  kbm: 'P OR ENTER RESUMES  ·  ESC FOR THE TITLE',
  pad: 'START RESUMES  ·  BACK FOR THE TITLE',
  touch: 'TAP RESUME OR TITLE',
};
const OVER_HINTS: Record<Device, string> = {
  kbm: '← → TO CHOOSE  ·  ENTER',
  pad: 'D-PAD TO CHOOSE  ·  A',
  touch: 'TAP A BUTTON',
};

/**
 * The top bar (score, high score, waveform and level, Voices, song section, beat lamp, ships, speaker, II), the section
 * banner and its hint, the boss bar, and the pause, game-over and stage-clear panels, drawn from the stage's `hud()` each frame.
 */
export class HudScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;
  private panelG!: Phaser.GameObjects.Graphics;
  private score!: Phaser.GameObjects.Text;
  private hi!: Phaser.GameObjects.Text;
  private section!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  hint!: Phaser.GameObjects.Text;
  private hintT = 0;
  private arena!: Phaser.GameObjects.Text;
  private pauseTap!: Phaser.GameObjects.Zone;
  private pauseParts!: Phaser.GameObjects.GameObject[];
  pauseButtons!: Button[];
  pauseHint!: Phaser.GameObjects.Text;
  private overParts!: Phaser.GameObjects.GameObject[];
  overButtons!: Button[];
  private overScore!: Phaser.GameObjects.Text;
  overHi!: Phaser.GameObjects.Text;
  private overNote!: Phaser.GameObjects.Text;
  private overHint!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;
  private bossState!: Phaser.GameObjects.Text;
  private clearTitle!: Phaser.GameObjects.Text;
  private clearLines!: Phaser.GameObjects.Text;
  private lastSection = '';
  private bannerT = 0;

  constructor() {
    super('hud');
  }

  private stage() {
    return this.scene.get('stage') as StageScene;
  }

  create() {
    fitCamera(this, HUD_SCALE);
    this.g = this.add.graphics();
    this.panelG = this.add.graphics().setDepth(5);
    const t = (x: number, y: number, s: string, size: number, color: string, align: 'left' | 'center' | 'right' = 'left', title = false) =>
      label(this, x, y, s, size, color, { zoom: HUD_SCALE, align, title });
    this.score = t(12, 7, '', 14, TEXT.ink);
    this.hi = t(86, 9, '', 11, TEXT.dim);
    this.section = t(W / 2 - 26, 9, '', 11, TEXT.ink, 'right');
    this.arena = t(W / 2 + 60, 9, 'ARENA', 11, TEXT.dim);
    this.banner = t(W / 2, H / 2 - 30, '', 28, TEXT.ink, 'center', true).setAlpha(0);
    this.hint = t(W / 2, H / 2 + 10, '', 12, TEXT.ink, 'center').setAlpha(0);
    this.bossName = t(W / 2 - 150, H - 17, '', 10, TEXT.ink, 'right');
    this.bossState = t(W / 2 + 154, H - 17, '', 10, TEXT.ink);
    this.clearTitle = t(W / 2, H / 2 - 50, '', 26, TEXT.ink, 'center', true).setDepth(6);
    this.clearLines = t(W / 2, H / 2 + 4, '', 13, TEXT.ink, 'center').setDepth(6).setLineSpacing(8);
    // The II icon pauses.
    this.pauseTap = this.add.zone(W - 22, BAR / 2, 30, BAR).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.stage().setPaused(true));
    // The speaker toggles the sound.
    this.add.zone(W - 46, BAR / 2, 22, BAR).setInteractive({ useHandCursor: true }).on('pointerdown', () => toggleMute(this.stage()));
    this.buildPause();
    this.buildOver();
    this.lastSection = '';
  }

  private button(x: number, y: number, w: number, text: string, act: () => void): Button {
    const h = 36;
    const t = label(this, x, y + h / 2 - 8, text, 14, TEXT.ink, { zoom: HUD_SCALE, align: 'center' }).setDepth(6);
    const zone = this.add.zone(x - w / 2, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerdown', act);
    return { x, y, w, h, text: t, zone };
  }

  /** PAUSED, with RESUME and TITLE buttons a mouse or thumb can hit. */
  private buildPause() {
    const top = 130;
    const t = label(this, W / 2, top + 16, 'PAUSED', 28, TEXT.ink, { zoom: HUD_SCALE, align: 'center', title: true }).setDepth(6);
    this.pauseButtons = [
      this.button(W / 2 - 90, top + 70, 150, 'RESUME', () => this.stage().setPaused(false)),
      this.button(W / 2 + 90, top + 70, 150, 'TITLE', () => this.stage().leave()),
    ];
    this.pauseHint = label(this, W / 2, top + 124, '', 10, TEXT.dim, { zoom: HUD_SCALE, align: 'center' }).setDepth(6);
    this.pauseParts = [t, this.pauseHint, ...this.pauseButtons.flatMap((b) => [b.text, b.zone])];
  }

  /** GAME OVER, the score and the high score, then CONTINUE and TITLE. */
  private buildOver() {
    const top = 100;
    const t = label(this, W / 2, top + 16, 'GAME OVER', 28, TEXT.ink, { zoom: HUD_SCALE, align: 'center', title: true }).setDepth(6);
    this.overScore = label(this, W / 2, top + 60, '', 14, TEXT.ink, { zoom: HUD_SCALE, align: 'center' }).setDepth(6);
    this.overHi = label(this, W / 2, top + 82, '', 12, TEXT.dim, { zoom: HUD_SCALE, align: 'center' }).setDepth(6);
    this.overNote = label(this, W / 2, top + 104, '', 10, TEXT.dim, { zoom: HUD_SCALE, align: 'center' }).setDepth(6);
    this.overButtons = ['CONTINUE', 'TITLE'].map((c, i) => this.button(W / 2 + (i ? 90 : -90), top + 130, 160, c, () => this.stage().choose(i)));
    this.overHint = label(this, W / 2, top + 182, '', 10, TEXT.dim, { zoom: HUD_SCALE, align: 'center' }).setDepth(6);
    this.overParts = [t, this.overScore, this.overHi, this.overNote, this.overHint, ...this.overButtons.flatMap((b) => [b.text, b.zone])];
  }

  /** The panel box and its buttons: the selected one filled with dark text, the rest outlined (fill, not colour). */
  private drawPanel(top: number, h: number, w: number, buttons: Button[], selected: number) {
    const g = this.panelG;
    g.fillStyle(COLORS.void, 0.6).fillRect(0, BAR, W, H - BAR);
    g.fillStyle(COLORS.void, 1).fillRect(W / 2 - w / 2, top, w, h);
    g.lineStyle(2, COLORS.dim, 1).strokeRect(W / 2 - w / 2, top, w, h);
    buttons.forEach((b, i) => {
      const on = i === selected;
      if (on) g.fillStyle(COLORS.ink, 1).fillRect(b.x - b.w / 2, b.y, b.w, b.h);
      else g.lineStyle(2, COLORS.ink, 1).strokeRect(b.x - b.w / 2 + 1, b.y + 1, b.w - 2, b.h - 2);
      b.text.setColor(on ? '#07040f' : TEXT.ink);
    });
  }

  update(_time: number, deltaMs: number) {
    const stage = this.stage();
    if (!stage.beat) return;
    const s = stage.hud();
    this.score.setText(String(s.score).padStart(6, '0'));
    this.hi.setText(`HI ${String(s.hi).padStart(6, '0')}`);
    this.section.setText(Number.isFinite(s.sectionLen) ? `${s.section} ${s.sectionBar + 1}/${s.sectionLen}` : s.section);

    // A banner as each section starts.
    if (s.section !== this.lastSection) {
      this.lastSection = s.section;
      this.banner.setText(s.section);
      this.bannerT = 1.6;
      this.hint.setText(s.hint);
      this.hintT = s.hint ? 3.5 : 0;
    }
    this.bannerT = Math.max(0, this.bannerT - deltaMs / 1000);
    this.hintT = Math.max(0, this.hintT - deltaMs / 1000);
    const hide = s.paused || s.over || !!s.clear;
    this.banner.setAlpha(hide ? 0 : Math.min(1, this.bannerT * 2) * 0.9);
    this.hint.setAlpha(hide ? 0 : Math.min(1, this.hintT * 2) * 0.9);

    const g = this.g.clear();
    g.fillStyle(0x06070c, 1).fillRect(0, 0, W, BAR);
    g.fillStyle(0x2a2c35, 1).fillRect(0, BAR - 1, W, 1);
    // The beat lamp: four boxes, the downbeat's taller; the current one filled (shape and fill, not colour).
    for (let k = 0; k < 4; k++) {
      const h = k === 0 ? 18 : 12, x = W / 2 - 16 + k * 14, y = 16 - h / 2;
      g.lineStyle(1.2, COLORS.ink, 1).strokeRect(x, y, 10, h);
      if (k === s.beatInBar) g.fillStyle(COLORS.ink, 1).fillRect(x, y, 10, h);
    }
    // The waveform: its glyph, and a pip per level, filled up to the level (shape, not colour).
    glyph(g, s.wave, 200, 16, COLORS.ink, 1.6);
    for (let k = 0; k < 3; k++) {
      g.lineStyle(1, COLORS.ink, 1).strokeRect(218 + k * 9, 12, 6, 8);
      if (k < s.level) g.fillStyle(COLORS.ink, 1).fillRect(218 + k * 9, 12, 6, 8);
    }
    // The Voices: two rings, filled for each you have (fill, not colour).
    for (let k = 0; k < 2; k++) {
      g.lineStyle(1, COLORS.ink, 1).strokeCircle(258 + k * 11, 16, 3.5);
      if (k < s.voices) g.fillStyle(COLORS.ink, 1).fillCircle(258 + k * 11, 16, 3.5);
    }
    speaker(g, W - 46, 16, s.muted, COLORS.ink, 1.4);
    this.arena.setVisible(s.arena);
    // Ships: small arrowheads.
    for (let k = 0; k < Math.min(s.ships, 6); k++) {
      const x = W - 150 + k * 16;
      g.fillStyle(COLORS.ink, 1).fillTriangle(x + 10, 16, x, 10, x, 22);
    }
    // II: pause.
    const paused = s.paused, over = s.over;
    g.fillStyle(COLORS.ink, paused || over ? 0.3 : 1).fillRect(W - 27, 9, 4, 14).fillRect(W - 19, 9, 4, 14);
    this.pauseTap.input!.enabled = !paused && !over && !s.clear;

    // The boss bar: its name, the core's health as a filled bar, and whether the core is OPEN or SHUT.
    const boss = s.boss && !paused && !over ? s.boss : undefined;
    this.bossName.setVisible(!!boss).setText(boss?.name ?? '');
    this.bossState.setVisible(!!boss).setText(boss?.open ? 'OPEN' : 'SHUT').setColor(boss?.open ? TEXT.ink : TEXT.dim);
    if (boss) {
      g.fillStyle(COLORS.void, 0.85).fillRect(W / 2 - 260, H - 20, 520, 20);
      g.lineStyle(1, COLORS.ink, 1).strokeRect(W / 2 - 140, H - 14, 284, 9);
      g.fillStyle(COLORS.ink, 1).fillRect(W / 2 - 138, H - 12, 280 * boss.health, 5);
    }

    const pg = this.panelG.clear();
    for (const o of this.pauseParts) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(paused);
    for (const b of this.pauseButtons) b.zone.input!.enabled = paused;
    if (paused) {
      this.drawPanel(130, 150, 400, this.pauseButtons, 0);
      this.pauseHint.setText(PAUSE_HINTS[s.device]);
    }
    for (const o of this.overParts) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(over);
    for (const b of this.overButtons) b.zone.input!.enabled = over && s.ready;
    if (over) {
      this.drawPanel(100, 210, 460, this.overButtons, s.choice);
      this.overScore.setText(`SCORE ${String(s.score).padStart(6, '0')}`);
      this.overHi.setText(s.newHi ? 'NEW HIGH SCORE!' : `HI ${String(s.hi).padStart(6, '0')}`).setColor(s.newHi ? TEXT.ink : TEXT.dim);
      this.overNote.setText(s.eligible ? 'CONTINUE PLAYS THIS STAGE AGAIN WITH THE SCORE AT ZERO' : 'A CONTINUED RUN CAN\'T SET THE HIGH SCORE');
      this.overHint.setText(OVER_HINTS[s.device]).setAlpha(s.ready ? 1 : 0.4);
    }
    this.clearTitle.setVisible(!!s.clear).setText(s.clear?.stage ?? '');
    this.clearLines.setVisible(!!s.clear).setText(s.clear?.lines.join('\n') ?? '');
    if (s.clear) pg.fillStyle(COLORS.void, 0.7).fillRect(0, H / 2 - 70, W, 140);
  }
}
