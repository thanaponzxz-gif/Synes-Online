// to-webp.mjs: PNG/JPEG -> WebP with the browser's own encoder (no image library in the repo). Keeps the pixel size unless --max is given.
//   node tools/qa/to-webp.mjs <outDir> <quality 0-1> <file ...> [--max 1600]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const args = process.argv.slice(2);
const mi = args.indexOf('--max'); const max = mi >= 0 ? +args.splice(mi, 2)[1] : 0;
const [out, q, ...files] = args;
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await browser.newPage();
for (const f of files) {
  const b64 = fs.readFileSync(f).toString('base64'), mime = f.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const res = await page.evaluate(async ({ b64, mime, q, max }) => {
    const img = new Image(); img.src = `data:${mime};base64,${b64}`; await img.decode();
    const s = max && img.width > max ? max / img.width : 1, w = Math.round(img.width * s), h = Math.round(img.height * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
    const url = c.toDataURL('image/webp', +q); return { w, h, data: url.slice(url.indexOf(',') + 1), webp: url.startsWith('data:image/webp') };
  }, { b64, mime, q, max });
  if (!res.webp) throw new Error('this browser cannot encode WebP');
  const dst = path.join(out, path.basename(f).replace(/\.(png|jpe?g)$/i, '.webp'));
  fs.writeFileSync(dst, Buffer.from(res.data, 'base64'));
  console.log(path.basename(dst), `${res.w}x${res.h}`, Math.round(fs.statSync(dst).size / 1024) + ' KB');
}
await browser.close();
