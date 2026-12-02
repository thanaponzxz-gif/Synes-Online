// W2-G: compose frames into one labelled grid (JPEG). Usage:
//   node tools/qa/bossfx-strip.mjs <out.jpg> <cols> <scale> <label1>=<file1.png> [<label2>=<file2.png> ...]
// Also used for before/after pairs (cols = 2). Decoding and drawing happen in a headless page (no image library needed).
import fs from 'node:fs';
import { chromium } from './pw.mjs';

const [outFile, colsArg = '3', scaleArg = '0.5', ...items] = process.argv.slice(2);
const cols = +colsArg, scale = +scaleArg;
const list = items.map((it) => { const i = it.lastIndexOf('='); /* labels may contain '=', file paths do not */ return { label: it.slice(0, i), b64: fs.readFileSync(it.slice(i + 1)).toString('base64') }; });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const page = await browser.newPage();
const b64 = await page.evaluate(async ({ list, cols, scale }) => {
  const imgs = await Promise.all(list.map(async (x) => { const i = new Image(); i.src = 'data:image/png;base64,' + x.b64; await i.decode(); return i; }));
  const w = Math.round(imgs[0].width * scale), h = Math.round(imgs[0].height * scale), gap = 4, rows = Math.ceil(imgs.length / cols);
  const c = document.createElement('canvas'); c.width = cols * w + (cols - 1) * gap; c.height = rows * h + (rows - 1) * gap;
  const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
  imgs.forEach((im, i) => {
    const x = (i % cols) * (w + gap), y = Math.floor(i / cols) * (h + gap);
    g.drawImage(im, x, y, w, h);
    const t = list[i].label; g.font = `bold ${Math.max(12, Math.round(h * 0.07))}px system-ui, sans-serif`;
    const tw = g.measureText(t).width; g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(x + 4, y + h - Math.round(h * 0.1) - 6, tw + 12, Math.round(h * 0.1) + 2);
    g.fillStyle = '#fff'; g.fillText(t, x + 10, y + h - 9);
  });
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}, { list, cols, scale });
fs.writeFileSync(outFile, Buffer.from(b64, 'base64'));
console.log(outFile, Math.round(fs.statSync(outFile).size / 1024) + ' KB');
await browser.close();
