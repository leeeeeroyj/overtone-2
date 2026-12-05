// Milestone 6: HUD, music and feedback. Every sound in sfx.ts wired to something that plays it; the title theme,
// muted by M or the speaker and kept muted across a reload; the HUD's Voices, speaker and section hints; the music
// stopping on pause and game over, with the game-over and new-high-score stingers; flashes and shakes, and none of
// either (and a third of the particles, and no bobbing) under emulated reduced motion.
// Usage: node tools/m6-test.mjs <project-dir> <out-dir>
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm6-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5269, debugPort: 9379, width: 1664, height: 912 });
const { evaluate, until, shot, check, done, tap, send } = t;
const G = '__overtone2';
const S = `${G}.scene.getScene('stage')`;
const H = `${G}.scene.getScene('hud')`;
const T = `${G}.scene.getScene('title')`;
/** The game's own record of mute (Phaser's `sound.mute` lags until the audio thread renders). */
const MUTED = `(await import('/src/synth.ts')).isMuted()`;
const run = (body) => evaluate(`(() => { const s = ${S}; ${body} })()`);
const NO_INPUT = `{ move: { x: 0, y: 0 }, fire: false, charge: false, echo: false, confirm: false, back: false, mute: false, pause: false, nav: 0, device: 'kbm' }`;

// ---- Every sound is wired: each Sfx method that counts itself is called from somewhere else in src. ----
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
const src = files(join(project, 'src')).filter((f) => f.endsWith('.ts'));
const sfx = readFileSync(join(project, 'src/sfx.ts'), 'utf8');
const sounds = [...sfx.matchAll(/^ {2}(\w+)\([^)]*\) \{\n {4}(?:if \(.*\n {6})?this\.count\('(\w+)'\)/gm)].filter((m) => m[1] === m[2]).map((m) => m[1]);
const counted = [...new Set([...sfx.matchAll(/this\.count\('(\w+)'\)/g)].map((m) => m[1]))];
const others = src.filter((f) => !f.endsWith('sfx.ts')).map((f) => readFileSync(f, 'utf8')).join('\n');
const unwired = sounds.filter((n) => !new RegExp(`\\.${n}\\(`).test(others));
check(`every sound in sfx.ts is wired (${sounds.length} sounds)`, sounds.length > 0 && unwired.length === 0 && counted.every((n) => sounds.includes(n) || n === 'resonant'),
  JSON.stringify({ unwired, notMethods: counted.filter((n) => !sounds.includes(n)) }));

// ---- The title theme and mute. ----
await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
// A clean slate: the profile keeps storage between runs, and the title reads mute as it starts.
await evaluate(`localStorage.clear()`);
await send('Page.reload');
await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await sleep(400);
const before = await evaluate(`${T}.theme.notes`);
await tap('ArrowLeft'); // any key unlocks the audio
await sleep(2500);
const theme = await evaluate(`({ notes: ${T}.theme.notes, kicks: ${T}.theme.kicks.length, running: ${T}.sound.context.state })`);
check('the title plays its theme once a key unlocks the audio (no drums)', before === 0 && theme.notes > 10 && theme.kicks === 0, JSON.stringify({ before, ...theme }));
await tap('m');
await sleep(300);
const n0 = await evaluate(`${T}.theme.notes`);
await sleep(1000);
check('M on the title mutes it, and the theme stops scheduling', (await evaluate(`(async () => ${MUTED})()`)) && (await evaluate(`localStorage.getItem('overtone-2-muted') === '1'`)) && (await evaluate(`${T}.theme.notes`)) === n0);
await shot('1-title-muted');
await send('Page.reload');
await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await sleep(400);
check('  and it stays muted after a reload', await evaluate(`(async () => ${MUTED})()`));
// The speaker icon, by mouse (top left of the title, 12, 8 in design px).
const clickDesign = async (x, y, k = 1) => {
  const r = await evaluate(`(() => { const b = ${G}.canvas.getBoundingClientRect(); return { x: b.left, y: b.top, s: b.width / 416 }; })()`);
  await t.click(r.x + (x / k) * r.s, r.y + (y / k) * r.s);
};
await clickDesign(12, 8);
await sleep(200);
check('clicking the title\'s speaker turns the sound back on', !(await evaluate(`(async () => ${MUTED})()`)) && (await evaluate(`localStorage.getItem('overtone-2-muted')`)) === '0');

// ---- The HUD. ----
await tap('Enter');
await until(() => evaluate(`${G}.scene.isActive('stage') && ${G}.scene.isActive('hud')`));
await sleep(600);
check('the title theme stops when the stage starts', await evaluate(`${T}.theme.quiet`));
await run(`s.voices = 2; s.level = 3;`);
await sleep(200);
await shot('2-hud');
check('the HUD shows the Voices', (await run(`return s.hud().voices;`)) === 2);
await clickDesign(832 - 46, 16, 2);
await sleep(200);
const m1 = await evaluate(`(async () => ({ muted: ${MUTED}, hud: ${S}.hud().muted, stored: localStorage.getItem('overtone-2-muted') }))()`);
await clickDesign(832 - 46, 16, 2);
await sleep(200);
check("the HUD's speaker toggles the sound, and shows it", m1.muted && m1.hud && m1.stored === '1' && !(await evaluate(`(async () => ${MUTED})()`)), JSON.stringify(m1));

// A stage's hint under the banner: Stage I's boss.
await evaluate(`${G}.scene.pause('stage')`);
await run(`
  Object.defineProperty(s.synth, 'running', { get: () => false, configurable: true });
  s.controls.read = () => (${NO_INPUT}); s.craft.invuln = 1e9;
  for (let k = 0; k < 9000 && !s.boss; k++) { s.update(0, 1000 / 60); s.craft.invuln = 1e9; }`);
await sleep(400);
const hint = await evaluate(`({ text: ${H}.hint.text, alpha: ${H}.hint.alpha, banner: ${H}.banner.text })`);
await shot('3-hint');
check('a section can carry a hint under its banner (Stage I\'s boss)', hint.text === 'SHOOT THE CORE WHEN IT OPENS' && hint.alpha > 0.5 && hint.banner === 'THE TONE', JSON.stringify(hint));
const hints = await evaluate(`(async () => { const { STAGES } = await import('/src/stages/index.ts'); return STAGES.map((s) => Object.keys(s.hints ?? {}).length); })()`);
check('  every stage has at least one', hints.every((n) => n > 0), JSON.stringify(hints));
await evaluate(`${G}.scene.resume('stage')`);

// ---- The music on pause and game over, the stingers, flashes and shakes. ----
await evaluate(`${G}.scene.stop('stage'); ${G}.scene.stop('hud'); ${G}.scene.start('title')`);
await until(() => evaluate(`${G}.scene.isActive('title')`));
await sleep(300);
await tap('Enter');
await until(() => evaluate(`${G}.scene.isActive('stage') && ${S}.beat.time > 1`));
const notes = () => run(`return s.band.notes;`);
const playing = await (async () => { const a = await notes(); await sleep(600); return (await notes()) > a; })();
await tap('p');
await sleep(200);
const p0 = await notes();
await sleep(800);
const pausedQuiet = (await notes()) === p0;
await tap('p');
await sleep(300);
check('the music plays, holds while paused', playing && pausedQuiet);

// Juice: a Chirp's shatter, a ship's death (flash and shake).
const juice = () => run(`
  s.clearField(); s.effects.clear(); s.spawn({ kind: 'chirp', y: 120 });
  const f = s.foes[s.foes.length - 1]; s.damage(f, 99);
  const particles = s.effects.particles.length;
  s.voices = 0; s.level = 1; s.echo.mode = 'loose'; s.craft.invuln = 0; s.ships = 3; s.hit();
  const cam = s.cameras.main;
  return { particles, shake: cam.shakeEffect.isRunning, flash: cam.flashEffect.isRunning, ships: s.ships };`);
const full = await juice();
check('a ship lost flashes the screen and shakes it; a kill shatters the sprite', full.flash && full.shake && full.particles > 20 && full.ships === 2, JSON.stringify(full));

await run(`s.score = 4321;`);
await run(`s.clearField(); s.voices = 0; s.level = 1; s.ships = 0; s.echo.mode = 'loose'; s.craft.invuln = 0; s.hit();`);
await sleep(300);
const g0 = await notes();
await sleep(800);
const over = await run(`return { quiet: s.band.quiet, gameOver: s.sfx.played.get('gameOver') ?? 0, newHigh: s.sfx.played.get('newHigh') ?? 0, newHi: s.newHi };`);
check('game over stops the music and plays its stinger, and the new-high-score one after it', over.quiet && (await notes()) === g0 && over.gameOver === 1 && over.newHigh === 1 && over.newHi,
  JSON.stringify(over));
await sleep(1200);
await tap('Enter'); // CONTINUE: a run that can't set the high score
await until(() => evaluate(`${S}.beat.time > 0.5 && !${S}.over`), 8000);
await run(`s.clearField(); s.score = 99999; s.voices = 0; s.level = 1; s.ships = 0; s.echo.mode = 'loose'; s.craft.invuln = 0; s.hit();`);
await sleep(300);
const over2 = await run(`return { gameOver: s.sfx.played.get('gameOver') ?? 0, newHigh: s.sfx.played.get('newHigh') ?? 0 };`);
check('  without a new high score, only the game-over stinger', over2.gameOver === 1 && over2.newHigh === 0, JSON.stringify(over2));

// ---- Reduced motion, emulated: no shake, no flash, a third of the particles, nothing bobbing. ----
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.reload');
await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await sleep(300);
const bob = await evaluate(`new Promise((ok) => { const c = ${T}.children.list.find((o) => o.texture?.key === 'player'), ys = new Set();
  const i = setInterval(() => ys.add(c.y), 50); setTimeout(() => { clearInterval(i); ok([...ys]); }, 1500); })`);
check('reduced motion: the title holds still', (await evaluate(`matchMedia('(prefers-reduced-motion: reduce)').matches`)) && bob.length === 1, JSON.stringify(bob));
await tap('Enter');
await until(() => evaluate(`${G}.scene.isActive('stage') && ${S}.beat.time > 0.5`));
const calm = await juice();
check('  a ship lost neither flashes nor shakes the screen; a kill throws a third of the pixels',
  !calm.flash && !calm.shake && calm.particles === Math.ceil(full.particles / 3) && calm.ships === 2, JSON.stringify({ calm, full: full.particles }));
done();
