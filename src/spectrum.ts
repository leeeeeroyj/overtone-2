import type Phaser from 'phaser';
import { HEIGHT, MAP, SPECTRUM, TOP, WIDTH } from './config';
import type { Terrain } from './terrain';
import { REDUCED } from './view';

/**
 * The music's spectrum as segmented bars inside the floor, rising from the screen's bottom edge, and mirrored in the
 * ceiling, behind the terrain's edge. Read from the synth's analyser, so it shows the sound actually playing. Each
 * bar's peak cap is held a moment before it falls. Under reduced motion the bars ease both ways and have no caps.
 */
export class Spectrum {
  /** Each bar's height, 0-1, low notes on the left. */
  readonly levels: number[];
  private readonly peaks: number[];
  private readonly held: number[];
  /** Each bar's analyser bins, first and last, and its treble tilt. */
  private readonly bins: [number, number][];
  private readonly tilt: number[];
  /** Each bar's colour, along the look's spectrum stops. */
  private colors: number[] = [];
  private readonly data: Uint8Array<ArrayBuffer> | undefined;

  constructor(private readonly analyser: AnalyserNode | undefined) {
    const n = Math.floor(WIDTH / SPECTRUM.pitch);
    this.levels = new Array(n).fill(0);
    this.peaks = new Array(n).fill(0);
    this.held = new Array(n).fill(0);
    const binHz = (analyser?.context.sampleRate ?? 48000) / SPECTRUM.fft;
    const hz = (i: number) => SPECTRUM.lo * (SPECTRUM.hi / SPECTRUM.lo) ** (i / n);
    this.bins = this.levels.map((_, i) => {
      const a = Math.round(hz(i) / binHz);
      return [a, Math.max(a, Math.round(hz(i + 1) / binHz) - 1)];
    });
    this.setColors(MAP.spectrum);
    this.tilt = this.levels.map((_, i) => SPECTRUM.tilt * Math.log2(hz(i) / SPECTRUM.lo));
    if (analyser) this.data = new Uint8Array(analyser.frequencyBinCount);
  }

  /** Colours the bars along three stops, bass to treble. */
  setColors(stops: readonly number[]) {
    const n = this.levels.length;
    this.colors = this.levels.map((_, i) => along(stops, i / (n - 1)));
  }

  update(dt: number) {
    if (this.data) this.analyser!.getByteFrequencyData(this.data);
    this.levels.forEach((level, i) => {
      let b = 0;
      if (this.data) for (let k = this.bins[i][0]; k <= this.bins[i][1]; k++) b = Math.max(b, this.data[k]);
      // The bottom quarter of the analyser's range is the hiss under everything: leave it out. Silence stays silent.
      const target = b ? Math.max(0, (b / 255 + this.tilt[i] - 0.25) / 0.75) : 0;
      const next = REDUCED ? level + (target - level) * Math.min(1, dt * 3) : Math.max(target, level - SPECTRUM.fall * dt);
      this.levels[i] = next;
      if (next >= this.peaks[i]) [this.peaks[i], this.held[i]] = [next, SPECTRUM.hold];
      else if ((this.held[i] -= dt) < 0) this.peaks[i] = Math.max(next, this.peaks[i] - SPECTRUM.fall * dt);
    });
  }

  /**
   * The segments and caps to draw, [x, y, w, h, alpha, colour], in the floor and the ceiling. The terrain's edge cuts each bar
   * off a pixel short of it.
   */
  rects(terrain: Terrain) {
    const { pitch, seg, height, alpha } = SPECTRUM;
    const out: [number, number, number, number, number, number][] = [];
    for (const top of [true, false]) {
      const ys = terrain.rows(top);
      this.levels.forEach((level, i) => {
        const x = i * pitch + 1, w = pitch - 2, cols = ys.slice(x, x + w);
        // The room between the screen's edge and the terrain's, at the bar's shallowest column.
        const room = top ? Math.min(...cols) - TOP - 1 : HEIGHT - Math.max(...cols) - 2;
        if (room < seg) return;
        const at = (h: number, size: number) => (top ? TOP + h : HEIGHT - h - size);
        const segs = Math.floor(Math.min(level * height, room) / (seg + 1));
        // Segments brighten as the bar grows.
        for (let s = 0; s < segs; s++) out.push([x, at(s * (seg + 1), seg), w, seg, alpha * (0.5 + (0.5 * (s + 1) * (seg + 1)) / height), this.colors[i]]);
        const cap = Math.round(this.peaks[i] * height);
        if (!REDUCED && this.peaks[i] > 0.02 && cap < room) out.push([x, at(cap, 1), w, 1, alpha, this.colors[i]]);
      });
    }
    return out;
  }

  /** Each cap in its bar's dim colour, so it can't pass for a shot. */
  draw(g: Phaser.GameObjects.Graphics, terrain: Terrain) {
    g.clear();
    for (const [x, y, w, h, a, color] of this.rects(terrain)) g.fillStyle(color, a).fillRect(x, y, w, h);
  }
}

/** The colour `t` (0-1) of the way along evenly spaced stops, mixed channel by channel. */
function along(stops: readonly number[], t: number) {
  const f = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)), u = f - k;
  const ch = (c: number, s: number) => (c >> s) & 255;
  const mix = (s: number) => Math.round(ch(stops[k], s) + (ch(stops[k + 1], s) - ch(stops[k], s)) * u) << s;
  return mix(16) | mix(8) | mix(0);
}
