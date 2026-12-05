// Milestone 1: the title scene in the real fonts, with every sprite slot loaded.
// Usage: node tools/m1-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm1-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5261, debugPort: 9371, width: 1664, height: 912 });
const { evaluate, until, shot, check, done } = t;
const title = `__overtone2.scene.getScene('title')`;

await until(() => evaluate(`!!(window.__overtone2 && __overtone2.scene.isActive('title'))`));
await sleep(1200);
await shot('1-title');
check('title scene runs', true);
// document.fonts.check() is true for a family that was never added, so look for each face itself.
const faces = await evaluate(`[...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + (f.weight === 'normal' ? '400' : f.weight))`);
check('Michroma and Chakra Petch 400/600 loaded', ['Michroma 400', 'Chakra Petch 400', 'Chakra Petch 600'].every((f) => faces.includes(f)), JSON.stringify(faces));

const canvas = await evaluate(`[__overtone2.canvas.width, __overtone2.canvas.height]`);
check('canvas renders at 4x the 416x228 design size', canvas[0] === 1664 && canvas[1] === 912, JSON.stringify(canvas));

const sprites = await evaluate(`(async () => {
  const { SPRITES } = await import('/src/config.ts');
  const tx = __overtone2.textures;
  return SPRITES.map((k) => { const ok = tx.exists(k); const s = ok ? tx.get(k).getSourceImage() : null; return [k, ok && s.width === 16 && s.height === 16]; });
})()`);
const bad = sprites.filter(([, ok]) => !ok).map(([k]) => k);
check('all 12 sprite slots load as 16x16 textures', sprites.length === 12 && bad.length === 0, bad.join(', '));

const craft = await evaluate(`(() => { const c = ${title}.craft; return { key: c.texture.key, angle: c.angle, scale: c.scaleX, visible: c.visible, x: c.x }; })()`);
check('the craft is on screen, turned a quarter at 2x', craft.key === 'player' && Math.abs(Math.abs(craft.angle) - 90) < 0.01 && craft.scale === 2 && craft.visible && craft.x === 208, JSON.stringify(craft));

// The nose is the craft's narrow end: once turned, the right edge carries fewer pixels than the wing end on the left.
const ends = await evaluate(`(() => {
  const c = ${title}.craft, src = c.texture.getSourceImage(), cv = document.createElement('canvas');
  cv.width = cv.height = 16; const g = cv.getContext('2d');
  g.translate(8, 8); g.rotate(c.rotation); g.drawImage(src, -8, -8);
  const d = g.getImageData(0, 0, 16, 16).data; let left = 0, right = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) { if (d[(y * 16 + x) * 4 + 3] > 128) left++; if (d[(y * 16 + 15 - x) * 4 + 3] > 128) right++; }
  return { left, right };
})()`);
check('the craft faces right: its narrow nose end is on the right', ends.right < ends.left, JSON.stringify(ends));

const texts = await evaluate(`${title}.children.list.filter((o) => o.type === 'Text').map((o) => ({ s: o.text, f: o.style.fontFamily, r: o.style.resolution }))`);
const name = texts.find((x) => x.s === 'OVERTONE'), two = texts.find((x) => x.s === '2');
check('the name is set in Michroma, the tagline in Chakra Petch, all at 4x', name?.f.startsWith('Michroma') && two?.f.startsWith('Michroma')
  && texts.some((x) => x.f.includes('Chakra Petch')) && texts.every((x) => x.r === 4), JSON.stringify(texts));

const y0 = await evaluate(`${title}.craft.y`);
await sleep(400);
check('the craft moves with the beat', Math.abs((await evaluate(`${title}.craft.y`)) - y0) > 0.05);
done();
