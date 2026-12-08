// Ring contrast on the SAME pixels, before vs ?evening=1 (DES-046, team A reviews 2026-12-08 and 2026-12-09 B1 / B2).
// evening-shots.mjs counts "ring pixels" per frame (diff >= 40 and near #FF7A1A / #FF3355), so the count changes when the ground
// behind a ring changes: extra glow pixels pass the threshold and pull p05 down although no ring pixel got weaker. This compares
// only pixels that are ring pixels in both frames (contrast and dRGB), prints the mean luminance of the ground behind them, counts the
// ring pixels only one frame has (lost = only before), and checks team A's B1 limits:
//   arena edge (arenaedge), meadow Low: p05 contrast may drop <= 0.030 AND <= 3 % of before (both colours);
//   arena edge, windleaf orange: <= 0.006 AND <= 1 %; every other row (the full arena included): p05 must not drop;
//   every row: median contrast and dRGB p05 must not drop. Ring pixels lost are listed for team A ("no ring part lost"), not judged here.
// Usage: node tools/qa/ring-same-pixels.mjs <shots dir> [--crops] <tag> [<tag> ...]   (tag = s1-low-land, s1-low-port-wide, ...)
// Reads <tag>-{before,evening}-{boss,arenaedge}-3d[-norings].png (3D only, HUD hidden) and summary.json (the hero's screen spot), both
// written by evening-shots.mjs; writes same-pixels.json and, with --crops, <tag>-<frame>-crop.png (B2): before | evening | evening with
// the worst 5 % of the same pixels (cyan), ring pixels only before had (magenta) and the hero (yellow cross), 2x.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const args = process.argv.slice(2), crops = args.includes('--crops'), [dir, ...tags] = args.filter((a) => a !== '--crops');
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {}); const pg = await browser.newPage();
const summary = fs.existsSync(path.join(dir, 'summary.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'summary.json'), 'utf8')).report : [];
const heroOf = (tag, fr) => { const r = summary.find((x) => x.evening && `s${x.stage}-${x.tier}-${x.orient}${x.cam === 'default' ? '' : '-' + x.cam}` === tag); return r?.ringState?.[fr]?.hero ?? null; };
/** B1 (team A 2026-12-09): the allowed p05 drop for this row and colour: [absolute, share of before]; [0, 0] = no drop */
const allowed = (tag, fr, k) => (fr !== 'arenaedge' ? [0, 0] : /^s1-low-/.test(tag) ? [0.03, 0.03] : /^swindleaf-/.test(tag) && k === 'orange' ? [0.006, 0.01] : [0, 0]);
const out = [];
for (const tag of tags) for (const fr of ['boss', 'arenaedge']) {
  const png = (ev, nr) => fs.readFileSync(path.join(dir, `${tag}-${ev}-${fr}-3d${nr ? '-norings' : ''}.png`)).toString('base64');
  const res = await pg.evaluate(async ([imgs, hero, wantCrop]) => {
    const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return { d: g.getImageData(0, 0, c.width, c.height).data, w: im.width, h: im.height, im }; };
    const [ab, bb, ae, be] = await Promise.all(imgs.map(load)), Ab = ab.d, Bb = bb.d, Ae = ae.d, Be = be.d, W = ab.w, H = ab.h;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (A, i) => 0.2126 * lin(A[i]) + 0.7152 * lin(A[i + 1]) + 0.0722 * lin(A[i + 2]);
    const dR = (A, B, i) => Math.hypot(A[i] - B[i], A[i + 1] - B[i + 1], A[i + 2] - B[i + 2]);
    // same rule as evening-shots.mjs ringContrast
    const cls = (A, B, i) => { if (dR(A, B, i) < 40) return null; const dO = Math.hypot(A[i] - 255, A[i + 1] - 122, A[i + 2] - 26), dRd = Math.hypot(A[i] - 255, A[i + 1] - 51, A[i + 2] - 85); return Math.min(dO, dRd) > 70 ? null : dO <= dRd ? 'orange' : 'red'; };
    const C = (A, B, i) => { const a = L(A, i), b = L(B, i); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const q = (xs, p) => { const s = [...xs].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3) : null; };
    const mean = (xs) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(4) : null);
    const r = {}, worst = [], lost = []; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (const k of ['orange', 'red']) {
      const cb = [], ce = [], db = [], de = [], gb = [], ge = [], idx = []; let onlyBefore = 0, onlyEvening = 0;
      for (let i = 0; i < Ab.length; i += 4) { const kb = cls(Ab, Bb, i), ke = cls(Ae, Be, i);
        if (kb === k || ke === k) { const p = i / 4, px = p % W, py = (p / W) | 0; x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
        if (kb === k && ke === k) { cb.push(C(Ab, Bb, i)); ce.push(C(Ae, Be, i)); db.push(dR(Ab, Bb, i)); de.push(dR(Ae, Be, i)); gb.push(L(Bb, i)); ge.push(L(Be, i)); idx.push(i / 4); } else if (kb === k) { onlyBefore++; lost.push(i / 4); } else if (ke === k) onlyEvening++; }
      const p05e = q(ce, 0.05); if (p05e !== null) idx.forEach((p, j) => { if (ce[j] <= p05e) worst.push(p); });
      r[k] = { both: cb.length, onlyBefore, onlyEvening, p05: [q(cb, 0.05), p05e], median: [q(cb, 0.5), q(ce, 0.5)], dRGBp05: [q(db, 0.05), q(de, 0.05)], groundL: [mean(gb), mean(ge)] };
    }
    let crop = null;
    if (wantCrop && x1 >= 0) {
      if (hero) { x0 = Math.min(x0, hero[0]); y0 = Math.min(y0, hero[1]); x1 = Math.max(x1, hero[0]); y1 = Math.max(y1, hero[1]); }
      x0 = Math.max(0, x0 - 20); y0 = Math.max(0, y0 - 20); x1 = Math.min(W - 1, x1 + 20); y1 = Math.min(H - 1, y1 + 20);
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1, S = 2, gap = 6, c = document.createElement('canvas'); c.width = (cw * 3 + gap * 2) * S; c.height = ch * S + 22;
      const g = c.getContext('2d'); g.fillStyle = '#18212b'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
      [ab.im, ae.im, ae.im].forEach((im, j) => g.drawImage(im, x0, y0, cw, ch, j * (cw + gap) * S, 22, cw * S, ch * S));
      const ox = 2 * (cw + gap) * S, dot = (p, col) => { const px = p % W, py = (p / W) | 0; g.fillStyle = col; g.fillRect(ox + (px - x0) * S, 22 + (py - y0) * S, S, S); };
      lost.forEach((p) => dot(p, '#ff00ff')); worst.forEach((p) => dot(p, '#00ffff'));
      if (hero) { const hx = ox + (hero[0] - x0) * S, hy = 22 + (hero[1] - y0) * S; g.strokeStyle = '#ffe600'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx - 10, hy); g.lineTo(hx + 10, hy); g.moveTo(hx, hy - 10); g.lineTo(hx, hy + 10); g.stroke(); }
      g.fillStyle = '#eee'; g.font = '13px sans-serif';
      ['before', '?evening=1', 'evening: cyan = worst 5 % (same pixels) · magenta = ring px only before had · cross = hero'].forEach((t, j) => g.fillText(t, j * (cw + gap) * S + 4, 15));
      crop = c.toDataURL('image/png');
    }
    return { r, box: x1 >= 0 ? [x0, y0, x1, y1] : null, crop };
  }, [[png('before', 0), png('before', 1), png('evening', 0), png('evening', 1)], heroOf(tag, fr), crops]);
  const row = { tag, frame: fr, box: res.box, ...res.r }, verdict = [];
  for (const k of ['orange', 'red']) { const v = row[k]; if (!v.both) continue;
    const [abs, rel] = allowed(tag, fr, k), drop = +(v.p05[0] - v.p05[1]).toFixed(3);
    v.check = { p05Drop: drop, p05Allowed: abs ? `<= ${abs} and <= ${rel * 100} %` : 'no drop', p05: drop <= abs + 1e-9 && drop <= v.p05[0] * rel + 1e-9 ? 'pass' : 'FAIL', median: v.median[1] >= v.median[0] ? 'pass' : 'FAIL', dRGBp05: v.dRGBp05[1] >= v.dRGBp05[0] ? 'pass' : 'FAIL', lostNet: v.onlyEvening - v.onlyBefore };
    verdict.push(`${k} p05 ${v.check.p05} median ${v.check.median} dRGB ${v.check.dRGBp05}`); }
  out.push(row);
  if (res.crop) fs.writeFileSync(path.join(dir, `${tag}-${fr}-crop.png`), Buffer.from(res.crop.split(',')[1], 'base64'));
  const s = (k) => (row[k].both ? `${k} n${row[k].both} (+${row[k].onlyEvening}/-${row[k].onlyBefore}) p05 ${row[k].p05[0]}->${row[k].p05[1]} median ${row[k].median[0]}->${row[k].median[1]} dRGBp05 ${row[k].dRGBp05[0]}->${row[k].dRGBp05[1]} groundL ${row[k].groundL[0]}->${row[k].groundL[1]}` : `${k} -`);
  console.log(`${tag} ${fr}: ${s('orange')} | ${s('red')} || ${verdict.join(' ; ') || '-'}`);
}
fs.writeFileSync(path.join(dir, 'same-pixels.json'), JSON.stringify({ tool: 'tools/qa/ring-same-pixels.mjs', note: '[before, evening] on pixels that are ring pixels in both frames; 3D only (HUD hidden); check = team A B1 limits 2026-12-09', rows: out }, null, 1));
await browser.close();
