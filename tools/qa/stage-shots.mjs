// Stage dressing QA (windleaf forest asset pass, 2026-12-04): the same frozen frame (seed 3, qafreeze) at fixed spots of a stage, per
// tier: a screenshot, the renderer's draw calls + triangles; optional pixel diff against a second build (stage 1 must not change).
//   node tools/qa/stage-shots.mjs <build dir> <outDir> [stage=windleaf] [tiers=low,medium] [compare build dir]
// stage: 1 (no ?stage), or the ?stage= value of a level on the DES-017 layout (windleaf = the forest, 2 = the frost lake)
// Edge + SwiftShader at 844x390 DPR 1: the picture is exact; calls / triangles transfer to a phone, time numbers do not.
// Env PERF_Q = extra query (e.g. '&forest=0').
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/windleaf-assets', stage = 'windleaf', tiersArg = 'low,medium', cmp] = process.argv.slice(2);
if (!build || !fs.existsSync(build)) { console.error('usage: stage-shots.mjs <build dir> <outDir> [stage] [tiers] [compare build dir]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const serve = async (dir) => { const s = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); return { s, base: `http://127.0.0.1:${s.address().port}/` }; };
const A = await serve(build), B = cmp ? await serve(cmp) : null;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
// [name, x, z]: player spots (stage 1 = the cull-compare spots)
const SPOTS = stage === '1' ? [['camp', 0, 1.5], ['meadow', 1.5, -15], ['clearing', 3, -33.5], ['arena', -2, -66]]
  : stage === 'windleaf' // the stage-3 layout (shared/data/ninjaWindleaf.ts)
    ? [['camp', 0, 1.5], ['ford', -5.4, -10.2], ['glade', -11.5, -19.5], ['lanes', -4.4, -29.2], ['ring', 1, -45], ['grotto', 24, -59.5], ['bridge', -3.6, -54], ['spring', -7.7, -60], ['arena', -13, -77]]
    : [['camp', 0, 1.5], ['creekA', 3, -12], ['creekB', 1.5, -22], ['clearing', 2, -42], ['grove', 9, -50], ['hollow', -21, -36], ['bridge', 2, -61], ['arena', 2, -78]]; // DES-017 layout (frost lake)
const extra = process.env.PERF_Q ?? '';
const report = { build: path.basename(build), stage, note: 'Edge + SwiftShader 844x390 DPR1; diff = pixels with any channel off by more than 8', tiers: {} };

async function shots(base, tier) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&q=${tier}&autostart&qafreeze&seed=3&skin=A${stage === '1' ? '' : `&stage=${stage}`}${extra}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && document.querySelector('#start')?.classList.contains('hidden'), null, { timeout: 180000 });
  const res = {};
  for (const [name, x, z] of SPOTS) {
    await page.evaluate(([x, z]) => { const w = window.__synes.world; w.player.x = x; w.player.z = z; window.__synesQA.stepTicks(20); }, [x, z]);
    await page.waitForTimeout(400);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const r = await page.evaluate((bd) => {
      const v = window.__synes.view, i = v.renderer.info.render, out = { calls: i.calls, tris: i.triangles };
      if (bd) { // env BREAKDOWN=1: triangles x drawn instances per visible mesh name (top 20; frustum culling of plain meshes not applied)
        const by = {};
        v.scene.traverseVisible((o) => { if (!o.isMesh && !o.isPoints) return; const g = o.geometry, t = o.isPoints ? 0 : (g.index ? g.index.count : g.attributes.position.count) / 3, n = o.isInstancedMesh ? o.count : 1; const k = o.name || o.parent?.name || '?'; by[k] = (by[k] ?? 0) + t * n; });
        out.top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, t]) => `${k}:${Math.round(t / 1000)}k`).join(' ');
      }
      return out;
    }, !!process.env.BREAKDOWN);
    res[name] = { ...r, png: await page.screenshot(), jpg: process.env.JPG ? await page.screenshot({ type: 'jpeg', quality: 82 }) : null }; // env JPG=1: also a small JPEG copy (for the docs)
  }
  const prof = await page.evaluate(() => ({ ...window.__synes.view.envProf, buildMs: Math.round(window.__synes.view.buildMs) }));
  await page.close();
  return { res, errors, prof };
}
async function diff(a, b, file) {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const r = await page.evaluate(async ({ a, b }) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
    const [A, B] = await Promise.all([load(a), load(b)]), w = A.width, h = A.height, c = document.createElement('canvas'); c.width = w; c.height = h * 3; const g = c.getContext('2d');
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, w, h); g.drawImage(B, 0, h); const db = g.getImageData(0, h, w, h);
    const dm = g.createImageData(w, h); let n = 0;
    for (let i = 0; i < da.data.length; i += 4) { const off = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i + 1] - db.data[i + 1]), Math.abs(da.data[i + 2] - db.data[i + 2])); if (off > 8) { n++; dm.data[i] = 255; dm.data[i + 3] = 255; } else { dm.data[i] = dm.data[i + 1] = dm.data[i + 2] = da.data[i] * 0.25; dm.data[i + 3] = 255; } }
    g.putImageData(dm, 0, h * 2);
    return { changed: n, png: c.toDataURL('image/png') };
  }, { a: 'data:image/png;base64,' + a.toString('base64'), b: 'data:image/png;base64,' + b.toString('base64') });
  fs.writeFileSync(file, Buffer.from(r.png.split(',')[1], 'base64'));
  await page.close();
  return r.changed;
}

for (const tier of tiersArg.split(',')) {
  const a = await shots(A.base, tier), t = { errors: a.errors, envProf: a.prof, spots: {} };
  const b = B ? await shots(B.base, tier) : null;
  for (const [name] of SPOTS) {
    fs.writeFileSync(path.join(out, `s${stage}-${tier}-${name}.png`), a.res[name].png);
    if (a.res[name].jpg) fs.writeFileSync(path.join(out, `s${stage}-${tier}-${name}.jpg`), a.res[name].jpg);
    if (b?.res[name].jpg) fs.writeFileSync(path.join(out, `before-s${stage}-${tier}-${name}.jpg`), b.res[name].jpg);
    t.spots[name] = { calls: a.res[name].calls, tris: a.res[name].tris, ...(a.res[name].top ? { top: a.res[name].top } : {}) };
    if (b) fs.writeFileSync(path.join(out, `before-s${stage}-${tier}-${name}.png`), b.res[name].png);
    if (b) Object.assign(t.spots[name], { cmpCalls: b.res[name].calls, cmpTris: b.res[name].tris, pixelsChanged: await diff(b.res[name].png, a.res[name].png, path.join(out, `diff-s${stage}-${tier}-${name}.png`)) });
    console.log(tier, name, JSON.stringify(t.spots[name]));
  }
  if (a.errors.length) console.log(tier, 'page errors:', a.errors);
  report.tiers[tier] = t;
}
fs.writeFileSync(path.join(out, `stage${stage}-shots.json`), JSON.stringify(report, null, 1));
await browser.close(); A.s.close(); B?.s.close();
