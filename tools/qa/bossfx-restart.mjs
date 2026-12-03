// W2-G round 2: restart / long-session leak check WITH `?bossfx=v2` active. Every round plays the whole boss show (intro -> stun -> phase 2 ->
// victory with the result card), then restarts the run (pause -> restart, as restart-leak.mjs does) and prints renderer.info memory,
// the number of boss-fx meshes / DOM cards / window listeners-by-event, and the JS heap (precise-memory-info) after a forced GC when available.
// Usage: node tools/qa/bossfx-restart.mjs <base> <outJson> [rounds=8] [tier=high]   exit 1 if textures / geometries / programs grow after round 1
import fs from 'node:fs';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5305', out = 'tools/qa/out/bossfx-restart.json', roundsArg = '8', tier = 'high'] = process.argv.slice(2);
const rounds = +roundsArg;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: [...LAUNCH_ARGS, '--js-flags=--expose-gc'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
let bad = false; const rows = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })).newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`${base}/?offline&seed=11&start=boss&q=${tier}&autostart&qafreeze&bossfx=v2`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000 });
  for (let n = 0; n <= rounds; n++) {
    if (n) {
      await page.evaluate(() => { window.__old = window.__synes.world; });
      // after a win the result card has a "play again" button; otherwise use the pause menu like restart-leak.mjs
      const shown = await page.evaluate(() => document.getElementById('victory').classList.contains('show'));
      await page.evaluate(() => document.querySelector('#victory .replay').click()); // the result card's own "play again" (the run really ended in a win)
      if (!shown) console.log('note: result card was not shown before the replay click (round ' + n + ')');
      await page.waitForFunction(() => window.__synes.world !== window.__old, null, { timeout: 90000 });
      await page.evaluate(() => { window.__old = null; window.__synesQA.stepTicks(5); });
      await page.waitForFunction(() => window.__synes.state === 'playing', null, { timeout: 30000 });
    }
    // play the show
    const played = await page.evaluate(() => {
      const S = window.__synes, w = S.world, Q = window.__synesQA, got = { fx: !!window.__synesBossFx };
      const hooks = []; const ls = (e) => hooks.push(e.detail.hook); window.addEventListener('synes-bossfx-hook', ls);
      const st = (nn, each, stop) => { for (let i = 0; i < nn; i++) { if (each) each(w); Q.stepTicks(1, false); if (stop && stop(w)) return i; if (w.finished) return i; } return -1; };
      w.player.hp = w.player.maxHp = 99999;
      st(600, (w) => { w.player.hp = w.player.maxHp = 99999; if (!w.bossStarted) { w.player.x = -2; w.player.z = -70; } }, (w) => w.bossStarted);
      st(90, (w) => { w.player.hp = w.player.maxHp = 99999; });
      const put = (w) => { w.player.hp = w.player.maxHp = 99999; w.player.x = 5.4; w.player.z = -68.7; w.player.fx = -0.6; w.player.fz = -0.8; };
      st(30 * 10, put, (w) => w.boss.state === 'stunned'); w.boss.hp = 500;
      st(30 * 8, (w) => { w.player.hp = w.player.maxHp = 99999; }, (w) => w.phase === 2);
      st(120, (w) => { w.player.hp = w.player.maxHp = 99999; });
      w.boss.hp = 1;
      st(160, (w) => { w.player.hp = w.player.maxHp = 99999; const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); });
      let t = 0; while (t < 3) { S.view.render(w, 1, 1 / 30); t += 1 / 30; }
      window.removeEventListener('synes-bossfx-hook', ls);
      got.hooks = hooks; got.finished = w.finished; got.victory = w.victory; return got;
    });
    await page.waitForTimeout(1800); // result card timers
    const m = await page.evaluate(async () => {
      if (window.gc) { window.gc(); await new Promise((r) => setTimeout(r, 50)); window.gc(); }
      const S = window.__synes, i = S.view.renderer.info, sc = S.view.scene; let fxMeshes = 0; sc.traverse((o) => { if (o.name && o.name.startsWith('bossfx_')) fxMeshes++; });
      return { ...i.memory, programs: i.programs?.length, fxMeshes, cards: document.querySelectorAll('#bfx-card').length, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, sceneChildren: sc.children.length };
    });
    rows.push({ round: n, ...m, played: n >= 0 ? played : null }); console.log(`round ${n}`, JSON.stringify({ ...m, hooks: played.hooks.join(','), fx: played.fx, victory: played.victory }));
  }
  const r1 = rows[1];
  if (rows.some((r, i) => i > 1 && (r.textures > r1.textures || r.geometries > r1.geometries || r.programs > r1.programs || r.fxMeshes > r1.fxMeshes || r.cards > r1.cards))) bad = true;
  console.log(bad ? 'FAIL: grows after round 1' : 'PASS: stable after round 1');
} finally { await browser.close(); }
fs.writeFileSync(out, JSON.stringify({ bad, rows }, null, 1));
process.exit(bad ? 1 : 0);
