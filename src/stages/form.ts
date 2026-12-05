/** A song section: its name and length in bars. */
export type SectionName = 'INTRO' | 'VERSE' | 'BUILD' | 'DROP' | 'BREAK' | 'BOSS';
export type Form = readonly (readonly [SectionName, number])[];

/** Every stage's song form before its boss: 72 bars. */
export const SONG_FORM: Form = [
  ['INTRO', 4], ['VERSE', 16], ['BUILD', 8], ['DROP', 16], ['BREAK', 8], ['BUILD', 4], ['DROP', 16],
];

export const formBars = (form: Form) => form.reduce((n, [, len]) => n + len, 0);

/** The section bar `bar` falls in, and which bar of it (from 0). Past the end of the form it's the boss. */
export function sectionAt(form: Form, bar: number): { name: SectionName; i: number; len: number } {
  let b = Math.max(0, bar);
  for (const [name, len] of form) {
    if (b < len) return { name, i: b, len };
    b -= len;
  }
  return { name: 'BOSS', i: b, len: Infinity };
}
