import type Phaser from 'phaser';
import { SPRITES, type SpriteKey } from './config';

/** Each sprite's opaque pixels, [x, y, colour], for shattering it. */
export const PIXELS = {} as Record<SpriteKey, [number, number, number][]>;

/** The key of a sprite's copy with a one-pixel light rim, 18x18, so dark sprites read on the dark stage. */
export const rim = (key: SpriteKey) => `${key}:rim`;

/**
 * Bakes, once the sprites have loaded: each sprite's pixel list, and a rimmed copy (its white silhouette at 40% one
 * pixel out on four sides, under the sprite).
 */
export function bakeSprites(scene: Phaser.Scene) {
  for (const key of SPRITES) {
    if (scene.textures.exists(rim(key))) continue;
    const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
    const canvas = (w: number) => {
      const c = document.createElement('canvas');
      c.width = c.height = w;
      return [c, c.getContext('2d')!] as const;
    };
    const [base, bg] = canvas(16);
    bg.drawImage(src, 0, 0);
    const d = bg.getImageData(0, 0, 16, 16).data;
    PIXELS[key] = [];
    for (let i = 0; i < 256; i++) {
      if (d[i * 4 + 3] > 128) PIXELS[key].push([i % 16, Math.floor(i / 16), (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]]);
    }
    const [white, wg] = canvas(16);
    wg.drawImage(src, 0, 0);
    wg.globalCompositeOperation = 'source-in';
    wg.fillStyle = '#fff';
    wg.fillRect(0, 0, 16, 16);
    const [rimmed, rg] = canvas(18);
    rg.globalAlpha = 0.4;
    for (const [ox, oy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) rg.drawImage(white, ox, oy);
    rg.globalAlpha = 1;
    rg.drawImage(base, 1, 1);
    scene.textures.addCanvas(rim(key), rimmed);
  }
}
