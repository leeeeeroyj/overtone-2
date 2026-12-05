import type { Song } from '../music';
import { SONG_1 } from './1';

/** The arpeggio's chord tones, an eighth note apart: up through the chord and back. */
const ARP = [0, 1, 2, 3, 2, 1, 0, 1];

/**
 * The title theme: Stage I's chords and arpeggio, slow and spacious. A soft pad and a low root each bar, the
 * arpeggio in triangle eighths with an echo three sixteenths behind. No drums. Eight bars, looped.
 */
export const TITLE_SONG: Song = {
  bpm: 96,
  form: [['BREAK', 8]],
  chords: SONG_1.chords,
  play(m, step, t) {
    const bar = Math.floor(step / 16), i = step % 16, ct = m.chord(bar), SPB = m.step * 4;
    if (i === 0) {
      m.voice('sine', ct[0] - 12, SPB * 4, 0.1, t, { attack: 0.3 });
      for (const n of ct) m.voice('triangle', n + 12, SPB * 4, 0.018, t, { attack: 0.8, cutoff: [1400, 900] });
    }
    if (i % 2) return;
    const k = ARP[(i / 2) % ARP.length], note = (k === 3 ? ct[0] + 12 : ct[k]) + 24 + (bar % 4 === 3 && i >= 8 ? 12 : 0);
    m.voice('triangle', note, m.step * 3, 0.03, t, { cutoff: [2400, 700] });
    m.voice('triangle', note, m.step * 2, 0.01, t + m.step * 3, { cutoff: [1400, 500] });
  },
};
