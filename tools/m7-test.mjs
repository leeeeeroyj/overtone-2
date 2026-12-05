// Milestone 7: touch, on phone-sized landscape screens (844x390 and 932x430), by CDP touch events. The title's
// speaker (a touch there mutes, it doesn't start) and a touch to start; the controls on screen and thumb-sized; the
// floating stick flying the craft; firing by itself; CHARGE held and let go for a beam; ECHO tapped; II and RESUME;
// turning the phone upright (the notice shows and the run pauses); a stretch of Stage I played by touch; and a
// game over's CONTINUE by touch.
// Usage: node tools/m7-test.mjs <project-dir> <out-dir> [WxH]   (no size: both sizes, each in its own process)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm7-out', size] = process.argv.slice(2);
const SIZES = { '844x390': [5271, 9381], '932x430': [5272, 9382] };
if (!size) {
  let failed = 0;
  for (const s of Object.keys(SIZES)) {
    console.log(`\n== ${s}`);
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), project, `${out}/${s}`, s], { stdio: 'inherit' });
    failed += r.status === 0 ? 0 : 1;
  }
  console.log(failed ? `\n${failed} size(s) failed` : '\nboth sizes passed');
  process.exit(failed ? 1 : 0);
}

const [width, height] = size.split('x').map(Number);
const [port, debugPort] = SIZES[size];
const t = await session({ project, out, port, debugPort, width, height, touch: true, mobile: true });
const { evaluate, until, shot, check, done, press, move, lift, send } = t;
const G = '__overtone2';
const S = `${G}.scene.getScene('stage')`;
const run = (body) => evaluate(`(() => { const s = ${S}; ${body} })()`);
const tap = async (x, y, ms = 60) => { await press(9, x, y); await sleep(ms); await lift(9); };
const canvas = () => evaluate(`(() => { const b = ${G}.canvas.getBoundingClientRect(); return { x: b.left, y: b.top, k: b.width / 416 }; })()`);
/** A point in design px (or HUD px, half a design px, with hud = true) as CSS px. */
const at = async (x, y, hud = false) => { const c = await canvas(); const d = hud ? 2 : 1; return { x: c.x + (x / d) * c.k, y: c.y + (y / d) * c.k }; };
const layout = () => evaluate(`import('/src/touch.ts').then((m) => { const l = m.touchControls.layout(); return { stick: l.stick, charge: l.charge, echo: l.echo }; })`);
const MUTED = `import('/src/synth.ts').then((m) => m.isMuted())`;

await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await evaluate(`localStorage.clear()`);
await send('Page.reload');
await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await sleep(500);

// ---- The title. ----
const spk = await at(12, 8);
await tap(spk.x, spk.y);
await sleep(300);
check('a touch on the title\'s speaker mutes, and doesn\'t start the game', (await evaluate(MUTED)) && (await evaluate(`${G}.scene.isActive('title')`)));
await tap(spk.x, spk.y);
await sleep(300);
check('  a second touch turns the sound back on', !(await evaluate(MUTED)));
await shot('1-title');
const mid = await at(208, 120);
await tap(mid.x, mid.y);
await until(() => evaluate(`${G}.scene.isActive('stage') && ${S}.beat.time > 0.5`), 6000);
check('a touch anywhere else starts', await evaluate(`${G}.scene.isActive('stage')`));
// The HUD's labels in play (the top bar and the boss bar) are at least 11 CSS px, the usual floor for phone text.
const hudText = await evaluate(`(() => { const h = ${G}.scene.getScene('hud'), k = ${G}.canvas.getBoundingClientRect().width / 832;
  return Object.fromEntries(['score', 'hi', 'section', 'bossName', 'bossState'].map((n) => [n, +(parseFloat(h[n].style.fontSize) * k).toFixed(1)])); })()`);
check('the HUD\'s labels are at least 11 CSS px', Object.values(hudText).every((v) => v >= 11), JSON.stringify(hudText));
await sleep(400);

// ---- The controls. ----
const l = await layout();
const inside = (c) => c.x - c.r >= 0 && c.x + c.r <= width && c.y - c.r >= 0 && c.y + c.r <= height;
const shown = await evaluate(`[...document.querySelectorAll('div')].filter((d) => d.textContent === 'CHARGE' || d.textContent === 'ECHO').every((d) => d.style.display === 'flex')`);
check('the stick, CHARGE and ECHO show, on screen and thumb-sized (radius 24+ CSS px)',
  shown && [l.stick, l.charge, l.echo].every((c) => inside(c) && c.r >= 24), JSON.stringify(l));
await shot('2-controls');

// The floating stick: a thumb lands anywhere on the left and drags.
await run(`s.craft.invuln = 1e9;`);
const c0 = await run(`return { x: s.craft.x, y: s.craft.y };`);
const sx = width * 0.2, sy = height * 0.6;
await press(1, sx, sy);
await sleep(50);
await move(1, sx + 30, sy - 30);
await sleep(600);
const c1 = await run(`return { x: s.craft.x, y: s.craft.y };`);
await lift(1);
await sleep(300);
const c2 = await run(`return { x: s.craft.x, y: s.craft.y };`);
await sleep(300);
const c3 = await run(`return { x: s.craft.x, y: s.craft.y };`);
check('the stick flies the craft the way the thumb drags (up and right), and letting go stops it',
  c1.x > c0.x + 20 && c1.y < c0.y - 20 && c3.x === c2.x && c3.y === c2.y, JSON.stringify({ c0, c1, c2, c3 }));
check('the craft fires by itself', (await run(`return s.sfx.played.get('note') ?? 0;`)) > 0);

// CHARGE held for two beats and let go: a beam.
const spb = await run(`return s.beat.spb;`);
await press(2, l.charge.x, l.charge.y);
await sleep(spb * 2200);
const held = await run(`return s.charge.held;`);
await lift(2);
await sleep(150);
check('CHARGE held charges, and letting go fires the beam', held && (await run(`return s.sfx.played.get('beam') ?? 0;`)) === 1);
await tap(l.echo.x, l.echo.y);
await sleep(300);
check('ECHO tapped sends the Echo out', ['flying', 'hover'].includes(await run(`return s.echo.mode;`)));
await tap(l.echo.x, l.echo.y);
await sleep(100);

// II and RESUME.
const ii = await at(832 - 22, 16, true);
await tap(ii.x, ii.y);
await sleep(300);
check('II pauses', await run(`return s.paused;`));
check('  and hides the touch controls', !(await evaluate(`[...document.querySelectorAll('div')].some((d) => d.textContent === 'CHARGE' && d.style.display === 'flex')`)));
await shot('3-paused');
const rb = await evaluate(`(() => { const b = ${G}.scene.getScene('hud').pauseButtons[0]; return { x: b.x, y: b.y + b.h / 2 }; })()`);
const r = await at(rb.x, rb.y, true);
await tap(r.x, r.y);
await sleep(300);
check('RESUME resumes', !(await run(`return s.paused;`)));

// Upright: the notice covers the game and the run pauses; sideways again, it waits for RESUME.
await send('Emulation.setDeviceMetricsOverride', { width: height, height: width, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await sleep(500);
const upright = await evaluate(`({ notice: getComputedStyle(document.getElementById('rotate')).display, paused: ${S}.paused })`);
await shot('4-upright');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
await sleep(500);
const sideways = await evaluate(`({ notice: getComputedStyle(document.getElementById('rotate')).display, paused: ${S}.paused })`);
check('turning the phone upright shows the notice and pauses; sideways again, it stays paused', upright.notice === 'flex' && upright.paused && sideways.notice === 'none' && sideways.paused,
  JSON.stringify({ upright, sideways }));
await tap(r.x, r.y);
await sleep(300);

// ---- A stretch of Stage I played by touch: the thumb weaves; the craft fires by itself. ----
await run(`s.craft.invuln = 0;`);
const score0 = await run(`return s.score;`);
await press(1, sx, sy);
for (let k = 0; k < 40; k++) {
  await move(1, sx + 20 * Math.sin(k / 3), sy + 35 * Math.sin(k / 5));
  await sleep(250);
}
await lift(1);
const played = await run(`return { score: s.score, bar: Math.floor(s.beat.time / s.beat.spb / 4), over: s.over, ships: s.ships };`);
check('ten seconds of Stage I played by touch: the craft scores and the song moves on', played.score > score0 && played.bar >= 5, JSON.stringify(played));
await shot('5-played');

// A game over's CONTINUE, by touch.
await run(`s.clearField(); s.voices = 0; s.level = 1; s.ships = 0; s.echo.mode = 'loose'; s.craft.invuln = 0; s.hit();`);
await until(() => run(`return s.hud().ready;`), 5000);
await sleep(200);
const cb = await evaluate(`(() => { const b = ${G}.scene.getScene('hud').overButtons[0]; return { x: b.x, y: b.y + b.h / 2 }; })()`);
const cp = await at(cb.x, cb.y, true);
await shot('6-over');
await tap(cp.x, cp.y);
await until(() => run(`return !s.over && s.beat.time > 0.3;`), 6000).catch(() => {});
check('CONTINUE by touch restarts the stage', await run(`return !s.over && s.score === 0 && !s.run.eligible;`));
done();
