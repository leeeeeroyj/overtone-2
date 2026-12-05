// Milestone 5: Stages II-V. Each stage's timing and script; its set piece, on an unpiloted run at frame time, with
// a screenshot (II: the cave closes through the build and bursts open at the drop; III: the drop runs backwards and
// what got past comes back; IV: the machines' step light, doubled in the drop; V: the lift to major); the chaos cap;
// each boss's phrase on a hand-driven clock (generic duet rules, then its own attacks); the clear carrying the run
// into the next stage; and the title's stage select.
// Usage: node tools/m5-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm5-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5268, debugPort: 9378, width: 1664, height: 912 });
const { evaluate, until, shot, check, done, tap } = t;
const G = '__overtone2';
const S = `${G}.scene.getScene('stage')`;
const run = (body) => evaluate(`(() => { const s = ${S}; ${body} })()`);
const NO_INPUT = `{ move: { x: 0, y: 0 }, fire: false, charge: false, echo: false, confirm: false, back: false, mute: false, pause: false, nav: 0, device: 'kbm' }`;
const FIRE = NO_INPUT.replace('fire: false', 'fire: true');

await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await evaluate(`localStorage.clear()`);
await sleep(500);

// ---- The scripts. ----
const scripts = await evaluate(`(async () => {
  const { STAGES } = await import('/src/stages/index.ts'), { formBars } = await import('/src/stages/form.ts');
  return STAGES.map((st) => {
    const bars = Object.keys(st.spawns).map(Number), sweepers = [];
    let spawns = 0;
    for (const [bar, list] of Object.entries(st.spawns)) for (const sp of list) { spawns++; if (sp.kind === 'sweeper') sweepers.push(+bar); }
    sweepers.sort((a, b) => a - b);
    return { name: st.name, boss: st.boss, bpm: st.song.bpm, secs: (formBars(st.song.form) * 4 * 60) / st.song.bpm, last: Math.max(...bars), spawns,
      sweepersApart: sweepers.every((b, k) => k === 0 || b - sweepers[k - 1] >= 12) };
  });
})()`);
check('five stages, each with its own song, tempo and boss', scripts.length === 5 && new Set(scripts.map((s) => s.boss)).size === 5
  && scripts.map((s) => s.bpm).join() === '128,132,136,140,140', JSON.stringify(scripts.map((s) => [s.name, s.bpm, s.boss])));
check('every stage runs 2:00-2:30 before its boss', scripts.every((s) => s.secs >= 120 && s.secs <= 150), JSON.stringify(scripts.map((s) => Math.round(s.secs))));
check('  one Sweeper at a time, and the bars before each boss are clear', scripts.every((s) => s.sweepersApart && s.last <= 68),
  JSON.stringify(scripts.map((s) => [s.last, s.sweepersApart])));

// ---- Each stage, unpiloted at frame time, from the title's start. ----
const startStage = async (k) => {
  await evaluate(`(async () => { const { newRun } = await import('/src/run.ts');
    const sc = ${G}.scene; for (const n of ['stage', 'hud']) if (sc.isActive(n) || sc.isPaused(n)) sc.stop(n);
    sc.start('stage', { run: newRun(${k}) }); sc.stop('title'); })()`);
  await until(() => evaluate(`${G}.scene.isActive('stage') && ${S}.run?.stage === ${k} && ${S}.beat.time > 0.3`));
  await evaluate(`${G}.scene.pause('stage')`);
  await run(`
    Object.defineProperty(s.synth, 'running', { get: () => false, configurable: true });
    s.controls.read = () => (${FIRE});
    window.__probe = { foes: 0, shots: 0, frames: 0, log: [] };`);
};
/**
 * The plan's pilot: it fires all the time and steers to the height of the nearest enemy ahead, keeping its x. It
 * doesn't dodge (it's invulnerable). Without it, an unshot Clapper's squares alone fill the shot budget.
 */
const PILOT = `() => {
  const c = s.craft, ahead = s.foes.filter((f) => f.x > c.x && f.x < 420).sort((a, b) => a.x - b.x)[0];
  const dy = ahead ? ahead.y - c.y : 0;
  return { ...${FIRE}, move: { x: 0, y: Math.abs(dy) > 3 ? Math.sign(dy) : 0 } };
}`;
/** Runs frames until bar `bar` (fractional), noting the most enemies and shots on screen; `each` runs every frame. */
const until_ = async (bar, each = '') => {
  for (let chunk = 0; chunk < 40; chunk++) {
    const doneYet = await run(`
      const p = window.__probe, end = ${bar} * 4 * s.beat.spb;
      for (let k = 0; k < 600 && s.beat.time < end; k++) {
        s.update(0, 1000 / 60); s.craft.invuln = 1e9; p.frames++;
        p.foes = Math.max(p.foes, s.foes.filter((f) => f.x > -8 && f.x < 424).length);
        if (s.eshots.length > p.shots) [p.shots, p.shotsAt, p.mix] = [s.eshots.length, +(s.beat.time / 4 / s.beat.spb).toFixed(2), s.eshots.reduce((m, e) => ({ ...m, [e.kind]: (m[e.kind] ?? 0) + 1 }), {})];
        if (s.foes.filter((f) => f.x > -8 && f.x < 424).length >= p.foes) p.foesMix = s.foes.filter((f) => f.x > -8 && f.x < 424).map((f) => f.kind[0] + f.kind[1]).join(''), p.foesAt = +(s.beat.time / 4 / s.beat.spb).toFixed(2);
        if (s.boss && p.bossAt === undefined) p.bossAt = s.beat.time;
        ${each}
      }
      return s.beat.time >= end;`);
    if (doneYet) break;
  }
};
const frame = async (name) => {
  await run(`s.draw();`);
  await evaluate(`${G}.scene.resume('stage'); ${G}.scene.pause('stage')`);
  await shot(name);
};
const cap = async (k) => {
  const free = await run(`const q = window.__probe; return { foes: q.foes, shots: q.shots, mix: q.mix };`);
  await startStage(k);
  await run(`s.controls.read = ${PILOT};`);
  await until_(72.05);
  const p = await run(`const q = window.__probe; return { foes: q.foes, foesAt: q.foesAt, foesMix: q.foesMix, shots: q.shots, shotsAt: q.shotsAt, mix: q.mix, boss: s.boss?.constructor.name, at: q.bossAt };`);
  check(`  Stage ${['I', 'II', 'III', 'IV', 'V'][k]}, piloted: the chaos cap holds (at most 10 enemies, 24 shots) and the boss arrives on bar 72`,
    p.foes <= 10 && p.shots <= 24 && !!p.boss && Math.abs(p.at - 72 * 4 * 60 / scripts[k].bpm) < 0.1, JSON.stringify({ ...p, unpilotedSoFar: free }));
  await until_(73.5);
  await frame(`${k + 1}-boss`);
};

// Stage II: the cave closes bar by bar through the build, then bursts open at the drop.
await startStage(1);
await until_(21.5);
const inset0 = await run(`return s.terrain.inset;`);
await until_(27.9);
const inset1 = await run(`return { inset: s.terrain.inset, gap: Math.min(...[40, 120, 200, 280, 360].map((x) => s.terrain.floorY(x) - s.terrain.ceilY(x))) };`);
await frame('2-closed');
await until_(28.1);
const burst = await run(`return { inset: s.terrain.inset, burst: s.sfx.played.get('burst') ?? 0 };`);
await frame('2-burst');
check('Stage II: the cave closes through the build (and stays flyable)', inset0 < 30 && inset1.inset > 50 && inset1.gap >= 70, JSON.stringify({ inset0, ...inset1 }));
check('  and bursts open on the drop, with a sound', burst.inset === 16 && burst.burst === 1, JSON.stringify(burst));
await cap(1);

// Stage III: what got past comes back while the drop runs backwards.
await startStage(2);
await until_(27.95);
const before = await run(`return { escaped: s.escaped.length, dir: s.dir };`);
await until_(33.5, `if (s.foes.some((f) => f.rev)) p.rev = (p.rev ?? 0) + 1; p.left = Math.min(p.left ?? 1e9, ...s.foes.filter((f) => f.rev && f.x > 0).map((f) => f.x));`);
const during = await run(`return { escaped: s.escaped.length, dir: s.dir, rev: window.__probe.rev ?? 0, scroll: s.scroll, pickup: s.pickups.map((q) => q.x) };`);
await frame('3-backwards');
await until_(44.1);
const after = await run(`return { dir: s.dir };`);
check('Stage III: forwards until the drop; in it the world runs backwards', before.dir === 1 && during.dir === -1 && after.dir === 1, JSON.stringify({ before, during, after }));
check('  and the enemies that got past come back from the left, one a bar', before.escaped >= 6 && before.escaped - during.escaped === 6 && during.rev > 0,
  JSON.stringify({ before: before.escaped, during: during.escaped }));
const flock = await run(`
  s.escaped = []; s.dir = 1; s.spawn({ kind: 'chirp', y: 100 });
  const mine = s.foes.slice(-5); mine.forEach((f, k) => (f.x = -29 - k * 0.1));
  s.updateFoes(0.2);
  return { escaped: s.escaped.map((e) => e.kind).join(), gone: mine.every((f) => f.dead) };`);
check('  a Chirp flock that got past comes back as one flock', flock.gone && flock.escaped === 'chirp', JSON.stringify(flock));
await cap(2);

// Stage IV: the step light fires each turret on its slot; double in the drop.
await startStage(3);
const lights = await run(`
  const { sectionAt } = { sectionAt: (bar) => ({ name: bar >= 28 && bar < 44 ? 'DROP' : 'VERSE', i: 0, len: 16 }) };
  const verse = Array.from({ length: 16 }, (_, i) => s.playheadAt(sectionAt(5), i));
  const drop = Array.from({ length: 16 }, (_, i) => s.playheadAt(sectionAt(30), i));
  return { verse: verse.flat().join(), drop: drop.flat().sort((a, b) => a - b).join(), drop8: drop.slice(0, 8).flat().sort((a, b) => a - b).join() };`);
check('Stage IV: the step light lights each slot once a bar; in the drop every slot twice (all 16 in half a bar)',
  lights.verse === Array.from({ length: 16 }, (_, i) => i).join() && lights.drop8 === Array.from({ length: 16 }, (_, i) => i).join(), JSON.stringify(lights));
await run(`s.controls.read = () => (${NO_INPUT});`);
await until_(6.5, `for (const f of s.foes) if (f.seq !== undefined && f.warn) p.turretWarn = true;`);
await frame('4-machine');
const turrets = await run(`
  const n0 = s.eshots.length, ts = s.foes.filter((f) => f.seq !== undefined), fired = [];
  const on = ts.filter((f) => f.x > 12 && f.x < 410);
  const bar = 7 * 16;
  for (let i = 0; i < 16; i++) { const n = s.eshots.length; s.onStep(bar + i); if (s.eshots.length > n) fired.push(i); }
  return { turrets: ts.length, onScreen: on.length, slots: on.map((f) => f.seq).sort((a, b) => a - b).join(), fired: fired.join(), warned: !!window.__probe.turretWarn, machines: s.machines.length };`);
check('  a machine rolls in: a deck of turrets, each fired on its own slot, warned first', turrets.machines === 1 && turrets.turrets === 6 && turrets.warned
  && turrets.onScreen >= 3 && turrets.slots === turrets.fired, JSON.stringify(turrets));
await run(`s.controls.read = () => (${FIRE});`);
await cap(3);

// Stage V: the key and the colours lift at the drop.
await startStage(4);
const lift = await evaluate(`(async () => {
  const { STAGE_5 } = await import('/src/stages/5.ts'), { chordTones } = await import('/src/music.ts');
  const q = (bar) => { const [a, b] = chordTones(STAGE_5.song, bar); return b - a; };
  return { verse: q(4), drop: q(28), boss: q(73), brk: q(44) };
})()`);
check('Stage V: E minor, lifting to E major for the drops and the boss', lift.verse === 3 && lift.drop === 4 && lift.boss === 4 && lift.brk === 3, JSON.stringify(lift));
await until_(20.5);
await frame('5-verse');
await until_(28.2);
const look = await run(`return { lifted: s.look === s.stage.dropLook, machines: s.machines.length };`);
await frame('5-lift');
check('  and the colours with it, as a machine rolls through', look.lifted && look.machines === 1, JSON.stringify(look));
await cap(4);

// The ledger: the Mixer's phrase 2 in real time, fire held, 360 frames.
await run(`s.boss.hp = s.boss.maxHp / 2; s.craft.invuln = 1e9; s.controls.read = () => (${FIRE});`);
await evaluate(`${G}.scene.resume('stage')`);
await sleep(4000);
const ft = await evaluate(`new Promise((ok) => { const d = []; let last = performance.now();
  const f = (now) => { d.push(now - last); last = now; if (d.length < 360) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); })`);
ft.sort((a, b) => a - b);
console.log(`FRAME  mean ${(ft.reduce((a, b) => a + b, 0) / ft.length).toFixed(1)} ms, p95 ${ft[Math.floor(ft.length * 0.95)].toFixed(1)} ms (headless swiftshader, the Mixer's phrase 2)`);
await shot('5-mixer-live');
await evaluate(`${G}.scene.pause('stage')`);

// ---- The bosses on a hand-driven clock: the duet rules every boss keeps. ----
const BOSSES = ['RESONANCE', 'THE REPEATER', 'THE PLAYHEAD', 'THE MIXER'];
const duet = async (k) => run(`
  s.clearField(); s.scripted = true; s.controls.read = () => (${NO_INPUT}); s.controlState = ${NO_INPUT};
  Object.assign(s.craft, { x: 60, y: 60, invuln: 1e9 });
  const start = 72 * 16, log = [];
  for (let k = start; k < start + 16 * 13; k++) {
    if (k === start + 16 * 6 + 3) s.boss.hp = s.boss.maxHp / 2;
    const n = s.eshots.length, w = s.sweeps.length, kinds = s.eshots.slice(n);
    s.onStep(k);
    if (k === start + 15) s.boss.move(3);
    const b = s.boss, shots = s.eshots.slice(n).map((e) => e.kind);
    log.push({ bar: Math.floor((k - start) / 16), i: (k - start) % 16, n: shots.length, kinds: [...new Set(shots)].join('+'), sweep: s.sweeps.length > w, open: b.open, warn: b.warn, phrase: b.phrase });
    s.eshots = []; s.sweeps = s.sweeps.filter((x) => k - x.start < 12);
  }
  return log;`);
// Each boss's own attacks, checked while it's on stage (r: its duet log).
const OWN = {
  1: async (r) => {
  // A wall's squares inside the rock are dropped, so how many fly depends on the terrain there: 6 or more.
  const wall = (bar, re) => +(fired(r, bar).match(re)?.[1] ?? 0) >= 6;
  check('Resonance: a notched wall of squares on the kicks, its notch moving from wall to wall', wall(1, /^0:(\d+)square$/) && wall(3, /^0:sweep 8:(\d+)square$/),
    JSON.stringify([1, 2, 3].map((b) => fired(r, b))));
  const walls = await run(`
    const b = s.boss; s.eshots = []; b.phrase = 1; const ys = [];
    for (let w = 0; w < 3; w++) { const out = { shots: [], sweeps: [], parts: [] }; b.fire('notch', 0, 0, s.craft, out);
      const y = out.shots.map((q) => q.y).sort((a, c) => a - c); let gap = 0, at = 0;
      for (let j = 1; j < y.length; j++) if (y[j] - y[j - 1] > gap) { gap = y[j] - y[j - 1]; at = (y[j] + y[j - 1]) / 2; }
      ys.push({ gap, at: Math.round(at) }); }
    return ys;`);
  check('  in phrase 2 the first needles come from one tip, the second from both', /^2:[1-3]needle 10:[4-6]needle/.test(fired(r, 10)), fired(r, 10));
  check('  each wall has a gap the craft fits through, and the gap moves', walls.every((w) => w.gap >= 32) && new Set(walls.map((w) => w.at)).size === 3, JSON.stringify(walls));
  },
  2: async (r) => {
  check('the Repeater: each attack repeats from its copy a beat later', fired(r, 1) === '0:3ring 4:3ring 8:3ring 12:3ring' && fired(r, 2) === '2:3needle 6:3needle 10:3needle 14:3needle'
  && fired(r, 3) === '0:sweep 4:sweep',
    JSON.stringify([1, 2, 3].map((b) => fired(r, b))));
  check('  in phrase 2 a second copy repeats it two beats later', fired(r, 9) === '0:3ring 4:3ring 8:7square+ring 12:4square',
    fired(r, 9));
  check('  but not the fan (three fans at once would be too many)', !/^0:\d*square/.test(fired(r, 10)), fired(r, 10));
  check('  and nothing repeats into the rest bar', [4, 8, 12].every((b) => fired(r, b) === ''));
  },
  3: async (r) => {
  check('the Playhead: its step light runs down the column, a ring from each cell, every other sixteenth', fired(r, 1) === [0, 2, 4, 6, 8, 10, 12, 14].map((i) => `${i}:1ring`).join(' '),
    fired(r, 1));
  // Needles that would start inside the rock are dropped, so only the kinds are compared, not the counts.
  check('  in phrase 2 the light runs double, firing every other sixteenth: a ring, then needles', fired(r, 9).replace(/:\d+/g, ':') === [0, 2, 4, 6, 8, 10, 12, 14].map((i, k) => `${i}:${k % 2 ? 'needle' : 'ring'}`).join(' '),
    fired(r, 9));
  const cells = await run(`const b = s.boss, was = b.phrase; b.phrase = 2; const c = [0, 2, 4, 6, 8, 10, 12, 14].map((i) => b.cellAt(i)); b.phrase = was; return c;`);
  check('  each from its own cell, down the even cells, then the odd', cells.join() === '0,2,4,6,1,3,5,7', cells.join());
  const col = await run(`const b = s.boss; b.open = false; return { top: b.onShield(b.x, b.y - 55, 2), off: b.onShield(b.x, b.y - 75, 2), aside: b.onShield(b.x - 30, b.y - 55, 2) };`);
  check('  the column is its shield, end to end', col.top && !col.off && !col.aside, JSON.stringify(col));
  },
  4: async (r) => {
  const crush = await run(`
    const b = s.boss, bar = 72 * 16 + 16 * 17; b.hp = b.maxHp; s.eshots = []; s.sweeps = [];
    const out = [];
    for (let k = bar; k < bar + 16; k++) {
      s.onStep(k);
      const cols = b.columns(), c = cols.find((x) => x.x === 70);
      const row = { i: k - bar, cols: cols.map((x) => (x.solid ? 'S' : 'd') + x.x).join(','), hit: !!c && b.hazard(c.x, (c.y0 + c.y1) / 2, 2), clear: !!c && !b.hazard(c.x, c.top ? c.y1 + 12 : c.y0 - 12, 2) };
      if (k - bar === 9) {
        Object.assign(s.craft, { x: c.x, y: (c.y0 + c.y1) / 2, invuln: 0 });
        const hits = s.hits.length; s.updateBoss(0.001); row.hits = [hits, s.hits.length];
      }
      out.push(row);
    }
    return out;`);
  const firstSolid = crush.findIndex((x) => x.cols.includes('S70'));
  check('the Mixer: a fader column comes down dotted (harmless) for two beats, then solid (it hurts), with a way round it',
    crush[0].cols.startsWith('d70') && !crush[0].hit && firstSolid === 8 && crush[8].hit && crush[8].clear, JSON.stringify(crush.slice(0, 10)));
  check('  and as it lands it plays a part from a boss before it', /8:\d+ring/.test(fired(r, 1)) && +(fired(r, 3).match(/12:(\d+)square/)?.[1] ?? 0) >= 6, JSON.stringify([1, 2, 3].map((b) => fired(r, b))));
  check('  a solid column costs a hit', crush[9].hits[1] === crush[9].hits[0] + 1, JSON.stringify(crush[9]));
  },
};

const fired = (log, bar) => log.filter((x) => x.bar === bar && (x.n || x.sweep)).map((x) => `${x.i}:${x.sweep ? 'sweep' : `${x.n}${x.kinds}`}`).join(' ');
for (let k = 1; k <= 4; k++) {
  await startStage(k);
  await until_(72.05);
  const log = await duet(k);
  const warned = log.every((x, j) => !(x.n || x.sweep) || (log[j - 1].warn && log[j - 2].warn));
  const idle = log.every((x, j) => !x.warn || [1, 2].some((d) => !log[j + d] || log[j + d].n || log[j + d].sweep));
  const rests = [4, 8, 12].every((b) => log.filter((x) => x.bar === b).every((x) => x.open && !x.n && !x.sweep));
  const calls = [1, 2, 3, 5, 6, 7, 9, 10, 11].every((b) => log.filter((x) => x.bar === b).every((x) => !x.open) && fired(log, b) !== '');
  const phrase2 = log.filter((x) => x.bar >= 5 && x.bar < 9).every((x) => x.phrase === 1) && log.filter((x) => x.bar >= 9).every((x) => x.phrase === 2);
  check(`${BOSSES[k - 1]}: a quiet entrance, three bars of call then an open rest, every attack warned, phrase 2 from the phrase after half health`,
    fired(log, 0) === '' && warned && idle && rests && calls && phrase2 && fired(log, 9) !== fired(log, 1),
    JSON.stringify({ warned, idle, rests, calls, phrase2, p1: [1, 2, 3].map((b) => fired(log, b)), p2: [9, 10, 11].map((b) => fired(log, b)) }));
  const dmg = await run(`
    const b = s.boss, start = 72 * 16, out = {};
    s.onStep(start + 16 * 13);
    const hp0 = b.hp; s.damageBoss(10); out.shut = hp0 - b.hp;
    s.pshots.push({ kind: 'note', x: b.x - 8, y: b.y, vx: 300, vy: 0, dmg: 1 }); s.updatePlayerShots(0.001); out.soaked = s.pshots.length === 0;
    for (let k = start + 16 * 13 + 1; k <= start + 16 * 16; k++) s.onStep(k);
    s.eshots = [];
    const hp1 = b.hp; s.pshots.push({ kind: 'note', x: b.x - 6, y: b.y, vx: 300, vy: 0, dmg: 1 }); s.updatePlayerShots(0.001); out.open = hp1 - b.hp;
    return out;`);
  check(`  shut it soaks up shots and takes no damage; open, the core does`, dmg.shut === 0 && dmg.soaked && dmg.open === 1, JSON.stringify(dmg));
  await run(`s.draw();`);
  await evaluate(`${G}.scene.resume('stage'); ${G}.scene.pause('stage')`);
  await shot(`${k + 1}-boss-open`);
  await OWN[k](log);
}

// ---- The clear carries the run on: Stage II's boss down, Stage III starts with the score and the weapon. ----
await evaluate(`localStorage.clear()`);
await startStage(1);
await until_(72.05);
const carried = await run(`
  s.wave = 'sine'; s.level = 2; s.voices = 1; s.score = 1234;
  s.boss.move(3); s.boss.open = true; s.damageBoss(1e6);
  return s.clearT;`);
await run(`s.controls.read = () => (${NO_INPUT});`);
await evaluate(`${G}.scene.resume('stage')`);
await until(() => evaluate(`${S}.run?.stage === 2 && ${S}.beat.time > 0.2`), 12000).catch(() => {});
const next = await run(`return { stage: s.run.stage, name: s.stage.name, wave: s.wave, level: s.level, voices: s.voices, score: s.score, reached: localStorage.getItem('overtone-2-reached') };`);
check('clearing a stage starts the next, carrying the score, the waveform, its level and the Voices',
  carried === 0 && next.stage === 2 && next.name === 'DELAY' && next.wave === 'sine' && next.level === 2 && next.voices === 1 && next.score >= 1234 + 5000 && next.reached === '2',
  JSON.stringify(next));

// The last stage's clear goes to the title.
await startStage(4);
await until_(72.05);
await run(`s.boss.move(3); s.boss.open = true; s.damageBoss(1e6); s.controls.read = () => (${NO_INPUT});`);
await evaluate(`${G}.scene.resume('stage')`);
await until(() => evaluate(`${G}.scene.isActive('title')`), 12000).catch(() => {});
check('clearing Stage V goes to the title', await evaluate(`${G}.scene.isActive('title')`));

// ---- The title's stage select: every reached stage can be picked; a later one can't set the high score. ----
await sleep(400);
for (let k = 0; k < 4; k++) {
  await tap('ArrowRight');
  await sleep(120);
}
await shot('6-select');
await tap('Enter');
await until(() => evaluate(`${G}.scene.isActive('stage')`), 5000).catch(() => {});
const picked = await run(`return { stage: s.run.stage, eligible: s.run.eligible, name: s.stage.name };`);
check('the title can start Stage V once it has been reached; such a run sets no high score', picked.stage === 4 && picked.name === 'MASTER' && !picked.eligible, JSON.stringify(picked));
done();
