import { phraseBar, REST_BAR, sectionAt, SONG_FORM } from '../stages/form';
import type { Song } from '../music';

/**
 * Stage I, Oscillator: 128 BPM in A minor, Am F C G. Kick and hats in the intro; offbeat bass and a 16th arpeggio
 * in the verse; the build opens the filter, tightens a snare roll under a noise riser and drops the kick in its
 * last bar; the drop rolls the bass under a detuned saw pad; the break is pad and arpeggio over a thinned kick. The
 * boss plays the drop, stripped to the kick in each rest bar of its phrase.
 */
export const SONG_1: Song = {
  bpm: 128,
  form: SONG_FORM,
  // Root (MIDI) and whether the chord is major.
  chords: [[45, false], [41, true], [48, true], [43, true]],
  play(m, step, t) {
    const bar = Math.floor(step / 16), i = step % 16, sec = sectionAt(this.form, bar);
    const ct = m.chord(bar);
    const n = sec.name, boss = n === 'BOSS', drop = n === 'DROP' || boss, build = n === 'BUILD', brk = n === 'BREAK', intro = n === 'INTRO';
    const STEP = m.step, SPB = STEP * 4;
    if (boss && phraseBar(sec.i) === REST_BAR) {
      if (i % 4 === 0) m.kick(t);
      return;
    }
    const kickOut = (build && sec.i === sec.len - 1) || (brk && sec.i < 4);
    if (i % 4 === 0 && !kickOut) m.kick(t);
    if (i % 4 === 2) m.noise(drop ? 0.1 : 0.065, 0.05, 'highpass', 8000, t);
    if (drop && i % 2 === 1) m.noise(0.025, 0.02, 'highpass', 9500, t);
    if ((i === 4 || i === 12) && (drop || n === 'VERSE')) m.noise(0.12, 0.12, 'bandpass', 1500, t, 0.8);
    if (!intro && (drop ? i % 4 !== 0 : i % 4 === 2)) {
      m.voice('sawtooth', ct[0] - 12, STEP * 0.9, 0.1, t, { cutoff: [drop ? 900 : 500, 180], q: 4 });
    }
    if (!intro) {
      const pat = [0, 1, 2, 1, 2, 0, 1, 2], note = ct[pat[i % 8]] + 24 + (drop && i >= 8 ? 12 : 0);
      const p = (sec.i * 16 + i) / (sec.len * 16);
      const cut = build ? 400 + p * 4200 : drop ? 3600 : 1400;
      m.voice('square', note, STEP * 0.8, brk ? 0.02 : 0.03, t, { cutoff: [cut, cut * 0.4], q: 6 });
    }
    if (build) {
      const p = (sec.i * 16 + i) / (sec.len * 16), k = Math.min(3, Math.floor(p * 4));
      if (i % [4, 4, 2, 1][k] === 0) m.noise(0.035 + k * 0.025, 0.08, 'bandpass', 1800 + k * 300, t);
      if (i === 0 && sec.i === 0) m.noise(0.05, SPB * 4 * sec.len, 'bandpass', 400, t, 2, 7000);
    }
    if ((drop || brk) && i === 0) {
      for (const note of ct) for (const detune of [-14, 0, 14]) {
        m.voice('sawtooth', note + 12, SPB * 4, drop ? 0.015 : 0.011, t, { attack: 0.08, cutoff: [drop ? 2600 : 1200, drop ? 1800 : 900], detune });
      }
    }
  },
};
