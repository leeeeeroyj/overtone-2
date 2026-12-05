// Milestone 2: the beat clock under a hitch, flight and the waveform edges, the fire table and the Thumper, Chirps,
// CHORD, the hit ladder, every sound, the spring grid, pixel shatter and draw order.
// Usage: node tools/m2-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm2-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5263, debugPort: 9373, width: 1664, height: 912 });
const { evaluate, until, shot, down, up, tap, check, done } = t;
const S = `__overtone2.scene.getScene('stage')`;
const run = (body) => evaluate(`(() => { const s = ${S}; ${body} })()`);

await until(() => evaluate(`!!(window.__overtone2 && __overtone2.scene.isActive('title'))`));
await sleep(500);
const lineup = await evaluate(`__overtone2.scene.getScene('title').band.map((b) => [b.texture.key, b.angle, b.flipY])`);
const pose = Object.fromEntries(lineup.map(([k, a, f]) => [k, { a, f }]));
check('title: the Chirp and Ticker turn to face left, the Thumper is flipped',
  pose.chirp.a === -90 && pose.ticker.a === -90 && pose.thumper.f && !pose.chirp.f && pose.thumper.a === 0, JSON.stringify(lineup));
await tap('Enter');
await until(() => evaluate(`__overtone2.scene.isActive('stage') && __overtone2.scene.isActive('hud')`));
await sleep(800);

// ---- 2.1 The clock: locked to the audio clock, and locked again after a 300 ms stall. ----
const drift = `Math.abs(s.beat.time - (s.synth.now - s.beat.audioAt(0)))`;
await until(() => run(`return s.beat.locked && s.band.kicks.length > 2;`), 10000);
const before = await run(`return { anchors: s.beat.anchors, drift: ${drift}, kicks: s.band.kicks.length };`);
check('the beat clock follows the audio clock and the band plays', before.drift < 0.03, JSON.stringify(before));
await evaluate(`(() => { const t0 = performance.now(); while (performance.now() - t0 < 300) {} })()`);
await sleep(1500);
const after = await run(`
  const late = s.band.kicks.filter((k) => k.at > s.synth.now - 1.4);
  return { anchors: s.beat.anchors, locked: s.beat.locked, drift: ${drift}, kicksSince: late.length,
    offGrid: Math.max(0, ...late.map((k) => Math.abs(k.at - s.beat.audioAt(k.step / 4)))) };`);
check('after a 300 ms stall it re-anchors once and is locked again', after.anchors === before.anchors + 1 && after.locked && after.drift < 0.03, JSON.stringify(after));
check('  and the kicks after it fall on the clock\'s beats', after.kicksSince >= 2 && after.offGrid < 0.002, JSON.stringify(after));

// ---- 2.2 Flight, fire on the sixteenths, the Echo on the nose, the waveform edges. ----
await run(`s.clearField(); Object.assign(s.craft, { x: 120, y: (s.terrain.ceilY(120) + s.terrain.floorY(120)) / 2, invuln: 1e9 });`);
const x0 = await run(`return s.craft.x;`);
await down('ArrowRight');
await sleep(400);
await up('ArrowRight');
check('arrows fly the craft', (await run(`return s.craft.x;`)) > x0 + 20);
await run(`
  window.__steps = [];
  const orig = s.onStep.bind(s);
  s.onStep = (k) => { const n = s.pshots.length; orig(k); window.__steps.push({ k, notes: s.pshots.slice(n).filter((x) => x.kind === 'note').length, saws: s.pshots.slice(n).filter((x) => x.kind === 'saw').length }); };`);
await down('z');
await sleep(1200);
await up('z');
const fired = await evaluate(`window.__steps.slice(2, -2)`);
check('FIRE: one note on every sixteenth', fired.length >= 6 && fired.every((x) => x.notes === 1), JSON.stringify(fired.map((x) => x.notes)));
check('  and the Echo\'s SAW fan of 3 on every eighth', fired.every((x) => x.saws === (x.k % 2 === 0 ? 3 : 0)), JSON.stringify(fired.map((x) => `${x.k % 16}:${x.saws}`)));
await run(`s.onStep = Object.getPrototypeOf(s).onStep.bind(s);`);
const echo = await run(`return { mode: s.echo.mode, dx: s.echo.x - s.craft.x, dy: s.echo.y - s.craft.y };`);
check('the Echo is attached to the nose', echo.mode === 'front' && echo.dx === 11 && echo.dy === 0, JSON.stringify(echo));
await shot('1-fire');

await run(`s.hits = []; s.craft.invuln = 0; s.level = 1; s.voices = 0; s.echo.mode = 'front';`);
await down('ArrowDown');
await until(() => run(`return s.hits.length > 0;`), 5000);
await up('ArrowDown');
const edge = await run(`const c = s.craft; return { hits: s.hits, gap: s.terrain.floorY(c.x) - c.y };`);
check('touching the floor bounces the craft back and costs a hit', edge.hits[0] === 'echo' && edge.gap >= 6, JSON.stringify(edge));

// ---- 2.3 The fire table and the Thumper. ----
const table = await evaluate(`(async () => {
  const { firesAt, warnsAt } = await import('/src/parts.ts');
  const steps = (f) => [...Array(32).keys()].filter((k) => f('kick', k % 16, Math.floor(k / 16)));
  return { fires: steps(firesAt), warns: steps(warnsAt), bass: [0, 1, 2, 3].filter((b) => firesAt('bass', 0, b)) };
})()`);
check('parts.ts: the kick fires on steps 0 and 8 only', JSON.stringify(table.fires) === '[0,8,16,24]', JSON.stringify(table.fires));
check('  is white on 6-7 and 14-15', JSON.stringify(table.warns) === '[6,7,14,15,22,23,30,31]', JSON.stringify(table.warns));
check('  and the bass fires every other bar', JSON.stringify(table.bass) === '[0,2]', JSON.stringify(table.bass));

// The stage and its music read the form through one function. Since M4 a stage plays it once into the boss
// section; the dev arena still loops it.
const loop = await evaluate(`(async () => {
  const m = await import('/src/music.ts'), { SONG_1 } = await import('/src/songs/1.ts');
  const ks = [0, 72 * 16, 72 * 16 + 5, 143 * 16];
  return typeof m.formStep === 'function' ? { stage: ks.map((k) => m.formStep(SONG_1, k)), arena: ks.map((k) => m.formStep(SONG_1, k, true)) } : 'no formStep';
})()`);
check('one form for the stage and its music: bar 72 is the boss in a stage, bar 0 again in the arena',
  JSON.stringify(loop) === '{"stage":[0,1152,1157,2288],"arena":[0,0,5,1136]}', JSON.stringify(loop));

// The clock driven by hand: the stage paused, its sixteenths called one at a time.
await evaluate(`__overtone2.scene.pause('stage')`);
const thump = await run(`
  s.clearField();
  Object.assign(s.craft, { x: 80, invuln: 1e9 });
  const f = s.placeFoe('thumper', 300, 'floor');
  f.age = 10;
  const log = [];
  for (let k = 64; k < 96; k++) {
    const n = s.eshots.length;
    s.onStep(k);
    s.draw();
    log.push({ i: k % 16, fired: s.eshots.length - n, warn: f.warn, white: f.img.tintMode === 1 });
  }
  return log;`);
await evaluate(`__overtone2.scene.resume('stage')`);
const firedOn = thump.filter((x) => x.fired).map((x) => x.i), warnOn = thump.filter((x) => x.warn).map((x) => x.i);
check('a Thumper fires one ring on steps 0 and 8 only', JSON.stringify(firedOn) === '[0,8,0,8]' && thump.every((x) => x.fired <= 1), JSON.stringify(firedOn));
check('  is white (fill tint) on 6-7 and 14-15 only', JSON.stringify(warnOn) === '[6,7,14,15,6,7,14,15]' && thump.every((x) => x.white === x.warn), JSON.stringify(warnOn));
const ring = await run(`const r = s.eshots[0]; return { kind: r.kind, aimed: Math.sign(r.vx) === -1 };`);
check('  and the ring is aimed at the craft', ring.kind === 'ring' && ring.aimed, JSON.stringify(ring));
await sleep(300);
await shot('2-thumper');

// ---- 2.4 Chirps, the CHORD, the hit ladder and the sounds. ----
await run(`s.clearField(); s.score = 0; s.craft.invuln = 1e9; s.spawn({ kind: 'chirp', y: 110 });`);
const chord = await run(`for (const f of [...s.foes]) s.damage(f, 99); return { score: s.score, chord: s.sfx.played.get('chordBonus') ?? 0 };`);
check('a whole flock of five pays 5 x 100 and a CHORD of 1000', chord.score === 1500 && chord.chord === 1, JSON.stringify(chord));
const broken = await run(`
  s.clearField(); s.score = 0; s.spawn({ kind: 'chirp', y: 110 });
  const [first, ...rest] = s.foes;
  first.x = -40;
  return new Promise((ok) => setTimeout(() => { for (const f of [...s.foes]) s.damage(f, 99); ok(s.score); }, 100));`);
check('  but not when one got away', broken === 400, String(broken));

const ladder = await run(`
  const out = [];
  const step = (setup) => { Object.assign(s, setup); s.craft.invuln = 0; s.echo.mode = setup.echoMode ?? s.echo.mode; s.hit(); out.push({ cost: s.hits.at(-1), ships: s.ships, invuln: s.craft.invuln }); };
  s.hits = []; s.ships = 3;
  step({ voices: 1, level: 2, echoMode: 'front' });
  step({});
  step({});
  step({});
  return out;`);
check('the hit ladder: a Voice, a level, the Echo knocked loose, then a ship',
  ladder.map((x) => x.cost).join() === 'voice,level,echo,ship' && ladder[2].ships === 3 && ladder[3].ships === 2, JSON.stringify(ladder));
check('  and a lost ship respawns in place with 2 s of blinking', ladder[3].invuln === 2, JSON.stringify(ladder[3]));
const loose = await run(`s.craft.invuln = 0; s.hits = []; s.hit(); return { cost: s.hits[0], mode: s.echo.mode, dx: s.echo.x - s.craft.x };`);
check('a knocked-loose Echo is flung ahead, out of reach', loose.cost === 'echo' && loose.mode === 'loose' && loose.dx >= 30, JSON.stringify(loose));
await run(`s.craft.invuln = 1e9; s.echo.blink = 1; s.craft.x = s.echo.x - 4; s.craft.y = s.echo.y;`);
await sleep(200);
check('  and touching it takes it back', (await run(`return s.echo.mode;`)) !== 'loose');

// M2's seven sounds by name (m3-test checks every sound Sfx has).
const sounds = await run(`
  const names = ['note', 'kill', 'hit', 'death', 'thumper', 'chordBonus', 'pickup'];
  return { names, missing: names.filter((n) => typeof s.sfx[n] !== 'function' || !s.sfx.played.get(n)) };`);
check(`every M2 sound is played (${sounds.names.length}: ${sounds.names.join(', ')})`, sounds.missing.length === 0, sounds.missing.join(', '));

// ---- 2.5 The look: grid, shatter, draw order. ----
await run(`s.clearField(); s.craft.invuln = 1e9;`);
await sleep(300);
const look = await run(`
  const calm = s.grid.maxDisplacement();
  const f = s.placeFoe('thumper', 250, 'floor');
  const px = s.effects.particles.length;
  s.damage(f, 99);
  return new Promise((ok) => setTimeout(() => ok({ calm, moved: s.grid.maxDisplacement(), shards: s.effects.particles.length - px }), 120));`);
check('a kill pushes the grid\'s nodes about', look.calm < 0.5 && look.moved > 2, JSON.stringify(look));
check('  and shatters into its sprite\'s pixels', look.shards > 40, JSON.stringify(look));
const depth = await run(`
  const top = s.gfx.eshots.depth;
  const others = s.children.list.filter((o) => o !== s.gfx.eshots && o !== s.gfx.eshotGlow).map((o) => o.depth);
  return { top, glow: s.gfx.eshotGlow.depth, maxOther: Math.max(...others) };`);
check('enemy shots draw above every effect, popup and sprite', depth.top > depth.glow && depth.glow > depth.maxOther, JSON.stringify(depth));
const facing = await run(`
  s.clearField();
  const floor = s.placeFoe('thumper', 250, 'floor'), ceil = s.placeFoe('thumper', 300, 'ceil');
  s.spawn({ kind: 'chirp', y: 110 });
  const chirp = s.foes.find((f) => f.kind === 'chirp');
  return { floor: floor.img.flipY, ceil: ceil.img.flipY, chirp: chirp.img.angle, chirpFlip: chirp.img.flipY };`);
check('in play, Chirps face left and Thumpers stand the right way up on floor and ceiling',
  facing.chirp === -90 && !facing.chirpFlip && facing.floor === true && facing.ceil === false, JSON.stringify(facing));
// Shards start where the sprite's pixels were drawn: turned -90 degrees, (x, y) from the centre goes to (y, -x).
const shards = await run(`
  const e = s.effects, n = e.particles.length;
  e.shatter('chirp', 200, 100);
  const flat = e.particles.slice(n).map((q) => [q.x - 200, q.y - 100]);
  e.shatter('chirp', 200, 100, { angle: -90 });
  const turned = e.particles.slice(n + flat.length).map((q) => [q.x - 200, q.y - 100]);
  return { count: flat.length, err: Math.max(...flat.map(([x, y], k) => Math.hypot(turned[k][0] - y, turned[k][1] + x))) };`);
check('  and a turned sprite shatters from where its pixels were drawn', shards.count > 40 && shards.err < 1e-9, JSON.stringify(shards));

// ---- Frame time, for the ledger: the scripted stage with fire held, 6 s. ----
await run(`s.clearField(); s.scripted = true; s.craft.invuln = 1e9;`);
await down('z');
const ft = await evaluate(`new Promise((ok) => { const d = []; let last = performance.now();
  const f = (now) => { d.push(now - last); last = now; if (d.length < 360) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); })`);
await up('z');
ft.sort((a, b) => a - b);
const mean = ft.reduce((a, b) => a + b, 0) / ft.length;
console.log(`FRAME  mean ${mean.toFixed(1)} ms, p95 ${ft[Math.floor(ft.length * 0.95)].toFixed(1)} ms (headless swiftshader)`);
await shot('3-stage');

// ---- The spectrum: bars on the floor that follow the sound actually playing. ----
const bars = await run(`const l = s.spectrum.levels; return { max: Math.max(...l), up: l.filter((v) => v > 0.05).length, n: l.length };`);
check('the spectrum stands up with the music', bars.max > 0.2 && bars.up >= 5, JSON.stringify(bars));
const toggle = () => evaluate(`import('/src/synth.ts').then((m) => m.toggleMute(${S}))`); // the game's own mute (M)
await toggle();
await sleep(1500);
const hushed = await run(`return Math.max(...s.spectrum.levels);`);
await toggle();
check('  and falls flat when the sound is muted', hushed < 0.02, String(hushed));
await sleep(1000);
// Every segment and cap sits inside the floor or the ceiling, never in the playing field; and both have some.
const inside = await run(`
  const t = s.terrain, ceil = t.rows(true), floor = t.rows(false);
  const rs = s.spectrum.rects(t), out = [];
  let up = 0, down = 0;
  for (const [x, y, w, h] of rs) {
    for (let c = x; c < x + w; c++) if (!(y + h <= ceil[c] || y > floor[c])) out.push([x, y, w, h]);
    if (y + h <= ceil[x]) up++; else down++;
  }
  return { n: rs.length, up, down, out: out.slice(0, 3) };`);
check('  inside the floor and the ceiling only, both of them', inside.n > 20 && inside.up > 10 && inside.down > 10 && inside.out.length === 0, JSON.stringify(inside));
const pixels = await run(`const t = s.terrain; return [true, false].every((top) => t.rows(top).every((y, x) => Number.isInteger(y) && Math.abs(y - (top ? t.ceilY(x + 0.5) : t.floorY(x + 0.5))) <= 0.5));`);
check('the terrain\'s edge is drawn in whole pixels, on the line the craft collides with', pixels);

// ---- Game over returns to the title (since M4 its panel offers CONTINUE first, so Esc takes the TITLE path). ----
await run(`s.ships = 0; s.echo.mode = 'loose'; s.level = 1; s.voices = 0; s.craft.invuln = 0; s.hit();`);
check('losing the last ship ends the game', await run(`return s.over && s.band.quiet;`));
await shot('4-game-over');
await sleep(1400);
await tap('Escape');
await until(() => evaluate(`__overtone2.scene.isActive('title')`), 5000);
check('ESC at game over returns to the title', true);
done();
