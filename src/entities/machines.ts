import type Phaser from 'phaser';
import { SCROLL, WIDTH, type Look } from '../config';
import type { Terrain } from '../terrain';
import type { Foe } from './foes';

/** A machine's deck along the floor, x0 to x1. Its turrets are floor Thumpers with a `seq` slot. */
export interface Machine {
  x0: number;
  x1: number;
}

/** A machine from just off the right edge: the deck, and a turret every `gap` px, each on its own slot of the bar. */
export function makeMachine(turrets: number, gap: number) {
  const x0 = WIDTH + 12;
  return {
    deck: { x0: x0 - 14, x1: x0 + (turrets - 1) * gap + 14 },
    turrets: Array.from({ length: turrets }, (_, k) => ({ x: x0 + k * gap, seq: (k * 5) % 16 })),
  };
}

/** The decks scroll with the world (`dir` 1 forwards, -1 back); the ones gone past either edge are dropped. */
export function moveMachines(machines: Machine[], dt: number, dir: number) {
  for (const m of machines) {
    m.x0 -= SCROLL * dir * dt;
    m.x1 -= SCROLL * dir * dt;
  }
  return machines.filter((m) => m.x1 > -40 && m.x0 < WIDTH + 400);
}

/** The step light's slots on sixteenth i: one, or two when it runs double (`rate` 2). */
export function playheadSlots(rate: number, i: number) {
  return rate === 1 ? [i] : [(2 * i) % 16, (2 * i + 1) % 16];
}

/**
 * Machines: a rail along the floor on struts, joining the turrets, with a slot under each. The slot the step light is
 * on (`lit`) is filled white; the rest are outlined (fill, not colour).
 */
export function drawMachines(g: Phaser.GameObjects.Graphics, machines: Machine[], foes: Foe[], t: Terrain, look: Look, lit: number[]) {
  for (const m of machines) {
    const x0 = Math.max(0, Math.floor(m.x0)), x1 = Math.min(WIDTH, m.x1);
    for (let x = x0; x < x1; x += 2) g.fillStyle(look.edge, 0.9).fillRect(x, Math.round(t.floorY(x)) - 3, 2, 1);
    for (let x = x0 + ((8 - (x0 % 8)) % 8); x < x1; x += 8) g.fillStyle(look.edge, 0.45).fillRect(x, Math.round(t.floorY(x)) - 2, 1, 9);
  }
  for (const f of foes) {
    if (f.seq === undefined) continue;
    const x = Math.round(f.x) - 3, y = Math.round(t.floorY(f.x)) + 3;
    if (lit.includes(f.seq)) g.fillStyle(0xffffff, 1).fillRect(x, y, 6, 4);
    else g.lineStyle(0.6, look.edge, 0.9).strokeRect(x + 0.5, y + 0.5, 5, 3);
  }
}
