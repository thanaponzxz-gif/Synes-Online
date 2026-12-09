// font-zoom.mjs: close-ups of the spots tools/qa/font-shots.mjs flagged (Thai marks near a clipping edge, tight boxes), the four
// fonts side by side, so a person can see whether a mark is really cut. Static page (no 3D): the browser draws the crops from the PNGs.
//   node tools/qa/font-zoom.mjs <shotsDir> <outPng> [scale=2]
// Crops are in the shots' own pixels (deviceScaleFactor 2). Edit CROPS when the UI layout moves.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { chromium } from './pw.mjs';
const [dir, outPng, scaleArg = '2'] = process.argv.slice(2); const S = +scaleArg;
const FONTS = [['system', 'system-ui (ตอนนี้)'], ['a', 'A · Kanit'], ['b', 'B · Prompt'], ['c', 'C · Chakra Petch']];
const CROPS = [
  { label: 'กระเป๋า: ชื่อในช่อง (กล่องสูง 11 px)', shot: 'bag-landscape', x: 30, y: 140, w: 680, h: 110 },
  { label: 'กระเป๋า: ปุ่มล้างคลังทดลอง', shot: 'bag-landscape', x: 770, y: 445, w: 860, h: 95 },
  { label: 'ร้าน: แถวสินค้า', shot: 'shop-landscape', x: 40, y: 140, w: 680, h: 100 },
  { label: 'HUD แนวตั้ง: เลข HP', shot: 'hud-portrait', x: 130, y: 60, w: 400, h: 70 },
  { label: 'คำแนะนำ (แนวนอน)', shot: 'objective-landscape', x: 0, y: 0, w: 0, h: 0 },
];
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await browser.newPage({ deviceScaleFactor: 1 });
const rows = CROPS.map((c) => {
  const cells = FONTS.map(([f, name]) => {
    const file = path.join(dir, `${c.shot}-${f}.png`); if (!fs.existsSync(file)) return '';
    const src = pathToFileURL(path.resolve(file)).href;
    const box = c.w ? `width:${c.w * S}px;height:${c.h * S}px` : '';
    const img = c.w ? `<img src="${src}" style="display:block;transform-origin:0 0;transform:translate(${-c.x * S}px,${-c.y * S}px) scale(${S})">` : `<img src="${src}" style="display:block;width:calc(100% );max-width:${700 * S / 2}px">`;
    return `<figure style="margin:0"><figcaption>${name}</figcaption><div style="overflow:hidden;outline:1px solid #555;${box}">${img}</div></figure>`;
  }).join('');
  return `<h3 style="margin:14px 0 6px">${c.label} <small style="color:#999;font-weight:400">(${c.shot}, ขยาย ${S * 2}× ของขนาดจริงบนจอ)</small></h3><div style="display:grid;grid-template-columns:repeat(2,max-content);gap:8px 14px">${cells}</div>`;
}).join('');
const tmp = path.join(path.dirname(outPng), '_zoom.html');
fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:12px;background:#111;color:#fff;font:600 20px system-ui;width:max-content">${rows}</body>`);
await page.goto(pathToFileURL(path.resolve(tmp)).href); await page.waitForFunction(() => [...document.images].every((i) => i.complete));
await page.screenshot({ path: outPng, fullPage: true });
fs.rmSync(tmp); await browser.close();
console.log('wrote', outPng);
