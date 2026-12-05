import Phaser from 'phaser';
import { COLORS, HEIGHT, HUD_SCALE, TEXT, TOP, WIDTH } from '../config';
import { glyph } from '../glyphs';
import { label } from '../text';
import { fitCamera } from '../view';
import type { StageScene } from './StageScene';

// HUD units are half a design pixel: the camera zooms by HUD_SCALE.
const U = HUD_SCALE;
const W = WIDTH * U;
const H = HEIGHT * U;

/**
 * The top bar (score, high score, waveform and level, song section, beat lamp, ships), the section banner and the
 * game-over panel, drawn from the stage's `hud()` each frame. M6 adds Voices, pause and sound.
 */
export class HudScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;
  private score!: Phaser.GameObjects.Text;
  private hi!: Phaser.GameObjects.Text;
  private section!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private arena!: Phaser.GameObjects.Text;
  private over!: Phaser.GameObjects.Text[];
  private lastSection = '';
  private bannerT = 0;

  constructor() {
    super('hud');
  }

  create() {
    fitCamera(this, HUD_SCALE);
    this.g = this.add.graphics();
    const t = (x: number, y: number, s: string, size: number, color: string, align: 'left' | 'center' | 'right' = 'left', title = false) =>
      label(this, x, y, s, size, color, { zoom: HUD_SCALE, align, title });
    this.score = t(12, 7, '', 14, TEXT.ink);
    this.hi = t(86, 9, '', 11, TEXT.dim);
    this.section = t(W / 2 - 26, 9, '', 11, TEXT.ink, 'right');
    this.arena = t(W / 2 + 60, 9, 'ARENA', 11, TEXT.dim);
    this.banner = t(W / 2, H / 2 - 30, '', 28, TEXT.ink, 'center', true).setAlpha(0);
    this.over = [t(W / 2, H / 2 - 40, 'GAME OVER', 36, TEXT.ink, 'center', true), t(W / 2, H / 2 + 20, 'ENTER  ·  TITLE', 14, TEXT.dim, 'center')];
    for (const o of this.over) o.setVisible(false);
    this.lastSection = '';
  }

  update(_time: number, deltaMs: number) {
    const stage = this.scene.get('stage') as StageScene;
    if (!stage.beat) return;
    const s = stage.hud();
    this.score.setText(String(s.score).padStart(6, '0'));
    this.hi.setText(`HI ${String(s.hi).padStart(6, '0')}`);
    this.section.setText(`${s.section} ${s.sectionBar + 1}/${s.sectionLen}`);

    // A banner as each section starts.
    if (s.section !== this.lastSection) {
      this.lastSection = s.section;
      this.banner.setText(s.section);
      this.bannerT = 1.6;
    }
    this.bannerT = Math.max(0, this.bannerT - deltaMs / 1000);
    this.banner.setAlpha(Math.min(1, this.bannerT * 2) * 0.9);

    const g = this.g.clear();
    g.fillStyle(0x06070c, 1).fillRect(0, 0, W, TOP * U);
    g.fillStyle(0x2a2c35, 1).fillRect(0, TOP * U - 1, W, 1);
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
    this.arena.setVisible(s.arena);
    // Ships: small arrowheads.
    for (let k = 0; k < Math.min(s.ships, 6); k++) {
      const x = W - 130 + k * 16;
      g.fillStyle(COLORS.ink, 1).fillTriangle(x + 10, 16, x, 10, x, 22);
    }
    for (const o of this.over) o.setVisible(s.over);
    if (s.over) g.fillStyle(0x04050a, 0.7).fillRect(0, H / 2 - 60, W, 110);
  }
}
