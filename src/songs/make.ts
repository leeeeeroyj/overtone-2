import type { Song } from '../music';
import { phraseBar, REST_BAR, sectionAt, SONG_FORM } from '../stages/form';

type Chords = readonly (readonly [number, boolean])[];

/** What makes a stage's song its own, on the song form every stage shares. */
export interface SongSpec {
  bpm: number;
  /** A chord a bar, looped: root (MIDI) and whether it's major. */
  chords: Chords;
  /** Chords for the drops and the boss, if the key changes there. */
  lift?: Chords;
  /** The arpeggio, a step at a time: a chord tone (0-2; 3 is the root an octave up) or -1 for a rest. */
  arp: readonly number[];
  arpWave: OscillatorType;
  /** The build's filter opens (most stages) or closes (the Filter stage, as its cave closes). */
  build: 'open' | 'close';
  /** Echo taps: each arpeggio note again three sixteenths later, softer (the Delay stage). */
  echo?: boolean;
  /** A sixteen-step bass line of semitones above the root (-1 rests), instead of the offbeat bass. */
  bassSeq?: readonly number[];
  /** Sixteenth hats in the drops. */
  hats16?: boolean;
}

/**
 * A stage's song: kick and hats in the intro; bass and a sixteenth arpeggio in the verse; the build moves the filter,
 * tightens a snare roll under a noise riser and drops the kick in its last bar; the drop rolls the bass under a
 * detuned saw pad; the break is pad and arpeggio over a thinned kick; the boss plays the drop, stripped to the kick in
 * each rest bar of its phrase.
 */
export function makeSong(spec: SongSpec): Song {
  const form = SONG_FORM;
  const lifted = (bar: number) => ['DROP', 'BOSS'].includes(sectionAt(form, bar).name);
  return {
    bpm: spec.bpm,
    form,
    chords: spec.chords,
    chordsFor: spec.lift ? (bar) => (lifted(bar) ? spec.lift! : spec.chords) : undefined,
    play(m, step, t) {
      const bar = Math.floor(step / 16), i = step % 16, sec = sectionAt(form, bar);
      const n = sec.name, boss = n === 'BOSS', drop = n === 'DROP' || boss, build = n === 'BUILD', brk = n === 'BREAK', intro = n === 'INTRO';
      if (boss && phraseBar(sec.i) === REST_BAR) {
        if (i % 4 === 0) m.kick(t);
        return;
      }
      const ct = m.chord(bar), STEP = m.step, SPB = STEP * 4;
      const p = (sec.i * 16 + i) / (Number.isFinite(sec.len) ? sec.len * 16 : 64);
      const kickOut = (build && sec.i === sec.len - 1) || (brk && sec.i < 4);
      if (i % 4 === 0 && !kickOut) m.kick(t);
      if (i % 4 === 2) m.noise(drop ? 0.1 : 0.065, 0.05, 'highpass', 8000, t);
      if (drop && (spec.hats16 ? i % 2 === 0 && i % 4 !== 2 : i % 2 === 1)) m.noise(0.025, 0.02, 'highpass', 9500, t);
      if (drop && spec.hats16 && i % 2 === 1) m.noise(0.02, 0.015, 'highpass', 11000, t);
      if ((i === 4 || i === 12) && (drop || n === 'VERSE')) m.noise(0.12, 0.12, 'bandpass', 1500, t, 0.8);
      if (!intro) {
        if (spec.bassSeq) {
          const o = spec.bassSeq[i];
          if (o >= 0) m.voice('sawtooth', ct[0] - 12 + o, STEP * 0.85, 0.09, t, { cutoff: [drop ? 1600 : 800, 160], q: 9 });
        } else if (drop ? i % 4 !== 0 : i % 4 === 2) {
          m.voice('sawtooth', ct[0] - 12, STEP * 0.9, 0.1, t, { cutoff: [drop ? 900 : 500, 180], q: 4 });
        }
      }
      const k = spec.arp[i % spec.arp.length];
      if (!intro && k >= 0) {
        const note = (k === 3 ? ct[0] + 12 : ct[k]) + 24 + (drop && i >= 8 ? 12 : 0);
        const cut = build ? (spec.build === 'open' ? 400 + p * 4200 : 4600 - p * 4200) : drop ? 3600 : 1400;
        m.voice(spec.arpWave, note, STEP * 0.8, brk ? 0.02 : 0.03, t, { cutoff: [cut, cut * 0.4], q: 6 });
        if (spec.echo) m.voice(spec.arpWave, note, STEP * 0.6, brk ? 0.009 : 0.012, t + STEP * 3, { cutoff: [cut * 0.6, cut * 0.25], q: 3 });
      }
      if (build) {
        const r = Math.min(3, Math.floor(p * 4));
        if (i % [4, 4, 2, 1][r] === 0) m.noise(0.035 + r * 0.025, 0.08, 'bandpass', 1800 + r * 300, t);
        if (i === 0 && sec.i === 0) m.noise(0.05, SPB * 4 * sec.len, 'bandpass', 400, t, 2, 7000);
      }
      if ((drop || brk) && i === 0) {
        for (const note of ct) for (const detune of [-14, 0, 14]) {
          m.voice('sawtooth', note + 12, SPB * 4, drop ? 0.015 : 0.011, t, { attack: 0.08, cutoff: [drop ? 2600 : 1200, drop ? 1800 : 900], detune });
        }
      }
    },
  };
}
