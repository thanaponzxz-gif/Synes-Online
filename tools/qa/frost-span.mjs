// Stage 2 frost lake dressing (lane stage2-dressing, owner 2026-12-05 "สั่งการให้ทำ asset ด่าน 2"): frozen-frame shots at fixed
// spots along the whole of `?stage=2`, the renderer's draw calls + triangles at each spot, and an optional pixel diff against the
// same shots of another build. Same method as forest-span.mjs (stage 1), with the stage-2 graybox spots (shared/data/ninjaStage2.ts).
//   node tools/qa/frost-span.mjs <build dir> <outDir> [tiers=low,medium] [--vp 844x390] [--ref <outDir of another run>] [--qs '&x=1'] [--spots a,b] [--nohint]
// The build must be a Seyrin offline build (SYNES_SEYRIN_PUBLIC=1): ?stage=2 opens the frost lake. Seed 3, ?qafreeze, the sim moved
// only through __synesQA.stepTicks, the player placed by writing world.player (QA teleport). Spots run in one page in a fixed order,
// so two builds see the same sim state at every spot; the boss spots are last (they start the fight).
// Edge + SwiftShader, touch phone context (isMobile, DPR 1): calls / triangles transfer to a phone, time numbers do not.
// Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs (one heavy job at a time).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const valued = new Set(['--ref', '--qs', '--spots', '--vp']);
const pos = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
const [build, out, tiersArg = 'low,medium'] = pos;
if (!build || !out || !fs.existsSync(build)) { console.error('usage: frost-span.mjs <build dir> <outDir> [tiers] [--vp WxH] [--ref dir] [--qs q] [--spots a,b] [--nohint]'); process.exit(2); }
const ref = opt('ref', ''), QS = opt('qs', ''), only = opt('spots', '') ? opt('spots').split(',') : null;
const [VW, VH] = opt('vp', '844x390').split('x').map(Number), tag = VW > VH ? 'land' : 'port';
const noHint = args.includes('--nohint');
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });

// [name, x, z, open the clearing exit first]. Stage-2 graybox: camp -> creek (A, B, C) -> ice lake (clearing + 3 groves) -> crystal
// cave (hollow, optional) -> ice bridge over the frozen river -> hot spring -> arena entry -> boss platform. Order matters (one sim run).
const SPOTS = [
  ['camp', 0, 1.5], ['creekA', 3, -12], ['creekB', 1.5, -22], ['creekC', 0, -31], ['lake', 2, -40], ['groveW', -8, -48], ['groveE', 11, -50],
  ['groveN', 2, -52], ['cave', -21, -37.5], ['bridge', 2, -56.5, true], ['spring', 2, -61.5, true], ['entry', 2, -70, true],
  ['bossfight', 2, -77, true], ['bossW', -6, -86, true], ['bossS', 2, -95, true],
].filter((s) => !only || only.includes(s[0]));
const report = { build: path.basename(build), qs: QS, viewport: `${VW}x${VH}`, note: 'Edge + SwiftShader, touch, DPR 1; diff = pixels with any channel off by more than 8', tiers: {} };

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
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&stage=2&q=${tier}&autostart&qafreeze&seed=3${QS}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
  if (noHint) await page.addStyleTag({ content: '#hint{visibility:hidden!important}' });
  const build = await page.evaluate(() => { const v = window.__synes.view, p = v.envProf ?? {}; return { level: window.__synes.world.level.id, buildMs: Math.round(v.buildMs ?? -1), dressItems: p.forestItems ?? 0, geometries: v.renderer.info.memory.geometries, textures: v.renderer.info.memory.textures }; });
  console.log(tag, tier, 'build', JSON.stringify(build));
  const t = { build, spots: {}, errors };
  for (const [name, x, z, open] of SPOTS) {
    await page.evaluate(([x, z, open]) => { const w = window.__synes.world; if (open) w.gates.clearingExit = true; w.player.x = x; w.player.z = z; w.player.fx = 0; w.player.fz = -1; window.__synesQA.stepTicks(20); window.__synesQA.stepTicks(20); }, [x, z, !!open]);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await page.waitForTimeout(250);
    const info = await page.evaluate(() => { const v = window.__synes.view, i = v.renderer.info.render, w = window.__synes.world; return { calls: i.calls, tris: i.triangles, px: +w.player.x.toFixed(2), pz: +w.player.z.toFixed(2), boss: w.bossStarted }; });
    const png = await page.screenshot(); const file = path.join(out, `${name}-${tier}-${tag}.png`); fs.writeFileSync(file, png);
    const rec = { ...info };
    if (ref) { const rf = path.join(ref, `${name}-${tier}-${tag}.png`); if (fs.existsSync(rf)) rec.diffPx = await diff(page, fs.readFileSync(rf), png, path.join(out, `diff-${name}-${tier}-${tag}.png`)); }
    t.spots[name] = rec; console.log(tag, tier, name, JSON.stringify(rec));
  }
  await ctx.close();
  report.tiers[tier] = t;
}
fs.writeFileSync(path.join(out, `frost-span-${tag}.json`), JSON.stringify(report, null, 2));
await browser.close(); srv.close();
