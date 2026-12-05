// A run: what carries from one stage to the next, or into a CONTINUE. Only a run started from Stage I and never
// continued can set the high score. The stages you've reached are kept, so the title can offer them.
import { ATTRACT } from './attract';
import { PLAY, type Wave } from './config';

export interface Run {
  /** Index into STAGES. */
  stage: number;
  score: number;
  ships: number;
  /** Started from Stage I and never continued: it may set the high score. */
  eligible: boolean;
  /** The weapon carried into the stage: the Echo's waveform and level, and the Voices. */
  wave: Wave;
  level: number;
  voices: number;
}

export const newRun = (stage = 0): Run => ({ stage, score: 0, ships: PLAY.ships, eligible: stage === 0, wave: 'saw', level: 1, voices: 0 });

const KEY = 'overtone-2-reached';

/** The furthest stage reached (an index into STAGES), 0 if none or storage is blocked. */
export function loadReached(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** Remembers that `stage` has been reached, if it's further than before. */
export function saveReached(stage: number) {
  if (ATTRACT || stage <= loadReached()) return;
  try {
    localStorage.setItem(KEY, String(stage));
  } catch {
    // Blocked: the title just won't offer it next time.
  }
}
