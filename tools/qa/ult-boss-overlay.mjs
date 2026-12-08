// Team A (review 2026-12-07 §DES-041, to-do 2): pictures of a boss warning ring over the ult rain, Low / Medium, landscape / portrait.
// The rule to see: the warnings draw over the fire (order 10 vs fire 6 / field 8), the fire inside a warning drops to <= 15 %, around a
// monster winding up to <= 30 %. Opens a static build at the boss (?start=boss, frozen sim), puts the knight 3 m in front of the boss and
// steps until the boss shows a warning, then presses the ult (key 4) on that tick and takes frames while both are on screen. Counts the
// near-warning pixels (within 60 RGB of #FF7A1A / #FF3355) with the ult's layers shown and hidden, so what the ult adds is measured apart
// from the boss's own warning (which IS that colour).
//   node tools/qa/ult-boss-overlay.mjs <static build dir (SYNES_SEYRIN_PUBLIC=1)> [outDir=docs/qa/ult-fire/rain] [tiers=low,medium] [orients=land,port]
// LIMITS: Edge + SwiftShader on a PC, not a phone. Port: ULTBOSS_PORT (default 8145).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/ult-fire/rain', tiersArg = 'low,medium', orientArg = 'land,port'] = process.argv.slice(2);
if (!build || !fs.existsSync(build)) { console.error('usage: ult-boss-overlay.mjs <build dir> [outDir] [tiers] [orients]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const PORT = +(process.env.ULTBOSS_PORT || 8145);
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
/** ticks after the press: both of blow 01 landed (7), blow 02 coming (10), landed (13), the big one coming (16), landed (19), fading (26) */
const AT = process.env.ULTBOSS_AT ? process.env.ULTBOSS_AT.split(',').map(Number) : [0, 7, 10, 13, 16, 19, 26];
/** ULTBOSS_PRESS: press the ult on this sim tick (found beforehand so that boss warnings overlap the beats wanted, e.g. a middle beat
 *  and the last one of the long rain, DES-041 §8); default: the first tick the boss shows a warning. ULTBOSS_ZOOM: View.camZoom.
 *  ULTBOSS_NAME: file name prefix (default boss-overlay). */
const PRESS = process.env.ULTBOSS_PRESS ? +process.env.ULTBOSS_PRESS : null, ZOOM = +(process.env.ULTBOSS_ZOOM || 1), NAME = process.env.ULTBOSS_NAME || 'boss-overlay';
const report = { build: path.basename(build), note: 'Edge + SwiftShader on a PC, not a phone', at: AT, runs: [], errors: [] };

for (const orient of orientArg.split(',')) for (const tier of tiersArg.split(',')) {
  const [W, H] = orient === 'port' ? [390, 844] : [844, 390];
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.shake', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${orient} ${tier}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) report.errors.push(`console ${orient} ${tier}: ${m.text()}`); });
  await page.goto(`http://127.0.0.1:${PORT}/?offline&seed=3&q=${tier}&autostart&qafreeze&party=0&ult=1&player=knight&start=boss&ultfeel=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world && window.__fireUlt, null, { timeout: 180000 });
  // into the boss area, 3 m in front of the boss, kept alive and in place until the boss shows a warning
  if (ZOOM !== 1) await page.evaluate((z) => { window.__synes.view.camZoom = z; }, ZOOM);
  const found = await page.evaluate((PRESS) => {
    const Q = window.__synesQA, w = window.__synes.world, b = w.boss;
    const put = () => { const p = w.player; p.hp = p.maxHp; p.x = b.x; p.z = b.z + b.r + 3; p.fx = 0; p.fz = -1; };
    for (let i = 0; i < 900; i++) { put(); if (PRESS !== null && w.tick < PRESS) { Q.stepTicks(1, false); continue; } if (PRESS === null) Q.stepTicks(1, false); if (PRESS !== null ? w.tick === PRESS : w.bossStarted && w.tele.some((t) => t.owner === b.id)) { Q.stepTicks(0); return { tick: w.tick, ok: true, tele: w.tele.filter((t) => t.owner === b.id).map((t) => ({ t: +(t.t ?? 0).toFixed(2) })) }; } }
    Q.stepTicks(0); return { tick: w.tick, ok: false };
  }, PRESS);
  if (!found.ok) { report.errors.push(`${orient} ${tier}: no boss warning within 900 ticks`); await ctx.close(); continue; }
  await page.keyboard.press('4');
  const frames = []; let done = 0;
  for (const t of AT) {
    if (t > done) { await page.evaluate((n) => { const w = window.__synes.world, b = w.boss; for (let i = 0; i < n; i++) { const p = w.player; p.hp = p.maxHp; p.x = b.x; p.z = b.z + b.r + 3; window.__synesQA.stepTicks(1, false); } window.__synesQA.stepTicks(0); }, t - done); done = t; }
    const r = await page.evaluate(async () => {
      const v = window.__synes.view, w = window.__synes.world, sc = v.scene;
      const near = (d, p) => Math.hypot(d[p] - 255, d[p + 1] - 122, d[p + 2] - 26) < 60 || Math.hypot(d[p] - 255, d[p + 1] - 51, d[p + 2] - 85) < 60;
      const grab = async (hide) => {
        const onB = sc.onBeforeRender;
        if (hide) sc.onBeforeRender = (...a) => { onB.apply(sc, a); for (const o of sc.children) if (hide.includes(o.name)) o.visible = false; };
        v.render(w, 1, 0); sc.onBeforeRender = onB;
        const url = v.renderer.domElement.toDataURL('image/png'), im = new Image(); im.src = url; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let p = 0; p < d.length; p += 4) if (near(d, p)) n++;
        return { n, url, px: d.length / 4 };
      };
      const without = await grab(['fire-ult', 'fire-ult-marks']), noRing = await grab(['fire-ult-marks']), withUlt = await grab(null);
      return { tick: w.tick, tele: w.tele.filter((t) => t.owner === w.boss.id).length, fire: window.__fireUlt.count(), warnWith: withUlt.n, warnWithout: without.n, warnNoRing: noRing.n, px: withUlt.px, png: withUlt.url.split(',')[1] };
    });
    frames.push({ t, ...r, png: Buffer.from(r.png, 'base64') });
  }
  // a strip of the frames (half size), labelled with the boss warning count and what the ult adds in near-warning pixels
  const pg = await browser.newPage({ viewport: { width: 400, height: 200 } });
  const url = await pg.evaluate(async (fr) => {
    const w = fr[0].w, h = fr[0].h, pad = 22, c = document.createElement('canvas'); c.width = w * fr.length; c.height = h + pad; const x = c.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.font = '13px sans-serif'; x.fillStyle = '#fff';
    for (let i = 0; i < fr.length; i++) { const img = new Image(); img.src = 'data:image/png;base64,' + fr[i].b64; await img.decode(); x.drawImage(img, i * w, pad, w, h); x.fillText(fr[i].label, i * w + 6, 16); }
    return c.toDataURL('image/jpeg', 0.86);
  }, frames.map((f) => ({ label: `+${(f.t / 30).toFixed(2)} s · warn ${f.tele} · ult +${f.warnWith - f.warnWithout} px (ring ${f.warnWith - f.warnNoRing})`, b64: f.png.toString('base64'), w: Math.round(W / 2), h: Math.round(H / 2) })));
  await pg.close();
  fs.writeFileSync(path.join(out, `${NAME}-${orient}-${tier}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  if (!process.env.ULTBOSS_AT) { const mid = frames.find((f) => f.t === 13) ?? frames[0]; fs.writeFileSync(path.join(out, `${NAME}-${orient}-${tier}-0_43s.png`), mid.png); }
  else for (const f of frames.filter((x) => x.tele > 0 && x.fire > 0)) fs.writeFileSync(path.join(out, `${NAME}-${orient}-${tier}-t${f.t}.png`), f.png);
  const run = { orient, tier, pressTick: found.tick, frames: frames.map((f) => ({ t: f.t, bossWarnings: f.tele, fireQuads: f.fire, nearWarnWithUlt: f.warnWith, nearWarnWithoutUlt: f.warnWithout, ultAdds: f.warnWith - f.warnWithout, fieldRingAdds: f.warnWith - f.warnNoRing, ultAddsShare: +((100 * (f.warnWith - f.warnWithout)) / f.px).toFixed(3) })) };
  report.runs.push(run);
  console.log(orient, tier, JSON.stringify(run.frames.map((f) => [f.t, f.bossWarnings, f.ultAdds, f.fieldRingAdds, f.fireQuads])));
  await ctx.close();
}
fs.writeFileSync(path.join(out, `${NAME}.json`), JSON.stringify(report, null, 1) + '\n');
console.log('errors', report.errors.length, report.errors.slice(0, 5));
await browser.close(); srv.close();
