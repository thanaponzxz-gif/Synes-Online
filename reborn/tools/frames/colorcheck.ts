// Steps 4-6: per-material colour difference vs master and vs neighbour frame, flicker between neighbours, per-material correction.
import { createImage, type Image } from '../atlas/png.ts';
import { deltaE00, labToRgb, quantile, r2, type Lab } from './color.ts';
import type { Assigner } from './palette.ts';

export interface ColorLimits { median: number; p95: number }
export const DEFAULT_COLOR_LIMITS: ColorLimits = { median: 3, p95: 5 };

/** Point-sampled opaque pixels of an aligned frame, with their shade assignment. */
export interface ColorSample {
  /** Lab per sample */ labs: Lab[];
  /** shade index per sample (-1 = unassigned) */ shade: Int32Array;
  /** total opaque samples incl. unassigned */ opaque: number;
}

/** Sample the aligned image on a res x res grid (nearest), opaque pixels only (alpha >= 250, so AA fringe is skipped).
 *  interiorOnly (default true): skip samples whose 4 grid neighbours are transparent or belong to another material,
 *  so outline / anti-aliased transitions between materials are not counted as base colour (research §QA "Palette"). */
export function sampleColors(img: Image, asg: Assigner, res = 256, interiorOnly = true): ColorSample {
  const labs: Lab[] = [], shade: number[] = [];
  const { width: w, height: h, data: d } = img;
  const mat = new Int32Array(res * res).fill(-2), sh = new Int32Array(res * res).fill(-1), off = new Int32Array(res * res);
  for (let gy = 0; gy < res; gy++) for (let gx = 0; gx < res; gx++) {
    const x = Math.min(w - 1, Math.floor(((gx + 0.5) * w) / res)), y = Math.min(h - 1, Math.floor(((gy + 0.5) * h) / res));
    const o = (y * w + x) * 4, i = gy * res + gx;
    off[i] = o;
    if (d[o + 3] < 250) continue;
    sh[i] = asg.shadeOf(d[o], d[o + 1], d[o + 2]);
    mat[i] = sh[i] < 0 ? -1 : asg.palette.shades[sh[i]].material;
  }
  for (let gy = 0; gy < res; gy++) for (let gx = 0; gx < res; gx++) {
    const i = gy * res + gx;
    if (mat[i] === -2) continue;
    if (interiorOnly && mat[i] >= 0) {
      const m = mat[i];
      if (gx === 0 || gy === 0 || gx === res - 1 || gy === res - 1 || mat[i - 1] !== m || mat[i + 1] !== m || mat[i - res] !== m || mat[i + res] !== m) continue;
    }
    const o = off[i];
    labs.push(asg.labs.get(d[o], d[o + 1], d[o + 2]));
    shade.push(sh[i]);
  }
  return { labs, shade: Int32Array.from(shade), opaque: labs.length };
}

export interface MaterialStat { id: string; samples: number; median: number | null; p95: number | null; pass: boolean | null }
export interface ColorResult { materials: MaterialStat[]; unassignedPct: number; pass: boolean; worst: MaterialStat | null }

function judge(id: string, ds: number[], minSamples: number, lim: ColorLimits): MaterialStat {
  if (ds.length < minSamples) return { id, samples: ds.length, median: null, p95: null, pass: null };
  const med = quantile(ds, 0.5), p95 = quantile(ds, 0.95);
  return { id, samples: ds.length, median: r2(med), p95: r2(p95), pass: med <= lim.median && p95 <= lim.p95 };
}
function summarise(stats: MaterialStat[], unassigned: number, opaque: number): ColorResult {
  const judged = stats.filter(s => s.pass !== null);
  const failed = judged.filter(s => !s.pass);
  const worst = (failed.length ? failed : judged).slice().sort((a, b) => (b.p95 ?? 0) - (a.p95 ?? 0))[0] ?? null;
  return { materials: stats, unassignedPct: opaque ? r2((unassigned / opaque) * 100) : 0, pass: failed.length === 0, worst };
}

/** vs master: deltaE00 of each sample to its nearest shade, grouped per colour-checked material. */
export function colorVsMaster(s: ColorSample, asg: Assigner, lim = DEFAULT_COLOR_LIMITS, minSamples = 30): ColorResult {
  const pal = asg.palette, per = pal.materials.map(() => [] as number[]);
  let un = 0;
  s.labs.forEach((lab, i) => {
    const sh = s.shade[i];
    if (sh < 0) { un++; return; }
    const m = pal.shades[sh].material;
    if (pal.materials[m].colourChecked) per[m].push(deltaE00(lab, pal.shades[sh].lab));
  });
  return summarise(pal.materials.map((m, i) => (m.colourChecked ? judge(m.id, per[i], minSamples, lim) : null)).filter((x): x is MaterialStat => !!x), un, s.opaque);
}

/** Per-shade mean Lab of a sample set. */
export function shadeMeans(s: ColorSample, nShades: number): (Lab | null)[] {
  const acc = Array.from({ length: nShades }, () => [0, 0, 0, 0]);
  s.labs.forEach((l, i) => { const sh = s.shade[i]; if (sh >= 0) { const a = acc[sh]; a[0] += l[0]; a[1] += l[1]; a[2] += l[2]; a[3]++; } });
  return acc.map(a => (a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] as Lab : null));
}

/** vs neighbour: each sample of frame A against the mean colour of the SAME shade in frame B (pose independent). */
export function colorVsNeighbour(a: ColorSample, b: ColorSample, asg: Assigner, lim = DEFAULT_COLOR_LIMITS, minSamples = 30): ColorResult {
  const pal = asg.palette, means = shadeMeans(b, pal.shades.length), per = pal.materials.map(() => [] as number[]);
  let un = 0;
  a.labs.forEach((lab, i) => {
    const sh = a.shade[i];
    if (sh < 0) { un++; return; }
    const m = pal.shades[sh].material, mb = means[sh];
    if (pal.materials[m].colourChecked && mb) per[m].push(deltaE00(lab, mb));
  });
  return summarise(pal.materials.map((m, i) => (m.colourChecked ? judge(m.id, per[i], minSamples, lim) : null)).filter((x): x is MaterialStat => !!x), un, a.opaque);
}

/** Mean L* of colour-checked samples (flicker = jump of this between neighbours). */
export function meanLightness(s: ColorSample, asg: Assigner): number {
  let sum = 0, n = 0;
  s.labs.forEach((l, i) => { const sh = s.shade[i]; if (sh >= 0 && asg.palette.materials[asg.palette.shades[sh].material].colourChecked) { sum += l[0]; n++; } });
  return n ? sum / n : NaN;
}

export interface CorrectionEntry { shade: string; material: string; samples: number; offset: Lab; applied: boolean; reason?: string }
export interface CorrectionOptions {
  /** only these material ids (default: all colour-checked) */ materials?: string[];
  minSamples?: number;
  /** refuse shifts larger than this deltaE (the material is wrong, not tinted). Default 15. */
  maxShiftDeltaE?: number;
}

/** Step 6: per-shade offset (master - median of samples) applied ONLY to pixels of that shade (never whole picture). */
export function correctColors(img: Image, s: ColorSample, asg: Assigner, opts: CorrectionOptions = {}): { image: Image; entries: CorrectionEntry[] } {
  const pal = asg.palette, minS = opts.minSamples ?? 30, maxShift = opts.maxShiftDeltaE ?? 15;
  const want = opts.materials ? new Set(opts.materials) : null;
  const bySh = pal.shades.map(() => [[], [], []] as number[][]);
  s.labs.forEach((l, i) => { const sh = s.shade[i]; if (sh >= 0) { bySh[sh][0].push(l[0]); bySh[sh][1].push(l[1]); bySh[sh][2].push(l[2]); } });
  const offsets: (Lab | null)[] = pal.shades.map(() => null);
  const entries: CorrectionEntry[] = [];
  pal.shades.forEach((sh, i) => {
    const mat = pal.materials[sh.material];
    if (!mat.colourChecked || (want && !want.has(mat.id))) return;
    const n = bySh[i][0].length;
    if (n < minS) { entries.push({ shade: sh.hex, material: mat.id, samples: n, offset: [0, 0, 0], applied: false, reason: 'too few samples' }); return; }
    const med: Lab = [quantile(bySh[i][0], 0.5), quantile(bySh[i][1], 0.5), quantile(bySh[i][2], 0.5)];
    const off: Lab = [sh.lab[0] - med[0], sh.lab[1] - med[1], sh.lab[2] - med[2]];
    const big = deltaE00(med, sh.lab) > maxShift;
    entries.push({ shade: sh.hex, material: mat.id, samples: n, offset: [r2(off[0]), r2(off[1]), r2(off[2])], applied: !big, reason: big ? `shift > ${maxShift} deltaE` : undefined });
    if (!big) offsets[i] = off;
  });
  const out = createImage(img.width, img.height); out.data.set(img.data);
  const d = out.data, memo = new Map<number, number>();
  for (let o = 0; o < d.length; o += 4) {
    if (d[o + 3] === 0) continue;
    const key = (d[o] << 16) | (d[o + 1] << 8) | d[o + 2];
    let nv = memo.get(key);
    if (nv === undefined) {
      const sh = asg.shadeOf(d[o], d[o + 1], d[o + 2]), off = sh >= 0 ? offsets[sh] : null;
      if (!off) nv = key;
      else { const l = asg.labs.get(d[o], d[o + 1], d[o + 2]); const c = labToRgb(l[0] + off[0], l[1] + off[1], l[2] + off[2]); nv = (c[0] << 16) | (c[1] << 8) | c[2]; }
      memo.set(key, nv);
    }
    d[o] = (nv >> 16) & 255; d[o + 1] = (nv >> 8) & 255; d[o + 2] = nv & 255;
  }
  return { image: out, entries };
}
