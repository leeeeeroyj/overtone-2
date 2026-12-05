import type { BeatClock } from './beat';
import { chordTones, mf, type Band } from './music';
import type { Synth } from './synth';

/** Sound effects sit just under full volume, above the music. */
const FX_GAIN = 0.85;

/**
 * The game's sounds, in key on the chord that's playing. Kills and pickups land on the next sixteenth; anything
 * you must react to (enemy fire, hits) sounds at once. `played` counts each sound, for the tests.
 */
export class Sfx {
  readonly played = new Map<string, number>();
  private charge: OscillatorNode | undefined;

  constructor(private readonly synth: Synth, private readonly band: Band, private readonly beat: BeatClock) {}

  private count(name: string) {
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
  }

  /** The chord tones (MIDI) playing now. */
  private chord() {
    return chordTones(this.band.song, Math.floor(this.beat.beat / 4));
  }

  /** The next sixteenth on the audio clock, or now if the beat isn't locked to it. */
  private next16() {
    const now = this.synth.now, zero = this.beat.audioAt(0);
    if (zero === undefined) return now;
    const step = this.beat.spb / 4;
    return zero + Math.ceil((now - zero) / step - 0.15) * step;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at?: number, cutoff?: [number, number]) {
    this.synth.voice(type, f0, f1, dur, vol * FX_GAIN, at, cutoff ? { cutoff } : {});
  }

  private hiss(vol: number, dur: number, filter: BiquadFilterType, freq: number, at?: number, q = 1) {
    this.synth.noise(vol * FX_GAIN, dur, filter, freq, at, q);
  }

  /** Your note, soft and in key (every eighth while firing). */
  note() {
    this.count('note');
    const f = mf(this.chord()[1] + 36);
    this.tone('triangle', f, f, 0.05, 0.04);
  }

  /** A kill: the chord as a stab on the next sixteenth, bigger and lower for big ones. */
  kill(big = false) {
    this.count('kill');
    const t = this.next16();
    for (const m of this.chord()) this.tone('sawtooth', mf(m + (big ? 12 : 24)), mf(m + (big ? 12 : 24)), big ? 0.5 : 0.18, big ? 0.08 : 0.05, t, [3000, 500]);
    if (big) this.tone('sine', 80, 35, 0.4, 0.5, t);
  }

  /** A hit that cost a Voice, a level or the Echo. */
  hit() {
    this.count('hit');
    this.hiss(0.35, 0.25, 'lowpass', 1200);
    this.tone('sawtooth', 220, 55, 0.3, 0.14);
  }

  /** A ship lost. */
  death() {
    this.count('death');
    this.hiss(0.55, 0.9, 'lowpass', 900);
    this.tone('sawtooth', 160, 30, 0.9, 0.22);
  }

  /** The kick part: a pitched thud on the chord's root. */
  thumper() {
    this.count('thumper');
    const r = this.chord()[0];
    this.tone('sine', mf(r), mf(r - 12), 0.35, 0.45);
    this.tone('sine', 120, 50, 0.15, 0.4);
  }

  /** The hat part: three ticks, a thirty-second apart. */
  ticker() {
    this.count('ticker');
    const t = this.synth.now, gap = this.beat.spb / 8;
    for (let k = 0; k < 3; k++) this.hiss(0.22 - k * 0.04, 0.03, 'highpass', 8000 + k * 1200, t + k * gap, 2);
  }

  /** The snare part: a clap, three quick bursts and a tail. */
  clapper() {
    this.count('clapper');
    const t = this.synth.now;
    for (let k = 0; k < 3; k++) this.hiss(0.3, 0.02, 'bandpass', 1400, t + k * 0.012, 1.5);
    this.hiss(0.28, 0.16, 'bandpass', 1200, t + 0.036, 1.2);
  }

  /** The bass part, as the Sweeper's line goes solid: a filtered saw on the root, held for the sweep. */
  sweeper(dur: number) {
    this.count('sweeper');
    const r = mf(this.chord()[0] - 12);
    this.synth.voice('sawtooth', r, r, dur, 0.22 * FX_GAIN, undefined, { cutoff: [300, 1800], q: 6 });
  }

  /** The arpeggio part: a pluck, rising through the chord with each of the bar's three throws (n = 0-2). */
  stepper(n: number) {
    this.count('stepper');
    const f = mf(this.chord()[n % 3] + 24);
    this.tone('square', f, f, 0.12, 0.06, undefined, [3500, 600]);
  }

  /** The charge filling: a tone that rises with each tier and through each beat. Call every frame while held. */
  chargeTo(tier: number, partBeat: number) {
    if (!this.charge) {
      this.count('chargeTo');
      this.charge = this.synth.drone('sine', 220, 0.04);
    }
    this.charge?.frequency.setTargetAtTime(mf(this.chord()[0] + 12) * 2 ** (tier / 2) * (1 + partBeat * 0.25), this.synth.now, 0.05);
  }

  chargeStop() {
    try {
      this.charge?.stop();
    } catch {
      // Already stopped.
    }
    this.charge = undefined;
  }

  /** A beam released, longer for higher tiers; a resonant one rings a bell on the chord, with its fifth. */
  beam(tier: number, resonant: boolean) {
    this.count('beam');
    this.tone('sawtooth', 880, 110, 0.35 + tier * 0.1, 0.12, undefined, [5000, 400]);
    if (resonant) {
      this.count('resonant');
      const [r, , fifth] = this.chord();
      this.bell(mf(r + 36), 0.1, 1.4);
      this.bell(mf(fifth + 36), 0.05, 1.1);
    }
  }

  private bell(f: number, vol: number, dur: number) {
    this.tone('sine', f, f, dur, vol);
    this.tone('sine', f * 2.76, f * 2.76, dur * 0.5, vol * 0.4);
    this.tone('sine', f * 5.4, f * 5.4, dur * 0.25, vol * 0.2);
  }

  /** The Echo launched: a rising sweep. */
  echoOut() {
    this.count('echoOut');
    this.tone('sine', 300, 1200, 0.18, 0.1);
    this.hiss(0.05, 0.18, 'bandpass', 800, undefined, 4);
  }

  /** The Echo called back: a falling sweep. */
  echoBack() {
    this.count('echoBack');
    this.tone('sine', 1200, 300, 0.18, 0.09);
  }

  /** The Echo knocked loose: a sagging warble. */
  echoLoose() {
    this.count('echoLoose');
    this.synth.voice('square', 620, 180, 0.45, 0.05 * FX_GAIN, undefined, { cutoff: [2000, 300], vibrato: 60 });
  }

  /** A whole formation: the chord rung in two octaves. */
  chordBonus() {
    this.count('chordBonus');
    const t = this.next16();
    for (const m of this.chord()) for (const o of [24, 36]) this.tone('triangle', mf(m + o), mf(m + o), 0.6, 0.06, t);
  }

  /** The boss's rest bar: its core opens, a hollow fifth rising. */
  bossOpen() {
    this.count('bossOpen');
    const [r, , fifth] = this.chord();
    this.tone('triangle', mf(r + 24), mf(r + 36), 0.4, 0.07);
    this.tone('triangle', mf(fifth + 24), mf(fifth + 36), 0.4, 0.05);
  }

  /** The boss destroyed: a long fall and the chord stabbed low. */
  bossDeath() {
    this.count('bossDeath');
    this.tone('sawtooth', 400, 30, 1.6, 0.14, undefined, [3000, 100]);
    this.hiss(0.18, 1.4, 'lowpass', 1200);
    for (const m of this.chord()) this.tone('sawtooth', mf(m + 12), mf(m + 12), 1.2, 0.06, undefined, [2500, 300]);
  }

  /** Stage clear: a riser into the chord, held. */
  stageClear() {
    this.count('stageClear');
    const t = this.synth.now;
    this.synth.noise(0.06 * FX_GAIN, 0.9, 'bandpass', 600, t, 2, 6000);
    for (const m of this.chord()) for (const o of [24, 36]) this.tone('triangle', mf(m + o), mf(m + o), 1.6, 0.05, t + 0.9);
  }

  /** Game over: the chord on a saw pad, its filter closing to nothing. */
  gameOver() {
    this.count('gameOver');
    const t = this.synth.now;
    for (const m of this.chord()) for (const d of [-10, 10]) this.synth.voice('sawtooth', mf(m + 12), mf(m + 12), 2.4, 0.05 * FX_GAIN, t, { cutoff: [3200, 90], detune: d, q: 4 });
    this.tone('sine', mf(this.chord()[0]), mf(this.chord()[0] - 12), 2.2, 0.2, t);
  }

  /** A new high score, after the game-over stinger: the major chord climbing, bright, `delay` s from now. */
  newHigh(delay = 0) {
    this.count('newHigh');
    const t = this.synth.now + delay, r = this.chord()[0];
    [12, 16, 19, 24, 28, 31, 36].forEach((o, k) => this.tone('square', mf(r + o + 12), mf(r + o + 12), 0.5, 0.05, t + k * 0.09, [6000, 2500]));
  }

  /** Walls bursting open: a noise blast falling through a filter, and a low thud. */
  burst() {
    this.count('burst');
    this.synth.noise(0.22 * FX_GAIN, 0.8, 'lowpass', 4000, undefined, 1, 200);
    this.tone('sine', 90, 30, 0.6, 0.4);
  }

  /** Pausing (two notes falling) or resuming (rising). */
  pause(on: boolean) {
    this.count('pause');
    const [r, , fifth] = this.chord(), t = this.synth.now;
    const [a, b] = on ? [fifth, r] : [r, fifth];
    this.tone('triangle', mf(a + 36), mf(a + 36), 0.1, 0.07, t);
    this.tone('triangle', mf(b + 36), mf(b + 36), 0.14, 0.07, t + 0.07);
  }

  /** Moving between a panel's buttons. */
  tick() {
    this.count('tick');
    this.tone('square', 1200, 1200, 0.03, 0.03, undefined, [3000, 1500]);
  }

  /** A button chosen. */
  select() {
    this.count('select');
    this.tone('square', 660, 1320, 0.08, 0.05, undefined, [4000, 2000]);
  }

  /** An extra ship: the root climbing two octaves. */
  extraShip() {
    this.count('extraShip');
    const r = this.chord()[0], t = this.next16(), step = this.beat.spb / 8;
    [24, 31, 36, 43, 48].forEach((o, k) => this.tone('square', mf(r + o), mf(r + o), 0.1, 0.05, t + k * step, [5000, 3000]));
  }

  /** Something taken (the Echo back, a pickup): the chord rising. */
  pickup() {
    this.count('pickup');
    const t = this.next16(), step = this.beat.spb / 8;
    this.chord().forEach((m, k) => this.tone('square', mf(m + 36), mf(m + 36), 0.12, 0.07, t + k * step, [4000, 4000]));
  }
}
