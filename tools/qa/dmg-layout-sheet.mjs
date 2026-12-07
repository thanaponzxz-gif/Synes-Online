// dmg-layout-sheet.mjs: one before/after sheet from dmg-layout-shots.mjs output (same ticks side by side, metrics underneath).
//   node tools/qa/dmg-layout-sheet.mjs <dir> [perRun=3]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [dir, perRun = '3'] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => /^(before|after)-.*-t\d+\.png$/.test(f));
const metrics = (tag) => { try { return JSON.parse(fs.readFileSync(path.join(dir, `${tag}-metrics.json`), 'utf8')); } catch { return {}; } };
const mb = metrics('before'), ma = metrics('after');
const rows = [];
for (const key of ['land-brush', 'land-classic', 'port-brush', 'port-classic']) {
  const ticks = files.filter((f) => f.startsWith(`after-${key}-`)).map((f) => f.match(/-t(\d+)\.png$/)[1]).filter((t) => files.includes(`before-${key}-t${t}.png`)).slice(0, +perRun);
  for (const t of ticks) rows.push({ key, t, b: `before-${key}-t${t}.png`, a: `after-${key}-t${t}.png` });
}
const m = (x) => x ? `vis avg ${x.visAvg} · max ${x.visMax} · attack max ${x.attackMax} · labels ${x.labelsSeen} · over warning ${x.warnOverlapFrames} frames${x.stats?.lift ? ` · lift ${JSON.stringify(x.stats.lift)}` : ''}` : 'n/a';
const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;
const html = `<!doctype html><meta charset=utf-8><body style="margin:0;background:#15121f;color:#eee;font:14px system-ui">
<h2 style="margin:10px">DES-047 damage numbers · before = main 7a7e68a · after = lane/dmg-layout · Low · same replay (bot, seed 4, frozen sim)</h2>
${rows.map((r) => `<div style="display:flex;gap:8px;margin:8px;align-items:flex-start"><div style="width:110px">${r.key}<br>tick ${+r.t}</div>
<figure style="margin:0"><figcaption>before</figcaption><img src="${img(r.b)}" style="max-height:${r.key.startsWith('port') ? 520 : 300}px"></figure>
<figure style="margin:0"><figcaption>after</figcaption><img src="${img(r.a)}" style="max-height:${r.key.startsWith('port') ? 520 : 300}px"></figure></div>`).join('')}
<div style="margin:10px">${['land-brush', 'land-classic', 'port-brush', 'port-classic'].map((k) => `<p>${k}<br>before: ${m(mb[k])}<br>after: ${m(ma[k])}</p>`).join('')}</div></body>`;
fs.writeFileSync(path.join(dir, 'sheet.html'), html);
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const page = await browser.newPage({ viewport: { width: 1800, height: 900 } });
await page.goto('file:///' + path.resolve(dir, 'sheet.html').replace(/\\/g, '/'));
await page.screenshot({ path: path.join(dir, 'before-after-sheet.png'), fullPage: true });
await browser.close();
console.log('sheet', rows.length, 'pairs');
