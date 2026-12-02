// W2-G round 2 / BP4: the boss presentation must not change gameplay or result timing. Run the same scripted boss fight (same seed, same
// per-tick inputs: QA state edits to reach the stun / phase 2 / the last hit) with the flag OFF and ON (and ON + `bossfxafter=1`), hash the
// sim state after EVERY tick, and compare: tick of every sim event, tick of `victory` / world.finished, and the whole hash sequence.
// Usage: node tools/qa/bossfx-sameSim.mjs <base> <outJson> [seed=11]
import fs from 'node:fs';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5305', out = 'tools/qa/out/bossfx-samesim.json', seed = '11'] = process.argv.slice(2);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const MODES = { off: '', on: '&bossfx=v2', 'on+after': '&bossfx=v2&bossfxafter=1' };

async function run(mode) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${base}/?offline&seed=${seed}&start=boss&q=medium&autostart&qafreeze${MODES[mode]}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 90000 });
  await page.addStyleTag({ content: '#victory, #defeat { display: none !important; }' });
  const r = await page.evaluate(() => {
    const S = window.__synes, w = S.world, Q = window.__synesQA;
    const hash = () => {
      const f = (n) => Math.round(n * 1e4);
      const a = [w.tick, f(w.player.x), f(w.player.z), w.player.hp, w.player.state, f(w.boss.x), f(w.boss.z), w.boss.hp, w.boss.state, w.phase, w.tele.length, w.finished ? 1 : 0, w.victory ? 1 : 0, w.pillars.map((p) => (p.alive ? 1 : 0)).join(''), w.actors.length, w.actors.filter((x) => x.alive).length];
      let h = 2166136261; for (const c of JSON.stringify(a)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h;
    };
    const seq = [], evs = [];
    const orig = S.view.onEvents.bind(S.view);
    S.view.onEvents = (e, ww) => { for (const x of e) evs.push([w.tick, x.t]); return orig(e, ww); };
    const step = (each) => { if (each) each(w); Q.stepTicks(1, false); seq.push(hash()); };
    // 1) walk into the arena, 2) lure into the pillar, 3) stun -> boss HP 500 (phase 2), 4) phase-2 warning, 5) boss HP 1 and attack until it falls
    for (let i = 0; i < 600 && !w.bossStarted; i++) { w.player.hp = w.player.maxHp = 99999; step((w) => { w.player.x = -2; w.player.z = -70; }); }
    const put = (w) => { w.player.hp = w.player.maxHp = 99999; w.player.x = 5.4; w.player.z = -68.7; w.player.fx = -0.6; w.player.fz = -0.8; };
    for (let i = 0; i < 30 * 8 && !w.tele.some((t) => 1 - t.t / t.total >= 0.5); i++) step(put);
    for (let i = 0; i < 30 * 6 && w.boss.state !== 'stunned'; i++) step(put);
    w.boss.hp = 500;
    for (let i = 0; i < 30 * 8 && w.phase !== 2; i++) step((w) => { w.player.hp = w.player.maxHp = 99999; });
    for (let i = 0; i < 40; i++) step((w) => { w.player.hp = w.player.maxHp = 99999; });
    w.boss.hp = 1;
    let fin = -1;
    for (let i = 0; i < 160 && !w.finished; i++) {
      step((w) => { w.player.hp = w.player.maxHp = 99999; const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; if (i % 8 === 0) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); } });
    }
    fin = w.tick;
    for (let i = 0; i < 30; i++) step(); // a second after the end: the sim stays put
    return { seq, evs, finishedTick: fin, finished: w.finished, victory: w.victory, finalTick: w.tick, boss: [w.boss.hp, w.boss.alive], player: [w.player.hp] };
  });
  await ctx.close();
  return r;
}
const R = {};
for (const m of Object.keys(MODES)) { R[m] = await run(m); console.log(m, 'ticks', R[m].seq.length, 'finishedTick', R[m].finishedTick, 'victory', R[m].victory, 'events', R[m].evs.length); }
const same = (a, b) => ({
  hashSequenceEqual: a.seq.length === b.seq.length && a.seq.every((x, i) => x === b.seq[i]),
  firstDiffTick: a.seq.findIndex((x, i) => x !== b.seq[i]),
  eventsEqual: JSON.stringify(a.evs) === JSON.stringify(b.evs),
  finishedTickEqual: a.finishedTick === b.finishedTick, victoryTick: a.evs.find((e) => e[1] === 'victory')?.[0] ?? null, victoryTickOther: b.evs.find((e) => e[1] === 'victory')?.[0] ?? null,
  finalEqual: a.finalTick === b.finalTick && a.victory === b.victory,
});
const summary = { seed, ticks: R.off.seq.length, offVsOn: same(R.off, R.on), offVsOnAfter: same(R.off, R['on+after']), eventKinds: [...new Set(R.off.evs.map((e) => e[1]))], victoryTickOff: R.off.evs.find((e) => e[1] === 'victory')?.[0] };
console.log(JSON.stringify(summary, null, 1));
fs.writeFileSync(out, JSON.stringify({ summary, runs: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, { ...v, seq: undefined, seqLen: v.seq.length }])) }, null, 1));
await browser.close();
