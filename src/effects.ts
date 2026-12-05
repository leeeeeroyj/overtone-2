import Phaser from 'phaser';
import { DEPTH, FX, TEXT, WIDTH, type SpriteKey } from './config';
import { PIXELS } from './sprites';
import { label } from './text';
import { REDUCED } from './view';

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Particle { x: number; y: number; vx: number; vy: number; life: number; c: number; sz: number }
interface Streak { x: number; y: number; vx: number; vy: number; life: number }
interface Ring { x: number; y: number; r: number; dr: number; life: number; max: number }
interface Popup { text: Phaser.GameObjects.Text; life: number }

/**
 * Kills shatter into the sprite's own pixels, with streaks and a shockwave ring; score popups float up; the screen
 * shakes or flashes. Drawn additively, under the enemy shots. Under reduced motion: no shake or flash, and a third of the
 * particles and streaks.
 */
export class Effects {
  readonly particles: Particle[] = [];
  private streaks: Streak[] = [];
  private rings: Ring[] = [];
  private popups: Popup[] = [];
  readonly g: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** Breaks a sprite drawn at (x, y), `scale` times, flipped and turned `angle` degrees, into its pixels flying outwards. */
  shatter(key: SpriteKey, x: number, y: number, { scale = 1, flipX = false, flipY = false, angle = 0 } = {}) {
    const every = REDUCED ? 3 : 1;
    const cos = Math.cos((angle * Math.PI) / 180), sin = Math.sin((angle * Math.PI) / 180);
    PIXELS[key]?.forEach(([px, py, c], n) => {
      if (n % every || this.particles.length >= FX.particles) return;
      const ux = (flipX ? 7.5 - px : px - 7.5) * scale, uy = (flipY ? 7.5 - py : py - 7.5) * scale;
      const lx = ux * cos - uy * sin, ly = ux * sin + uy * cos;
      this.particles.push({ x: x + lx, y: y + ly, vx: lx * rnd(5, 12) + rnd(-15, 15), vy: ly * rnd(5, 12) + rnd(-15, 15), life: rnd(0.5, 1.1), c, sz: scale });
    });
    for (let n = 0; n < (REDUCED ? 4 : 14) && this.streaks.length < FX.streaks; n++) {
      const a = rnd(0, TAU), v = rnd(60, 160);
      this.streaks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.25, 0.5) });
    }
  }

  ring(x: number, y: number, r: number, dr: number, life: number) {
    if (this.rings.length < FX.rings) this.rings.push({ x, y, r, dr, life, max: life });
  }

  pop(x: number, y: number, text: string) {
    if (this.popups.length >= FX.popups) this.popups.shift()!.text.destroy();
    const t = label(this.scene, Phaser.Math.Clamp(x, 16, WIDTH - 16), y, text, 6, TEXT.ink, { align: 'center' }).setDepth(DEPTH.popups);
    this.popups.push({ text: t, life: 1 });
  }

  /** Shakes the camera by `px` design pixels for `secs`. */
  shake(px: number, secs: number) {
    if (!REDUCED) this.scene.cameras.main.shake(secs * 1000, px / WIDTH);
  }

  /** A soft white flash over the screen for `secs` (none under reduced motion). */
  flash(secs: number) {
    if (!REDUCED) this.scene.cameras.main.flash(secs * 1000, 150, 150, 165);
  }

  update(dt: number) {
    for (const q of this.particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 1 - 1.8 * dt;
      q.vy *= 1 - 1.8 * dt;
      q.life -= dt;
    }
    for (const q of this.streaks) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.life -= dt;
    }
    for (const r of this.rings) {
      r.r += r.dr * dt;
      r.life -= dt;
    }
    for (const p of this.popups) {
      p.text.y -= 12 * dt;
      p.life -= dt;
      p.text.setAlpha(Math.min(1, p.life * 3));
      if (p.life <= 0) p.text.destroy();
    }
    const alive = <T extends { life: number }>(a: T[]) => a.filter((q) => q.life > 0);
    this.particles.splice(0, this.particles.length, ...alive(this.particles));
    this.streaks = alive(this.streaks);
    this.rings = alive(this.rings);
    this.popups = alive(this.popups);

    const g = this.g.clear();
    for (const q of this.particles) g.fillStyle(q.c, Math.min(1, q.life / 0.4)).fillRect(q.x, q.y, q.sz, q.sz);
    for (const q of this.streaks) g.lineStyle(0.7, 0xffdcb4, Math.min(1, q.life * 1.6)).lineBetween(q.x, q.y, q.x - q.vx * 0.04, q.y - q.vy * 0.04);
    for (const r of this.rings) g.lineStyle(1.2 * (r.life / r.max) + 0.3, 0xc8f0ff, r.life / r.max).strokeCircle(r.x, r.y, r.r);
  }

  clear() {
    this.particles.length = 0;
    this.streaks = [];
    this.rings = [];
    for (const p of this.popups) p.text.destroy();
    this.popups = [];
  }
}
