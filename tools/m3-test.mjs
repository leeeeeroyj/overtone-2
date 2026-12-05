// Milestone 3: the full band (each part on its steps, with its own shape and sound), the Patch, the waveforms and
// Voices, charge and resonance, the Echo out and back; and the map: no beat pulse, the craft's wake in the grid.
// Usage: node tools/m3-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm3-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5265, debugPort: 9375, width: 1664, height: 912, path: '/?arena' });
const { evaluate, until, shot, down, up, tap, check, done } = t;
const S = `__overtone2.scene.getScene('stage')`;
const run = (body) => evaluate(`(() => { const s = ${S}; ${body} })()`);
const pause = () => evaluate(`__overtone2.scene.pause('stage')`);
const resume = () => evaluate(`__overtone2.scene.resume('stage')`);
// Fire held, nothing else, for the hand-driven clock.
const FIRE = `{ move: { x: 0, y: 0 }, fire: true, charge: false, echo: false }`;

await until(() => evaluate(`!!(window.__overtone2 && __overtone2.scene.isActive('title'))`));
await sleep(500);
await tap('Enter');
await until(() => evaluate(`__overtone2.scene.isActive('stage') && __overtone2.scene.isActive('hud')`));
await sleep(1500);
check('?arena runs the roster loop (dev)', await run(`return s.hud().arena && s.arena;`));

// ---- The map: no pulse on the beat; the craft's wake. ----
await pause();
const still = await run(`
  s.clearField(); s.craft.invuln = 1e9;
  let max = 0;
  // Two bars of the drop, driven by hand: the grid is updated between the steps as frames would.
  for (let k = 28 * 16; k < 30 * 16; k++) { s.onStep(k); for (let f = 0; f < 7; f++) { s.grid.update(1 / 60, 0); max = Math.max(max, s.grid.maxDisplacement()); } }
  return max;`);
check('the map no longer pulses: two bars of the drop leave the grid still', still === 0, String(still));
await resume();
await run(`s.clearField(); Object.assign(s.craft, { x: 60, y: 120, invuln: 1e9 });`);
await sleep(200);
await down('ArrowRight');
await sleep(500);
const wake = await run(`
  const g = s.grid, c = s.craft; let sum = 0, n = 0;
  for (let col = 0; col < g.cols; col++) for (let r = 0; r < g.rows; r++) {
    const x = g.restX(col), y = g.restY(r);
    if (x > c.x - 36 && x < c.x - 4 && Math.abs(y - c.y) < 20) { sum += g.dx[col * g.rows + r]; n++; }
  }
  return { behind: sum / n, n, max: g.maxDisplacement() };`);
await up('ArrowRight');
check('flying forwards bends the grid behind the craft, backwards', wake.n > 0 && wake.behind < -0.2, JSON.stringify(wake));
check('  only slightly', wake.max < 4, JSON.stringify(wake));
await sleep(1800);
const settled = await run(`return s.grid.maxDisplacement();`);
check('  and with the craft still, it settles', settled < 0.3, String(settled));

// ---- 3.1 The band, on a clock driven by hand. ----
await pause();
const part = async (kind, side, y) => run(`
  s.clearField(); Object.assign(s.craft, { x: 80, y: 120, invuln: 1e9 }); const before = new Map(s.sfx.played);
  const f = s.placeFoe('${kind}', ${kind === 'sweeper' ? 364 : 300}, ${side ? `'${side}'` : 'undefined'}, ${y ?? 120}); f.age = 10;
  const log = [];
  for (let k = 64; k < 96; k++) {
    const n = s.eshots.length;
    s.onStep(k);
    const shots = s.eshots.slice(n).map((e) => ({ kind: e.kind, x: e.x, y: e.y, vx: e.vx, vy: e.vy, g: e.g ?? 0 }));
    log.push({ i: k % 16, shots, warn: f.warn, at: { x: f.x, y: f.y } });
  }
  return { log, sounds: Object.fromEntries([...s.sfx.played].map(([k, v]) => [k, v - (before.get(k) ?? 0)])) };`);
const steps = (r) => r.log.filter((x) => x.shots.length).map((x) => x.i);
const warns = (r) => r.log.filter((x) => x.warn).map((x) => x.i);

const ticker = await part('ticker', undefined, 80);
check('Ticker (hat) fires on steps 2 and 10 only', JSON.stringify(steps(ticker)) === '[2,10,2,10]', JSON.stringify(steps(ticker)));
check('  white on 0-1 and 8-9', JSON.stringify(warns(ticker)) === '[0,1,8,9,0,1,8,9]', JSON.stringify(warns(ticker)));
const needles = ticker.log.find((x) => x.shots.length).shots;
const inLine = needles.every((n) => Math.abs((n.x - needles[0].x) * needles[0].vy - (n.y - needles[0].y) * needles[0].vx) < 1e-6);
check('  three needles in a line along their flight', needles.length === 3 && needles.every((n) => n.kind === 'needle') && inLine, JSON.stringify(needles.map((n) => [n.x | 0, n.y | 0])));
check('  with three ticks', ticker.sounds.ticker === 4, JSON.stringify(ticker.sounds));

const clapper = await part('clapper', undefined, 150);
check('Clapper (snare) fires on steps 4 and 12 only', JSON.stringify(steps(clapper)) === '[4,12,4,12]', JSON.stringify(steps(clapper)));
const fan = clapper.log.find((x) => x.shots.length);
const aim = Math.atan2(120 - fan.at.y, 80 - fan.at.x);
// Each square's angle from the aim, wrapped to ±π (the Clapper fires left, where atan2 wraps).
const offs = fan.shots.map((q) => { const d = Math.atan2(q.vy, q.vx) - aim; return Math.atan2(Math.sin(d), Math.cos(d)); });
check('  a fan of four squares about the aim', fan.shots.length === 4 && fan.shots.every((q) => q.kind === 'square') && Math.abs(offs.reduce((a, b) => a + b, 0)) < 1e-6 && new Set(offs.map((o) => o.toFixed(3))).size === 4, JSON.stringify(offs));
check('  with a clap', clapper.sounds.clapper === 4, JSON.stringify(clapper.sounds));

const stepper = await part('stepper', 'floor');
check('Stepper (arpeggio) fires on steps 12, 13 and 14 only', JSON.stringify(steps(stepper)) === '[12,13,14,12,13,14]', JSON.stringify(steps(stepper)));
const throw0 = stepper.log.find((x) => x.shots.length).shots[0];
const T = 1.1;
const land = { x: throw0.x + throw0.vx * T, y: throw0.y + throw0.vy * T + 0.5 * throw0.g * T * T };
check('  each a triangle thrown in an arc to land on the craft', throw0.kind === 'tri' && throw0.g > 0 && throw0.vy < 0 && Math.hypot(land.x - 80, land.y - 120) < 0.01, JSON.stringify(land));
check('  with rising plucks', stepper.sounds.stepper === 6, JSON.stringify(stepper.sounds));

const thumper = await part('thumper', 'ceil');
check('Thumper (kick) still fires on 0 and 8', JSON.stringify(steps(thumper)) === '[0,8,0,8]' && thumper.sounds.thumper === 4, JSON.stringify(steps(thumper)));

// The Sweeper: a dotted beat, then a solid sweep through where the craft was.
const sweep = await run(`
  s.clearField(); Object.assign(s.craft, { x: 80, y: 120, invuln: 1e9 }); const base = s.sfx.played.get('sweeper') ?? 0;
  const f = s.placeFoe('sweeper', 364, undefined, 100); f.age = 10;
  const log = [];
  let aim;
  for (let k = 62; k < 80; k++) {
    s.onStep(k);
    const w = s.sweeps[0];
    if (w && aim === undefined) aim = { a: Math.atan2(s.craft.y - f.y, s.craft.x - f.x), a0: w.a0, a1: w.a1 };
    log.push({ k, warn: f.warn, n: s.sweeps.length, solid: w ? w.solid : null, sound: (s.sfx.played.get('sweeper') ?? 0) - base });
  }
  return { log, aim };`);
const sw = sweep.log;
check('Sweeper (bass): white on the two steps before its bar', sw[0].warn && sw[1].warn && !sw[2].warn, JSON.stringify(sw.slice(0, 3)));
check('  dotted for a beat (steps 0-3), solid for two (4-11), then gone',
  sw.slice(2, 6).every((x) => x.n === 1 && x.solid === false) && sw.slice(6, 14).every((x) => x.n === 1 && x.solid === true) && sw.slice(14).every((x) => x.n === 0),
  JSON.stringify(sw.map((x) => `${x.k % 16}:${x.n}${x.solid ? 'S' : x.solid === false ? 'd' : ''}`)));
check('  turning through where the craft was', (sweep.aim.a0 - sweep.aim.a) * (sweep.aim.a1 - sweep.aim.a) < 0, JSON.stringify(sweep.aim));
check('  with its bass as it goes solid', sw[5].sound === 0 && sw[6].sound === 1, JSON.stringify(sw.map((x) => x.sound)));
const swHit = await run(`
  s.craft.invuln = 0; s.hits = []; s.voices = 1;
  s.onStep(64); s.onStep(68);
  const w = s.sweeps[0], spb = s.beat.spb;
  // Put the line halfway through its sweep, which is where the craft was.
  w.start = (s.beat.time / spb) * 4 - 4 - 4;
  s.updateSweeps();
  return { hits: s.hits, solid: w.solid };`);
check('  and a solid line hits the craft', swHit.solid && swHit.hits.length === 1, JSON.stringify(swHit));

// ---- 3.2 The Patch, the waveforms and the Voices. ----
const drops = await run(`
  s.clearField(); Object.assign(s.craft, { x: 60, y: 120, invuln: 1e9 });
  const kinds = [];
  for (let k = 0; k < 3; k++) { const f = s.placeFoe('carrier', 200, undefined, 120); s.damage(f, 99); kinds.push(s.pickups[s.pickups.length - 1].kind); }
  return kinds;`);
check('Carriers drop a Patch, then a Voice, in turn', JSON.stringify(drops) === '["patch","voice","patch"]', JSON.stringify(drops));
const patch = await run(`
  const out = [];
  s.wave = 'saw'; s.level = 1;
  for (const dy of [-11, -11, 0, 11, 11, 11]) {
    s.clearField(); const f = s.placeFoe('carrier', 200, undefined, 120); s.nextDrop = 'patch'; s.damage(f, 99);
    const p = s.pickups.find((q) => q.kind === 'patch');
    Object.assign(s.craft, { x: p.x, y: p.y + dy });
    s.updatePickups(0.0001);
    out.push(s.wave + s.level);
  }
  return out;`);
check('flying into a Patch takes the facet level with the craft: own waveform levels up, another switches',
  JSON.stringify(patch) === '["saw2","saw3","square3","sine3","sine3","sine3"]', JSON.stringify(patch));
const voices = await run(`
  s.clearField(); s.voices = 0; s.score = 0; const out = [];
  for (let k = 0; k < 3; k++) { const f = s.placeFoe('carrier', 200, undefined, 120); s.nextDrop = 'voice'; s.damage(f, 99);
    const p = s.pickups.find((q) => q.kind === 'voice'); Object.assign(s.craft, { x: p.x, y: p.y }); s.updatePickups(0.0001); out.push(s.voices); }
  return { out, bonus: s.score - 3 * 300 };`);
check('Voices: up to two, then a bonus', JSON.stringify(voices.out) === '[1,2,2]' && voices.bonus === 500, JSON.stringify(voices));
const vfire = await run(`
  s.clearField(); s.voices = 2; s.wave = 'saw'; s.level = 1; s.controlState = ${FIRE};
  const notes = (k) => { const n = s.pshots.length; s.onStep(k); return s.pshots.slice(n).filter((q) => q.kind === 'note').length; };
  return [notes(0), notes(1), notes(2)];`);
check('  they fire with you on the eighths', JSON.stringify(vfire) === '[3,1,3]', JSON.stringify(vfire));
const vblock = await run(`
  s.clearField(); Object.assign(s.craft, { x: 100, y: 120, invuln: 0 }); s.voices = 2; s.hits = [];
  const v = s.voicePlaces()[0];
  s.eshots.push({ kind: 'ring', x: v.x + 3, y: v.y, vx: -30, vy: 0, r: 4 });
  s.updateEnemyShots(0.016);
  return { left: s.eshots.length, hits: s.hits.length };`);
check('  and block shots', vblock.left === 0 && vblock.hits === 0, JSON.stringify(vblock));
const waves = await run(`
  s.voices = 0; s.controlState = ${FIRE}; const out = {};
  for (const w of ['saw', 'square', 'sine']) for (const L of [1, 3]) {
    s.clearField(); s.wave = w; s.level = L; s.onStep(0);
    out[w + L] = s.pshots.filter((q) => q.kind === w).length;
  }
  return out;`);
check('each waveform fires its shape: SAW 3 then 5 darts, SQUARE 2 then 4 pulses, SINE two strands',
  JSON.stringify(waves) === '{"saw1":3,"saw3":5,"square1":2,"square3":4,"sine1":2,"sine3":2}', JSON.stringify(waves));
const bounce = await run(`
  s.clearField(); s.wave = 'square'; s.level = 1;
  const fy = s.terrain.floorY(200);
  s.pshots.push({ kind: 'square', x: 200, y: fy - 4, vx: 50, vy: 120, dmg: 1, bounces: 1 });
  const q = s.pshots[0];
  for (let k = 0; k < 10; k++) s.updatePlayerShots(0.01);
  return { vy: q.vy, bounces: q.bounces, alive: s.pshots.includes(q) };`);
check('  SQUARE pulses bounce off the floor', bounce.vy < 0 && bounce.bounces === 0 && bounce.alive, JSON.stringify(bounce));
const through = await run(`
  s.clearField();
  const fy = s.terrain.floorY(150);
  s.pshots.push({ kind: 'sine', x: 150, y: fy, vx: 230, vy: 0, dmg: 1, y0: fy, ph: Math.PI / 2, amp: 16, dist: 0 });
  const q = s.pshots[0]; let below = false;
  for (let k = 0; k < 10; k++) { s.updatePlayerShots(0.01); below ||= q.y > s.terrain.floorY(q.x) + 2; }
  return { below, alive: s.pshots.includes(q) };`);
check('  SINE strands pass through the terrain', through.below && through.alive, JSON.stringify(through));

// ---- 3.3 Charge, resonance, the beam; the Echo out and back. ----
const silent = await run(`
  s.clearField(); s.voices = 0; s.wave = 'saw'; s.controlState = ${FIRE}; s.charge.held = true;
  const n = s.pshots.length; s.onStep(0); const fired = s.pshots.length - n; s.charge.held = false; return fired;`);
check('charging stops your gun', silent === 0, String(silent));
const release = async (beats, secsFromBeat) => run(`
  s.clearField(); Object.assign(s.craft, { x: 80, y: 120 });
  const spb = s.beat.spb;
  s.charge = { t: ${beats} * spb, held: true };
  s.beat.frac = ${secsFromBeat} / spb;
  s.release();
  const b = s.beams[0];
  return { ...s.lastRelease, w: b ? b.w : 0 };`);
const r2on = await release(2, 0.02), r2edge = await release(2, 0.08), r2off = await release(2, 0.1), r1on = await release(1, 0.02), r3on = await release(3, 0.02);
check('a tier-2 release within 0.09 s of a beat is resonant: 1.5x wider', r2on.tier === 2 && r2on.resonant && r2on.w === 15, JSON.stringify(r2on));
check('  at 0.08 s still resonant, at 0.10 s not', r2edge.resonant && !r2off.resonant && r2off.w === 10, JSON.stringify([r2edge, r2off]));
check('  tier 1 never resonates; tier 3 does', !r1on.resonant && r1on.tier === 1 && r3on.resonant && r3on.tier === 3, JSON.stringify([r1on, r3on]));
const pay = await run(`
  const out = [];
  for (const frac of [0.02, 0.1]) {
    s.clearField(); s.score = 0; Object.assign(s.craft, { x: 80, y: 120 });
    const f = s.placeFoe('clapper', 200, undefined, 120);
    s.charge = { t: 2 * s.beat.spb, held: true }; s.beat.frac = frac / s.beat.spb; s.release();
    for (let k = 0; k < 20; k++) s.updateBeams(0.02);
    out.push(s.score);
  }
  return out;`);
check('  a resonant kill pays x2', JSON.stringify(pay) === '[500,250]', JSON.stringify(pay));
const wipe = await run(`
  s.clearField(); Object.assign(s.craft, { x: 80, y: 120 });
  s.eshots.push({ kind: 'square', x: 160, y: 121, vx: 0, vy: 0, r: 2.5 }, { kind: 'square', x: 160, y: 160, vx: 0, vy: 0, r: 2.5 });
  s.charge = { t: 2 * s.beat.spb, held: true }; s.beat.frac = 0.5; s.release();
  for (let k = 0; k < 10; k++) s.updateBeams(0.02);
  return s.eshots.filter((e) => !e.dead).map((e) => e.y);`);
check('the beam wipes enemy shots in its path, not beside it', JSON.stringify(wipe) === '[160]', JSON.stringify(wipe));
const cadence = await run(`
  s.clearField(); s.voices = 0; s.wave = 'saw'; s.level = 1; s.controlState = ${FIRE};
  const volleys = (k) => { const n = s.pshots.length; s.onStep(k); return s.pshots.slice(n).filter((q) => q.kind === 'saw').length > 0 ? 1 : 0; };
  const attached = [0, 1, 2, 3, 4, 5, 6, 7].map(volleys);
  Object.assign(s.echo, { mode: 'hover', x: 286, y: 120 });
  const away = [0, 1, 2, 3, 4, 5, 6, 7].map(volleys);
  return { attached, away };`);
check('the Echo fires the waveform every eighth attached, every quarter when out',
  JSON.stringify(cadence.attached) === '[1,0,1,0,1,0,1,0]' && JSON.stringify(cadence.away) === '[1,0,0,0,1,0,0,0]', JSON.stringify(cadence));
const ends = await run(`
  const out = [];
  for (const dx of [-40, 40]) {
    s.clearField(); Object.assign(s.craft, { x: 120, y: 120 });
    Object.assign(s.echo, { mode: 'returning', x: 120 + dx, y: 124 });
    for (let k = 0; k < 200 && !s.echo.attached; k++) s.echo.update(0.016, s.craft, 0);
    out.push(s.echo.mode);
  }
  return out;`);
check('  called back, it joins the end it touches', JSON.stringify(ends) === '["back","front"]', JSON.stringify(ends));
const loose = await run(`
  s.clearField(); Object.assign(s.craft, { x: 80, y: 120, invuln: 0 }); s.voices = 0; s.level = 1; s.hits = [];
  s.hit(); const r = { hits: s.hits, mode: s.echo.mode }; s.echo.attach('front', s.craft); return r;`);
check('a hit with the Echo attached knocks it loose', JSON.stringify(loose.hits) === '["echo"]' && loose.mode === 'loose', JSON.stringify(loose));
const awayHit = await run(`
  s.clearField(); Object.assign(s.craft, { x: 80, y: 120, invuln: 0 }); s.voices = 0; s.level = 1; s.hits = []; s.ships = 3;
  Object.assign(s.echo, { mode: 'hover', x: 286, y: 120 });
  s.hit(); return s.hits;`);
check('a hit while the Echo is out costs a ship (it isn\'t there to lose)', JSON.stringify(awayHit) === '["ship"]', JSON.stringify(awayHit));

// The Echo by its key, in real time.
await run(`s.clearField(); s.ships = 3; Object.assign(s.craft, { x: 80, y: 120, invuln: 1e9 }); s.controlState = undefined;`);
await resume();
await tap('c');
await sleep(150);
const outMode = await run(`return s.echo.mode;`);
await sleep(1200);
const hover = await run(`return { mode: s.echo.mode, x: Math.round(s.echo.x) };`);
await down('z');
await sleep(900);
await up('z');
await shot('1-echo-out');
await tap('c');
await sleep(150);
const backMode = await run(`return s.echo.mode;`);
await sleep(1500);
const home = await run(`return s.echo.mode;`);
check('ECHO (C) sends it out to hover ahead, and again calls it home', outMode === 'flying' && hover.mode === 'hover' && backMode === 'returning' && home === 'front',
  JSON.stringify({ outMode, hover, backMode, home }));

// Charge by its key, in real time: the ring, then a beam.
await down('x');
await sleep(1100);
await shot('2-charge');
await up('x');
await sleep(120);
await shot('3-beam');
check('CHARGE (X) held and let go fires a beam', await run(`return !!s.lastRelease && s.lastRelease.tier >= 1;`));

// A Chirp flock for the CHORD sound, then every sound Sfx has.
await run(`s.clearField(); s.spawn({ kind: 'chirp', y: 110 }); for (const f of [...s.foes]) s.damage(f, 99);`);

// ---- The arena, busy, for the screenshots and the ledger. ----
await run(`s.clearField(); s.scripted = true; s.craft.invuln = 1e9; s.voices = 2; s.level = 2;`);
await down('z');
const ft = await evaluate(`new Promise((ok) => { const d = []; let last = performance.now();
  const f = (now) => { d.push(now - last); last = now; if (d.length < 360) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); })`);
await up('z');
ft.sort((a, b) => a - b);
const mean = ft.reduce((a, b) => a + b, 0) / ft.length;
console.log(`FRAME  mean ${mean.toFixed(1)} ms, p95 ${ft[Math.floor(ft.length * 0.95)].toFixed(1)} ms (headless swiftshader, arena)`);
await shot('4-arena');

// Losing the last ship plays the death sound; then every sound has been heard.
await run(`s.ships = 0; s.voices = 0; s.level = 1; s.echo.mode = 'loose'; s.craft.invuln = 0; s.hit();`);
// M2's and M3's sounds (M4 checks its own; M6 checks every sound in sfx.ts).
const M3_SOUNDS = ['note', 'kill', 'hit', 'death', 'thumper', 'ticker', 'clapper', 'sweeper', 'stepper', 'chargeTo', 'beam', 'echoOut', 'echoBack', 'echoLoose', 'chordBonus', 'pickup'];
const sounds = await run(`
  const names = ${JSON.stringify(M3_SOUNDS)};
  return { missing: names.filter((n) => typeof s.sfx[n] !== 'function' || !s.sfx.played.get(n)) };`);
check(`every M2 and M3 sound is played (${M3_SOUNDS.length})`, sounds.missing.length === 0, sounds.missing.join(', '));
done();
