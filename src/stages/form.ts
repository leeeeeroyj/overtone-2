/** A song section: its name and length in bars. */
export type SectionName = 'INTRO' | 'VERSE' | 'BUILD' | 'DROP' | 'BREAK' | 'BOSS';
export type Form = readonly (readonly [SectionName, number])[];

/** Every stage's song form before its boss: 72 bars. */
export const SONG_FORM: Form = [
  ['INTRO', 4], ['VERSE', 16], ['BUILD', 8], ['DROP', 16], ['BREAK', 8], ['BUILD', 4], ['DROP', 16],
];

export const formBars = (form: Form) => form.reduce((n, [, len]) => n + len, 0);

/**
 * The boss duet: after an entrance bar, a four-bar phrase, over and over. Bars 0-2 of the phrase are the call; bar 3
 * is the rest, when the band drops to the kick and the core opens. `phraseBar(i)` is which bar of the phrase bar `i`
 * of the BOSS section is, or -1 for the entrance.
 */
const PHRASE = 4;
export const REST_BAR = 3;
export const phraseBar = (i: number) => (i < 1 ? -1 : (i - 1) % PHRASE);

export interface Section {
  name: SectionName;
  /** The bar of the section, from 0, and the section's length in bars. */
  i: number;
  len: number;
}

/** The section bar `bar` falls in, and which bar of it (from 0). Past the end of the form it's the boss. */
export function sectionAt(form: Form, bar: number): Section {
  let b = Math.max(0, bar);
  for (const [name, len] of form) {
    if (b < len) return { name, i: b, len };
    b -= len;
  }
  return { name: 'BOSS', i: b, len: Infinity };
}
