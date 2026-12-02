// W2-G round 2: quick look at one moment while tuning (flag on, optional off), SwiftShader, no counters.
// Usage: node tools/qa/bossfx-peek.mjs <base> <outDir> <moment: p2|phase|victory|intro> [tier=medium] [extraQuery=]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5305', out = 'tools/qa/out/peek', moment = 'p2', tier = 'medium', extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); page.setDefaultTimeout(240000);
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}/?offline&seed=11&start=boss&q=${tier}&autostart&qafreeze&bossfx=v2${extra}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 120000 });
await page.addStyleTag({ content: '#victory, #defeat { display: none !important; }' });
const raf = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const snap = async (n) => { await raf(); await page.screenshot({ path: path.join(out, `${moment}-${n}.png`) }); };
await page.evaluate(() => {
  const S = window.__synes, w = S.world, Q = window.__synesQA; w.player.hp = w.player.maxHp = 99999;
  const st = (n, each) => { for (let i = 0; i < n; i++) { if (each) each(w); Q.stepTicks(1, false); if (w.finished) break; } };
  window.__st = st;
  st(600, (w) => { if (!w.bossStarted) { w.player.x = -2; w.player.z = -70; } });
});
if (moment === 'intro') { for (const n of [6, 14, 20, 30]) { await page.evaluate((n) => window.__synesQA.stepTicks(n), n); await snap(n); } }
else {
  await page.evaluate(() => { const w = window.__synes.world; w.boss.hp = 500; w.boss.hp = Math.min(w.boss.hp, 500); });
  // go to phase 2: lure a stun then phase
  await page.evaluate(() => { const w = window.__synes.world; const put = (w) => { w.player.hp = w.player.maxHp = 99999; w.player.x = 5.4; w.player.z = -68.7; w.player.fx = -0.6; w.player.fz = -0.8; }; window.__st(240, (w) => { put(w); if (w.boss.state === 'stunned') w.boss.hp = Math.min(w.boss.hp, 500); }); });
  await page.evaluate(() => { const w = window.__synes.world; window.__st(30 * 8, (w) => { w.player.hp = w.player.maxHp = 99999; if (w.phase === 2) throw 0; }); }).catch(() => {});
  const ph = await page.evaluate(() => window.__synes.world.phase);
  console.log('phase', ph);
  if (moment === 'phase' || moment === 'p2') { for (const n of [4, 12, 24, 50, 90]) { await page.evaluate((n) => window.__synesQA.stepTicks(n), n); await snap(n); } }
  if (moment === 'victory') {
    await page.evaluate(async () => { const w = window.__synes.world; w.boss.hp = 1; window.__st(160, (w) => { const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); }); });
    let t = 0;
    for (const target of [0.2, 0.5, 0.9, 1.5, 2.5, 3.5, 5]) { t = await page.evaluate(({ t, target }) => { const s = window.__synes; while (t < target - 1e-6) { const d = Math.min(1 / 30, target - t); s.view.render(s.world, 1, d); t += d; } return t; }, { t, target }); await snap(String(target)); }
  }
}
await browser.close();
