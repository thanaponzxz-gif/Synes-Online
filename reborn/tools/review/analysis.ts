// Advisory picture checks for the review page. Pure functions, no DOM.
// analysis.js (browser copy) is GENERATED from this file: run `node reborn/tools/review/build.mjs`.
// All thresholds are in the DEFAULTS object and can be overridden per call.

export interface RGBAImage {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array; // RGBA, row-major, non-premultiplied
}

export type WarningCode = 'clipped' | 'fringe' | 'halo' | 'speck' | 'head_drift';

export interface Warning {
  code: WarningCode;
  title: string; // short Thai headline
  explain: string; // plain-language Thai explanation
  count?: number;
}

export interface HeadMeasure {
  bodyHeight: number; // opaque bbox height (px)
  headHeight: number | null; // top of bbox to the neck row (px), null = not measurable
  ratio: number | null; // headHeight / bodyHeight
  neckRow: number | null; // row index inside the bbox
}

export const DEFAULTS = {
  solidAlpha: 128, // alpha >= this counts as "opaque" (shape)
  strongAlpha: 200, // alpha >= this counts as solid interior for neighbour tests
  semiMin: 8, // alpha below this is invisible noise (still counted as stray, not as edge)
  semiMax: 247, // alpha above this is treated as fully opaque
  clipMinPixels: 3, // opaque pixels on the canvas border before warning
  fringeMinPixels: 12, // stray semi-transparent pixels before warning
  fringeRadius: 3, // a faint pixel with solid art this close is normal anti-aliasing, not haze (measured on real hero art)
  haloLumaDelta: 70, // edge pixel vs neighbouring solid pixels, luma difference (0-255)
  haloMinPixels: 8,
  haloMinShare: 0.15, // share of edge pixels that must look like a halo
  speckMaxArea: 6, // component of opaque pixels with area <= this is a speck
  speckMinMainRatio: 50, // ...only if the main shape is at least this many times larger
  headTolerance: 0.02, // flag when head/body ratio deviates more than 2% from the set median (sprite QA limit)
  headMinSet: 3, // need at least this many measurable pictures to judge drift
  neckSearchFrom: 0.15, // neck must be found between 15% and 50% of body height (from top)
  neckSearchTo: 0.5,
  neckNarrowing: 0.8, // neck width <= 80% of head width
  shoulderWidening: 1.15, // body width below neck >= 115% of neck width
};
export type Options = Partial<typeof DEFAULTS>;

const opt = (o?: Options) => ({ ...DEFAULTS, ...(o ?? {}) });

function alphaAt(img: RGBAImage, x: number, y: number): number {
  return img.data[(y * img.width + x) * 4 + 3];
}
function lumaAt(img: RGBAImage, x: number, y: number): number {
  const i = (y * img.width + x) * 4;
  return 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
}

export function opaqueBBox(img: RGBAImage, o?: Options): { x0: number; y0: number; x1: number; y1: number } | null {
  const c = opt(o);
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (alphaAt(img, x, y) >= c.solidAlpha) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/**
 * Head/body method (simple, alpha only): body = opaque bounding box height.
 * Per row, take the width of the opaque span (3-row smoothing). The neck is the narrowest
 * row between 15% and 50% of the height, valid only if it is <= 80% of the widest row above
 * it (head) and the body just below widens to >= 115% of the neck. Head height = top of the
 * box down to that neck row. Pictures without a clear neck return ratio null (not judged).
 */
export function measureHead(img: RGBAImage, o?: Options): HeadMeasure {
  const c = opt(o);
  const bb = opaqueBBox(img, c);
  if (!bb) return { bodyHeight: 0, headHeight: null, ratio: null, neckRow: null };
  const H = bb.y1 - bb.y0 + 1;
  const raw: number[] = [];
  for (let y = bb.y0; y <= bb.y1; y++) {
    let a = -1, b = -1;
    for (let x = bb.x0; x <= bb.x1; x++) {
      if (alphaAt(img, x, y) >= c.solidAlpha) {
        if (a < 0) a = x;
        b = x;
      }
    }
    raw.push(a < 0 ? 0 : b - a + 1);
  }
  const w = raw.map((_, i) => {
    const s = raw.slice(Math.max(0, i - 1), i + 2);
    return s.reduce((p, q) => p + q, 0) / s.length;
  });
  const from = Math.max(1, Math.floor(H * c.neckSearchFrom));
  const to = Math.min(H - 2, Math.ceil(H * c.neckSearchTo));
  let best = -1;
  for (let y = from; y <= to; y++) {
    if (best < 0 || w[y] < w[best]) best = y;
  }
  const none: HeadMeasure = { bodyHeight: H, headHeight: null, ratio: null, neckRow: null };
  if (best < 0 || w[best] <= 0) return none;
  let headMax = 0;
  for (let y = 0; y < best; y++) headMax = Math.max(headMax, w[y]);
  let below = 0;
  const lim = Math.min(H - 1, best + Math.ceil(H * 0.25));
  for (let y = best; y <= lim; y++) below = Math.max(below, w[y]);
  if (w[best] > headMax * c.neckNarrowing || below < w[best] * c.shoulderWidening) return none;
  return { bodyHeight: H, headHeight: best, ratio: best / H, neckRow: best };
}

/** Is there solid art within r pixels (square window)? */
function solidNear(img: RGBAImage, x: number, y: number, r: number, strong: number): boolean {
  const x0 = Math.max(0, x - r), x1 = Math.min(img.width - 1, x + r);
  const y0 = Math.max(0, y - r), y1 = Math.min(img.height - 1, y + r);
  for (let ny = y0; ny <= y1; ny++) for (let nx = x0; nx <= x1; nx++) if (alphaAt(img, nx, ny) >= strong) return true;
  return false;
}

const N8: Array<[number, number]> = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export function analyzeEdges(img: RGBAImage, o?: Options): Warning[] {
  const c = opt(o);
  const W = img.width, H = img.height;
  const out: Warning[] = [];

  // (1) clipped: opaque pixels on the canvas border
  const sides: string[] = [];
  let clipped = 0;
  const sideCount = { top: 0, bottom: 0, left: 0, right: 0 };
  for (let x = 0; x < W; x++) {
    if (alphaAt(img, x, 0) >= c.solidAlpha) sideCount.top++;
    if (alphaAt(img, x, H - 1) >= c.solidAlpha) sideCount.bottom++;
  }
  for (let y = 0; y < H; y++) {
    if (alphaAt(img, 0, y) >= c.solidAlpha) sideCount.left++;
    if (alphaAt(img, W - 1, y) >= c.solidAlpha) sideCount.right++;
  }
  const thai = { top: 'ด้านบน', bottom: 'ด้านล่าง', left: 'ด้านซ้าย', right: 'ด้านขวา' };
  for (const k of ['top', 'bottom', 'left', 'right'] as const) {
    if (sideCount[k] > 0) {
      clipped += sideCount[k];
      sides.push(thai[k]);
    }
  }
  if (clipped >= c.clipMinPixels) {
    out.push({
      code: 'clipped',
      title: 'ภาพอาจถูกตัดขอบ',
      explain: `มีพิกเซลทึบติดขอบผืนผ้าใบ (${sides.join(', ')}) ${clipped} จุด เหมือนตัวละครหรือชิ้นส่วนโดนตัดที่ขอบภาพ ควรเว้นขอบโปร่งใสรอบตัว`,
      count: clipped,
    });
  }

  // (2)(3) stray fringe and halo
  let stray = 0;
  let edgeTotal = 0;
  let haloCount = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const a = alphaAt(img, x, y);
      if (a === 0 || a > c.semiMax) continue;
      let strongN = 0;
      let strongLuma = 0;
      for (const [dx, dy] of N8) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (alphaAt(img, nx, ny) >= c.strongAlpha) {
          strongN++;
          strongLuma += lumaAt(img, nx, ny);
        }
      }
      if (strongN === 0) {
        if (a >= c.semiMin && !solidNear(img, x, y, c.fringeRadius, c.strongAlpha)) stray++;
      } else if (a >= c.semiMin) {
        edgeTotal++;
        const mean = strongLuma / strongN;
        const l = lumaAt(img, x, y);
        if ((l - mean > c.haloLumaDelta && l >= 200) || (mean - l > c.haloLumaDelta && l <= 50)) haloCount++;
      }
    }
  }
  if (stray >= c.fringeMinPixels) {
    out.push({
      code: 'fringe',
      title: 'มีคราบกึ่งโปร่งใสลอยอยู่',
      explain: `พบ ${stray} พิกเซลที่จาง ๆ ลอยห่างจากตัวภาพ (เหมือนฝ้าหรือเศษที่ลบพื้นหลังไม่หมด) ทำให้ขอบดูสกปรกเมื่อวางบนฉาก`,
      count: stray,
    });
  }
  if (haloCount >= c.haloMinPixels && edgeTotal > 0 && haloCount / edgeTotal >= c.haloMinShare) {
    out.push({
      code: 'halo',
      title: 'ขอบมีเส้นสว่างหรือมืดเกิน (halo)',
      explain: `พิกเซลริมขอบ ${haloCount} จาก ${edgeTotal} จุดสว่างหรือมืดกว่าสีตัวภาพมาก เหมือนมีเส้นขาวหรือดำบาง ๆ รอบตัว มักเกิดจากลบพื้นหลังขาวหรือดำออกไม่สะอาด จะเห็นชัดบนฉากสีอื่น`,
      count: haloCount,
    });
  }

  // (4) specks: tiny isolated opaque components
  const comps = componentAreas(img, c.solidAlpha);
  if (comps.length > 1) {
    const largest = Math.max(...comps);
    const specks = comps.filter((a) => a <= c.speckMaxArea && largest >= a * c.speckMinMainRatio).length;
    if (specks > 0) {
      out.push({
        code: 'speck',
        title: 'มีจุดเล็ก ๆ ลอยแยกจากตัว',
        explain: `พบจุดทึบเล็กแยกอยู่ ${specks} จุด (ไม่เกิน ${c.speckMaxArea} พิกเซล) น่าจะเป็นเศษที่ควรลบออก ถ้าเป็นประกายหรือชิ้นส่วนที่ตั้งใจให้ละเลยได้`,
        count: specks,
      });
    }
  }
  return out;
}

/** Areas of 8-connected components of pixels with alpha >= solid. */
export function componentAreas(img: RGBAImage, solid: number): number[] {
  const W = img.width, H = img.height;
  const seen = new Uint8Array(W * H);
  const areas: number[] = [];
  const stack: number[] = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || img.data[s * 4 + 3] < solid) continue;
    let area = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const p = stack.pop() as number;
      area++;
      const px = p % W, py = (p - px) / W;
      for (const [dx, dy] of N8) {
        const nx = px + dx, ny = py + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (!seen[q] && img.data[q * 4 + 3] >= solid) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    areas.push(area);
  }
  return areas;
}

export function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface SetResult {
  warnings: Warning[][]; // aligned with the input array
  measures: HeadMeasure[];
  medianRatio: number | null;
}

/** Edge checks per picture + head/body drift across the set. */
export function analyzeSet(images: RGBAImage[], o?: Options): SetResult {
  const c = opt(o);
  const measures = images.map((im) => measureHead(im, c));
  const warnings = images.map((im) => analyzeEdges(im, c));
  const ratios = measures.map((m) => m.ratio).filter((r): r is number => r !== null);
  let med: number | null = null;
  if (ratios.length >= c.headMinSet) {
    const mid = median(ratios);
    med = mid;
    measures.forEach((m, i) => {
      if (m.ratio === null) return;
      const dev = (m.ratio - mid) / mid;
      if (Math.abs(dev) > c.headTolerance) {
        const pct = (Math.abs(dev) * 100).toFixed(1);
        warnings[i].push({
          code: 'head_drift',
          title: dev > 0 ? 'หัวใหญ่กว่าภาพอื่นในชุด' : 'หัวเล็กกว่าภาพอื่นในชุด',
          explain: `สัดส่วนหัวต่อตัวของภาพนี้ ${(m.ratio * 100).toFixed(1)}% ต่างจากค่ากลางของชุด ${(mid * 100).toFixed(1)}% อยู่ ${pct}% (เกณฑ์ ${Math.round(c.headTolerance * 100)}%) ตัวละครอาจดูผิดสัดส่วนเมื่อสลับเฟรม วัดจากความกว้างแถวพิกเซลทึบเพื่อหาคอ จึงเป็นการประมาณเท่านั้น`,
        });
      }
    });
  }
  return { warnings, measures, medianRatio: med };
}
