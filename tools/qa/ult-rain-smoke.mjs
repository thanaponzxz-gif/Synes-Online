// The ult rain (owner 2026-12-07, team A 2 / 2 / 1: five meteors at random inside the skill circle) in REAL time, not frozen QA frames (lesson 2026-12-05:
// a frozen frame can hide what real play shows). Opens a static build at normal speed, puts three resting monsters ahead, presses the
// ult (key 4) and reads what the fire layer told (window.__fireUlt.impacts()): five landings, all on the sim's three blows, the big one on the
// locked monster, every one inside the 4.5 m circle; plus page errors and one screenshot per tier just after the big one lands.
//   node tools/qa/ult-rain-smoke.mjs <static build dir (SYNES_SEYRIN_PUBLIC=1)> [outDir] [tiers=low,medium]
// LIMITS: Edge + SwiftShader on a PC, not a phone (no FPS claim). Port: ULTRAIN_PORT (default 8143).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/ult-fire/rain', tiersArg = 'low,medium'] = process.argv.slice(2);
if (!build || !fs.existsSync(build)) { console.error('usage: ult-rain-smoke.mjs <build dir> [outDir] [tiers]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const PORT = +(process.env.ULTRAIN_PORT || 8143);
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
/** landings per press (team A 2 / 2 / 1) */
const N = +(process.env.ULTRAIN_N || 5), BEATS = +(process.env.ULTRAIN_BEATS || 3), R = 4.5, result = { build: path.basename(build), note: 'Edge + SwiftShader on a PC, real time (no qafreeze), not a phone', runs: [] };
let fail = 0;
for (const tier of tiersArg.split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/?offline&seed=3&q=${tier}&autostart&party=0&ult=1&player=knight`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world && window.__fireUlt, null, { timeout: 180000 });
  const setup = await page.evaluate(() => {
    const w = window.__synes.world, p = w.player; p.fx = 0; p.fz = -1;
    const spots = [[0, -2.2], [1.9, -3.2], [-2.1, -3.0]], mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling');
    mobs.forEach((a, i) => { if (i < spots.length) Object.assign(a, { alive: true, hp: 99999, maxHp: 99999, x: p.x + spots[i][0], z: p.z + spots[i][1], state: 'recover', st: 1e9, active: true, flinch: 0, atk: '' }); else Object.assign(a, { active: false, state: 'idle' }); });
    w.tele = [];
    return { px: p.x, pz: p.z, ex: mobs[0].x, ez: mobs[0].z, t: w.tick };
  });
  await page.waitForTimeout(1000); // the camera settles
  const before = await page.evaluate(() => window.__fireUlt.impacts().length);
  await page.keyboard.press('4');
  await page.waitForFunction(([n, k]) => window.__fireUlt.impacts().length >= n + k, [before, N], { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(out, `smoke-realtime-land-${tier}.png`) });
  const im = (await page.evaluate(() => window.__fireUlt.impacts())).slice(before);
  const start = im.length ? im[0].tick - 6 : 0, big = im.find((i) => i.big);
  const run = { tier, landings: im.map((i) => ({ n: i.n, tick: i.tick - start, main: i.main, big: i.big, x: +(i.x - setup.ex).toFixed(2), z: +(i.z - setup.ez).toFixed(2) })), errors };
  const ok = im.length === N && im.filter((i) => i.main).length === BEATS && new Set(im.map((i) => i.tick - start)).size === BEATS && big && Math.hypot(big.x - setup.ex, big.z - setup.ez) < 1.3 && im.every((i) => Math.hypot(i.x - (big?.x ?? 0), i.z - (big?.z ?? 0)) <= R) && errors.length === 0;
  run.ok = !!ok; if (!ok) fail++;
  result.runs.push(run);
  console.log(tier, ok ? 'OK' : 'FAIL', JSON.stringify(run.landings), 'errors', errors.length, errors.slice(0, 3));
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'smoke-realtime.json'), JSON.stringify(result, null, 1) + '\n');
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
