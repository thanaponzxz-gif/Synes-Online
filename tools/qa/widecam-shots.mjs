// Wide camera plan step 4 (docs/team/2026-12-05-wide-camera-plan.md): the default camera vs `?cam=wide` (set A), landscape 844x390
// and portrait 390x844, field (Auto on 3 s) and boss (a warning up), with the numbers the plan's pass line needs:
//   - hero height on screen (px): View.actorRect of the player (the union of its drawn body boxes)
//   - every warning outline inside the frame: each active telegraph's outline points projected (circle/ring 16 points, cone arc +
//     apex, line 4 corners capped like the pull-back) -> share inside the screen
//   - touch controls over the hero / a monster / a warning: control boxes against the hero rect, every live monster's rect and the
//     projected warning outline points
//   node tools/qa/widecam-shots.mjs <build dir> <out dir> [tiers=low] [variants=default,wide] [orients=land,port]
// Deterministic: offline, ?qafreeze, seed 3, the sim stepped by __synesQA.stepTicks. Edge + SwiftShader: sizes and layout match a
// phone, colours / fps do not. Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, tiersArg = 'low', varArg = 'default,wide', orientArg = 'land,port'] = process.argv.slice(2);
if (!build || !out || !fs.existsSync(build)) { console.error('usage: widecam-shots.mjs <build dir> <out dir> [tiers] [variants] [orients]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const VARIANT = { default: '', wide: '&cam=wide' };
const report = {};

async function shot({ w, h, dpr, q, scene, variant, file }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&q=${q}&autostart&qafreeze&seed=3${scene === 'boss' ? '&start=boss' : ''}${VARIANT[variant]}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
  await page.evaluate(() => window.__synesQA.stepTicks(20));
  if (scene === 'field') { await page.evaluate(() => document.querySelector('#btn-auto').click()); await page.evaluate(() => window.__synesQA.stepTicks(90)); }
  else await page.evaluate(() => {
    const W = window.__synes.world, bt = W.level.boss?.trigger; if (bt) { W.player.x = bt.x; W.player.z = bt.z; }
    let t0 = -1; for (let i = 0; i < 160; i++) { window.__synesQA.stepTicks(3, false); if (W.bossStarted && t0 < 0) t0 = W.tick; if (t0 >= 0 && W.tick - t0 >= 75 && W.tele.length) break; } window.__synesQA.stepTicks(1); });
  // the camera settles (its smoothing gets the stepped time): a few more frames without sim time
  await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__synesQA.stepTicks(0); });
  await page.waitForTimeout(400);
  await page.evaluate(async () => { await Promise.all([...document.images].map((i) => i.decode?.().catch(() => {}))); window.__synesQA.stepTicks(0); });
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(out, file) });
  const lay = await page.evaluate(() => {
    const v = window.__synes.view, W = window.__synes.world, iw = innerWidth, ih = innerHeight;
    const R = (el) => { if (!el || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden') return null; const b = el.getBoundingClientRect(); return b.width ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
    const ids = ['btn-attack', 'btn-dodge', 'btn-skill', 'btn-skill2', 'btn-skill3', 'btn-ult', 'btn-potion', 'btn-auto', 'btn-auto-set', 'btn-bag', 'btn-pause', 'btn-fullscreen', 'stick-base'];
    const ctl = ids.map((id) => [id, R(document.getElementById(id))]).filter(([, b]) => b);
    const rect = (id) => { const o = { l: 0, t: 0, r: 0, b: 0 }; const s = v.actorRect(id, o); return s === 0 ? o : null; };
    // the drawn hero: View.actorRect, or (the KayKit / Seyrin hero hides the player's own model) every visible mesh under the
    // player's root: each geometry's box through its world matrix, 8 corners projected
    const meshRect = (root) => {
      const P = { x: 0, y: 0, vis: false }, o = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity }; let any = false;
      const vis = (x) => { for (let p = x; p; p = p.parent) if (!p.visible) return false; return true; };
      root.traverse((m) => {
        if (!m.isMesh || !vis(m) || /shadow|ring|mark/i.test(m.name)) return; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, e = m.matrixWorld.elements;
        for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
          const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
          v.project(wx, wy, wz, P); if (!P.vis) continue; any = true; o.l = Math.min(o.l, P.x); o.r = Math.max(o.r, P.x); o.t = Math.min(o.t, P.y); o.b = Math.max(o.b, P.y);
        }
      });
      return any ? o : null;
    };
    const holder = (() => { let h = null; v.scene.traverse((o) => { if (!h && o.name === 'kaykit-hero' && o.visible) h = o; }); return h; })();
    const hero = rect(W.player.id) ?? (holder ? meshRect(holder) : null);
    const mons = W.actors.filter((a) => a.kind !== 'player' && a.alive).map((a) => ({ kind: a.kind, r: rect(a.id) })).filter((m) => m.r);
    // telegraph outlines (the same points the camera's pull-back keeps on screen)
    const P = { x: 0, y: 0, vis: false }, pts = [];
    const push = (x, z) => { v.project(x, 0.05, z, P); pts.push({ x: P.x, y: P.y, vis: P.vis }); };
    for (const t of W.tele) {
      if (t.shape === 'circle' || t.shape === 'ring' || t.shape === 'arena') for (let i = 0; i < 16; i++) { const a = i * (Math.PI / 8); push(t.x + Math.cos(a) * t.r, t.z + Math.sin(a) * t.r); }
      else if (t.shape === 'cone') { const b = Math.atan2(t.dz, t.dx), hf = Math.acos(Math.min(1, Math.max(-1, t.cos))); push(t.x, t.z); for (let i = 0; i <= 6; i++) { const a = b - hf + (2 * hf * i) / 6; push(t.x + Math.cos(a) * t.r, t.z + Math.sin(a) * t.r); } }
      else { const px = W.player.x, pz = W.player.z, along = (px - t.x) * t.dx + (pz - t.z) * t.dz, L = Math.min(t.r, Math.max(6, along + 4)), hw = t.w / 2, nx = -t.dz, nz = t.dx; for (const l of [0, L]) for (const s of [-hw, hw]) push(t.x + t.dx * l + nx * s, t.z + t.dz * l + nz * s); }
    }
    const inFrame = pts.filter((p) => p.vis && p.x >= 0 && p.x <= iw && p.y >= 0 && p.y <= ih).length;
    const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    const overHero = hero ? ctl.filter(([, b]) => hit(b, hero)).map(([id]) => id) : [];
    const overMon = []; for (const m of mons) for (const [id, b] of ctl) if (hit(b, m.r)) overMon.push(`${id}×${m.kind}`);
    const overTele = []; for (const [id, b] of ctl) { const n = pts.filter((p) => p.vis && p.x > b.l && p.x < b.r && p.y > b.t && p.y < b.b).length; if (n) overTele.push(`${id}:${n}`); }
    const fog = v.scene.fog, cam = v.camera;
    return { size: [iw, ih], heroPx: hero ? +(hero.b - hero.t).toFixed(1) : null, heroW: hero ? +(hero.r - hero.l).toFixed(1) : null, heroAt: hero ? [Math.round((hero.l + hero.r) / 2), Math.round(hero.b)] : null,
      monsters: mons.length, monPx: mons.map((m) => +(m.r.b - m.r.t).toFixed(1)), tele: W.tele.length, telePts: pts.length, teleInFrame: pts.length ? +(inFrame / pts.length).toFixed(3) : null,
      overHero, overMon, overTele, eye: +cam.position.distanceTo(v.actors.get(W.player.id).root.position).toFixed(2), fog: fog ? [+fog.near.toFixed(1), +fog.far.toFixed(1)] : null,
      calls: v.renderer.info.render.calls, tris: v.renderer.info.render.triangles, tick: W.tick, bossStarted: W.bossStarted };
  });
  report[file] = { ...lay, errors };
  console.log(file, JSON.stringify(report[file]));
  await ctx.close();
}

for (const q of tiersArg.split(',')) for (const orient of orientArg.split(',')) for (const scene of ['field', 'boss']) for (const variant of varArg.split(',')) {
  const [w, h, dpr] = orient === 'land' ? [844, 390, 1] : [390, 844, 2];
  await shot({ w, h, dpr, q, scene, variant, file: `${orient}-${q}-${scene}-${variant}.png` });
}
// side-by-side sheets: default | wide, per orientation / scene / tier
const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
for (const q of tiersArg.split(',')) for (const orient of orientArg.split(',')) {
  const files = [];
  for (const scene of ['field', 'boss']) for (const variant of varArg.split(',')) { const f = `${orient}-${q}-${scene}-${variant}.png`; if (fs.existsSync(path.join(out, f))) files.push(f); }
  if (!files.length) continue;
  const [cw, ch] = orient === 'land' ? [844, 390] : [390, 844], cols = varArg.split(',').length;
  const sheet = await browser.newPage({ viewport: { width: cols * (cw + 16) + 16, height: 2 * (ch + 40) + 20 }, deviceScaleFactor: 1 });
  const cells = files.map((f) => { const r = report[f]; return `<figure><img src="${img(path.join(out, f))}" style="width:${cw}px;height:${ch}px"><figcaption>${f} · hero ${r?.heroPx ?? '-'} px · warnings in frame ${r?.teleInFrame ?? '-'} · ${r?.calls} calls / ${Math.round((r?.tris ?? 0) / 1000)}k tris</figcaption></figure>`; });
  await sheet.setContent(`<body style="margin:0;background:#0b1020;color:#eee;font:13px system-ui;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:16px;padding:16px">${cells.join('')}<style>figure{margin:0}figcaption{margin-top:4px}</style></body>`);
  await sheet.waitForTimeout(400); await sheet.screenshot({ path: path.join(out, `sheet-${orient}-${q}.png`), fullPage: true }); await sheet.close();
  console.log('sheet', orient, q, files.length);
}
fs.writeFileSync(path.join(out, 'widecam-shots.json'), JSON.stringify(report, null, 1));
await browser.close(); srv.close();
