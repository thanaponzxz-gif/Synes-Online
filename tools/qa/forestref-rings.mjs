// forest-ref-A warning-ring readability on the SAME pixels (review par.4: "p05 contrast >= baseline and >= 3:1, dRGB p05 >= 60 and not below
// the baseline", "mask = the line axis, alpha >= .8", method of DES-046). Plain Node (no browser): PNG decode from tools/qa/pngdiff.mjs.
// forestref-shots.mjs writes, per tier / orientation / level / warning scene, the 3D-only frame with the rings shown (P) and hidden (G) at the
// same effects time. For each pixel the ring's share is solved against the hidden frame: alpha = (P-G).(H-G) / |H-G|^2 for the warning hex H
// (orange #FF7A1A or red #FF3355); the pixel is a LINE-AXIS pixel of that colour when alpha >= .8 and P is within 14 of G + alpha (H-G).
//   mask "core" = those pixels (the review's method); mask "all" = the older rule of tools/qa/evening-shots.mjs (diff >= 40, within 70 of H),
//   kept as a second column because it also counts the soft edge.
// Compared per scene / colour / level: baseline (B0) vs the level ON THE PIXELS THAT ARE IN THE MASK IN BOTH (a changed ground moves the
// threshold, so counts alone cannot be compared): min / p05 / median of the linear-sRGB luminance contrast (L1 + .05) / (L2 + .05) and of dRGB,
// plus the pixels only the baseline has ("lost") and only the level has ("added"). Verdict per row, team A's rule:
//   contrast p05 >= baseline p05 and >= 3, dRGB p05 >= 60 and >= baseline p05, nothing lost. The absolute limits are also printed for the baseline,
//   because a ring that is orange on a sand path is under 3:1 in luminance whatever the preset does.
//   node tools/qa/forestref-rings.mjs <shots dir> [levels=A1,A2,A3,A4]
// Reads <tier>-<orient>-<B0|A1..>-<scene>-3d[-norings].png; writes <shots dir>/forestref-rings.json and forestref-rings.md
import fs from 'node:fs'; import path from 'node:path';
import { readPng } from './pngdiff.mjs';
const [dir, levelsArg = 'A1,A2,A3,A4'] = process.argv.slice(2);
if (!dir || !fs.existsSync(dir)) { console.error('usage: forestref-rings.mjs <shots dir> [levels]'); process.exit(2); }
const HEX = { orange: [255, 122, 26], red: [255, 51, 85] };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const LIN = new Float64Array(256).map((_, i) => lin(i));
const lum = (d, i) => 0.2126 * LIN[d[i]] + 0.7152 * LIN[d[i + 1]] + 0.0722 * LIN[d[i + 2]];
const rd = (f) => (fs.existsSync(path.join(dir, f)) ? readPng(path.join(dir, f)) : null);
const stat = (xs) => { if (!xs.length) return null; const s = Float64Array.from(xs).sort(), q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, min: +s[0].toFixed(3), p05: +q(0.05).toFixed(3), median: +q(0.5).toFixed(3) }; };
/** per pixel: 'orange' | 'red' | null for the two masks */
function masks(P, G) {
  const core = new Uint8Array(P.w * P.h), all = new Uint8Array(P.w * P.h); // 0 none, 1 orange, 2 red
  for (let i = 0, k = 0; i < P.px.length; i += 4, k++) {
    const dr = P.px[i] - G.px[i], dg = P.px[i + 1] - G.px[i + 1], db = P.px[i + 2] - G.px[i + 2], diff = Math.hypot(dr, dg, db);
    if (diff < 20) continue;
    let bestC = 0, bestA = 0;
    for (const [c, key] of [[1, 'orange'], [2, 'red']]) {
      const H = HEX[key], hr = H[0] - G.px[i], hg = H[1] - G.px[i + 1], hb = H[2] - G.px[i + 2], hh = hr * hr + hg * hg + hb * hb;
      if (hh < 1) continue;
      const a = (dr * hr + dg * hg + db * hb) / hh; if (a < 0.8) continue;
      const res = Math.hypot(P.px[i] - (G.px[i] + a * hr), P.px[i + 1] - (G.px[i + 1] + a * hg), P.px[i + 2] - (G.px[i + 2] + a * hb));
      if (res <= 14 && a > bestA) { bestA = a; bestC = c; }
    }
    core[k] = bestC;
    if (diff >= 40) { const dO = Math.hypot(P.px[i] - HEX.orange[0], P.px[i + 1] - HEX.orange[1], P.px[i + 2] - HEX.orange[2]), dR = Math.hypot(P.px[i] - HEX.red[0], P.px[i + 1] - HEX.red[1], P.px[i + 2] - HEX.red[2]); if (Math.min(dO, dR) <= 70) all[k] = dO <= dR ? 1 : 2; }
  }
  return { core, all };
}
const files = fs.readdirSync(dir).filter((f) => /-B0-.*-3d-norings\.png$/.test(f));
const rows = [], base = {};
for (const nf of files) {
  const m = nf.match(/^(low|medium)-(port|land)-B0-(.+)-3d-norings\.png$/); if (!m) continue;
  const [, tier, orient, scene] = m;
  const bP = rd(`${tier}-${orient}-B0-${scene}-3d.png`), bG = rd(nf); if (!bP || !bG) continue;
  const bM = masks(bP, bG);
  for (const L of levelsArg.split(',')) {
    const lP = rd(`${tier}-${orient}-${L}-${scene}-3d.png`), lG = rd(`${tier}-${orient}-${L}-${scene}-3d-norings.png`); if (!lP || !lG) continue;
    if (lP.w !== bP.w || lP.h !== bP.h) { rows.push({ tier, orient, scene, level: L, error: 'size differs' }); continue; }
    const lM = masks(lP, lG);
    for (const maskName of ['core', 'all']) for (const [c, key] of [[1, 'orange'], [2, 'red']]) {
      const A = bM[maskName], B = lM[maskName]; let nb = 0, nl = 0, same = 0, lost = 0, added = 0; const cb = [], cl = [], db = [], dl = [];
      for (let k = 0, i = 0; k < A.length; k++, i += 4) {
        const ib = A[k] === c, il = B[k] === c; if (ib) nb++; if (il) nl++;
        if (ib && il) { same++; cb.push((Math.max(lum(bP.px, i), lum(bG.px, i)) + 0.05) / (Math.min(lum(bP.px, i), lum(bG.px, i)) + 0.05)); cl.push((Math.max(lum(lP.px, i), lum(lG.px, i)) + 0.05) / (Math.min(lum(lP.px, i), lum(lG.px, i)) + 0.05));
          db.push(Math.hypot(bP.px[i] - bG.px[i], bP.px[i + 1] - bG.px[i + 1], bP.px[i + 2] - bG.px[i + 2])); dl.push(Math.hypot(lP.px[i] - lG.px[i], lP.px[i + 1] - lG.px[i + 1], lP.px[i + 2] - lG.px[i + 2])); }
        else { if (ib) lost++; if (il) added++; }
      }
      if (!nb && !nl) continue;
      const sCb = stat(cb), sCl = stat(cl), sDb = stat(db), sDl = stat(dl);
      const ok = { contrastVsBase: !!sCl && !!sCb && sCl.p05 >= sCb.p05 - 1e-9, contrast3: !!sCl && sCl.p05 >= 3, dRGB60: !!sDl && sDl.p05 >= 60, dRGBVsBase: !!sDl && !!sDb && sDl.p05 >= sDb.p05 - 1e-9, lost0: lost === 0 };
      rows.push({ tier, orient, scene, level: L, mask: maskName, colour: key, baselinePx: nb, levelPx: nl, samePx: same, lost, added, contrastBase: sCb, contrastLevel: sCl, dRGBBase: sDb, dRGBLevel: sDl, ok, verdict: Object.values(ok).every(Boolean) ? 'PASS' : 'CHECK' });
    }
  }
}
rows.sort((a, b) => `${a.mask}${a.tier}${a.orient}${a.scene}${a.colour}${a.level}`.localeCompare(`${b.mask}${b.tier}${b.orient}${b.scene}${b.colour}${b.level}`));
const f2 = (x) => (x === null || x === undefined ? '-' : x);
const lines = ['# forest-ref-A: warning-ring readability on the same pixels (B0 vs level)', '', 'mask core = line-axis pixels, alpha >= .8 (team A\'s method); mask all = diff >= 40 within 70 of the hex (soft edge included). p05 / n on the pixels in the mask in both frames.', '',
  '| mask | tier-orient | scene | colour | level | n same | lost | added | contrast p05 B0 -> lvl | dRGB p05 B0 -> lvl | verdict (failed) |', '|---|---|---|---|---|---|---|---|---|---|---|'];
for (const r of rows) if (!r.error) lines.push(`| ${r.mask} | ${r.tier}-${r.orient} | ${r.scene} | ${r.colour} | ${r.level} | ${r.samePx} | ${r.lost} | ${r.added} | ${f2(r.contrastBase?.p05)} -> ${f2(r.contrastLevel?.p05)} | ${f2(r.dRGBBase?.p05)} -> ${f2(r.dRGBLevel?.p05)} | ${r.verdict}${r.verdict === 'CHECK' ? ' (' + Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => k).join(', ') + ')' : ''} |`);
fs.writeFileSync(path.join(dir, 'forestref-rings.md'), lines.join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'forestref-rings.json'), JSON.stringify({ tool: 'tools/qa/forestref-rings.mjs', rule: 'same line-axis pixels (alpha >= .8) in baseline and level; contrast p05 >= baseline and >= 3; dRGB p05 >= 60 and >= baseline; nothing lost', rows }, null, 1));
for (const r of rows) if (r.mask === 'core' && !r.error && r.samePx >= 5) console.log(`${r.verdict} ${r.tier}-${r.orient} ${r.scene} ${r.colour} ${r.level}: n ${r.samePx} lost ${r.lost} add ${r.added} | contrast p05 ${f2(r.contrastBase?.p05)} -> ${f2(r.contrastLevel?.p05)} | dRGB p05 ${f2(r.dRGBBase?.p05)} -> ${f2(r.dRGBLevel?.p05)}${r.verdict === 'CHECK' ? ' | ' + Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => k).join(',') : ''}`);
