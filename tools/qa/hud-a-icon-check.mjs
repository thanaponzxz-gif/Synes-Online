// HUD look A: checks one class's skill pictures against team A's design image at phone size (Team A review 2026-12-03).
//   node tools/qa/hud-a-icon-check.mjs <static build dir> <classId> <outDir> [refImage]
// 1. The design image is shown at 844x390 CSS px with devicePixelRatio 3 (an iPhone in landscape) and the skill row + the right
//    cluster are cut out; 2. the game (offline, look A, that class, ult meter full, nothing cooling) is shot the same way and cut
//    at the same CSS boxes; 3. a sheet puts them side by side at 1x CSS (about what the eye sees on the phone) and at 3x device px;
// 4. simple numbers per picture: mean saturation / brightness, dominant hue, bright-subject coverage, and how far apart the
//    5 hues are (the design gives every slot its own colour). Edge + SwiftShader, not a real phone: sizes match, panel colours do not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, cls = 'knight', out = 'docs/qa/hud-a', refImg = 'C:/SYNES_ASSETS/reference/owner-ui-2026-12-03b/ref-A-prismatic.webp'] = process.argv.slice(2);
if (!build || !fs.existsSync(build)) { console.error('usage: hud-a-icon-check.mjs <build dir> <classId> <outDir> [refImage]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const VIEW = { width: 844, height: 390 }, DPR = 3;
const ROW = { x: 380, y: 284, width: 320, height: 100 }, RIGHT = { x: 664, y: 176, width: 180, height: 200 };

// 1. the design image at phone size
const refPage = await browser.newPage({ viewport: VIEW, deviceScaleFactor: DPR });
await refPage.setContent(`<body style="margin:0;overflow:hidden"><img id=r src="data:image/webp;base64,${fs.readFileSync(refImg).toString('base64')}" style="width:844px;height:390px;object-fit:fill;display:block"></body>`);
await refPage.waitForFunction(() => document.getElementById('r').complete);
const refRow = await refPage.screenshot({ clip: ROW }), refRight = await refPage.screenshot({ clip: RIGHT });

// 2. the game, look A, this class
const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR });
await ctx.addInitScript((c) => { try { localStorage.setItem('synes.player', c); } catch {} }, cls);
const game = await ctx.newPage(); const errors = []; game.on('pageerror', (e) => errors.push(e.message));
await game.goto(`${base}?offline&q=low&bot=1&qafreeze&seed=3&skin=A`);
await game.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000 });
await game.evaluate(() => { window.__synesQA.stepTicks(30); window.__synes.world.ns.meter = 100; window.__synesQA.stepTicks(1); });
await game.waitForTimeout(500);
const ourRow = await game.screenshot({ clip: ROW }), ourRight = await game.screenshot({ clip: RIGHT });
const buttons = await game.evaluate(() => Object.fromEntries(['#btn-attack', '#btn-skill', '#btn-skill2', '#btn-skill3', '#btn-ult', '#btn-dodge', '#btn-potion'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, Math.round(r.width)]; })));

// 3 + 4. sheet and numbers (art discs: the design's circles cut from the image, ours = the shipped webp files)
const ART = ['atk', 's1', 's2', 's3', 'ult'];
const refCircles = [[1545, 735, 150], [833, 790, 92], [983, 790, 92], [1131, 790, 92], [1290, 787, 96]]; // centre x, y, art diameter in the 1672x941 image
const ourFiles = ART.map((k) => { const v = fs.readdirSync(path.join(build, 'assets/ui/skill')).filter((f) => f.startsWith(`ui_skill_${cls}_${k}_`)).sort().pop(); return path.join(build, 'assets/ui/skill', v); });
const sheet = await browser.newPage({ viewport: { width: 1000, height: 1200 } });
const b64 = (b) => Buffer.from(b).toString('base64');
const result = await sheet.evaluate(async ({ refSrc, refCircles, ourSrcs, rows }) => {
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
  const stats = (img, sx, sy, sd) => {
    const S = 96, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.drawImage(img, sx, sy, sd, sd, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S).data; let n = 0, sat = 0, val = 0, bright = 0, bn = 0, bs = 0, bv = 0; const hist = new Array(12).fill(0), bh = new Array(12).fill(0);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if ((x - S / 2) ** 2 + (y - S / 2) ** 2 > (S * 0.46) ** 2) continue;
      const i = (y * S + x) * 4, r = d[i] / 255, gg = d[i + 1] / 255, bb = d[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), s = mx ? (mx - mn) / mx : 0;
      let h = 0; if (mx !== mn) { h = mx === r ? ((gg - bb) / (mx - mn)) % 6 : mx === gg ? (bb - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
      n++; sat += s; val += mx; if (mx > 0.6) bright++; hist[Math.floor(h / 30)] += s * mx;
      if (mx < 0.45) { bn++; bs += s; bv += mx; bh[Math.floor(h / 30)] += s; } // the dark area around the subject: its tint
    }
    const top = hist.indexOf(Math.max(...hist)), btop = bh.indexOf(Math.max(...bh));
    return { sat: +(sat / n).toFixed(2), val: +(val / n).toFixed(2), hue: top * 30 + 15, bright: +(bright / n).toFixed(2),
      bg: { share: +(bn / n).toFixed(2), sat: +(bs / Math.max(1, bn)).toFixed(2), val: +(bv / Math.max(1, bn)).toFixed(2), hue: btop * 30 + 15 } };
  };
  const ref = await load(refSrc);
  const refStats = refCircles.map(([x, y, d]) => stats(ref, x - d / 2, y - d / 2, d));
  const ours = await Promise.all(ourSrcs.map(load));
  const ourStats = ours.map((i) => stats(i, i.width * 0.04, i.height * 0.04, i.width * 0.92));
  const spread = (st) => { const hs = st.slice(1).map((s) => s.hue); let m = 360; for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) { const d = Math.abs(hs[i] - hs[j]); m = Math.min(m, Math.min(d, 360 - d)); } return m; };
  const imgs = await Promise.all(rows.map(load));
  const c = document.createElement('canvas'); c.width = 1000; c.height = 1180; const g = c.getContext('2d');
  g.fillStyle = '#16181f'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '16px sans-serif';
  const label = (t, y) => { g.fillStyle = '#ddd'; g.fillText(t, 10, y); };
  label('1× CSS (ขนาดบนจอมือถือ 844×390): บน = ภาพดีไซน์ทีม A · ล่าง = ในเกม look A', 22);
  g.drawImage(imgs[0], 10, 32, 320, 100); g.drawImage(imgs[1], 350, 32, 180, 200);
  g.drawImage(imgs[2], 10, 250, 320, 100); g.drawImage(imgs[3], 350, 250, 180, 200);
  label('3× device px (ซูมดูรายละเอียด): บน = ดีไซน์ · ล่าง = ในเกม', 480);
  g.drawImage(imgs[0], 10, 490, 960, 300); g.drawImage(imgs[2], 10, 800, 960, 300);
  return { refStats, ourStats, refSpread: spread(refStats), ourSpread: spread(ourStats), png: c.toDataURL('image/png') };
}, { refSrc: 'data:image/webp;base64,' + fs.readFileSync(refImg).toString('base64'), refCircles, ourSrcs: ourFiles.map((f) => 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64')), rows: [refRow, refRight, ourRow, ourRight].map((b) => 'data:image/png;base64,' + b64(b)) });
fs.writeFileSync(path.join(out, `icon-check-${cls}.png`), Buffer.from(result.png.split(',')[1], 'base64'));
// the raw crops too (3x device px), for before / after sheets
for (const [n, buf] of [['row-design', refRow], ['row-ours', ourRow], ['right-design', refRight], ['right-ours', ourRight]]) fs.writeFileSync(path.join(out, `icon-check-${cls}-${n}.png`), buf);
const report = { class: cls, view: '844x390 CSS @ DPR 3 (Edge + SwiftShader)', errors, buttonCssPx: buttons, art: ART.map((k, i) => ({ slot: k, design: result.refStats[i], ours: result.ourStats[i] })), hueSpreadMinDeg: { design: result.refSpread, ours: result.ourSpread }, ourFiles: ourFiles.map((f) => path.basename(f)) };
fs.writeFileSync(path.join(out, `icon-check-${cls}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 1));
await browser.close(); srv.close();
