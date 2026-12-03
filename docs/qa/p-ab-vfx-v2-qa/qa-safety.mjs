// QA safety: per-tick luminance / player readability / reserved colours / telegraph visibility during effects (fx=v2).
// usage: node qa-safety.mjs <base> <out.json> <q> [effect names comma]
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, outf, q = 'medium', only] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ALL = [
  { name: 'ult', start: 'ult', kind: 'lumen_loom', n: 50, near: 2.0 },
  { name: 'skill2A', start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'A' },
  { name: 'skill2B', start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'B' },
  { name: 'skill2C', start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'C' },
  { name: 'skill3', start: 'Digit3', kind: 'resonant_knot', n: 40, near: 1.8 },
  { name: 'skill1', start: 'Digit1', kind: 'echo_needle', n: 30, near: 3.0 },
  { name: 'combo', start: 'KeyJ', kind: 'attack', n: 40, near: 1.6 },
  { name: 'dodge', start: 'KeyK', kind: 'dodge', n: 20, near: 3.5 },
];
const EFF = only ? ALL.filter((e) => only.split(',').includes(e.name)) : ALL;
const out = {};
for (const E of EFF) for (const tele of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch {} let s = 0x9e3779b9; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }, q);
  await page.goto(`${base}/?ruleset=ninja-roam-1&offline&autostart&seed=7&placeholder&qafreeze&fx=v2&q=${q}${E.storm ? '&storm=' + E.storm : ''}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA && window.__fxV2, null, { timeout: 120000 });
  const r = await page.evaluate(async ([E, tele]) => {
    const S = window.__synes, w = S.world, v = S.view, QA = window.__synesQA, cv = v.renderer.domElement;
    QA.stepTicks(30);
    const p = w.player;
    const e = w.actors.filter((e) => e.kind !== 'player' && e.kind !== 'prismback' && e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (e) { e.hp = e.maxHp = 9999; p.x = e.x; p.z = e.z + E.near; } p.fx = 0; p.fz = -1; p.hp = p.maxHp; QA.stepTicks(2);
    let T = null;
    if (tele) { // a circle telegraph (r 3.2) centred 1.5 m in front of the player, kept alive by the harness (QA injection, not a sim change)
      T = { id: w.nextId++, owner: e.id, atk: { id: 'hop', nameTh: 'qa', shape: 'circle', windup: 1, dmg: 0, r: 3.2, tipTh: '' }, enemyTh: 'qa', shape: 'circle', x: p.x, z: p.z - 1.5, dx: 0, dz: -1, r: 3.2, w: 0, cos: 0, t: 9, total: 9, area: false };
      w.tele.push(T);
    }
    const press = (code) => { if (code === 'ult') document.querySelector('#btn-ult').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); else { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } };
    const W = cv.width, H = cv.height, c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g = c2.getContext('2d', { willReadFrequently: true });
    const grab = () => { g.drawImage(cv, 0, 0); return g.getImageData(0, 0, W, H).data; };
    const fxm = v.scene.getObjectByName('fx-v2');
    const luma = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    const reserved = (d, i) => { const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn; if (mx < 0.5 || dl / mx < 0.6) return 0; let h; if (mx === r) h = 60 * (((gg - b) / dl + 6) % 6); else if (mx === gg) h = 60 * ((b - r) / dl + 2); else h = 60 * ((r - gg) / dl + 4); return (Math.abs(h - 24) <= 15 || Math.min(Math.abs(h - 348), 360 - Math.abs(h - 348)) <= 15) ? 1 : 0; };
    const playerMask = () => {
      const model = v.playerModel(w); if (!model) return null; const keep = new Set(); model.traverseAncestors((a) => keep.add(a)); keep.add(model);
      const vis = new Map(); const hide = (o) => { for (const c of o.children) { vis.set(c, c.visible); if (!keep.has(c)) c.visible = false; else if (c !== model) hide(c); } };
      hide(v.scene); model.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) { const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (mt && (mt.blending !== 1 || (mt.transparent && mt.opacity < 1))) { vis.set(o, o.visible); o.visible = false; } } }); const bg = v.scene.background, fog = v.scene.fog; v.scene.background = null; v.scene.fog = null; v.renderer.setClearColor(0x000000, 1);
      const obr = v.scene.onBeforeRender; v.scene.onBeforeRender = () => {}; v.renderer.render(v.scene, v.camera); v.scene.onBeforeRender = obr; const d = grab(); const m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 10 ? 1 : 0;
      for (const [c, s] of vis) c.visible = s; v.scene.background = bg; v.scene.fog = fog; return m;
    };
    press(E.start); QA.stepTicks(1);
    const a0 = w.ns.action; if (!a0 || a0.kind !== E.kind) return { err: `did not start (${a0?.kind})` };
    const rows = []; let prev = null;
    for (let k = 0; k < E.n; k++) {
      if (T) { T.t = 9; if (!w.tele.includes(T)) w.tele.push(T); }
      if (E.name === 'combo' && (k === 6 || k === 17)) press('KeyJ');
      const on = grab(); const png = [4, 9, 15, 21, 24, 28, 34].includes(k) ? cv.toDataURL('image/jpeg', 0.8) : null;
      let lumSum = 0, resOn = 0; for (let i = 0; i < W * H; i++) { lumSum += luma(on, i * 4); resOn += reserved(on, i * 4); }
      const mean = lumSum / (W * H);
      const mask = playerMask(); let pn = 0, pb = 0, pl = 0;
      if (mask) for (let i = 0; i < W * H; i++) if (mask[i]) { pn++; const l = luma(on, i * 4); pl += l; if (l > 0.9) pb++; }
      let resOff = 0, meanOff = 0;
      if (fxm) { const was = fxm.visible; fxm.visible = false; const obr = v.scene.onBeforeRender; v.scene.onBeforeRender = () => {}; v.renderer.render(v.scene, v.camera); v.scene.onBeforeRender = obr; const off = grab(); fxm.visible = was; let ls = 0; for (let i = 0; i < W * H; i++) { ls += luma(off, i * 4); resOff += reserved(off, i * 4); } meanOff = ls / (W * H); }
      rows.push({ k, tick: w.tick, mean: +mean.toFixed(4), meanOff: +meanOff.toFixed(4), dMean: prev === null ? 0 : +(mean - prev).toFixed(4), playerPx: pn, playerBright: pb, playerFracBright: pn ? +(pb / pn).toFixed(4) : null, playerMeanLum: pn ? +(pl / pn).toFixed(3) : null, resOn, resOff, fxTris: window.__fxV2.snapshot().tris, png });
      prev = mean;
      QA.stepTicks(1);
    }
    return { rows, maxTris: window.__fxV2.snapshot().maxTris, refused: window.__fxV2.snapshot().refused };
  }, [E, tele]);
  if (r.err) { console.log(E.name, tele, r.err); await ctx.close(); continue; }
  fs.mkdirSync(outf + '_png', { recursive: true });
  for (const row of r.rows) { if (row.png) fs.writeFileSync(`${outf}_png/${E.name}-${tele ? 'tele' : 'plain'}-k${row.k}.jpg`, Buffer.from(row.png.split(',')[1], 'base64')); delete row.png; }
  out[`${E.name}/${tele ? 'tele' : 'plain'}`] = r; console.log('done', E.name, tele, r.rows.length);
  await ctx.close();
}
fs.writeFileSync(outf, JSON.stringify(out)); await browser.close();
