// forest-ref-A warning-ring readability on the SAME pixels (review par.4: "p05 contrast >= baseline and >= 3:1, dRGB p05 >= 60 and not below
// the baseline"; the method of DES-046: pairs with only the rings hidden, mask = the ring's core line, linear-sRGB luminance contrast and dRGB).
// forestref-shots.mjs writes, per tier / orientation / level, the 3D-only frame with the rings shown and hidden at the same effects time.
// A ring pixel = the two frames differ by >= 40 and the shown pixel is within 70 of #FF7A1A (orange) or #FF3355 (red). Compared here:
//   baseline (B0) vs a level, ONLY on pixels that are ring pixels in both (a changed ground moves the threshold, so counts cannot be compared),
//   plus the ring pixels only the baseline has ("lost": a ring part that disappeared) and the ones only the level has.
// Per scene and colour: min / p05 / median of the contrast (L1 + .05) / (L2 + .05) and of dRGB, baseline and level, and the verdict:
//   contrast p05 >= baseline p05 (same pixels) and >= 3, dRGB p05 >= 60 and >= baseline p05 (same pixels), lost = 0.
//   node tools/qa/forestref-rings.mjs <shots dir> [levels=A1,A2,A3,A4]
// Reads <tier>-<orient>-<B0|A1..>-<scene>-3d[-norings].png; writes <shots dir>/forestref-rings.json
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [dir, levelsArg = 'A1,A2,A3,A4'] = process.argv.slice(2);
if (!dir || !fs.existsSync(dir)) { console.error('usage: forestref-rings.mjs <shots dir> [levels]'); process.exit(2); }
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {}); const pg = await browser.newPage();
const rd = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f)).toString('base64') : null);
const files = fs.readdirSync(dir).filter((f) => /-B0-.*-3d-norings\.png$/.test(f));
const rows = [];
for (const nf of files) {
  const m = nf.match(/^(low|medium)-(port|land)-B0-(.+)-3d-norings\.png$/); if (!m) continue;
  const [, tier, orient, scene] = m;
  const b0 = [rd(`${tier}-${orient}-B0-${scene}-3d.png`), rd(nf)];
  for (const L of levelsArg.split(',')) {
    const lv = [rd(`${tier}-${orient}-${L}-${scene}-3d.png`), rd(`${tier}-${orient}-${L}-${scene}-3d-norings.png`)];
    if (!b0[0] || !lv[0] || !lv[1]) continue;
    const r = await pg.evaluate(async ([A, B]) => {
      const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return { d: g.getImageData(0, 0, c.width, c.height).data, w: im.width, h: im.height }; };
      const [bw, bn, lw, ln] = await Promise.all([load(A[0]), load(A[1]), load(B[0]), load(B[1])]);
      if (bw.w !== lw.w || bw.h !== lw.h) return { error: 'size differs' };
      const W = { orange: [255, 122, 26], red: [255, 51, 85] };
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      const kind = (w, n, i) => { const r = w[i], g = w[i + 1], b = w[i + 2]; if (Math.hypot(r - n[i], g - n[i + 1], b - n[i + 2]) < 40) return null; const dO = Math.hypot(r - W.orange[0], g - W.orange[1], b - W.orange[2]), dR = Math.hypot(r - W.red[0], g - W.red[1], b - W.red[2]); if (Math.min(dO, dR) > 70) return null; return dO <= dR ? 'orange' : 'red'; };
      const acc = { orange: { cb: [], cl: [], db: [], dl: [], lost: 0, added: 0, bn: 0, ln: 0 }, red: { cb: [], cl: [], db: [], dl: [], lost: 0, added: 0, bn: 0, ln: 0 } };
      const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      for (let i = 0; i < bw.d.length; i += 4) {
        const kb = kind(bw.d, bn.d, i), kl = kind(lw.d, ln.d, i);
        if (kb) acc[kb].bn++; if (kl) acc[kl].ln++;
        if (kb && kl && kb === kl) { const a = acc[kb]; a.cb.push(cr(L(bw.d, i), L(bn.d, i))); a.cl.push(cr(L(lw.d, i), L(ln.d, i))); a.db.push(Math.hypot(bw.d[i] - bn.d[i], bw.d[i + 1] - bn.d[i + 1], bw.d[i + 2] - bn.d[i + 2])); a.dl.push(Math.hypot(lw.d[i] - ln.d[i], lw.d[i + 1] - ln.d[i + 1], lw.d[i + 2] - ln.d[i + 2])); }
        else { if (kb) acc[kb].lost++; if (kl) acc[kl].added++; }
      }
      const st = (xs) => { if (!xs.length) return null; const s = [...xs].sort((x, y) => x - y), q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, min: +s[0].toFixed(3), p05: +q(0.05).toFixed(3), median: +q(0.5).toFixed(3) }; };
      const out = {}; for (const k of ['orange', 'red']) { const a = acc[k]; out[k] = { sameN: a.cb.length, baseRingPx: a.bn, levelRingPx: a.ln, lost: a.lost, added: a.added, contrastBase: st(a.cb), contrastLevel: st(a.cl), dRGBBase: st(a.db), dRGBLevel: st(a.dl) }; }
      return out;
    }, [b0, lv]);
    if (r.error) { rows.push({ tier, orient, scene, level: L, error: r.error }); continue; }
    for (const k of ['orange', 'red']) {
      const x = r[k]; if (!x.sameN && !x.baseRingPx) continue;
      const cb = x.contrastBase?.p05 ?? null, cl = x.contrastLevel?.p05 ?? null, db = x.dRGBBase?.p05 ?? null, dl = x.dRGBLevel?.p05 ?? null;
      const ok = { contrastVsBase: cl !== null && cb !== null && cl >= cb - 1e-9, contrast3: cl !== null && cl >= 3, dRGB60: dl !== null && dl >= 60, dRGBVsBase: dl !== null && db !== null && dl >= db - 1e-9, lost0: x.lost === 0 };
      rows.push({ tier, orient, scene, level: L, colour: k, ...x, verdict: Object.values(ok).every(Boolean) ? 'PASS' : 'CHECK', ok });
    }
  }
}
rows.sort((a, b) => `${a.tier}${a.orient}${a.scene}${a.colour}${a.level}`.localeCompare(`${b.tier}${b.orient}${b.scene}${b.colour}${b.level}`));
for (const r of rows) console.log(`${r.verdict ?? 'ERR '} ${r.tier}-${r.orient} ${r.scene} ${r.colour ?? ''} ${r.level}: contrast p05 ${r.contrastBase?.p05 ?? '-'} -> ${r.contrastLevel?.p05 ?? '-'} | dRGB p05 ${r.dRGBBase?.p05 ?? '-'} -> ${r.dRGBLevel?.p05 ?? '-'} | same ${r.sameN ?? '-'} lost ${r.lost ?? '-'} added ${r.added ?? '-'}${r.verdict === 'CHECK' ? ' | failed: ' + Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => k).join(',') : ''}`);
fs.writeFileSync(path.join(dir, 'forestref-rings.json'), JSON.stringify({ tool: 'tools/qa/forestref-rings.mjs', rule: 'same ring pixels in baseline and level; contrast p05 >= baseline and >= 3; dRGB p05 >= 60 and >= baseline; no ring pixel lost', rows }, null, 1));
await browser.close();
