// forest-ref-A round 2: the four picture targets of team A (docs/design/REVIEW-teamA-2026-12-09-forestref-r2.md par.1, "เป้ารับภาพ"), measured on the
// original PNGs (3D only, HUD hidden, idle frame, before the vignette: levels A1..A3), against B0 of the same tier and angle. Plain Node.
//   Y8 = 0.2126 R + 0.7152 G + 0.0722 B on sRGB 0-255.
//   dark grass : Y8 p05 must fall by >= 8 levels AND >= 15 %
//   lit path   : Y8 median must rise by >= 6 levels, and <= 1 % of the path pixels may have any channel >= 250
//   separation : median(path) - median(grass) must rise by >= 12 levels
//   grass shade: <= 1 % of the grass pixels may have Y8 < 12
// MASKS are fixed by world position, never by the candidate's own pixels. forestref-shots.mjs (GROUNDMASK=1) casts the ray of every screen pixel on
// y = 0 and asks the level's own path SDF: class 1 = on the trail core (sdf < -1 m), class 2 = open ground (sdf > 2 m), within 18 m of the player.
// Then, only from B0's picture and only to drop what is not ground (the review: "cut the HUD, actors, VFX, crystals and the camp fire"):
//   region  = the screen area no HUD control covers (portrait x .22-.98 W, y .22-.68 H; landscape x .20-.75 W, y .20-.65 H)
//   path    = class 1 inside the region whose B0 colour is within 45 (sRGB distance) of the median B0 colour of those pixels (stones, stumps, tent, fire, hero drop out)
//   grass   = class 2 inside the region whose B0 colour is green-dominant (G > R + 4 and G > B + 10) (trunks, rocks, flowers drop out; canopies seen above open
//             ground stay: the mask is a ground-plane projection, trees are not separated, which is stated in the report)
//   dark grass = the grass pixels whose B0 Y8 is below the B0 grass median (the darker half); the p05 is taken over those pixels in B0 and in the candidate.
// The same pixel positions are read in the candidate (camera, seed, tick and viewport are the same: the camera is compared in summary.json).
//   node tools/qa/forestref-targets.mjs <shots dir> <B0 tag prefix = B0> <candidate tags: A1 A1-h08 ...> [--json out.json]
// Reads <tier>-<orient>-<tag>-idle-3d.png and <tier>-<orient>-B0-groundmask.bin. Exit code 0 always; the verdict is printed and written.
import fs from 'node:fs'; import path from 'node:path';
import { readPng } from './pngdiff.mjs';
const args = process.argv.slice(2), ji = args.indexOf('--json'), jsonOut = ji >= 0 ? args[ji + 1] : null; if (ji >= 0) args.splice(ji, 2);
const [dir, base = 'B0', ...cands] = args;
if (!dir || !cands.length) { console.error('usage: forestref-targets.mjs <shots dir> <B0 tag> <candidate tags...> [--json out.json]'); process.exit(2); }
const Y8 = (p, i) => 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];
const med = (a) => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : NaN; };
const q = (a, p) => { const s = Float64Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const REGION = { port: [0.22, 0.98, 0.22, 0.68], land: [0.2, 0.75, 0.2, 0.65] };
const out = { rule: 'team A round 2 par.1 targets, fixed world-position masks (see the header of tools/qa/forestref-targets.mjs)', rows: [] };
for (const tier of ['low', 'medium']) for (const orient of ['port', 'land']) {
  const bf = `${dir}/${tier}-${orient}-${base}-idle-3d.png`, mf = `${dir}/${tier}-${orient}-${base}-groundmask.bin`;
  if (!fs.existsSync(bf) || !fs.existsSync(mf)) continue;
  const B = readPng(bf), M = fs.readFileSync(mf), [x0, x1, y0, y1] = REGION[orient];
  if (M.length !== B.w * B.h) { console.log(`${tier}-${orient}: mask size ${M.length} != ${B.w * B.h}`); continue; }
  // 1. the path set and the grass set from B0
  const pathC = [], grassC = [];
  for (let y = Math.floor(B.h * y0); y < Math.floor(B.h * y1); y++) for (let x = Math.floor(B.w * x0); x < Math.floor(B.w * x1); x++) {
    const k = y * B.w + x, c = M[k]; if (!c) continue; const i = k * 4;
    if (c === 1) pathC.push(k); else if (B.px[i + 1] > B.px[i] + 4 && B.px[i + 1] > B.px[i + 2] + 10) grassC.push(k);
  }
  const mr = med(pathC.map((k) => B.px[k * 4])), mg = med(pathC.map((k) => B.px[k * 4 + 1])), mb = med(pathC.map((k) => B.px[k * 4 + 2]));
  const path = pathC.filter((k) => Math.hypot(B.px[k * 4] - mr, B.px[k * 4 + 1] - mg, B.px[k * 4 + 2] - mb) <= 45);
  const grassMedB = med(grassC.map((k) => Y8(B.px, k * 4)));
  const dark = grassC.filter((k) => Y8(B.px, k * 4) < grassMedB);
  const stat = (P, set, f) => f(set.map((k) => Y8(P.px, k * 4)));
  const bm = { pathMed: stat(B, path, med), grassMed: stat(B, grassC, med), darkP05: stat(B, dark, (a) => q(a, 0.05)) };
  for (const c of cands) {
    const cf = `${dir}/${tier}-${orient}-${c}-idle-3d.png`; if (!fs.existsSync(cf)) continue;
    const P = readPng(cf); if (P.w !== B.w || P.h !== B.h) { console.log(`${tier}-${orient} ${c}: size differs`); continue; }
    const pm = stat(P, path, med), gm = stat(P, grassC, med), dp = stat(P, dark, (a) => q(a, 0.05));
    const clip = path.filter((k) => P.px[k * 4] >= 250 || P.px[k * 4 + 1] >= 250 || P.px[k * 4 + 2] >= 250).length / path.length;
    const shade = grassC.filter((k) => Y8(P.px, k * 4) < 12).length / grassC.length;
    const dDark = dp - bm.darkP05, dPath = pm - bm.pathMed, dSep = (pm - gm) - (bm.pathMed - bm.grassMed);
    const t = { darkLevels: dDark <= -8, darkPct: bm.darkP05 > 0 && dDark / bm.darkP05 <= -0.15, pathMed: dPath >= 6, pathClip: clip <= 0.01, sep: dSep >= 12, shade: shade <= 0.01 };
    out.rows.push({ tier, orient, cand: c, masks: { path: path.length, grass: grassC.length, dark: dark.length }, base: bm, cand_: { pathMed: pm, grassMed: gm, darkP05: dp, clip, shade }, d: { dDark, dDarkPct: dDark / bm.darkP05, dPath, dSep }, pass: t, all: Object.values(t).every(Boolean) });
  }
}
for (const r of out.rows) console.log(`${r.all ? 'PASS' : 'FAIL'} ${r.tier}-${r.orient} ${r.cand}: dark p05 ${r.base.darkP05.toFixed(1)} -> ${r.cand_.darkP05.toFixed(1)} (${r.d.dDark.toFixed(1)}, ${(r.d.dDarkPct * 100).toFixed(1)}%) | path med ${r.base.pathMed.toFixed(1)} -> ${r.cand_.pathMed.toFixed(1)} (${r.d.dPath >= 0 ? '+' : ''}${r.d.dPath.toFixed(1)}) clip ${(r.cand_.clip * 100).toFixed(2)}% | sep ${(r.base.pathMed - r.base.grassMed).toFixed(1)} -> ${(r.cand_.pathMed - r.cand_.grassMed).toFixed(1)} (${r.d.dSep >= 0 ? '+' : ''}${r.d.dSep.toFixed(1)}) | shade<12 ${(r.cand_.shade * 100).toFixed(2)}% | n path ${r.masks.path} grass ${r.masks.grass} dark ${r.masks.dark}${r.all ? '' : ' | failed: ' + Object.entries(r.pass).filter(([, v]) => !v).map(([k]) => k).join(',')}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
