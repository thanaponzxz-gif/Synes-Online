// Lifecycle of the crab picture (DES-010 §5.3 item 8) and its fallback:
//  A. 20 x (new round -> into the arena -> phase 2 -> death) with the crab, against the same 20 rounds with `?boss=old`:
//     one live instance at any time, and (DES-010 §11.5) a check BY OWNER after every restart: every geometry / material / texture /
//     bone texture that was ever under a node of the crab, the hero or their effect batches is either still in the scene (a shared
//     cache: the same set every round after the warm-up) or has been disposed. One that is neither is a leak of ours and fails.
//     What the level's own nodes leave behind is listed apart, by name, with either boss: it is not the crab's and is not hidden in a
//     tolerance. Textures and programs must not grow more than with the old boss.
//  B. a wrong file (the two-clip C0 preview pair served as the boss) is refused: the old boss stays, and the label says so.
//     Needs a second dev server whose boss stem is the C0 pair:  SYNES_BOSS_STEM=mon_boss_crab_preview_v01 ... --port 5182
// Usage: node tools/qa/crab-lifecycle.mjs [http://localhost:5181] [http://localhost:5182 | none] [rounds=20]
// Emulated Chromium + SwiftShader on a PC: not a phone result.
import fs from 'node:fs';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const base = process.argv[2] || 'http://localhost:5181';
const wrong = process.argv[3] || 'none';
const rounds = +(process.argv[4] || 20);
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });

async function open(url, crab) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction((c) => window.__synes?.state === 'playing' && (!c || window.__crabBoss), crab, { timeout: 120000 });
  return { ctx, page, errors };
}
const mem = (page) => page.evaluate(() => { const i = window.__synes.view.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0 }; });
/** one round: walk in, wait for the fight, phase 2 by hand, a few frames of it, death by hand (as the sim's own death sets it), restart */
async function round(page) {
  await page.evaluate(async () => {
    const S = window.__synes, frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); f(); });
    const w = S.world, t = w.level.boss.trigger;
    w.player.x = t.x; w.player.z = t.z;
    for (let i = 0; i < 200 && !w.bossStarted; i++) await frames(1);
    for (let i = 0; i < 400 && w.boss.state === 'intro'; i++) { w.player.hp = w.player.maxHp; await frames(1); }
    w.boss.hp = Math.floor(w.boss.maxHp * 0.4);
    for (let i = 0; i < 25; i++) { w.player.hp = w.player.maxHp; await frames(1); }
    const b = w.boss; b.hp = 0; b.alive = false; b.deadT = 0; b.state = 'dead'; w.tele = w.tele.filter((x) => x.owner !== b.id);
    await frames(12);
  });
  await page.click('#btn-pause'); await page.click('#btn-restart');
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world.tick < 30, null, { timeout: 60000 });
  await page.waitForTimeout(120);
}

/** registers every resource in the scene by owner and returns what is left of earlier rounds (see the head of this file) */
const scan = (page, n) => page.evaluate((round) => {
  const OWNED = ['crab-boss', 'crab-fx-lines', 'crab-fx-shards', 'seyrin-hero', 'ninja-fx', 'ninja-fx-notes'];
  const R = (window.__own ??= new Map()), now = new Set();
  const see = (res, kind, owner, label) => {
    if (!res) return;
    now.add(res.uuid);
    if (R.has(res.uuid)) return;
    const e = { kind, owner, label, disposed: false, round };
    R.set(res.uuid, e);
    res.addEventListener?.('dispose', () => { e.disposed = true; });
  };
  window.__synes.view.scene.traverse((o) => {
    if (!o.geometry && !o.material) return;
    let owner = 'level', label = o.name;
    for (let p = o; p; p = p.parent) { if (OWNED.includes(p.name)) { owner = p.name; break; } if (!label && p.name) label = p.name + '/'; }
    label = `${label || o.type} v${o.geometry?.attributes?.position?.count ?? 0}`;
    see(o.geometry, 'geometry', owner, label);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      see(m, 'material', owner, label);
      if (m) for (const v of Object.values(m)) if (v && v.isTexture) see(v, 'texture', owner, label);
    }
    if (o.skeleton?.boneTexture) see(o.skeleton.boneTexture, 'boneTexture', owner, label);
  });
  const left = { ours: [], level: {}, shared: 0, levelLeft: 0 };
  for (const [id, e] of R) {
    if (now.has(id)) { if (e.owner !== 'level') left.shared++; continue; }
    if (e.disposed) continue;
    if (e.owner !== 'level') left.ours.push(`${e.owner} ${e.kind} ${e.label} (round ${e.round})`);
    else if (e.kind === 'geometry') { left.levelLeft++; left.level[e.label] = (left.level[e.label] ?? 0) + 1; }
  }
  return left;
}, n);

const q = '/?ruleset=ninja-roam-1&offline&autostart&seed=7&start=boss';
const grow = {};
for (const which of ['old', 'crab']) {
  const { ctx, page, errors } = await open(base + q + (which === 'old' ? '&boss=old' : ''), which === 'crab');
  await round(page); // the first round settles one-time allocations
  const a = await mem(page), live = [], own = [await scan(page, 0)];
  let mid = a;
  for (let i = 0; i < rounds; i++) { await round(page); own.push(await scan(page, i + 1)); if (i + 1 === rounds >> 1) mid = await mem(page); if (which === 'crab') live.push(await page.evaluate(() => window.__crabBoss.snapshot().live)); }
  const b = await mem(page);
  // (numbers over the second half, for the report: the first half mixes one-time uploads with what a round leaves behind)
  grow[which] = { geometries: b.geometries - mid.geometries, textures: b.textures - mid.textures, programs: b.programs - mid.programs };
  const last = own[own.length - 1], ours = own.flatMap((o) => o.ours), shared = own.slice(1).map((o) => o.shared);
  check(`${which}: after every one of ${rounds} restarts, nothing of the crab / hero / effect batches is left undisposed outside the scene`, ours.length === 0, [...new Set(ours)].slice(0, 6).join(' | '));
  check(`${which}: the resources of ours that stay in the scene (shared caches, batches) are the same number every round after the warm-up`, shared.every((n) => n === shared[0]), `counts: ${[...new Set(shared)].join(', ')}`);
  console.log(`INFO  ${which}: level pieces left by the level's own nodes (not ours; separate, older issue): ${own.map((o) => o.levelLeft).join(' ')} geometries per scan; at the end by name: ${Object.entries(last.level).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, v]) => `${k} x${v}`).join(', ')}`);
  console.log(`${which}: over ${rounds} rounds  geometries ${a.geometries} -> ${b.geometries} · textures ${a.textures} -> ${b.textures} · programs ${a.programs} -> ${b.programs} · at half: ${mid.geometries} geo ${mid.textures} tex ${mid.programs} prog`);
  if (which === 'crab') {
    check(`crab: one live instance after every one of ${rounds} restarts`, live.every((n) => n === 1), `live counts: ${[...new Set(live)].join(', ')}`);
    const s = await page.evaluate(() => window.__crabBoss.snapshot());
    check('crab: still loaded and accepted after the restarts', s.loaded && s.accepted);
  }
  check(`${which}: no page errors over ${rounds} rounds`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}
// Textures and programs: never more than with the old boss. Geometries in the renderer's counter are reported as numbers only: with
// either boss the counter grows by the level's own pieces (listed above by name), and how many of them were uploaded depends on what
// came on screen. The "two per round" allowance of round 2 was not approved (DES-010 §11.5) and is gone: ours are judged by owner above.
check(`crab: textures and programs grow no more than with the old boss over the last ${rounds - (rounds >> 1)} rounds`, grow.crab.textures <= grow.old.textures && grow.crab.programs <= grow.old.programs,
  `crab +${grow.crab.textures} tex +${grow.crab.programs} prog · old +${grow.old.textures} tex +${grow.old.programs} prog`);
console.log(`INFO  renderer geometry counter over the last ${rounds - (rounds >> 1)} rounds: crab +${grow.crab.geometries} · old +${grow.old.geometries} (not a pass/fail line)`);

if (wrong !== 'none') {
  const { ctx, page, errors } = await open(wrong + q, true);
  const s = await page.evaluate(() => ({ snap: window.__crabBoss.snapshot(), label: document.querySelector('#boss-qa')?.textContent ?? '', who: document.querySelector('#top-left .who')?.textContent ?? '', oldVisible: (() => { const S = window.__synes; return S.view.actorNode(S.world.boss.id).visible; })(), crabInScene: !!window.__synes.view.scene.getObjectByName('crab-boss') }));
  check('wrong file (C0 two-clip pair as the boss): refused', s.snap.loaded === false, s.snap.why);
  check('wrong file: the old boss stays on screen and no crab is in the scene', s.oldVisible === true && !s.crabInScene);
  check('wrong file: the pause menu line and the name row say it is the fallback', /สำรอง/.test(s.label) && /สำรอง/.test(s.who), `${s.label} · name row: ${s.who}`);
  check('wrong file: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
} else console.log('NOTE  wrong-file run skipped (no second dev server given)');
await browser.close();
const fail = results.filter((r) => !r).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
