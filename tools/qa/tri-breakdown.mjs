// Which objects make up the triangles of a frame (owner 2026-12-04: lag + heat on iPhone). Camera view of the camp and the clearing.
//   node tools/qa/tri-breakdown.mjs <static build dir | url> [tier=low] [out.json]
// Walks the scene the way the renderer culls it (visible + in the camera frustum), counts triangles x instances per mesh, and groups
// them by the first named ancestor below the scene and by mesh name. Shadow passes are not counted (Medium/High draw casters again).
// offscreenSkinned = skinned meshes that are never culled (frustumCulled false) although a 3 m sphere at their position is off screen.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';
const [build, tier = 'low', outFile = ''] = process.argv.slice(2);
const remote = /^https?:\/\//.test(build ?? '');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
if (!remote) await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = remote ? build.replace(/\/?$/, '/') : `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
await page.goto(`${base}?offline&q=${tier}&autostart&qafreeze&seed=3${process.env.PERF_Q ?? ''}`);
await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
const result = {};
for (const [name, x, z] of [['camp', 0, 1.5], ['meadow', 1.5, -15], ['clearing', 3, -33.5], ['arena', -2, -66]]) {
  result[name] = await page.evaluate(([x, z]) => {
    const s = window.__synes, w = s.world, v = s.view; w.player.x = x; w.player.z = z;
    window.__synesQA.stepTicks(20);
    const scene = v.scene, cam = v.camera, THREE_Frustum = cam.constructor; // three is bundled: reach classes through instances
    cam.updateMatrixWorld(); const m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
    const fr = new (Object.getPrototypeOf(v.renderer).constructor === Object ? Object : Object)(); // placeholder
    const planes = []; const e = m.elements; // frustum planes (Gribb-Hartmann)
    const pl = (a, b, c, d) => { const l = Math.hypot(a, b, c); planes.push([a / l, b / l, c / l, d / l]); };
    pl(e[3] + e[0], e[7] + e[4], e[11] + e[8], e[15] + e[12]); pl(e[3] - e[0], e[7] - e[4], e[11] - e[8], e[15] - e[12]);
    pl(e[3] + e[1], e[7] + e[5], e[11] + e[9], e[15] + e[13]); pl(e[3] - e[1], e[7] - e[5], e[11] - e[9], e[15] - e[13]);
    pl(e[3] + e[2], e[7] + e[6], e[11] + e[10], e[15] + e[14]); pl(e[3] - e[2], e[7] - e[6], e[11] - e[10], e[15] - e[14]);
    const inFr = (o) => { if (o.frustumCulled === false) return true; const g = o.geometry; if (!g) return false; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); return planes.every(([a, b, cc, d]) => a * c.x + b * c.y + cc * c.z + d > -r); };
    const byGroup = {}, byMesh = {}; let total = 0, calls = 0;
    // never-culled skinned meshes (monsters, heroes): is the thing really on screen? a generous 3 m sphere at the mesh's world position
    const off = { meshes: 0, tris: 0, names: {} };
    const onScreen = (o) => { const p = o.position.clone().setFromMatrixPosition(o.matrixWorld); return planes.every(([a, b, cc, d]) => a * p.x + b * p.y + cc * p.z + d > -3); };
    const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    scene.traverse((o) => {
      if (!(o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) || !visible(o) || !inFr(o)) return;
      const g = o.geometry, idx = g.index ? g.index.count : g.attributes.position?.count ?? 0, inst = o.isInstancedMesh ? o.count : 1;
      const tris = (idx / 3) * inst;
      if (o.isSkinnedMesh && o.frustumCulled === false && !onScreen(o)) { off.meshes++; off.tris += tris; const n = o.name || o.parent?.name || 'skinned'; off.names[n] = (off.names[n] ?? 0) + 1; }
      let top = o; while (top.parent && top.parent !== scene) top = top.parent;
      const gk = top.name || top.type, mk = (o.name || o.parent?.name || o.type) + (o.isInstancedMesh ? ` ×${inst}` : '');
      byGroup[gk] = (byGroup[gk] ?? 0) + tris; byMesh[mk] = (byMesh[mk] ?? 0) + tris; total += tris; calls++;
    });
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => [k, Math.round(t)]);
    return { total: Math.round(total), meshes: calls, offscreenSkinned: { meshes: off.meshes, tris: Math.round(off.tris), names: off.names }, rendererTris: v.renderer.info.render.triangles, rendererCalls: v.renderer.info.render.calls, byGroup: top(byGroup, 10), byMesh: top(byMesh, 15) };
  }, [x, z]);
  console.log(name, JSON.stringify(result[name]));
}
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ build: remote ? build : path.basename(build), tier, scenes: result }, null, 2));
await browser.close(); if (!remote) srv.close();
