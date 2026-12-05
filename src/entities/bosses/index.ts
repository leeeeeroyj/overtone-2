import type Phaser from 'phaser';
import type { Boss } from './base';
import { Mixer } from './mixer';
import { Playhead } from './playhead';
import { Repeater } from './repeater';
import { Resonance } from './resonance';
import { Tone } from './tone';

export type { Boss } from './base';

type BossClass = new (scene: Phaser.Scene, start: number, y0: number) => Boss;

/** Each stage's boss by the name the stage gives it. */
const BOSSES: Record<string, BossClass> = {
  'THE TONE': Tone,
  RESONANCE: Resonance,
  'THE REPEATER': Repeater,
  'THE PLAYHEAD': Playhead,
  'THE MIXER': Mixer,
};

export function makeBoss(name: string, scene: Phaser.Scene, start: number, y0: number): Boss {
  return new BOSSES[name](scene, start, y0);
}
