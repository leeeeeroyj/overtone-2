/**
 * The fire rule: every enemy that fires is a part in the band, firing on fixed sixteenths of the bar (0-15).
 * Pure, so it tests from the dev server.
 */
export type Part = 'kick' | 'hat' | 'snare' | 'bass' | 'arp';

export const FIRE_STEPS: Record<Part, readonly number[]> = { kick: [0, 8], hat: [2, 10], snare: [4, 12], bass: [0], arp: [12, 13, 14] };

/** The bass fires every other bar. */
export const firesAt = (part: Part, step: number, bar: number) =>
  FIRE_STEPS[part].includes(step) && (part !== 'bass' || bar % 2 === 0);

/** White for the half-beat (two sixteenths) before a step the part fires on. */
export function warnsAt(part: Part, step: number, bar: number) {
  for (const d of [1, 2]) {
    const j = step + d;
    if (firesAt(part, j % 16, bar + (j >= 16 ? 1 : 0))) return true;
  }
  return false;
}
