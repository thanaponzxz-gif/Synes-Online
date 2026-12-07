// Stage 2 frost lake: list what the environment draws (instanced batches: name, instance count, triangles per instance, material
// name, whether it casts shadows) on a static Seyrin offline build, per tier. Lane stage2-dressing helper (read-only).
//   node tools/qa/frost-inventory.mjs <build dir> [tiers=low,medium] [qs]
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';
const [build, tiersArg = 'low,medium', QS = ''] = process.argv.slice(2);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
for (const tier of tiersArg.split(',')) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?offline&stage=2&q=${tier}&autostart&qafreeze&seed=3${QS}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000 });
  const rows = await page.evaluate(() => {
    const v = window.__synes.view, out = [];
    v.env.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3;
      out.push({ name: o.name || o.parent?.name || '-', inst: o.isInstancedMesh ? o.count : 1, tris: Math.round(t), total: Math.round(t * (o.isInstancedMesh ? o.count : 1)), mat: o.material?.name || o.material?.type, shadow: o.castShadow, culled: o.frustumCulled }); });
    return { shadows: v.renderer.shadowMap.enabled, rows: out.sort((a, b) => b.total - a.total) };
  });
  console.log(`== ${tier} shadows=${rows.shadows}`);
  for (const r of rows.rows) console.log([r.name, r.inst, r.tris, r.total, r.mat, r.shadow ? 'S' : '-'].join('\t'));
  await page.close();
}
await browser.close(); srv.close();
