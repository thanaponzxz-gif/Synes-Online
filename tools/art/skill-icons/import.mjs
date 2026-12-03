// Brings painted skill pictures from the asset inbox into the game (HUD look A):
//   node tools/art/skill-icons/import.mjs <inbox png> [...]      e.g. assets/_inbox/ui_skill_knight_s1_v02.png
// Each picture is cut to a disc, scaled to 256 px and saved as WebP (q 0.9) in public/assets/ui/skill/ under the same name.
// It also counts pixels near the reserved warning colours (#FF7A1A orange, #FF3355 red) and of strong orange/red overall, and
// prints them: the art must not read as an enemy warning. Uses the global Playwright + Edge, like tools/qa.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from '../../qa/pw.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: import.mjs <png> [...]'); process.exit(2); }
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await browser.newPage();
const out = path.join(root, 'public/assets/ui/skill');
fs.mkdirSync(out, { recursive: true });
for (const f of files) {
  const name = path.basename(f, path.extname(f));
  const r = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, S, S);
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 0.5, 0, Math.PI * 2); g.fill();
    const d = g.getImageData(0, 0, S, S).data; let near = 0, warm = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue; n++;
      const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
      if ((Math.abs(R - 255) + Math.abs(G - 122) + Math.abs(B - 26) < 60) || (Math.abs(R - 255) + Math.abs(G - 51) + Math.abs(B - 85) < 60)) near++;
      if (R > 200 && G < 150 && B < 110 && R - G > 80) warm++; // strong orange / red
    }
    return { url: c.toDataURL('image/webp', 0.9), w: img.width, h: img.height, near, warm, n };
  }, 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
  const dst = path.join(out, name + '.webp');
  fs.writeFileSync(dst, Buffer.from(r.url.split(',')[1], 'base64'));
  console.log(`${name}: ${r.w}x${r.h} -> ${fs.statSync(dst).size} B · near reserved ${r.near} px · strong orange/red ${(100 * r.warm / r.n).toFixed(1)}%`);
}
await browser.close();
