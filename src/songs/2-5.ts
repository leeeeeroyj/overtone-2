import { makeSong } from './make';

/** Stage II, Filter: 132 BPM in D minor, Dm Bb F C. Its build's filter closes as the cave does. */
export const SONG_2 = makeSong({
  bpm: 132,
  chords: [[50, false], [46, true], [41, true], [48, true]],
  arp: [0, 2, 1, 2, 0, 2, 1, 3],
  arpWave: 'sawtooth',
  build: 'close',
});

/** Stage III, Delay: 136 BPM in F minor, Fm Db Ab Eb. A sparse arpeggio, each note echoed three sixteenths on. */
export const SONG_3 = makeSong({
  bpm: 136,
  chords: [[41, false], [49, true], [44, true], [51, true]],
  arp: [0, -1, 2, -1, 1, -1, 3, -1],
  arpWave: 'triangle',
  build: 'open',
  echo: true,
});

/** Stage IV, Sequencer: 140 BPM in C minor, Cm Ab Eb Bb. A sixteen-step acid bass, sixteenth hats on the drop. */
export const SONG_4 = makeSong({
  bpm: 140,
  chords: [[48, false], [44, true], [51, true], [46, true]],
  arp: [0, 1, 2, 3, 2, 1, 0, 1],
  arpWave: 'square',
  build: 'open',
  bassSeq: [0, -1, 0, 12, -1, 0, 7, -1, 0, -1, 10, 0, -1, 7, 12, -1],
  hats16: true,
});

/** Stage V, Master: 140 BPM, E minor (Em C G D), lifting to E major (E B C#m A) for the drops and the boss. */
export const SONG_5 = makeSong({
  bpm: 140,
  chords: [[52, false], [48, true], [43, true], [50, true]],
  lift: [[52, true], [47, true], [49, false], [45, true]],
  arp: [0, 1, 2, 1, 2, 0, 1, 3],
  arpWave: 'sawtooth',
  build: 'open',
  echo: true,
  hats16: true,
});
