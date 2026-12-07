// Wide camera plan step 1 (docs/team/2026-12-05-wide-camera-plan.md): what a wider camera costs, and where the extra triangles come from.
//   node tools/qa/perf-camzoom.mjs <static build dir | url> <outDir> [tiers=low,medium] [zooms=1,1.4,1.8,2.2] [shots=0|1]
// Loads stage 1 (hunt ruleset, offline, seed 3, sim frozen and never stepped, ?nopull) at 844x390 DPR 1, then for 8 spots along the hunt (camp -> meadows ->
// clearing) and every zoom (View.camZoom, the same scale the pinch gesture sets; 1 = the designed framing) draws one settled frame and
// reads renderer.info (draw calls, triangles) plus a tally of every draw the renderer makes (a wrap of renderer.renderBufferDirect):
// triangles per mesh name, per kind (trees / bushes / grass / flowers / rocks / ground / actors / other), per pass (main camera /
// sun shadow / post), and for the forest's instanced meshes in the main pass, triangles by horizontal distance from the player and by
// side (toward the camera = +z of the player, or beyond). Also the eye's distance to the player and the fog at the player's depth
// (0 = clear, 1 = fully fogged), the latent "hero fades when the camera backs off" bug.
// `?cam=wide` etc. can be added with PERF_Q="&cam=wide". shots=1 also saves a PNG per spot x zoom (for before/after pixel diffs).
// LIMITS: Edge + SwiftShader (software GPU): calls, triangles and what is drawn transfer to a phone; time and FPS do not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/perf-widecam', tiersArg = 'low,medium', zoomsArg = '1,1.4,1.8,2.2', shotsArg = '0'] = process.argv.slice(2);
const remote = /^https?:\/\//.test(build ?? '');
if (!build || (!remote && !fs.existsSync(build))) { console.error('usage: perf-camzoom.mjs <build dir | url> <outDir> [tiers] [zooms] [shots]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
if (!remote) await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = remote ? build.replace(/\/?$/, '/') : `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const extra = process.env.PERF_Q ?? '';
const VW = +(process.env.PERF_W ?? 844), VH = +(process.env.PERF_H ?? 390);
const ZOOMS = zoomsArg.split(',').map(Number), SHOTS = shotsArg === '1';
// the hunt part of stage 1 (ninja-roam-2): camp, the trail, the four first meadows, the clearing and the east meadow by it
const SPOTS = [['camp', 0, 1.5], ['trail', 1.5, -8], ['meadowS', -4, -12], ['meadowE', 10, -14], ['meadowC', 2, -23], ['meadowW', -13, -27], ['clearing', 3, -36], ['meadowEE', 13, -35]]
  .filter(([n]) => !process.env.PERF_SPOTS || process.env.PERF_SPOTS.split(',').includes(n)); // PERF_SPOTS=camp,clearing: a quick run
const report = { build: remote ? build : path.basename(build), query: extra, viewport: `${VW}x${VH} DPR1`, note: 'Edge + SwiftShader: calls / triangles / what is drawn transfer to a phone; time and FPS do not', zooms: ZOOMS, spots: SPOTS.map((s) => s[0]), tiers: {} };

for (const tier of tiersArg.split(',')) {
  const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  // ?nopull: no warning pull-back (QA flag): the camera is exactly the designed framing x the zoom at every spot
  await page.goto(`${base}?offline&q=${tier}&autostart&qafreeze&seed=3&nopull${extra}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.view?.renderer, null, { timeout: 180000 });
  // the tally: every draw the renderer makes (main pass, shadow pass, post passes), by object
  await page.evaluate(() => {
    const v = window.__synes.view, r = v.renderer, orig = r.renderBufferDirect;
    window.__tally = null;
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const t = window.__tally;
      if (t && object && geometry) {
        const idx = geometry.index, pos = geometry.attributes.position;
        let n = idx ? idx.count : pos ? pos.count : 0;
        const dr = geometry.drawRange; n = Math.min(n, dr.count === Infinity ? n : dr.count);
        if (group) n = Math.min(n, group.count);
        const inst = object.isInstancedMesh ? object.count : geometry.isInstancedBufferGeometry ? (geometry.instanceCount === Infinity ? 1 : geometry.instanceCount) : 1;
        const tris = object.isMesh || object.isSkinnedMesh || object.isInstancedMesh ? (n / 3) * inst : 0;
        const pass = camera === v.camera ? 'main' : camera.isOrthographicCamera && v.sun && camera === v.sun.shadow.camera ? 'shadow' : camera.isOrthographicCamera ? 'post' : 'other';
        t.push([object, pass, tris]);
      }
      return orig.call(this, camera, scene, geometry, material, object, group);
    };
  });
  const t = { errors, rows: [] };
  for (const [name, x, z] of SPOTS) for (const zoom of ZOOMS) {
    const row = await page.evaluate(([x, z, zoom]) => {
      const s = window.__synes, w = s.world, v = s.view, Q = window.__synesQA;
      // the sim does not run between spots (monsters stay where they spawned, so they never pile onto the player); the player is
      // put on the spot and the camera snaps to its settled pose (camBase 0)
      v.camZoom = zoom; w.player.x = x; w.player.z = z;
      v.camBase.set(0, 0, 0); Q.stepTicks(0); Q.stepTicks(0); Q.stepTicks(0);
      window.__tally = []; Q.stepTicks(0); const tally = window.__tally; window.__tally = null;
      const info = v.renderer.info.render, cam = v.camera, pv = v.actors.get(w.player.id).root.position;
      // fog at the player's body (1 m up): linear fog on view depth, as three.js does
      const e = cam.matrixWorldInverse.elements, depth = -(e[2] * pv.x + e[6] * (pv.y + 1) + e[10] * pv.z + e[14]), fog = s.view.scene.fog;
      const fogAtPlayer = fog ? Math.min(1, Math.max(0, (depth - fog.near) / (fog.far - fog.near))) : 0;
      const kindOf = (o) => {
        const n = o.name || '';
        if (/^forest_(tree|birch|pine)/.test(n)) return 'trees';
        if (/^forest_bush/.test(n)) return 'bushes';
        if (/^forest_(grass|fern)/.test(n)) return 'grass';
        if (/^forest_fl_/.test(n)) return 'flowers';
        if (/^forest_(rock|stones)/.test(n)) return 'rocks';
        if (/^forest_/.test(n)) return 'forest-other';
        for (let p = o; p; p = p.parent) { if (v.actors && [...v.actors.values()].some((a) => a.root === p)) return 'actors'; if (p === v.env) return 'env-other'; }
        return 'other';
      };
      const byMesh = {}, byKind = {}, byPass = {}, bands = { '<16': 0, '16-24': 0, '24-30': 0, '30-38': 0, '>=38': 0 }, side = { camSide: 0, beyond: 0 };
      const bandsByKind = {};
      let tot = 0;
      const seen = new Set();
      for (const [o, pass, tris] of tally) {
        tot += tris; byPass[pass] = (byPass[pass] ?? 0) + tris;
        if (pass !== 'main') continue;
        const k = kindOf(o), mk = o.name || o.parent?.name || o.type;
        byKind[k] = (byKind[k] ?? 0) + tris; byMesh[mk] = (byMesh[mk] ?? 0) + tris;
        if (o.isInstancedMesh && /^forest_/.test(o.name) && !seen.has(o)) {
          seen.add(o);
          const g = o.geometry, per = (g.index ? g.index.count : g.attributes.position.count) / 3, a = o.instanceMatrix.array, wm = o.matrixWorld.elements;
          const bk = bandsByKind[k] ??= { '<16': 0, '16-24': 0, '24-30': 0, '30-38': 0, '>=38': 0 };
          for (let i = 0; i < o.count; i++) {
            const ix = a[i * 16 + 12] + wm[12], iz = a[i * 16 + 14] + wm[14], d = Math.hypot(ix - pv.x, iz - pv.z);
            const b = d < 16 ? '<16' : d < 24 ? '16-24' : d < 30 ? '24-30' : d < 38 ? '30-38' : '>=38';
            bands[b] += per; bk[b] += per; if (iz > pv.z) side.camSide += per; else side.beyond += per;
          }
        }
      }
      const R = (o) => Object.fromEntries(Object.entries(o).map(([k, n]) => [k, Math.round(n)]));
      const top = Object.entries(byMesh).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => [k, Math.round(n)]);
      return { calls: info.calls, tris: info.triangles, tallyTris: Math.round(tot), eye: +cam.position.distanceTo(pv).toFixed(2), depth: +depth.toFixed(2),
        fogNear: fog ? +fog.near.toFixed(1) : null, fogFar: fog ? +fog.far.toFixed(1) : null, camFar: +cam.far.toFixed(1), fogAtPlayer: +fogAtPlayer.toFixed(3),
        byPass: R(byPass), byKind: R(byKind), forestBands: R(bands), forestBandsByKind: Object.fromEntries(Object.entries(bandsByKind).map(([k, b]) => [k, R(b)])), forestSide: R(side), topMeshes: top };
    }, [x, z, zoom]);
    row.spot = name; row.zoom = zoom; t.rows.push(row);
    if (SHOTS) { // the 3D view alone (the HUD hidden: its timers differ between loads); PERF_HUD=1 keeps it
      if (process.env.PERF_HUD !== '1') await page.addStyleTag({ content: '* { visibility: hidden !important; } #game { visibility: visible !important; }' });
      const f = `${tier}-${name}-z${String(zoom).replace('.', '_')}.png`; fs.writeFileSync(path.join(out, f), await page.screenshot()); row.shot = f;
    }
    console.log(tier, name, zoom, row.calls, row.tris, 'eye', row.eye, 'fog@player', row.fogAtPlayer, JSON.stringify(row.byKind));
  }
  // per zoom: the mean over the spots, and the mean per kind / band; the delta against zoom 1
  const mean = (rows, f) => Math.round(rows.reduce((a, r) => a + f(r), 0) / rows.length);
  t.summary = {};
  for (const zoom of ZOOMS) {
    const rows = t.rows.filter((r) => r.zoom === zoom), keys = (f) => [...new Set(rows.flatMap((r) => Object.keys(f(r))))];
    t.summary[zoom] = { calls: mean(rows, (r) => r.calls), maxCalls: Math.max(...rows.map((r) => r.calls)), tris: mean(rows, (r) => r.tris), maxTris: Math.max(...rows.map((r) => r.tris)),
      eye: +(rows.reduce((a, r) => a + r.eye, 0) / rows.length).toFixed(2), fogAtPlayer: +(Math.max(...rows.map((r) => r.fogAtPlayer))).toFixed(3),
      byKind: Object.fromEntries(keys((r) => r.byKind).map((k) => [k, mean(rows, (r) => r.byKind[k] ?? 0)])),
      byPass: Object.fromEntries(keys((r) => r.byPass).map((k) => [k, mean(rows, (r) => r.byPass[k] ?? 0)])),
      forestBands: Object.fromEntries(keys((r) => r.forestBands).map((k) => [k, mean(rows, (r) => r.forestBands[k] ?? 0)])),
      forestSide: Object.fromEntries(keys((r) => r.forestSide).map((k) => [k, mean(rows, (r) => r.forestSide[k] ?? 0)])) };
  }
  const z1 = t.summary[ZOOMS[0]];
  for (const zoom of ZOOMS.slice(1)) {
    const s = t.summary[zoom], d = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (a[k] ?? 0) - (b[k] ?? 0)]));
    s.delta = { tris: s.tris - z1.tris, byKind: d(s.byKind, z1.byKind), forestBands: d(s.forestBands, z1.forestBands), forestSide: d(s.forestSide, z1.forestSide) };
  }
  report.tiers[tier] = t;
  console.log(tier, 'summary', JSON.stringify(Object.fromEntries(Object.entries(t.summary).map(([z, s]) => [z, { calls: s.calls, maxCalls: s.maxCalls, tris: s.tris, maxTris: s.maxTris, eye: s.eye, fogAtPlayer: s.fogAtPlayer }]))));
  await page.close();
}
fs.writeFileSync(path.join(out, 'perf-camzoom.json'), JSON.stringify(report, null, 2));
// a short markdown table next to the json
const md = ['| tier | zoom | calls (mean / max) | tris (mean / max) | eye (m) | fog at player (max) | trees | bushes | grass | flowers | rocks | other forest | actors | env other |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
for (const [tier, t] of Object.entries(report.tiers)) for (const [z, s] of Object.entries(t.summary)) {
  const k = (n) => `${Math.round((s.byKind[n] ?? 0) / 1000)}k`;
  md.push(`| ${tier} | ${z} | ${s.calls} / ${s.maxCalls} | ${Math.round(s.tris / 1000)}k / ${Math.round(s.maxTris / 1000)}k | ${s.eye} | ${s.fogAtPlayer} | ${k('trees')} | ${k('bushes')} | ${k('grass')} | ${k('flowers')} | ${k('rocks')} | ${k('forest-other')} | ${k('actors')} | ${k('env-other')} |`);
}
fs.writeFileSync(path.join(out, 'perf-camzoom.md'), md.join('\n') + '\n');
console.log(md.join('\n'));
await browser.close(); if (!remote) srv.close();
