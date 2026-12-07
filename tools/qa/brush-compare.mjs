// brush-compare.mjs: side-by-side sheets, the owner's BRUSH HERO mockups (2026-12-05) next to the game's own shots (brush-shots.mjs).
//   node tools/qa/brush-compare.mjs <mockupDir> <shotsDir> <outDir> [--no-mockup]
// The mockups are the owner's private images: sheets WITH them go to a folder outside the public repo. --no-mockup draws only the
// game's shots (before = main, after = this lane) for docs/qa/brush-theme.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { chromium } from './pw.mjs';
const [mock, shots, out, flag] = process.argv.slice(2);
const withMock = flag !== '--no-mockup';
fs.mkdirSync(out, { recursive: true });
const u = (f) => pathToFileURL(f).href;
const S = (n) => path.join(shots, n), M = (n) => path.join(mock, n);
const has = (f) => fs.existsSync(f);
const meta = (tag) => { try { return JSON.parse(fs.readFileSync(S(`${tag}.json`), 'utf8')); } catch { return {}; } };
const after = meta('after');
/** the HUD shot with the stage plaque held clear (brush-shots takes it when enemies stand under the plaque and it fades) */
const hudL = has(S('after-landscape-hud-titleclear.png')) ? S('after-landscape-hud-titleclear.png') : S('after-landscape-hud.png');
/** a crop of an image: [x, y, w, h] in the image's own px, drawn at `scale` */
const crop = (src, [x, y, w, h], scale, iw, ih, label) => `<figure><div style="width:${w * scale}px;height:${h * scale}px;background:url('${u(src)}') ${-x * scale}px ${-y * scale}px / ${iw * scale}px ${ih * scale}px no-repeat"></div><figcaption>${label}</figcaption></figure>`;
const full = (src, w, label) => `<figure><img src="${u(src)}" style="width:${w}px"><figcaption>${label}</figcaption></figure>`;
const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:14px;background:#22252e;color:#eee;font:14px system-ui,"Segoe UI","Noto Sans Thai",sans-serif}
h1{font-size:17px;margin:0 0 10px}.row{display:flex;gap:14px;align-items:flex-start;margin-bottom:12px;flex-wrap:wrap}figure{margin:0}figcaption{font-size:12px;color:#bbb;margin-top:4px;max-width:900px}
img,figure>div{border:1px solid #555;display:block}</style></head><body><h1>${title}</h1>${body}</body></html>`;
const sheets = [];
// HUD title + damage number, landscape (the mockup's game area is its whole width; its top 28 px is the image's own label strip)
{
  const tb = after.landscape?.title?.box; // css px at 844x390 -> shot px x2
  const titleCrop = tb ? [Math.max(0, (tb[0] - 30) * 2), Math.max(0, (tb[1] - 10) * 2), (tb[2] + 60) * 2, (tb[3] + 24) * 2] : [560, 0, 560, 200];
  const parts = [];
  if (withMock) parts.push(`<div class="row">${full(M('13-brush-hud-title-damage.png'), 760, 'mockup 13 (owner, 511×291) · กรอบแดง = ชื่อด่าน + เลขดาเมจ')}${full(hudL, 760, 'เกม (lane/brush-theme) 844×390 · look A · 0:01.5 · เลขตัวอย่าง 120 บนมอน + เลขรวม 839 · ป้ายแสดงเต็ม (ตอนนี้มีมอนอยู่ใต้ป้าย ในเกมจริงป้ายจะจางเหลือ 25 %)')}</div><div class="row">${full(S('after-landscape-hud.png'), 520, 'เกมจริงในวินาทีเดียวกัน: ป้ายจางเพราะมีมอนอยู่ใต้ป้าย')}</div>`,
    `<div class="row">${crop(M('13-brush-hud-title-damage.png'), [172, 36, 182, 76], 2.4, 511, 291, 'mockup: ป้ายชื่อด่าน')}${crop(hudL, titleCrop, 0.78, 1688, 780, 'เกม: ป้ายชื่อด่าน')}${crop(M('13-brush-hud-title-damage.png'), [268, 112, 86, 56], 2.4, 511, 291, 'mockup: เลข 120')}</div>`);
  else parts.push(`<div class="row">${has(S('before-landscape-hud.png')) ? full(S('before-landscape-hud.png'), 760, 'ก่อน: main (ชื่อด่านทอง, เลขแบบเดิม)') : ''}${full(hudL, 760, 'หลัง: lane/brush-theme (ป้ายพู่กัน แสดงเต็ม, เลขพู่กัน)')}</div><div class="row">${full(S('after-landscape-hud.png'), 520, 'หลัง: วินาทีเดียวกันในเกมจริง (ป้ายจางเพราะมีมอนอยู่ใต้ป้าย)')}</div>`);
  sheets.push(['hud-landscape', page('BRUSH HERO · HUD ชื่อด่าน + เลขดาเมจ (แนวนอน 844×390)', parts.join(''))]);
}
// damage-number setting: brush vs classic, both orientations
{
  const row = (o, w) => `<div class="row">${full(S(`after-${o}-dmg-brush.png`), w, `${o}: ตัวเลขดาเมจ = พู่กัน (ค่าเริ่มต้น)`)}${full(S(`after-${o}-dmg-classic.png`), w, `${o}: ตัวเลขดาเมจ = แบบเดิม (เลือกในเมนูหยุด)`)}</div>`;
  sheets.push(['dmg-setting', page('ตั้งค่า "ตัวเลขดาเมจ: พู่กัน / แบบเดิม" (สลับผ่าน select ในเมนูหยุด)', row('landscape', 700) + `<div class="row">${full(S('after-portrait-dmg-brush.png'), 300, 'portrait: พู่กัน')}${full(S('after-portrait-dmg-classic.png'), 300, 'portrait: แบบเดิม')}${withMock ? full(M('13-brush-hud-title-damage.png'), 520, 'mockup 13') : ''}</div>`)]);
}
// result card, landscape + portrait
{
  const parts = [];
  if (withMock) parts.push(`<div class="row">${full(M('12-brush-result-screen.png'), 760, 'mockup 12 (owner, 537×300)')}${full(S('after-landscape-result.png'), 760, 'เกม 844×390 หลังชนะจริง (บอทสู้ ~25 วิ แล้วจบบอส)')}</div>`,
    `<div class="row">${full(M('12-brush-result-screen.png'), 520, 'mockup 12')}${full(S('after-portrait-result.png'), 330, 'เกม 390×844 (แนวตั้ง: ทีม B จัดเองจากแบบแนวนอน)')}</div>`);
  else parts.push(`<div class="row">${has(S('before-landscape-result.png')) ? full(S('before-landscape-result.png'), 700, 'ก่อน: main') : ''}${full(S('after-landscape-result.png'), 700, 'หลัง: lane/brush-theme')}</div>`,
    `<div class="row">${has(S('before-portrait-result.png')) ? full(S('before-portrait-result.png'), 330, 'ก่อน: main แนวตั้ง') : ''}${full(S('after-portrait-result.png'), 330, 'หลัง: แนวตั้ง')}</div>`);
  sheets.push(['result', page('BRUSH HERO · หน้าจบด่าน', parts.join(''))]);
}
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const pg = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
for (const [name, html] of sheets) {
  const f = path.join(out, `_${name}.html`); fs.writeFileSync(f, html);
  await pg.goto(u(f)); await pg.waitForTimeout(400);
  await pg.screenshot({ path: path.join(out, `${withMock ? 'compare' : 'before-after'}-${name}.png`), fullPage: true });
  fs.rmSync(f);
}
await browser.close();
console.log('sheets', sheets.map((s) => s[0]).join(', '), '->', out);
