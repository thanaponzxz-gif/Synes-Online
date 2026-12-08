// Ring contrast on the SAME pixels, before vs ?evening=1 (DES-046, team A review 2026-12-08).
// evening-shots.mjs counts "ring pixels" per frame (diff >= 40 and near #FF7A1A / #FF3355), so the count changes when the ground
// behind a ring changes: extra glow pixels pass the threshold and pull p05 down although no ring pixel got weaker. This compares
// only pixels that are ring pixels in both frames, and prints the mean luminance of the ground behind them.
// Usage: node tools/qa/ring-same-pixels.mjs <shots dir> <tag> [<tag> ...]   (tag = s1-low-land, s1-low-port-wide, ...)
// Reads <tag>-{before,evening}-{boss,arenaedge}[-norings].png written by evening-shots.mjs; writes same-pixels.json in the shots dir.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {}); const pg = await browser.newPage();
const [dir, ...tags] = process.argv.slice(2); const out = [];
for (const tag of tags) for (const fr of ['boss', 'arenaedge']) {
  const png = (ev, nr) => fs.readFileSync(path.join(dir, `${tag}-${ev}-${fr}${nr ? '-norings' : ''}.png`)).toString('base64');
  const res = await pg.evaluate(async (imgs) => {
    const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const [Ab, Bb, Ae, Be] = await Promise.all(imgs.map(load));
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (A, i) => 0.2126 * lin(A[i]) + 0.7152 * lin(A[i + 1]) + 0.0722 * lin(A[i + 2]);
    // same rule as evening-shots.mjs ringContrast
    const cls = (A, B, i) => { if (Math.hypot(A[i] - B[i], A[i + 1] - B[i + 1], A[i + 2] - B[i + 2]) < 40) return null; const dO = Math.hypot(A[i] - 255, A[i + 1] - 122, A[i + 2] - 26), dR = Math.hypot(A[i] - 255, A[i + 1] - 51, A[i + 2] - 85); return Math.min(dO, dR) > 70 ? null : dO <= dR ? 'orange' : 'red'; };
    const C = (A, B, i) => { const a = L(A, i), b = L(B, i); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const q = (xs, p) => { const s = [...xs].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3) : null; };
    const mean = (xs) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(4) : null);
    const r = {};
    for (const k of ['orange', 'red']) {
      const cb = [], ce = [], gb = [], ge = []; let onlyBefore = 0, onlyEvening = 0;
      for (let i = 0; i < Ab.length; i += 4) { const kb = cls(Ab, Bb, i), ke = cls(Ae, Be, i);
        if (kb === k && ke === k) { cb.push(C(Ab, Bb, i)); ce.push(C(Ae, Be, i)); gb.push(L(Bb, i)); ge.push(L(Be, i)); } else if (kb === k) onlyBefore++; else if (ke === k) onlyEvening++; }
      r[k] = { both: cb.length, onlyBefore, onlyEvening, p05: [q(cb, 0.05), q(ce, 0.05)], median: [q(cb, 0.5), q(ce, 0.5)], groundL: [mean(gb), mean(ge)] };
    }
    return r;
  }, [png('before', 0), png('before', 1), png('evening', 0), png('evening', 1)]);
  out.push({ tag, frame: fr, ...res });
  const s = (k) => (res[k].both ? `${k} n${res[k].both} (+${res[k].onlyEvening}/-${res[k].onlyBefore}) p05 ${res[k].p05[0]}->${res[k].p05[1]} median ${res[k].median[0]}->${res[k].median[1]} groundL ${res[k].groundL[0]}->${res[k].groundL[1]}` : `${k} -`);
  console.log(`${tag} ${fr}: ${s('orange')} | ${s('red')}`);
}
fs.writeFileSync(path.join(dir, 'same-pixels.json'), JSON.stringify({ tool: 'tools/qa/ring-same-pixels.mjs', note: '[before, evening] on pixels that are ring pixels in both frames', rows: out }, null, 1));
await browser.close();
