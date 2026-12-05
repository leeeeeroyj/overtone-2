import Phaser from 'phaser';
import { ECHO, HEIGHT, PLAY, TOP, WIDTH } from '../config';

export type EchoMode = 'front' | 'back' | 'flying' | 'hover' | 'returning' | 'loose';

/**
 * The Echo, an orb of sound that can't be destroyed. Attached to the nose (front) or tail (back) it fires the
 * waveform and blocks shots. Sent out, it flies ahead and hovers, drifting to your height, and fires; called back, it
 * homes in and joins whichever end of the craft it touches. Knocked loose by a hit, it's flung ahead, drifts and
 * blinks until you touch it.
 */
export class Echo {
  mode: EchoMode = 'front';
  x = 0;
  y = 0;
  vx = 0;
  /** Seconds since it was knocked loose (it blinks, and can't be taken back at first). */
  blink = 0;

  get attached() {
    return this.mode === 'front' || this.mode === 'back';
  }

  /** Sent out or on its way back: away from the craft but still yours. */
  get away() {
    return this.mode === 'flying' || this.mode === 'hover' || this.mode === 'returning';
  }

  /** ECHO pressed: out if attached, back if away. What it did, if anything. */
  toggle(): 'out' | 'back' | undefined {
    if (this.attached) {
      this.mode = 'flying';
      this.vx = ECHO.launch;
      return 'out';
    }
    if (this.mode === 'flying' || this.mode === 'hover') {
      this.mode = 'returning';
      return 'back';
    }
    return undefined;
  }

  /** A hit knocks it loose, flung ahead of the craft at (x, y). */
  knockLoose(x: number, y: number) {
    Object.assign(this, { mode: 'loose', blink: 0, x: Math.min(WIDTH - 20, x + PLAY.echoKnock), y: Phaser.Math.Clamp(y - 10, TOP + 20, HEIGHT - 20) });
  }

  attach(end: 'front' | 'back', c: { x: number; y: number }) {
    this.mode = end;
    this.x = c.x + (end === 'front' ? ECHO.offset : -ECHO.offset);
    this.y = c.y;
  }

  /** Moves it; 'caught' when it joins the craft this frame. */
  update(dt: number, c: { x: number; y: number }, time: number): 'caught' | undefined {
    switch (this.mode) {
      case 'front':
      case 'back':
        this.attach(this.mode, c);
        return undefined;
      case 'flying':
        this.x += this.vx * dt;
        if (this.x >= ECHO.hoverX) this.mode = 'hover';
        break;
      case 'hover':
        this.y += Phaser.Math.Clamp(c.y - this.y, -ECHO.follow * dt, ECHO.follow * dt);
        break;
      case 'returning': {
        const dx = c.x - this.x, dy = c.y - this.y, d = Math.hypot(dx, dy) || 1, step = Math.min(d, ECHO.recall * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
        break;
      }
      case 'loose':
        this.x = Math.max(6, this.x - 12 * dt);
        this.y += Math.sin(time * 3) * 10 * dt;
        this.blink += dt;
        break;
    }
    this.y = Phaser.Math.Clamp(this.y, TOP + 8, HEIGHT - 8);
    // Hovering, called back or loose (once it has blinked a while): it joins whichever end touches it.
    const free = this.mode === 'loose' ? this.blink > PLAY.echoRegrab : this.mode !== 'flying';
    if (free && Math.hypot(c.x - this.x, c.y - this.y) < ECHO.catch) {
      this.attach(this.x >= c.x ? 'front' : 'back', c);
      return 'caught';
    }
    return undefined;
  }
}
