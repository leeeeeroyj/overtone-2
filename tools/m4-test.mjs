// Milestone 4: Stage I end to end. The song form's timing, the band arriving one part at a time, the drop passable,
// the chaos cap over a whole unpiloted run, and the Tone: its duet phrase on a hand-driven clock, damage only in the
// rest bar, the phrase changing at half health, its death and the stage clear.
// Usage: node tools/m4-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm4-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5266, debugPort: 9376, width: 1664, height: 912 });
const { evaluate, until, shot, check, done, tap } = t;
const G = '__overtone2';
const S = `${G}.scene.getScene('stage')`;
const run = (body) => evaluate(`(() => { const s = ${S}; ${body} })()`);
const NO_INPUT = `{ move: { x: 0, y: 0 }, fire: false, charge: false, echo: false, confirm: false, back: false, mute: false, pause: false, nav: 0, device: 'kbm' }`;
const FIRE = NO_INPUT.replace('fire: false', 'fire: true');

await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await evaluate(`localStorage.clear()`);
await sleep(500);
await tap('Enter');
await until(() => evaluate(`${G}.scene.isActive('stage') && ${G}.scene.isActive('hud')`));
await sleep(800);

// ---- 4.1 Stage I: the form, the script, the drop. ----
const form = await evaluate(`(async () => {
  const { STAGES } = await import('/src/stages/index.ts'), { formBars } = await import('/src/stages/form.ts');
  return STAGES.map((st) => ({ name: st.name, secs: (formBars(st.song.form) * 4 * 60) / st.song.bpm }));
})()`);
check('every stage runs 2:00-2:30 before its boss', form.every((f) => f.secs >= 120 && f.secs <= 150), JSON.stringify(form));

const script = await evaluate(`(async () => {
  const { STAGE_1 } = await import('/src/stages/1.ts');
  const first = {}, sweepers = [], last = Math.max(...Object.keys(STAGE_1.spawns).map(Number));
  for (const [bar, list] of Object.entries(STAGE_1.spawns)) for (const sp of list) {
    first[sp.kind] = Math.min(first[sp.kind] ?? 1e9, +bar);
    if (sp.kind === 'sweeper') sweepers.push(+bar);
  }
  return { first, sweepers: sweepers.sort((a, b) => a - b), last };
})()`);
const order = Object.entries(script.first).sort((a, b) => a[1] - b[1]).map(([k, b]) => `${k}@${b}`).join(' ');
check('the band arrives one part at a time: kick, hats, snare, arpeggio, then the bass on the drop',
  order === 'chirp@0 thumper@4 ticker@10 carrier@14 clapper@20 stepper@24 sweeper@28', order);
check('  one Sweeper at a time (12+ bars apart), and the bars before the boss are clear',
  script.sweepers.every((b, k) => k === 0 || b - script.sweepers[k - 1] >= 12) && script.last <= 68, JSON.stringify(script));

const drop = await run(`
  const { terrain } = s, saved = terrain.amp, speed = 115;
  terrain.amp = terrain.target = 12;
  let gap = 1e9, rate = 0;
  for (let k = 0; k < 600; k++) {
    const t0 = k / 60, mid = (x) => (terrain.ceilY(x) + terrain.floorY(x)) / 2;
    terrain.update(0, t0 * 40, t0); const a = mid(80);
    terrain.update(0, (t0 + 0.01) * 40, t0 + 0.01); const b = mid(80);
    for (let x = 0; x < 416; x += 4) gap = Math.min(gap, terrain.floorY(x) - terrain.ceilY(x));
    rate = Math.max(rate, Math.abs(b - a) / 0.01);
  }
  terrain.amp = saved;
  return { gap: Math.round(gap), rate: Math.round(rate), speed };`);
check("the drop's taller wave can be flown: the passage stays 100+ px tall and moves under half the craft's speed",
  drop.gap >= 100 && drop.rate < drop.speed / 2, JSON.stringify(drop));

const silent = await evaluate(`(async () => {
  const { SONG_1 } = await import('/src/songs/1.ts');
  const calls = (bar) => { const log = []; const m = { step: 0.1, chord: () => [57, 60, 64],
    voice: () => log.push('voice'), noise: () => log.push('noise'), kick: () => log.push('kick') };
    for (let i = 0; i < 16; i++) SONG_1.play(m, bar * 16 + i, 0); return log; };
  return { rest: calls(76), call: calls(77) };
})()`);
check("the boss's music drops to the kick in the rest bar", JSON.stringify(silent.rest) === '["kick","kick","kick","kick"]' && silent.call.length > 20,
  JSON.stringify({ rest: silent.rest, call: silent.call.length }));

// ---- A whole unpiloted run of Stage I at frame time: the chaos cap, and the boss on time. ----
await evaluate(`${G}.scene.pause('stage')`);
await run(`
  Object.defineProperty(s.synth, 'running', { get: () => false, configurable: true });
  s.controls.read = () => (${FIRE});
  s.craft.invuln = 1e9;
  window.__probe = { foes: 0, shots: 0, bossAt: -1, frames: 0 };`);
for (let chunk = 0; chunk < 16 && !(await run(`return s.boss !== undefined;`)); chunk++) {
  await run(`
    const p = window.__probe;
    for (let k = 0; k < 600 && !s.boss; k++) {
      s.update(0, 1000 / 60); s.craft.invuln = 1e9; p.frames++;
      p.foes = Math.max(p.foes, s.foes.filter((f) => f.x > -8 && f.x < 424).length);
      p.shots = Math.max(p.shots, s.eshots.length);
      if (s.boss) p.bossAt = s.beat.time;
    }`);
}
const probe = await run(`return { ...window.__probe, score: s.score };`);
check('the boss arrives at bar 72, 2:15 in', Math.abs(probe.bossAt - 135) < 0.05, JSON.stringify(probe));
check('the chaos cap: at most 10 enemies and 24 enemy shots on screen at once', probe.foes <= 10 && probe.shots <= 24, JSON.stringify(probe));

// ---- 4.2 The Tone, on a clock driven by hand. ----
const phrase = await run(`
  s.clearField(); s.scripted = true; s.controls.read = () => (${NO_INPUT}); s.controlState = ${NO_INPUT};
  Object.assign(s.craft, { x: 80, y: 120, invuln: 1e9 });
  const start = 72 * 16, log = [];
  for (let k = start; k < start + 16 * 13; k++) {
    if (k === start + 16 * 6 + 3) s.boss.hp = 50;
    const n = s.eshots.length, w = s.sweeps.length;
    s.onStep(k);
    // Frames don't run on a hand-driven clock: glide it in as they would have by the end of the entrance bar.
    if (k === start + 15) s.boss.move(3);
    const b = s.boss, shots = s.eshots.slice(n).map((e) => e.kind);
    log.push({ bar: Math.floor((k - start) / 16), i: (k - start) % 16, shots, sweep: s.sweeps.length > w, open: b.open, warn: b.warn, phrase: b.phrase });
  }
  return log;`);
const fired = (bar) => phrase.filter((x) => x.bar === bar && (x.shots.length || x.sweep)).map((x) => `${x.i}:${x.sweep ? 'sweep' : `${x.shots.length}${x.shots[0]}`}`).join(' ');
check('the entrance bar is quiet', fired(0) === '' && phrase.filter((x) => x.bar === 0).every((x) => !x.open), fired(0));
check('phrase 1, bar 1: five rings on the kicks (0, 8)', fired(1) === '0:5ring 8:5ring', fired(1));
check('  bar 2: needles on the hats (2, 10)', fired(2) === '2:3needle 10:3needle', fired(2));
check('  bar 3: a sweep on the bass (0)', fired(3) === '0:sweep', fired(3));
check('  bar 4: the rest, open all bar, nothing fired', fired(4) === '' && phrase.filter((x) => x.bar === 4).every((x) => x.open) && phrase.filter((x) => x.bar === 3).every((x) => !x.open), fired(4));
const warnsBefore = phrase.every((x, k) => !(x.shots.length || x.sweep) || (phrase[k - 1].warn && phrase[k - 2].warn));
const noIdleWarn = phrase.every((x, k) => !x.warn || [1, 2].some((d) => !phrase[k + d] || phrase[k + d].shots.length || phrase[k + d].sweep));
check('  every attack warned for the half-beat (two sixteenths) before it, and no warning without one', warnsBefore && noIdleWarn);
check('the phrase holds at half health until the next phrase starts (bar 9)',
  phrase.filter((x) => x.bar >= 5 && x.bar < 9).every((x) => x.phrase === 1) && phrase.filter((x) => x.bar >= 9).every((x) => x.phrase === 2));
check('  then changes: rings with a fan of squares on the snares', fired(9) === '0:7ring 4:4square 8:7ring 12:4square', fired(9));
check("  needles from both sides with the arpeggio's throws", fired(10) === '2:6needle 10:6needle 12:1tri 13:1tri 14:1tri', fired(10));
check('  the sweep, then rings', fired(11) === '0:sweep 12:7ring', fired(11));

// Damage only in the rest bar (bar 12 of the log is phrase bar 3: a rest).
const dmg = await run(`
  const b = s.boss, start = 72 * 16, out = {};
  s.eshots = []; s.sweeps = [];
  s.onStep(start + 16 * 13); // bar 13: a call
  const hp0 = b.hp; s.damageBoss(10);
  s.pshots.push({ kind: 'note', x: b.x - 6, y: b.y, vx: 300, vy: 0, dmg: 1 }); s.updatePlayerShots(0.001);
  out.call = { open: b.open, lost: hp0 - b.hp, shotLeft: s.pshots.length, x: b.x };
  for (let k = start + 16 * 13 + 1; k <= start + 16 * 16; k++) s.onStep(k); // into bar 16: the rest
  const hp1 = b.hp;
  s.pshots.push({ kind: 'note', x: b.x - 6, y: b.y, vx: 300, vy: 0, dmg: 1 }); s.updatePlayerShots(0.001);
  out.rest = { open: b.open, lost: hp1 - b.hp };
  // The Echo parked inside the opened inner ring.
  s.craft.y = b.y;
  const hp2 = b.hp; Object.assign(s.echo, { mode: 'hover', x: b.x - 14, y: b.y }); s.flyEcho(${NO_INPUT}, 0.5);
  out.echo = hp2 - b.hp;
  Object.assign(s.echo, { mode: 'hover', x: b.x - 60, y: b.y }); const hp3 = b.hp; s.flyEcho(${NO_INPUT}, 0.5);
  out.echoOutside = hp3 - b.hp;
  s.echo.attach('front', s.craft);
  // The craft can't fly up to it.
  s.craft.x = 400; s.flyCraft({ move: { x: 1, y: 0 } }, 0.02);
  out.craftX = s.craft.x; out.limit = b.x - 46;
  return out;`);
check('shut, the core takes no damage and its rings soak up shots', dmg.call.open === false && dmg.call.x === 300 && dmg.call.lost === 0 && dmg.call.shotLeft === 0, JSON.stringify(dmg.call));
check('  open in the rest bar, a shot hurts it', dmg.rest.open && dmg.rest.lost === 1, JSON.stringify(dmg.rest));
check('  so does the Echo parked inside its opened rings (not beside them)', Math.abs(dmg.echo - 3) < 1e-9 && dmg.echoOutside === 0, JSON.stringify(dmg));
check('the craft keeps its distance', dmg.craftX <= dmg.limit, JSON.stringify(dmg));
await run(`s.draw();`);
await evaluate(`${G}.scene.resume('stage'); ${G}.scene.pause('stage')`);
await shot('1-open');

// A resonant beam into the open core finishes it: x2, and the no-hit bonus.
const kill = await run(`
  const b = s.boss; b.hp = 5; s.hits = []; s.score = 0;
  Object.assign(s.craft, { x: 120, y: b.y });
  s.charge = { t: 2 * s.beat.spb, held: true }; s.beat.frac = 0.01; s.release();
  for (let k = 0; k < 40 && !b.dead; k++) s.updateBeams(0.01);
  return { dead: b.dead, score: s.score, quiet: s.band.quiet, sound: s.sfx.played.get('bossDeath') ?? 0, opened: s.sfx.played.get('bossOpen') ?? 0, clearT: s.clearT };`);
check('a resonant kill pays x2 (10,000) plus 10,000 for no hit', kill.dead && kill.score === 20000, JSON.stringify(kill));
check('  the band stops and the boss goes with a sound of its own', kill.quiet && kill.sound === 1 && kill.clearT === 0, JSON.stringify(kill));

// The clear, in real time: the stinger and the panel, then Stage II, carrying the run on.
await run(`s.controls.read = () => (${NO_INPUT});`);
await evaluate(`${G}.scene.resume('stage')`);
await sleep(2200);
const panel = await run(`return { clear: s.hud().clear, sting: s.sfx.played.get('stageClear') ?? 0 };`);
await shot('2-clear');
check('the clear panel lists the boss and the bonus, with its stinger', panel.sting === 1 && panel.clear?.stage === 'STAGE I CLEAR' && panel.clear.lines.length === 2, JSON.stringify(panel));
await until(() => evaluate(`${S}.run?.stage === 1`), 8000).catch(() => {});
check('  then Stage II, marked reached, with the score carried on',
  (await evaluate(`${S}.run?.stage === 1 && ${S}.score === 20000 && localStorage.getItem('overtone-2-reached') === '1'`)));
// Leaving from Stage II's pause keeps the run's score as the high score.
await tap('p');
await sleep(150);
await tap('Escape');
await until(() => evaluate(`${G}.scene.isActive('title')`), 5000).catch(() => {});
check('  and leaving it from the pause panel keeps that score as the high score', await evaluate(`${G}.scene.isActive('title') && localStorage.getItem('overtone-2-hi') === '20000'`));

// ---- M4's other sounds: the boss opening, a game over's menu, an extra ship, pause and resume. ----
await sleep(400);
await tap('Enter');
await until(() => evaluate(`${G}.scene.isActive('stage')`));
await sleep(600);
await run(`s.score = 49990; s.addScore(100);`);
await tap('p');
await sleep(150);
await tap('p');
await sleep(150);
await run(`s.clearField(); s.voices = 0; s.level = 1; s.ships = 0; s.echo.mode = 'loose'; s.craft.invuln = 0; s.hit();`);
await sleep(1400);
await tap('ArrowRight');
await sleep(150);
await tap('Escape');
await until(() => evaluate(`${G}.scene.isActive('title')`), 3000).catch(() => {});
const m4Sounds = ['bossOpen', 'bossDeath', 'stageClear', 'pause', 'tick', 'select', 'extraShip'];
// The first stage's Sfx played bossOpen, bossDeath and stageClear; this one the rest.
const played = await evaluate(`(() => { const s = ${S}; return Object.fromEntries([...s.sfx.played]); })()`);
const missing = m4Sounds.slice(3).filter((n) => !played[n]);
check(`M4's sounds are played (${m4Sounds.join(', ')})`, missing.length === 0 && kill.opened >= 1 && kill.sound === 1 && panel.sting === 1, missing.join(', '));
done();
