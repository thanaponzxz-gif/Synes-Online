// In-game look at the crab boss walk (owner order 2026-12-04: every leg moves on its own, out of step, like a real crab).
// Two private builds of the SAME commit are compared, A = old crab file, B = new crab file, each served on this machine only.
// Same seed, same scene, same game camera at 844x390. The sim is frozen (?qafreeze) and stepped tick by tick, so A and B see the
// very same world on every frame; only the boss picture differs.
//   node tools/qa/crab-gait.mjs [A=http://127.0.0.1:8105] [B=http://127.0.0.1:8106] [outDir=tools/qa/out/crab-gait] [low|medium] [--skip-fight] [--skip-clips]
// Writes into outDir (a private REVIEW model: keep the pictures out of git unless the owner says otherwise):
//   gait.json                      per walk tick: height of each ankle above its lowest point in the cycle, feet up, lift-offs
//   strip-walk-front.png           walk ticks 0,3,..,21 as the fight shows the boss (facing the player); top row A, bottom row B
//   strip-walk-side.png            the same, the boss turned side-on to the camera
//   strip-slowmo-side.png          every walk tick 0..23, side-on: A (two rows of 12) above B (two rows of 12)
//   strip-idle.png                 idle ticks 0,12,24,36, A over B
//   clip-walk-1x.webm              A | B side by side: the boss really walks toward the player for 5 s (one tick per frame, 30 fps = real time)
//   clip-walk-slow.webm            the same frames, cropped around the crab, at quarter speed
//   fight.json                     bot fight (seed 1) to the end with each file: same ticks, same warnings, the bot wins, no page error
// Emulated Chromium + SwiftShader on a PC: not a phone result.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), flags = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')));
const A = args[0] || 'http://127.0.0.1:8105', B = args[1] || 'http://127.0.0.1:8106';
const out = path.resolve(args[2] || 'tools/qa/out/crab-gait'), tier = args[3] || 'medium';
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const LEGS = ['fl', 'fr', 'bl', 'br'];
const UP_M = 0.02; // an ankle more than 2 cm above its lowest point of the cycle counts as "in the air"

async function open(base, query) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(600000);
  await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch { /* storage blocked */ } }, tier);
  await page.goto(`${base}/?ruleset=ninja-roam-1&offline&autostart&qafreeze&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__crabBoss?.snapshot().loaded, null, { timeout: 180000 });
  return { ctx, page, errors };
}

/** walk the player into the arena and step until the boss intro is over (player kept alive) */
async function pastIntro(page) {
  return page.evaluate(() => {
    const S = window.__synes, w = S.world, Q = window.__synesQA, t = w.level.boss.trigger;
    w.player.x = t.x; w.player.z = t.z;
    for (let i = 0; i < 600 && !w.bossStarted; i++) { w.player.hp = w.player.maxHp; Q.stepTicks(1, false); }
    for (let i = 0; i < 900 && w.boss.state === 'intro'; i++) { w.player.hp = w.player.maxHp; Q.stepTicks(1, false); }
    Q.stepTicks(0, true);
    const s = window.__crabBoss.snapshot();
    return { tick: w.tick, state: w.boss.state, boss: [w.boss.x, w.boss.z], sha256: s.stats.sha256, bytes: s.stats.bytes, joints: s.stats.joints, tris: s.stats.tris, accepted: s.accepted, failed: s.failedChecks };
  });
}

/** hold the scene still (as tools/qa/crab-pose.mjs): player 4.5 m in front of the boss; the boss faces the player (front) or +x (side) */
async function pin(page, view) {
  await page.evaluate((view) => {
    const S = window.__synes, w = S.world, Q = window.__synesQA;
    window.__pin = () => {
      const b = w.boss; w.player.hp = w.player.maxHp; w.player.x = -2; w.player.z = -72; w.player.fx = 0; w.player.fz = -1;
      b.x = -2; b.z = -76.5; b.fx = view === 'side' ? 1 : 0; b.fz = view === 'side' ? 0 : 1; b.state = 'recover'; b.st = 5; b.atk = ''; b.hp = b.maxHp;
      w.tele = w.tele.filter((x) => x.owner !== b.id);
    };
    for (let i = 0; i < 90; i++) { window.__pin(); Q.stepTicks(1, true); } // the camera and the boss's turn settle
  }, view);
}

/** clip ticks held one by one: a crop of the game frame around the boss (fixed in screen space), and the ankle heights */
async function holdFrames(page, clip, ticks, cropW, cropH) {
  return page.evaluate(([clip, ticks, cropW, cropH]) => {
    const S = window.__synes, w = S.world, Q = window.__synesQA, r = S.view.renderer, cv = r.domElement, pr = cv.width / cv.clientWidth;
    const crab = S.view.scene.getObjectByName('crab-boss'), feet = {};
    crab.traverse((o) => { const m = /^leg_(fl|fr|bl|br)_foot$/.exec(o.name); if (m && o.isBone) feet[m[1]] = o; });
    const prj = { x: 0, y: 0, vis: true }; S.view.project(w.boss.x, 1.0, w.boss.z, prj);
    const cx = prj.x * pr, cy = prj.y * pr, cw = cropW * pr, ch = cropH * pr;
    const frames = [];
    for (const k of ticks) {
      window.__pin(); window.__crabBoss.hold(clip, k); Q.stepTicks(0, true);
      const c = document.createElement('canvas'); c.width = cropW; c.height = cropH;
      c.getContext('2d').drawImage(cv, cx - cw / 2, cy - ch * 0.55, cw, ch, 0, 0, cropW, cropH);
      const y = {}; for (const [n, b] of Object.entries(feet)) { b.updateWorldMatrix(true, false); y[n] = b.matrixWorld.elements[13]; } // world metres
      frames.push({ k, png: c.toDataURL('image/png'), y });
    }
    window.__crabBoss.hold(null);
    return { frames, feetFound: Object.keys(feet).sort() };
  }, [clip, ticks, cropW, cropH]);
}

/** the real walk: the boss walks toward a player standing 10 m away (it may not attack meanwhile); one frame per sim tick */
async function walkFrames(page, n) {
  return page.evaluate((n) => {
    const S = window.__synes, w = S.world, Q = window.__synesQA, r = S.view.renderer, cv = r.domElement, pr = cv.width / cv.clientWidth, b = w.boss;
    w.tele = w.tele.filter((x) => x.owner !== b.id);
    const px = b.x, pz = b.z + 10;
    const keep = () => { w.player.hp = w.player.maxHp; w.player.x = px; w.player.z = pz; w.player.fx = 0; w.player.fz = -1; if (b.state === 'approach' || b.state === 'recover') { b.state = 'approach'; b.st = Math.max(b.st, 0.5); b.atk = ''; } };
    for (let i = 0; i < 45; i++) { keep(); b.x = px; b.z = pz - 10; Q.stepTicks(1, true); } // the camera settles on the player, the boss waits 10 m away
    window.__crabBoss.cpuReset();
    const full = [], crop = [], states = [], prj = { x: 0, y: 0, vis: true };
    for (let i = 0; i < n; i++) {
      keep(); Q.stepTicks(1, true);
      full.push(cv.toDataURL('image/jpeg', 0.88));
      S.view.project(b.x, 1.0, b.z, prj);
      const c = document.createElement('canvas'); c.width = 540; c.height = 390;
      c.getContext('2d').drawImage(cv, prj.x * pr - 180 * pr, prj.y * pr - 150 * pr, 360 * pr, 260 * pr, 0, 0, 540, 390);
      crop.push(c.toDataURL('image/jpeg', 0.9));
      states.push(b.state);
    }
    const calls = window.__crabBoss.calls(), cpu = window.__crabBoss.cpu();
    return { full, crop, walkedTicks: states.filter((s) => s === 'approach').length, end: [b.x, b.z], calls, cpu };
  }, n);
}

/** bot fight to the end: digest of every tick's warnings + the result */
async function fight(base) {
  const { ctx, page, errors } = await open(base, 'seed=1&start=boss&bot=1&botskills=1');
  await page.evaluate(() => {
    const w = window.__synes.world, step = w.step.bind(w), D = (window.__fight = { h: 2166136261, teles: new Set(), ticks: 0 });
    const mix = (s) => { for (let i = 0; i < s.length; i++) { D.h ^= s.charCodeAt(i); D.h = Math.imul(D.h, 16777619) >>> 0; } };
    w.step = (inp) => { const e = step(inp); D.ticks++; mix(JSON.stringify(w.tele.map((t) => [t.id, t.atk.id, +t.x.toFixed(4), +t.z.toFixed(4), +t.t.toFixed(4)]))); for (const t of w.tele) D.teles.add(t.id); return e; };
  });
  let res = null;
  for (let chunk = 0; chunk < 40 && !res; chunk++) {
    res = await page.evaluate(() => {
      const w = window.__synes.world, Q = window.__synesQA;
      for (let i = 0; i < 300 && !w.finished; i += 10) Q.stepTicks(10, true);
      if (!w.finished) return null;
      const D = window.__fight;
      return { finished: w.finished, victory: w.victory, tick: w.tick, playerHp: w.player.hp, bossHp: w.boss.hp, phase: w.phase, warnings: D.teles.size, warningDigest: D.h.toString(16), stats: w.stats, crab: window.__crabBoss.snapshot().stats.sha256 };
    });
  }
  await ctx.close();
  return { ...(res ?? { finished: false }), errors };
}

async function run(base, label) {
  const r = { label, base, errors: [] };
  // ---- held poses: gait table + strips
  for (const view of ['front', 'side']) {
    const { ctx, page, errors } = await open(base, 'seed=7&start=boss');
    r.info = await pastIntro(page);
    await pin(page, view);
    const walk = await holdFrames(page, 'walk', Array.from({ length: 24 }, (_, k) => k), 300, 230);
    r[view] = walk.frames;
    if (view === 'side') r.idle = (await holdFrames(page, 'idle', [0, 12, 24, 36], 300, 230)).frames;
    r.feetFound = walk.feetFound;
    r.errors.push(...errors);
    await ctx.close();
  }
  // ---- real walk frames
  if (!flags.has('--skip-clips')) {
    const { ctx, page, errors } = await open(base, 'seed=7&start=boss');
    await pastIntro(page);
    r.walk = await walkFrames(page, 150);
    r.errors.push(...errors);
    await ctx.close();
  }
  if (!flags.has('--skip-fight')) r.fight = await fight(base);
  return r;
}

function gait(frames) {
  const lo = {}, rows = [];
  for (const l of LEGS) lo[l] = Math.min(...frames.map((f) => f.y[l]));
  for (const f of frames) {
    const h = Object.fromEntries(LEGS.map((l) => [l, f.y[l] - lo[l]]));
    rows.push({ k: f.k, h, up: LEGS.filter((l) => h[l] > UP_M) });
  }
  const lifts = [], lands = [];
  for (let i = 0; i < rows.length; i++) {
    const prev = rows[(i + rows.length - 1) % rows.length];
    lifts.push(rows[i].up.filter((l) => !prev.up.includes(l)));
    lands.push(prev.up.filter((l) => !rows[i].up.includes(l)));
  }
  return { rows, lifts, lands, maxUp: Math.max(...rows.map((r) => r.up.length)), sameTickLifts: lifts.filter((x) => x.length > 1).length, sameTickLands: lands.filter((x) => x.length > 1).length,
    sameHeightPairs: LEGS.flatMap((a, i) => LEGS.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => rows.every((r) => Math.abs(r.h[a] - r.h[b]) < 0.003)).map((p) => p.join('+')) };
}

/** compose pictures in a throw-away page: rows of data-URL cells with a label at the left of each row */
async function compose(rows, cellW, cellH, dest) {
  const pg = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const png = await pg.evaluate(async ([rows, cellW, cellH]) => {
    const labelW = 120, cols = Math.max(...rows.map((r) => r.cells.length));
    const c = document.createElement('canvas'); c.width = labelW + cols * cellW; c.height = rows.length * (cellH + 18); const g = c.getContext('2d');
    g.fillStyle = '#171526'; g.fillRect(0, 0, c.width, c.height);
    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    for (let ri = 0; ri < rows.length; ri++) {
      const y = ri * (cellH + 18);
      g.fillStyle = '#ffffff'; g.font = 'bold 15px sans-serif'; g.fillText(rows[ri].label, 8, y + 18 + cellH / 2);
      for (let ci = 0; ci < rows[ri].cells.length; ci++) {
        const cell = rows[ri].cells[ci]; g.drawImage(await load(cell.png), labelW + ci * cellW, y + 18, cellW, cellH);
        g.fillStyle = '#ffc857'; g.font = '13px monospace'; g.fillText(cell.caption, labelW + ci * cellW + 4, y + 14);
      }
    }
    return c.toDataURL('image/png');
  }, [rows, cellW, cellH]);
  fs.writeFileSync(dest, Buffer.from(png.split(',')[1], 'base64'));
  await pg.close();
}

/** play still frames into a canvas + MediaRecorder (a throw-away page) and save the webm; frame i is shown at i * frameS seconds */
async function video(framesL, framesR, w, h, frameS, labels, dest) {
  const pg = await browser.newPage({ viewport: { width: 2 * w, height: h } });
  pg.setDefaultTimeout(600000);
  await pg.evaluate(() => { window.__fr = []; });
  for (let i = 0; i < framesL.length; i += 20) await pg.evaluate((add) => { window.__fr.push(...add); }, framesL.slice(i, i + 20).map((l, j) => [l, framesR[i + j]]));
  const info = await pg.evaluate(async ([w, h, frameS, labels]) => {
    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    const imgs = []; for (const [l, r] of window.__fr) imgs.push([await load(l), await load(r)]);
    const c = document.createElement('canvas'); c.width = 2 * w; c.height = h; document.body.appendChild(c); const g = c.getContext('2d');
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 6000000 }), chunks = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const draw = (k) => {
      g.drawImage(imgs[k][0], 0, 0, w, h); g.drawImage(imgs[k][1], w, 0, w, h);
      g.fillStyle = 'rgba(23,21,38,.8)'; g.fillRect(0, 0, 210, 26); g.fillRect(w, 0, 210, 26);
      g.fillStyle = '#ffc857'; g.font = 'bold 16px sans-serif'; g.fillText(labels[0], 8, 19); g.fillText(labels[1], w + 8, 19);
      g.fillStyle = '#ffffff'; g.fillRect(w - 1, 0, 2, h);
    };
    draw(0); mr.start(500);
    const t0 = performance.now(); let k = 0;
    await new Promise((done) => { const tick = () => { const now = (performance.now() - t0) / 1000; let drawn = -1; while (k < imgs.length && k * frameS <= now) drawn = k++; if (drawn >= 0) draw(drawn); if (k >= imgs.length) { setTimeout(done, 500); return; } requestAnimationFrame(tick); }; tick(); });
    await new Promise((r) => { mr.onstop = r; mr.stop(); });
    window.__blob = new Blob(chunks, { type: 'video/webm' });
    return { mime, bytes: window.__blob.size, frames: imgs.length, seconds: imgs.length * frameS };
  }, [w, h, frameS, labels]);
  const fd = fs.openSync(dest, 'w');
  for (let off = 0; off < info.bytes; off += 3000000) {
    const b64 = await pg.evaluate(async ([i, n]) => { const u = new Uint8Array(await window.__blob.slice(i, i + n).arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode(...u.subarray(k, k + 0x8000)); return btoa(s); }, [off, Math.min(3000000, info.bytes - off)]);
    fs.writeSync(fd, Buffer.from(b64, 'base64'));
  }
  fs.closeSync(fd); await pg.close();
  return info;
}

const a = await run(A, 'A'), b = await run(B, 'B');
const short = (r) => `${r.info.sha256.slice(0, 12)} ${r.info.bytes} B`;
const name = (r) => (r.label === 'A' ? 'A old' : 'B new');
const ga = gait(a.side), gb = gait(b.side), gaf = gait(a.front), gbf = gait(b.front);
const pick = (fr, ks) => ks.map((k) => ({ png: fr[k].png, caption: `walk ${k}` }));
const every3 = [0, 3, 6, 9, 12, 15, 18, 21];
await compose([{ label: name(a), cells: pick(a.front, every3) }, { label: name(b), cells: pick(b.front, every3) }], 300, 230, path.join(out, 'strip-walk-front.png'));
await compose([{ label: name(a), cells: pick(a.side, every3) }, { label: name(b), cells: pick(b.side, every3) }], 300, 230, path.join(out, 'strip-walk-side.png'));
const cap = (g) => (f) => ({ png: f.png, caption: `${f.k} up:${g.rows[f.k].up.join(',') || '-'}` });
await compose([
  { label: `${name(a)} 0-11`, cells: a.side.slice(0, 12).map(cap(ga)) }, { label: `${name(a)} 12-23`, cells: a.side.slice(12).map(cap(ga)) },
  { label: `${name(b)} 0-11`, cells: b.side.slice(0, 12).map(cap(gb)) }, { label: `${name(b)} 12-23`, cells: b.side.slice(12).map(cap(gb)) },
], 200, 153, path.join(out, 'strip-slowmo-side.png'));
await compose([{ label: name(a), cells: a.idle.map((f) => ({ png: f.png, caption: `idle ${f.k}` })) }, { label: name(b), cells: b.idle.map((f) => ({ png: f.png, caption: `idle ${f.k}` })) }], 300, 230, path.join(out, 'strip-idle.png'));
let v1 = null, v2 = null;
if (a.walk && b.walk) {
  v1 = await video(a.walk.full, b.walk.full, 844, 390, 1 / 30, [`A old ${a.info.sha256.slice(0, 8)}`, `B new ${b.info.sha256.slice(0, 8)}`], path.join(out, 'clip-walk-1x.webm'));
  v2 = await video(a.walk.crop, b.walk.crop, 540, 390, 4 / 30, ['A old  x0.25', 'B new  x0.25'], path.join(out, 'clip-walk-slow.webm'));
}
await browser.close();

const table = (g) => g.rows.map((r) => `${String(r.k).padStart(2)} ${LEGS.map((l) => (r.h[l] > UP_M ? '^' : '.') + String(Math.round(r.h[l] * 100)).padStart(2)).join(' ')}`);
const ta = table(ga), tb = table(gb);
console.log(`A ${short(a)}   B ${short(b)}   tier ${tier}   feet found A [${a.feetFound}] B [${b.feetFound}]`);
console.log('tick | A ankle height cm (^ = in the air) fl fr bl br | B fl fr bl br');
for (let k = 0; k < 24; k++) console.log(`${ta[k]}   |   ${tb[k].slice(3)}`);
const check = (ok, text) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`); return ok; };
let ok = true;
ok = check(gb.sameTickLifts === 0 && gb.sameTickLands === 0, `B: no two legs lift off or land on the same tick (A: ${ga.sameTickLifts} same-tick lift-offs, ${ga.sameTickLands} same-tick landings; B: ${gb.sameTickLifts}, ${gb.sameTickLands})`) && ok;
ok = check(gb.sameHeightPairs.length === 0, `B: no two legs move as one (pairs with the same ankle height on every tick — A: [${ga.sameHeightPairs}] B: [${gb.sameHeightPairs}])`) && ok;
ok = check(gb.maxUp <= 2, `B: at most 2 feet in the air at once (A ${ga.maxUp}, B ${gb.maxUp})`) && ok;
ok = check(JSON.stringify(gbf.rows.map((r) => r.up)) === JSON.stringify(gb.rows.map((r) => r.up)), 'B: the same gait seen front-on and side-on') && ok;
ok = check(a.info.joints === 22 && b.info.joints === 22 && a.info.tris === b.info.tris, `bones A ${a.info.joints} / B ${b.info.joints}, tris A ${a.info.tris} / B ${b.info.tris}`) && ok;
ok = check(b.info.accepted && b.info.failed.length === 0, `B accepted by the boss checker in the game (failed: ${b.info.failed.join(', ') || 'none'})`) && ok;
if (a.walk && b.walk) {
  console.log(`NOTE  draw calls while walking: A ${a.walk.calls.withFx} (${a.walk.calls.without} without crab fx), B ${b.walk.calls.withFx} (${b.walk.calls.without})`);
  console.log(`NOTE  crab controller CPU ms/frame p50/p95: A ${a.walk.cpu.p50.toFixed(3)}/${a.walk.cpu.p95.toFixed(3)}, B ${b.walk.cpu.p50.toFixed(3)}/${b.walk.cpu.p95.toFixed(3)} (SwiftShader PC)`);
  console.log(`NOTE  real walk: A walked ${a.walk.walkedTicks}/150 ticks, B ${b.walk.walkedTicks}/150 (same sim: ${JSON.stringify(a.walk.end) === JSON.stringify(b.walk.end)})`);
  console.log(`NOTE  clips: 1x ${v1.frames} frames ${v1.seconds.toFixed(1)} s ${v1.bytes} B · slow ${v2.frames} frames ${v2.seconds.toFixed(1)} s ${v2.bytes} B (${v1.mime})`);
}
if (a.fight && b.fight) {
  const same = ['finished', 'victory', 'tick', 'playerHp', 'bossHp', 'phase', 'warnings', 'warningDigest'].every((k) => a.fight[k] === b.fight[k]) && JSON.stringify(a.fight.stats) === JSON.stringify(b.fight.stats);
  ok = check(b.fight.finished && b.fight.victory, `bot fight with B ends in a win (tick ${b.fight.tick}, player HP ${b.fight.playerHp}, ${b.fight.warnings} warnings)`) && ok;
  ok = check(same, `bot fight A and B identical: ticks, HP, phase, every warning on every tick (digest A ${a.fight.warningDigest} / B ${b.fight.warningDigest})`) && ok;
  ok = check(!a.fight.errors.length && !b.fight.errors.length, `no page error in the fights (${[...a.fight.errors, ...b.fight.errors].slice(0, 2).join(' | ') || 'none'})`) && ok;
}
ok = check(!a.errors.length && !b.errors.length, `no page error in the pose/walk pages (${[...a.errors, ...b.errors].slice(0, 2).join(' | ') || 'none'})`) && ok;
const keep = (r, g, gf) => ({ ...r.info, gait: g, front: gf.rows.map((x) => x.up), calls: r.walk?.calls, cpu: r.walk?.cpu });
fs.writeFileSync(path.join(out, 'gait.json'), JSON.stringify({ tier, viewport: '844x390', upThresholdM: UP_M, A: keep(a, ga, gaf), B: keep(b, gb, gbf) }, null, 1));
if (a.fight) fs.writeFileSync(path.join(out, 'fight.json'), JSON.stringify({ A: a.fight, B: b.fight }, null, 1));
console.log(ok ? 'ALL PASS' : 'SOME CHECKS FAILED');
process.exit(ok ? 0 : 1);
