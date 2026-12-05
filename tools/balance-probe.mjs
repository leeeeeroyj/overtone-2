// The balance probe (criterion 4): the attract pilot plays each stage from bar 0 through its boss, mortal, with 99
// ships, on a hand-stepped clock at 60 frames a second. It asserts the chaos cap: at most 10 enemies on screen at
// once throughout; at most 24 enemy shots before the boss; in the boss fight, at most 30, and no more than 2 s in all
// over 24. Each boss starts at half health, as in attract mode, so the fight measured is the half in phrase 2, the
// densest (a slow pilot would otherwise never see it). It reports what made each peak, the ships lost and how far the
// boss fell.
// Usage: node tools/balance-probe.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'balance-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5274, debugPort: 9384, width: 1664, height: 912 });
const { evaluate, until, check, done } = t;
const G = '__overtone2';
const S = `${G}.scene.getScene('stage')`;
const run = (body) => evaluate(`(async () => { const s = ${S}; ${body} })()`);
const FOES = 10, SHOTS = 24, BOSS_PEAK = 30, BOSS_OVER = 2, LAST_BAR = 110;

await until(() => evaluate(`!!(window.${G} && ${G}.scene.isActive('title'))`));
await evaluate(`localStorage.clear()`);
await sleep(500);

const stage = async (k) => {
  await evaluate(`(async () => { const { newRun } = await import('/src/run.ts');
    const sc = ${G}.scene; for (const n of ['stage', 'hud']) if (sc.isActive(n) || sc.isPaused(n)) sc.stop(n);
    sc.start('stage', { run: newRun(${k}) }); sc.stop('title'); })()`);
  await until(() => evaluate(`${G}.scene.isActive('stage') && ${S}.run?.stage === ${k} && ${S}.beat.time > 0.3`));
  await evaluate(`${G}.scene.pause('stage')`);
  await run(`
    const { Pilot } = await import('/src/pilot.ts');
    Object.defineProperty(s.synth, 'running', { get: () => false, configurable: true });
    s.controls = new Pilot(s); s.ships = 99;
    const part = () => ({ foes: 0, shots: 0, over: 0 });
    window.__bal = { before: part(), boss: part(), deaths: 0, ships: s.ships };`);
  for (let chunk = 0; chunk < 200; chunk++) {
    const finished = await run(`
      const p = window.__bal, end = ${LAST_BAR} * 4 * s.beat.spb, bar = () => +(s.beat.time / 4 / s.beat.spb).toFixed(2);
      for (let k = 0; k < 600; k++) {
        if (s.clearT >= 0 || s.beat.time >= end) return true;
        s.update(0, 1000 / 60);
        if (s.boss && !p.halved) { s.boss.hp = Math.ceil(s.boss.maxHp / 2); p.halved = true; }
        if (s.boss?.phrase === 2) p.phrase2 = true;
        if (s.ships < p.ships) p.deaths += p.ships - s.ships;
        p.ships = s.ships;
        const q = s.boss ? p.boss : p.before, on = s.foes.filter((f) => !f.dead && f.x > -8 && f.x < 424), n = s.eshots.length;
        if (on.length > q.foes) [q.foes, q.foesAt, q.foesMix] = [on.length, bar(), on.map((f) => f.kind).join()];
        if (n > q.shots) [q.shots, q.shotsAt, q.phrase, q.mix] = [n, bar(), s.boss?.phrase, s.eshots.reduce((m, e) => ({ ...m, [e.kind]: (m[e.kind] ?? 0) + 1 }), {})];
        if (n > ${SHOTS}) q.over += 1 / 60;
      }
      return false;`);
    if (finished) break;
  }
  return run(`const p = window.__bal; p.before.over = +p.before.over.toFixed(1); p.boss.over = +p.boss.over.toFixed(1);
    return { ...p, bossDown: s.clearT >= 0, bossHealth: s.boss ? +(Math.max(0, s.boss.hp) / s.boss.maxHp).toFixed(2) : null, bar: +(s.beat.time / 4 / s.beat.spb).toFixed(1) };`);
};

for (let k = 0; k < 5; k++) {
  const r = await stage(k), n = ['I', 'II', 'III', 'IV', 'V'][k];
  console.log(`Stage ${n}: ${JSON.stringify(r)}`);
  check(`Stage ${n}, before the boss: at most ${FOES} enemies and ${SHOTS} shots`, r.before.foes <= FOES && r.before.shots <= SHOTS, JSON.stringify(r.before));
  check(`Stage ${n}, the boss fight: at most ${FOES} enemies, ${BOSS_PEAK} shots, and ${BOSS_OVER} s over ${SHOTS}`,
    r.phrase2 && r.boss.foes <= FOES && r.boss.shots <= BOSS_PEAK && r.boss.over <= BOSS_OVER, JSON.stringify({ ...r.boss, phrase2: !!r.phrase2 }));
}

await done();
