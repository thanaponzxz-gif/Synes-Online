// Stage-1 forest past the clearing (lane stage1-forest, ADR-022 "ทำต่อจากเดิม"): frozen-frame shots along the whole stage, the
// renderer's draw calls + triangles at each spot, and an optional pixel diff against the same shots of another build.
//   node tools/qa/forest-span.mjs <build dir> <outDir> [tiers=low,medium] [--ref <outDir of another run>] [--qs '&stage=2'] [--spots a,b]
// Same seed (3), ?qafreeze, the sim advanced only through __synesQA.stepTicks, the player moved by writing world.player (QA teleport,
// as cull-compare / stage1-shots do). Spots run in one page in a fixed order, so two builds see the same sim state at every spot.
// Edge + SwiftShader at 844x390 DPR 1: the picture comparison is exact; calls / triangles transfer to a phone, time numbers do not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const valued = new Set(['--ref', '--qs', '--spots']);
const pos = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
const [build, out, tiersArg = 'low,medium'] = pos;
if (!build || !out || !fs.existsSync(build)) { console.error('usage: forest-span.mjs <build dir> <outDir> [tiers] [--ref dir] [--qs q] [--spots a,b]'); process.exit(2); }
const ref = opt('ref', ''), QS = opt('qs', ''), only = opt('spots', '') ? opt('spots').split(',') : null;
/** --nohint: hide the hint box (its timers run on real frame time, so two builds of different speed show different hints) */
const noHint = args.includes('--nohint');
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });

// [name, x, z, open the clearing exit first, facing z]. Order matters (one sim run); the boss spot is last (it starts the fight).
const SPOTS = [
  ['camp', 0, 1.5], ['meadow', 1.5, -15], ['clearing', 3, -33.5], ['clearingS', 3, -40.5], ['meadowSW', -12, -42], ['meadowEE', 14, -37],
  ['meadowN', -1, -46.5], ['spring', -0.4, -50.6], ['gate', -2, -53.6], ['approach', -2, -59.5, true], ['arenaEdge', -2, -64.6, true],
  ['bossfight', -2, -69, true], ['bossN', -2, -65.2, true], ['bossW', -11.5, -73, true], ['bossE', 7.5, -73, true], ['bossS', -2, -85, true],
].filter((s) => !only || only.includes(s[0]));
const report = { build: path.basename(build), qs: QS, note: 'Edge + SwiftShader 844x390 DPR1; diff = pixels with any channel off by more than 8', tiers: {} };

async function diff(page, a, b, file) {
  const r = await page.evaluate(async ({ a, b }) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
    const [A, B] = await Promise.all([load(a), load(b)]), w = A.width, h = A.height, c = document.createElement('canvas'); c.width = w; c.height = h * 3; const g = c.getContext('2d');
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, w, h); g.drawImage(B, 0, h); const db = g.getImageData(0, h, w, h);
    const dm = g.createImageData(w, h); let n = 0;
    for (let i = 0; i < da.data.length; i += 4) { const off = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i + 1] - db.data[i + 1]), Math.abs(da.data[i + 2] - db.data[i + 2])); if (off > 8) { n++; dm.data[i] = 255; dm.data[i + 3] = 255; } else { dm.data[i] = dm.data[i + 1] = dm.data[i + 2] = da.data[i] * 0.25; dm.data[i + 3] = 255; } }
    g.putImageData(dm, 0, h * 2);
    return { changed: n, png: c.toDataURL('image/png') };
  }, { a: 'data:image/png;base64,' + a.toString('base64'), b: 'data:image/png;base64,' + b.toString('base64') });
  if (r.changed) fs.writeFileSync(file, Buffer.from(r.png.split(',')[1], 'base64'));
  return r.changed;
}

for (const tier of tiersArg.split(',')) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&q=${tier}&autostart&qafreeze&seed=3${QS}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  if (noHint) await page.addStyleTag({ content: '#hint{visibility:hidden!important}' });
  // level build time on this PC (ms; SwiftShader, so only the before/after ratio means anything) and how many forest items were placed
  const build = await page.evaluate(() => { const v = window.__synes.view, p = v.envProf ?? {}; return { buildMs: Math.round(v.buildMs ?? -1), paintMs: Math.round(p.paint ?? -1), forestItems: p.forestItems ?? 0 }; });
  console.log(tier, 'build', JSON.stringify(build));
  const t = { build, spots: {}, errors };
  for (const [name, x, z, open] of SPOTS) {
    await page.evaluate(([x, z, open]) => { const w = window.__synes.world; if (open) w.gates.clearingExit = true; w.player.x = x; w.player.z = z; w.player.fx = 0; w.player.fz = -1; window.__synesQA.stepTicks(20); window.__synesQA.stepTicks(20); }, [x, z, !!open]);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))); // (the HUD portrait shot draws everything once)
    await page.waitForTimeout(250);
    const info = await page.evaluate(() => { const v = window.__synes.view, i = v.renderer.info.render, w = window.__synes.world; return { calls: i.calls, tris: i.triangles, px: +w.player.x.toFixed(2), pz: +w.player.z.toFixed(2), boss: w.bossStarted }; });
    const png = await page.screenshot(); const file = path.join(out, `${name}-${tier}.png`); fs.writeFileSync(file, png);
    const rec = { ...info };
    if (ref) { const rf = path.join(ref, `${name}-${tier}.png`); if (fs.existsSync(rf)) rec.diffPx = await diff(page, fs.readFileSync(rf), png, path.join(out, `diff-${name}-${tier}.png`)); }
    t.spots[name] = rec; console.log(tier, name, JSON.stringify(rec));
  }
  await page.close();
  report.tiers[tier] = t;
}
fs.writeFileSync(path.join(out, 'forest-span.json'), JSON.stringify(report, null, 2));
await browser.close(); srv.close();
