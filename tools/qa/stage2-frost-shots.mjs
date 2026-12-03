// DES-023 stage 2 (frost) before/after shots from the REAL in-game player camera, every area of the stage + the boss fight.
//   node tools/qa/stage2-frost-shots.mjs <base url of a dev server> <outDir> [--tag before|after] [--tiers medium,low] [--only a,b]
// The dev server is needed because the ninja rulesets only open there (?ruleset=ninja-roam-1&stage=2, loopback only).
// Same seed (1) and the same tick counts every run: ?offline&seed=1&q=<tier>&autostart&qafreeze&placeholder&party=0; the sim only
// advances through window.__synesQA.stepTicks; the player is moved by writing world.player (QA teleport, like stage1-shots.mjs).
// Boss moves: the script sets world.bossNext (the sim's own "forced next move" field) and steps until that move's warning is
// about 55% full. Output: <outDir>/<scene>-<tier>.png + report.json (draw calls, triangles, warnings on screen, errors).
// LIMITS: Chromium headless + SwiftShader (software GPU) on a PC container, not a phone.
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'x') : import.meta.url)('playwright')); }
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const valued = new Set(['--tag', '--tiers', '--only', '--size']);
const pos = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
const base = pos[0] || 'http://localhost:5173', outDir = pos[1] || 'tools/qa/out/stage2-frost';
const tag = opt('tag', 'run'), tiers = opt('tiers', 'medium').split(','), only = opt('only', '') ? opt('only').split(',') : null;
const [W, H] = opt('size', '844x390').split('x').map(Number);
fs.mkdirSync(outDir, { recursive: true });
const report = { tag, base, size: `${W}x${H}`, seed: 1, generatedAt: new Date().toISOString(), note: 'Chromium headless + SwiftShader on a PC container, not a real device', shots: [], notes: [], errors: [] };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(tier, extra = '') {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 1000, hasTouch: W < 1000 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${tier} ${extra}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404 \(Not Found\)/.test(m.text())) report.errors.push(`console ${tier}: ${m.text()}`); });
  await page.goto(`${base}/?ruleset=ninja-roam-1&stage=2&offline&seed=1&q=${tier}&autostart&qafreeze&placeholder&party=0${extra}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world, null, { timeout: 120000 });
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  return { ctx, page };
}
const step = (page, n, draw = true) => page.evaluate(([k, d]) => window.__synesQA.stepTicks(k, d), [n, draw]);
const tp = (page, x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => { const w = window.__synes.world, p = w.player; p.x = x; p.z = z; p.fx = 0; p.fz = -1; window.__synes.view.camYaw = yaw; }, [x, z, yaw]);
async function shoot(page, scene, tier, extra = {}) {
  // let the camera settle on the teleported player (frozen sim: frames still draw with dt from the stepper)
  await step(page, 1); await page.waitForTimeout(300);
  const info = await page.evaluate(() => {
    const v = window.__synes.view, w = window.__synes.world;
    v.renderer.info.reset(); v.renderer.info.autoReset = false;
    v.render(w, 1, 0); const i = v.renderer.info.render, out = { calls: i.calls, tris: i.triangles };
    v.renderer.info.autoReset = true;
    return { ...out, tick: w.tick, level: w.level.id, ruleset: w.ruleset, boss: w.bossStarted ? { state: w.boss.state, atk: w.boss.atk, hp: w.boss.hp, phase: w.phase } : null,
      tele: w.tele.map((t) => `${t.atk.id}:${t.shape}:${(1 - t.t / t.total).toFixed(2)}`) };
  });
  const name = `${scene}-${tier}`;
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  report.shots.push({ name, scene, tier, ...info, ...extra });
  console.log(name, info.calls, info.tris, info.tele.join(' '));
}
const want = (s) => !only || only.includes(s);

// ---------------------------------------------------------------- areas (DES-023 §2 table)
const AREAS = [
  ['a1-camp', '', 0, 1.5, 0],            // (1) ลานหิมะต้นทาง
  ['a2-creek', '', 3.5, -13, 0],         // (2) หุบน้ำแข็งคดเคี้ยว
  ['a3-lake', '', 2, -35.5, 0],          // (3) ทะเลสาบเยือกแข็ง (before the clearing wakes up)
  ['a3b-cave', '', -14, -42, 2.214],     // (3ข) ถ้ำผลึกน้ำแข็ง, camera turned toward the hollow
  ['a4-bridge', '&start=boss', 2, -53, 0], // (4) สะพานน้ำแข็ง (gate open: the boss-start variant)
  ['a4b-spring', '&start=boss', 2, -59.5, 0], // บ่อน้ำพุร้อน (จุดเซฟ)
  ['a5-arena', '&start=boss', 2, -74.2, 0], // (5) แท่นบอส, just outside the trigger
];
async function areas(tier) {
  for (const [scene, q, x, z, yaw] of AREAS) {
    if (!want(scene)) continue;
    const { ctx, page } = await open(tier, q);
    await tp(page, x, z, yaw); await step(page, 3);
    await shoot(page, scene, tier, { player: [x, z] });
    await ctx.close();
  }
}

// ---------------------------------------------------------------- boss fight
/** steps until a warning of one of `ids` is `fill` full (or `max` ticks); returns what it saw */
const until = (page, ids, fill, max) => page.evaluate(([ids, fill, max]) => {
  const w = window.__synes.world;
  for (let n = 0; n < max; n++) {
    const t = w.tele.find((x) => ids.includes(x.atk.id));
    if (t && 1 - t.t / t.total >= fill) { window.__synesQA.stepTicks(0); return { n, ok: true }; }
    w.player.hp = w.player.maxHp; // the QA player never falls: it only stands where it was put
    window.__synesQA.stepTicks(1, false);
  }
  window.__synesQA.stepTicks(0); return { n: max, ok: false };
}, [ids, fill, max]);
async function bossFight(tier) {
  const { ctx, page } = await open(tier, '&start=boss');
  await tp(page, 2, -79); await step(page, 2);
  // intro + keep the player alive and out of the way: it stands still where the QA put it (no bot)
  await page.evaluate(() => { const w = window.__synes.world; for (let n = 0; n < 75; n++) window.__synesQA.stepTicks(1, false); w.player.hp = w.player.maxHp; });
  const frost = await page.evaluate(() => window.__synes.world.ruleset === 'ninja-stage2-2');
  const moves = frost
    ? [['b1-s1-slam', ['glacier_slam'], 'glacier_slam', 0, 0.55], ['b1b-s1-ring', ['glacier_spikes'], 'glacier_slam', 0, 0.45], ['b2-s2-lances', ['ice_lances'], 'ice_lances', 0, 0.55],
      ['b3-s3-slide', ['glacier_slide'], 'glacier_slide', 0, 0.55], ['b4-s4-storm', ['shard_storm'], 'shard_storm', 0, 0.35],
      ['b5-s5-starfall', ['ice_starfall'], 'ice_starfall', 2, 0.5], ['b6-ult', ['heart_avalanche'], null, 3, 0.6]]
    : [['b1-sweep', ['sweep'], 'sweep', 0, 0.55], ['b2-slam', ['slam'], 'slam', 0, 0.55], ['b3-charge', ['charge'], 'charge', 0, 0.55], ['b4-shard', ['shard'], 'shard', 2, 0.5]];
  for (const [scene, ids, force, phase, fill] of moves) {
    if (!want(scene) && !want('boss')) continue;
    await page.evaluate(([force, phase]) => {
      const w = window.__synes.world, b = w.boss;
      w.player.hp = w.player.maxHp;
      if (phase >= 2 && w.phase < 2) { // let the phase change happen first (its roar), so a phase-2 move is shown in phase 2
        b.hp = Math.floor(b.maxHp * 0.45);
        for (let n = 0; n < 900 && !(w.phase === 2 && b.state === 'approach'); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
      }
      if (phase >= 3) { b.hp = Math.floor(b.maxHp * 0.24); }
      w.bossNext = force;
    }, [force, phase]);
    if (scene === 'b6-ult') { // the ult starts by itself under 25%; the QA player waits in the safe disc behind a pillar
      await until(page, ids, 0.05, 30 * 25);
      await page.evaluate(() => { const w = window.__synes.world, t = w.tele.find((x) => x.atk.id === 'heart_avalanche'); if (t) { w.player.x = t.safe[1].x; w.player.z = t.safe[1].z; } });
    }
    // (phase 2 / the ult start from the boss's own checks at the end of a move: step until the warning shows)
    const got = await until(page, ids, fill, 30 * 25);
    if (!got.ok) report.notes.push(`${scene} ${tier}: warning ${ids} not reached`);
    await shoot(page, scene, tier, { stepped: got.n });
    // let the move play out so the next one starts clean
    await page.evaluate(() => { const w = window.__synes.world; for (let n = 0; n < 150 && (w.tele.length || w.boss.state !== 'approach'); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } });
  }
  if (frost && (want('fx') || want('boss'))) { // the effects right after the warnings run out (DES-023 §3.4)
    const after = async (scene, force, ids, ticksAfter, prep) => {
      await page.evaluate(([force]) => { const w = window.__synes.world; w.player.hp = w.player.maxHp; w.bossNext = force; }, [force]);
      const got = await until(page, ids, 0.05, 30 * 25);
      if (prep) await page.evaluate(prep);
      // until every warning of the move has run out, then the effect's own ticks
      await page.evaluate(([ids, n]) => { const w = window.__synes.world; for (let i = 0; i < 300 && w.tele.some((t) => ids.includes(t.atk.id)); i++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } window.__synesQA.stepTicks(0); }, [ids, ticksAfter]);
      if (!got.ok) report.notes.push(`${scene} ${tier}: not reached`);
      await shoot(page, scene, tier, {});
      await page.evaluate(() => { const w = window.__synes.world; for (let n = 0; n < 150 && (w.tele.length || w.boss.state !== 'approach'); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } });
    };
    await after('fx1-spikes', 'glacier_slam', ['glacier_spikes'], 4, null);
    await after('fx2-lances', 'ice_lances', ['ice_lances'], 4, null);
    await after('fx3-storm', 'shard_storm', ['shard_storm'], 4, null);
  }
  await ctx.close();
}

/** DES-023 phase 2 and the ult's landing (frost only): the change of phase (armour burst, the storm starts) and the avalanche */
async function bossBig(tier) {
  const { ctx, page } = await open(tier, '&start=boss');
  if (!(await page.evaluate(() => window.__synes.world.ruleset === 'ninja-stage2-2'))) { await ctx.close(); return; }
  await tp(page, 2, -79); await step(page, 2);
  await page.evaluate(() => { const w = window.__synes.world; for (let n = 0; n < 75; n++) window.__synesQA.stepTicks(1, false); w.boss.hp = Math.floor(w.boss.maxHp * 0.49); });
  if (want('b0-phase2') || want('boss')) {
    const n = await page.evaluate(() => { const w = window.__synes.world; let n = 0; for (; n < 600 && w.phase < 2; n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } for (let i = 0; i < 12; i++) window.__synesQA.stepTicks(1, false); window.__synesQA.stepTicks(0); return n; });
    await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__synesQA.stepTicks(1, false); window.__synesQA.stepTicks(0); }); // the storm builds up (picture: 1.3 s)
    await shoot(page, 'b0-phase2', tier, { stepped: n });
  }
  if (want('fx4-avalanche') || want('boss')) {
    await page.evaluate(() => { const w = window.__synes.world; w.boss.hp = Math.floor(w.boss.maxHp * 0.24); });
    await until(page, ['heart_avalanche'], 0.05, 30 * 25);
    await page.evaluate(() => { const w = window.__synes.world, t = w.tele.find((x) => x.atk.id === 'heart_avalanche'); if (t) { w.player.x = t.safe[1].x; w.player.z = t.safe[1].z; } });
    await until(page, ['heart_avalanche'], 0.99, 30 * 6);
    await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__synesQA.stepTicks(1, false); window.__synesQA.stepTicks(0); });
    await shoot(page, 'fx4-avalanche', tier, {});
  }
  await ctx.close();
}

for (const tier of tiers) { await areas(tier); await bossFight(tier); await bossBig(tier); }
fs.writeFileSync(path.join(outDir, `report-${tag}.json`), JSON.stringify(report, null, 1));
console.log('errors', report.errors.length, report.errors.slice(0, 6));
await browser.close();
