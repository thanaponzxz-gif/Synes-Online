// Before / after pairs of two frost-span.mjs runs (lane stage2-dressing): one JPEG per spot, tier and orientation, left = before,
// right = after, with a small label. No image library: the browser canvas does the drawing.
//   node tools/qa/frost-pairs.mjs <before dir> <after dir> <out dir> [--spots a,b] [--tags land,port] [--q 0.8] [--left main] [--right lane]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const valued = new Set(['--spots', '--tags', '--q', '--left', '--right']);
const [before, after, out] = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
if (!before || !after || !out) { console.error('usage: frost-pairs.mjs <before dir> <after dir> <out dir> [--spots a,b] [--tags land,port] [--q 0.8]'); process.exit(2); }
const spots = opt('spots', '') ? opt('spots').split(',') : null, tags = opt('tags', 'land,port').split(','), q = +opt('q', '0.8');
const left = opt('left', 'before'), right = opt('right', 'after');
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const page = await browser.newPage();
let n = 0;
for (const f of fs.readdirSync(after).filter((f) => /^[a-zA-Z]+-(low|medium)-(land|port)\.png$/.test(f)).sort()) {
  const [spot, tier, tag] = f.replace('.png', '').split('-');
  if ((spots && !spots.includes(spot)) || !tags.includes(tag) || !fs.existsSync(path.join(before, f))) continue;
  const jpg = await page.evaluate(async ({ a, b, q, la, lb }) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
    const [A, B] = await Promise.all([load(a), load(b)]), w = A.width, h = A.height, gap = 6, c = document.createElement('canvas');
    c.width = w * 2 + gap; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#10141c'; g.fillRect(0, 0, c.width, h);
    g.drawImage(A, 0, 0); g.drawImage(B, w + gap, 0);
    g.font = 'bold 15px system-ui, sans-serif'; g.textBaseline = 'bottom';
    for (const [t, x] of [[la, 8], [lb, w + gap + 8]]) { const tw = g.measureText(t).width; g.fillStyle = 'rgba(16,20,28,0.78)'; g.fillRect(x - 4, h - 26, tw + 8, 22); g.fillStyle = '#f1f5f8'; g.fillText(t, x, h - 7); }
    return c.toDataURL('image/jpeg', q);
  }, { a: 'data:image/png;base64,' + fs.readFileSync(path.join(before, f)).toString('base64'), b: 'data:image/png;base64,' + fs.readFileSync(path.join(after, f)).toString('base64'), q, la: `${left} · ${tier}`, lb: `${right} · ${tier}` });
  fs.writeFileSync(path.join(out, `${spot}-${tier}-${tag}.jpg`), Buffer.from(jpg.split(',')[1], 'base64')); n++;
}
console.log(`pairs: ${n} -> ${out}`);
await browser.close();
