import type Phaser from 'phaser';
import type { BeatClock } from './beat';
import { GHOST, HEIGHT, MAP, SPECTRUM, TOP, WIDTH } from './config';
import { chordTones, formStep, mf, type Mixer, type Song } from './music';
import type { Terrain } from './terrain';
import { REDUCED } from './view';

/** What the spectrum reads: a real AnalyserNode, or the song's stand-in in attract mode. */
export type Analyser = Pick<AnalyserNode, 'frequencyBinCount' | 'getByteFrequencyData'> & { context: { sampleRate: number } };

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

  constructor(private readonly analyser: Analyser | undefined) {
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

/** Partials of each waveform as [harmonic, amplitude], up to the eighth. */
const PARTIALS: Record<string, [number, number][]> = {
  sine: [[1, 1]],
  sawtooth: Array.from({ length: 8 }, (_, k) => [k + 1, 1 / (k + 1)]),
  square: [1, 3, 5, 7].map((k) => [k, 1 / k]),
  triangle: [1, 3, 5, 7].map((k) => [k, 1 / (k * k)]),
};
/** Level to analyser bytes: an AnalyserNode maps -100 to -30 dB onto 0-255. */
const toByte = (a: number) => (a > 0 ? Math.max(0, Math.min(255, Math.round((255 * (20 * Math.log10(a * GHOST.gain) + 100)) / 70))) : 0);

/** A sound the song asked for: tones (Hz and amplitude) or a band of noise (Hz from, to), fading out over its length. */
interface Sounding {
  start: number;
  end: number;
  vol: number;
  tones?: [number, number][];
  band?: [number, number];
}

/**
 * The spectrum's stand-in for an analyser when nothing may play (attract mode makes no AudioContext). It plays the
 * song's sixteenths as the beat clock reaches them through a mixer that only notes what was asked for, and reports
 * those sounds' frequencies as an analyser would, so the bars still move with the music.
 */
export class SongAnalyser implements Analyser {
  readonly context = { sampleRate: 48000 };
  readonly frequencyBinCount = SPECTRUM.fft / 2;
  private sounds: Sounding[] = [];
  private next = -1;
  private readonly mixer: Mixer;
  private readonly binHz = this.context.sampleRate / SPECTRUM.fft;
  /** Each spectrum bar's centre (Hz) and its first analyser bin, laid out as Spectrum lays them. */
  private readonly barHz: number[];
  private readonly barBin: number[];

  /** `quiet`: the band has stopped (stage clear or game over). */
  constructor(private readonly song: Song, private readonly beat: BeatClock, private readonly quiet: () => boolean) {
    const n = Math.floor(WIDTH / SPECTRUM.pitch), hz = (i: number) => SPECTRUM.lo * (SPECTRUM.hi / SPECTRUM.lo) ** (i / n);
    this.barHz = Array.from({ length: n }, (_, i) => Math.sqrt(hz(i) * hz(i + 1)));
    this.barBin = Array.from({ length: n }, (_, i) => Math.round(hz(i) / this.binHz));
    const add = (x: Sounding) => this.sounds.push(x);
    this.mixer = {
      step: 60 / song.bpm / 4,
      chord: (bar) => chordTones(song, bar),
      voice: (type, midi, dur, vol, at, opts) => {
        const f = mf(midi) * 2 ** ((opts?.detune ?? 0) / 1200), cut = opts?.cutoff?.[0] ?? Infinity;
        const tones = (PARTIALS[type] ?? PARTIALS.sine).filter(([k]) => k === 1 || f * k <= cut).map(([k, a]) => [f * k, a] as [number, number]);
        add({ start: at, end: at + dur, vol, tones });
      },
      noise: (vol, dur, filter, freq, at) => add({ start: at, end: at + dur, vol, band: filter === 'highpass' ? [freq, Infinity] : [freq / 1.5, freq * 1.5] }),
      kick: (at) => add({ start: at, end: at + 0.18, vol: 0.9, tones: [[42, 0.7], [60, 0.7], [90, 0.7], [130, 0.5]] }),
    };
  }

  getByteFrequencyData(data: Uint8Array<ArrayBuffer>) {
    const { beat } = this, now = beat.time, now16 = Math.floor((now / beat.spb) * 4);
    // Start from now, as the band does: no backlog.
    if (this.next < 0) this.next = now16;
    for (; this.next <= now16; this.next++) if (!this.quiet()) this.song.play(this.mixer, formStep(this.song, this.next), (this.next * beat.spb) / 4);
    this.sounds = this.sounds.filter((x) => x.end > now);
    // Energy in each bar: every sound adds its own, spread by octaves away from its pitch (or its band's edges).
    const energy = this.barHz.map(() => 0), spread = (d: number) => 10 ** ((-GHOST.slope * d) / 20);
    for (const x of this.sounds) {
      if (x.start > now) continue;
      const a = x.vol * (1 - (now - x.start) / (x.end - x.start));
      this.barHz.forEach((f, i) => {
        let amp = 0;
        for (const [hz, w] of x.tones ?? []) amp = Math.max(amp, w * spread(Math.abs(Math.log2(f / hz))));
        // Noise is shaped by a biquad, which falls 12 dB an octave outside its band.
        if (x.band) amp = Math.max(amp, 0.3 * 10 ** ((-12 * (f < x.band[0] ? Math.log2(x.band[0] / f) : f > x.band[1] ? Math.log2(f / x.band[1]) : 0)) / 20));
        energy[i] += (a * amp) ** 2;
      });
    }
    data.fill(0);
    this.barBin.forEach((k, i) => (data[k] = toByte(Math.sqrt(energy[i]))));
  }
}
