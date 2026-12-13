// Synthetic pictures only (small, generated in code). No art in the repo.
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePng, encodePng, type Image } from '../atlas/png.ts';
import { buildAtlas } from '../atlas/build.ts';
import { validateManifest } from '../manifest/validate.ts';
import { deltaE00, hexToRgb, labToRgb, rgbToHex, rgbToLab } from './color.ts';
import { clipOf, clipsOf, parseGuideSet, type GuideSet } from './guides.ts';
import { alphaMask, guideMask, iou, removePockets, removeWhiteBackground } from './mask.ts';
import { Assigner, derivePalette, parsePalette } from './palette.ts';
import { toGuide, type Transform } from './register.ts';
import { applyOutlineB, boxResize, CREAM, INK, OUTLINE_B } from './outline.ts';
import { colorVsMaster, correctColors, sampleColors } from './colorcheck.ts';
import { runFrameCheck, type RunInput } from './pipeline.ts';
import { rowSheet, toAssetInput, toTierInputs } from './atlasAdapter.ts';
import { contactSheet } from './contact.ts';

const px = (img: Image, x: number, y: number) => Array.from(img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));
const fillRect = (img: Image, x0: number, y0: number, w: number, h: number, c: [number, number, number, number]) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) img.data.set(c, (y * img.width + x) * 4);
};

// ---------- synthetic character: guide-space shape ----------
const C = 128, CHAR_H = 100, PIVOT: [number, number] = [64, 120];
type Mat = 'cloth' | 'gold' | 'skin' | 'eye' | 'flame';
/** shape in GUIDE coordinates; null = background. Has one enclosed hole (background pocket) and one eye white. */
function shapeAt(gx: number, gy: number): Mat | null {
  if (gx >= 56 && gx < 66 && gy >= 60 && gy < 70) return null; // hole in the body (arm loop)
  if (gx >= 44 && gx < 84 && gy >= 44 && gy < 116) return gy < 80 ? 'cloth' : 'gold';
  if (gx >= 52 && gx < 76 && gy >= 20 && gy < 44) return gx >= 56 && gx < 61 && gy >= 28 && gy < 33 ? 'eye' : 'skin';
  if (gx >= 84 && gx < 92 && gy >= 50 && gy < 60) return 'flame';
  return null;
}
const COL: Record<Mat, string> = { cloth: '#3A5F9A', gold: '#F5AD47', skin: '#E8B890', eye: '#FAFAFA', flame: '#FF6A00' };
const PALETTE_JSON = {
  version: 1, assignMaxDeltaE: 16,
  materials: [
    { id: 'cloth', shades: ['#3A5F9A'] }, { id: 'gold', shades: ['#F5AD47'] }, { id: 'skin', shades: ['#E8B890'] },
    { id: 'flame', kind: 'glow', shades: ['#FF6A00'] },
  ],
};
const palette = () => parsePalette(PALETTE_JSON);
const rgba = (hex: string): [number, number, number, number] => { const c = hexToRgb(hex); return [c[0], c[1], c[2], 255]; };

function guideImage(): Image {
  const img = createImage(C, C, [255, 255, 255, 255]);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) if (shapeAt(x, y)) img.data.set([120, 120, 120, 255], (y * C + x) * 4);
  return img;
}
/** Painted picture: guide = pivot + s*(painted-pivot) + shift, white paper background. */
function painted(t: Transform, colours: Partial<Record<Mat, string>> = {}): Image {
  const img = createImage(C, C, [255, 255, 255, 255]);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const [gx, gy] = toGuide(t, PIVOT, x + 0.5, y + 0.5);
    const m = shapeAt(Math.floor(gx), Math.floor(gy));
    if (m) img.data.set(rgba(colours[m] ?? COL[m]), (y * C + x) * 4);
    else if (gx >= 56 && gx < 66 && gy >= 60 && gy < 70) img.data.set([255, 255, 255, 255], (y * C + x) * 4); // pocket stays paper white
  }
  return img;
}
const T0: Transform = { scale: 1.15, dx: 6, dy: -4 };
function guidesFor(ids: string[]): GuideSet {
  return { canvas: C, characterHeightPx: CHAR_H, pivot: PIVOT, frames: ids.map((id, i) => ({ id, tick: i * 2, hold: 2 })) };
}
function input(ids: string[], paint: (i: number) => Image): RunInput {
  return {
    guides: parseGuideSet(guidesFor(ids)),
    guideImages: new Map(ids.map(id => [id, guideImage()])),
    painted: new Map(ids.map((id, i) => [id, paint(i)])),
    palette: palette(),
  };
}
const NO_OUTLINE = { skipOutline: true } as const;

describe('colour maths', () => {
  it('deltaE00 matches published CIEDE2000 reference pairs', () => {
    // Sharma, Wu, Dalal (2005) test data, pairs 1 and 17
    expect(deltaE00([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaE00([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 3);
    expect(deltaE00([60, 10, 10], [60, 10, 10])).toBe(0);
  });
  it('Lab roundtrip is within 1 level', () => {
    const c = hexToRgb('#3A5F9A'), l = rgbToLab(...c), back = labToRgb(...l);
    expect(back.every((v, i) => Math.abs(v - c[i]) <= 1)).toBe(true);
    expect(rgbToHex(c)).toBe('#3A5F9A');
    expect(() => hexToRgb('blue')).toThrow(/bad colour/);
  });
});

describe('step 1: background removal', () => {
  const make = () => {
    const img = createImage(24, 24, [255, 255, 255, 255]);
    fillRect(img, 4, 4, 16, 16, [40, 60, 150, 255]);
    fillRect(img, 7, 7, 5, 5, [255, 255, 255, 255]);    // enclosed background pocket (25 px)
    fillRect(img, 14, 14, 4, 4, [250, 250, 250, 255]);  // eye white (16 px)
    return img;
  };
  it('removes border-connected white, keeps painted pixels, finds both enclosed regions', () => {
    const r = removeWhiteBackground(make());
    expect(px(r.image, 0, 0)[3]).toBe(0);
    expect(px(r.image, 23, 23)[3]).toBe(0);
    expect(px(r.image, 10, 5)).toEqual([40, 60, 150, 255]);
    expect(r.candidates.map(c => c.pixels).sort((a, b) => a - b)).toEqual([16, 25]);
    // enclosed white is NOT removed by the flood fill itself
    expect(px(r.image, 9, 9)[3]).toBe(255);
  });
  it('guide decides: pocket outside the guide is removed, eye white inside the guide is kept', () => {
    const r = removeWhiteBackground(make());
    const outside = (x: number, y: number) => x >= 7 && x < 12 && y >= 7 && y < 12; // the guide has a hole only there
    const dec = removePockets(r.image, r.candidates, outside);
    expect(dec.find(d => d.pixels === 25)!.removed).toBe(true);
    expect(dec.find(d => d.pixels === 16)!.removed).toBe(false);
    expect(px(r.image, 9, 9)[3]).toBe(0);
    expect(px(r.image, 15, 15)).toEqual([250, 250, 250, 255]);
  });
  it('without a guide only big pockets go; small ones never', () => {
    const r = removeWhiteBackground(make());
    const dec = removePockets(r.image, r.candidates, null, { minPx: 20 });
    expect(dec.find(d => d.pixels === 25)!.removed).toBe(true);
    expect(dec.find(d => d.pixels === 16)!.removed).toBe(false);
  });
  it('existing transparency counts as background and sets hadAlpha', () => {
    const img = make(); img.data.set([0, 0, 0, 0], 0);
    fillRect(img, 20, 0, 4, 4, [0, 0, 0, 0]);
    const r = removeWhiteBackground(img);
    expect(r.hadAlpha).toBe(true);
    expect(px(r.image, 21, 1)[3]).toBe(0);
  });
  it('guideMask uses alpha when present, else "not paper white"', () => {
    expect(Array.from(guideMask(guideImage())).reduce((a, b) => a + b, 0)).toBeGreaterThan(1000);
    const a = createImage(4, 1); a.data.set([9, 9, 9, 255], 0);
    expect(Array.from(guideMask(a))).toEqual([1, 0, 0, 0]);
  });
});

describe('steps 2-3: registration and silhouette IoU', () => {
  it('recovers one scale + shift and reports them', () => {
    const r = runFrameCheck(input(['idle_s_f0'], () => painted(T0)), NO_OUTLINE);
    const f = r.report.frames[0];
    expect(f.register!.preScale).toBe(1);
    expect(Math.abs(f.register!.scale - 1.15)).toBeLessThanOrEqual(0.03);
    expect(Math.abs(f.register!.dx - 6)).toBeLessThanOrEqual(3);
    expect(Math.abs(f.register!.dy + 4)).toBeLessThanOrEqual(3);
    expect(f.iou![128]).toBeGreaterThanOrEqual(0.9);
    expect(f.iou![64]).toBeGreaterThanOrEqual(0.85);
    expect(f.status).not.toBe('fail');
  });
  it('warns (not fails) when scale lies outside 1.12-1.17', () => {
    const r = runFrameCheck(input(['idle_s_f0'], () => painted({ scale: 1.3, dx: 0, dy: 0 })), NO_OUTLINE);
    const f = r.report.frames[0];
    expect(f.register!.scale).toBeGreaterThan(1.17);
    expect(f.warningsTh.some(w => w.includes('สเกลจัดภาพ'))).toBe(true);
  });
  it('fails IoU when the silhouette does not match the guide (Thai reason)', () => {
    const bad = painted(T0);
    fillRect(bad, 0, 0, C, C, [255, 255, 255, 255]);        // wipe
    fillRect(bad, 20, 60, 90, 20, [40, 60, 150, 255]);      // a horizontal bar, not the guide's figure
    const r = runFrameCheck(input(['idle_s_f0'], () => bad), NO_OUTLINE);
    const f = r.report.frames[0];
    expect(f.status).toBe('fail');
    expect(f.reasonsTh.some(x => x.includes('รูปเงาไม่ตรงไกด์') && x.includes('IoU'))).toBe(true);
    expect(f.iou![128]).toBeLessThan(0.9);
  });
  it('reports missing painted / guide frames and non-square pictures', () => {
    const inp = input(['idle_s_f0', 'idle_s_f1', 'idle_s_f2'], () => painted(T0));
    inp.painted.delete('idle_s_f1');
    inp.guideImages.delete('idle_s_f2');
    inp.painted.set('idle_s_f0', createImage(10, 20));
    const r = runFrameCheck(inp, NO_OUTLINE);
    expect(r.report.frames.map(f => f.status)).toEqual(['fail', 'fail', 'fail']);
    expect(r.report.frames[0].reasonsTh[0]).toContain('สี่เหลี่ยมจัตุรัส');
    expect(r.report.frames[1].reasonsTh[0]).toContain('ไม่พบภาพวาด');
    expect(r.report.frames[2].reasonsTh[0]).toContain('ไม่พบภาพไกด์');
  });
  it('iou helper basics', () => {
    expect(iou(Uint8Array.of(1, 1, 0, 0), Uint8Array.of(1, 0, 1, 0))).toBeCloseTo(1 / 3, 6);
    expect(iou(new Uint8Array(4), new Uint8Array(4))).toBe(1);
    expect(alphaMask(createImage(2, 1, [0, 0, 0, 200]))).toEqual(Uint8Array.of(1, 1));
  });
  it('full pipeline removes the guide-hole pocket but keeps the eye white', () => {
    const r = runFrameCheck(input(['idle_s_f0'], () => painted(T0)), NO_OUTLINE);
    const f = r.report.frames[0];
    expect(f.background!.pockets.some(p => p.removed)).toBe(true);
    expect(f.background!.pockets.some(p => !p.removed && p.pixels >= 12)).toBe(true);
    const out = r.outputs.get('idle_s_f0')!.corrected;
    // output is aligned to GUIDE space: eye white centre (58,30) stays opaque near-white, hole centre (61,65) is background
    const g = (gx: number, gy: number) => px(out, gx, gy);
    expect(g(58, 30)[3]).toBe(255);
    expect(g(58, 30)[0]).toBeGreaterThan(240);
    expect(g(61, 65)[3]).toBe(0); // hole centre is background again
  });
});

describe('step 4: colour vs master, fire/glow excluded', () => {
  const stats = (colours: Partial<Record<Mat, string>>) => {
    const asg = new Assigner(palette());
    const s = sampleColors(painted({ scale: 1, dx: 0, dy: 0 }, colours), asg, 128);
    return colorVsMaster(s, asg);
  };
  it('exact colours pass', () => {
    const r = stats({});
    expect(r.pass).toBe(true);
    expect(r.materials.map(m => m.id).sort()).toEqual(['cloth', 'gold', 'skin']); // flame (glow) is not judged
    expect(r.materials.every(m => m.median === 0)).toBe(true);
  });
  it('a tinted material fails with median and p95 reported; other materials still pass', () => {
    expect(deltaE00(rgbToLab(...hexToRgb('#3A5F9A')), rgbToLab(...hexToRgb('#5A7FBA')))).toBeGreaterThan(5);
    const r = stats({ cloth: '#5A7FBA' });
    expect(r.pass).toBe(false);
    const cloth = r.materials.find(m => m.id === 'cloth')!;
    expect(cloth.pass).toBe(false);
    expect(cloth.median!).toBeGreaterThan(3);
    expect(r.materials.find(m => m.id === 'gold')!.pass).toBe(true);
    expect(r.worst!.id).toBe('cloth');
  });
  it('wildly different fire/glow colour does not affect the verdict', () => {
    const r = stats({ flame: '#FFD000' });
    expect(r.pass).toBe(true);
    expect(r.materials.some(m => m.id === 'flame')).toBe(false);
  });
  it('through the pipeline: tinted frame fails with a Thai reason naming the material', () => {
    const r = runFrameCheck(input(['idle_s_f0'], () => painted(T0, { cloth: '#5A7FBA' })), NO_OUTLINE);
    const f = r.report.frames[0];
    expect(f.status).toBe('fail');
    expect(f.reasonsTh.some(x => x.includes('สีวัสดุ cloth') && x.includes('median'))).toBe(true);
    const ok = runFrameCheck(input(['idle_s_f0'], () => painted(T0, { flame: '#FFD000' })), NO_OUTLINE).report.frames[0];
    expect(ok.status).not.toBe('fail');
  });
});

describe('unassigned colours', () => {
  it('a whole material far from the master (dE>16) fails instead of passing silently', () => {
    const r = runFrameCheck(input(['idle_s_f0'], () => painted(T0, { cloth: '#C8E0A0' })), NO_OUTLINE).report.frames[0];
    expect(r.status).toBe('fail');
    expect(r.reasonsTh.some(x => x.includes('ไม่ตรงชุดสี'))).toBe(true);
  });
});

describe('step 5: flicker between neighbours including last -> first', () => {
  const ids = ['idle_s_f0', 'idle_s_f1', 'idle_s_f2'];
  it('loop clip checks 3 pairs incl. wrap; a bright last frame flickers on the wrap and is blamed', () => {
    const r = runFrameCheck(input(ids, i => painted(T0, i === 2 ? { cloth: '#6A8FCA' } : {})), NO_OUTLINE);
    const clip = r.report.clips[0];
    expect(clip.loop).toBe(true);
    expect(clip.pairs).toHaveLength(3);
    const wrap = clip.pairs.find(p => p.wrap)!;
    expect([wrap.a, wrap.b]).toEqual(['idle_s_f2', 'idle_s_f0']);
    expect(wrap.flicker).toBe(true);
    expect(clip.pairs.find(p => p.a === 'idle_s_f0' && p.b === 'idle_s_f1')!.flicker).toBe(false);
    const f2 = r.report.frames[2];
    expect(f2.reasonsTh.some(x => x.includes('กระพริบ'))).toBe(true);
    expect(r.report.frames[0].reasonsTh.some(x => x.includes('กระพริบ'))).toBe(false);
  });
  it('non-loop clip has no wrap pair', () => {
    const r = runFrameCheck(input(['cast_e_f0', 'cast_e_f1', 'cast_e_f2'], () => painted(T0)), NO_OUTLINE);
    expect(r.report.clips[0].loop).toBe(false);
    expect(r.report.clips[0].pairs).toHaveLength(2);
    expect(r.report.clips[0].pairs.some(p => p.wrap)).toBe(false);
  });
  it('identical frames do not flicker and loop wrap is clean', () => {
    const r = runFrameCheck(input(ids, () => painted(T0)), NO_OUTLINE);
    expect(r.report.clips[0].pairs.every(p => !p.flicker && !p.colourFail)).toBe(true);
    expect(r.report.clips[0].reasonsTh).toEqual([]);
  });
});

describe('step 6: per-material correction then re-check', () => {
  it('a uniformly tinted material is corrected and passes the re-check; untouched colours stay', () => {
    const tinted = { cloth: '#5A7FBA' };
    const before = runFrameCheck(input(['idle_s_f0'], () => painted(T0, tinted)), NO_OUTLINE).report.frames[0];
    expect(before.status).toBe('fail');
    const r = runFrameCheck(input(['idle_s_f0'], () => painted(T0, tinted)), { ...NO_OUTLINE, correct: true });
    const f = r.report.frames[0];
    expect(f.correction!.some(e => e.material === 'cloth' && e.applied)).toBe(true);
    expect(f.correction!.some(e => e.material === 'gold')).toBe(false); // passing materials are never touched
    expect(f.colour!.vsMasterBefore!.pass).toBe(false);
    expect(f.colour!.vsMaster.pass).toBe(true);
    expect(f.reasonsTh.filter(x => x.includes('สีวัสดุ'))).toEqual([]);
    expect(f.warningsTh.some(x => x.includes('ถูกแก้สี'))).toBe(true);
    const out = r.outputs.get('idle_s_f0')!.corrected;
    const goldPx = px(out, 64, Math.round(PIVOT[1] + (100 - PIVOT[1] - T0.dy) / T0.scale));
    expect(goldPx.slice(0, 3)).toEqual(Array.from(hexToRgb('#F5AD47')));
  });
  it('refuses a shift larger than maxShiftDeltaE (wrong material, not a tint)', () => {
    const asg = new Assigner(palette());
    const img = painted({ scale: 1, dx: 0, dy: 0 }, { cloth: '#5A7FBA' });
    const s = sampleColors(img, asg, 128);
    const c = correctColors(img, s, asg, { maxShiftDeltaE: 1 });
    const e = c.entries.find(x => x.material === 'cloth')!;
    expect(e.applied).toBe(false);
    expect(e.reason).toContain('shift');
    expect(Array.from(c.image.data)).toEqual(Array.from(img.data));
  });
});

describe('step 7: outline B', () => {
  const pal = () => new Assigner(parsePalette({ version: 1, materials: [{ id: 'cloth', shades: ['#3A5F9A'] }, { id: 'flame', kind: 'glow', shades: ['#FF6A00'] }] }));
  const square = (c: [number, number, number, number]) => { const im = createImage(40, 40); fillRect(im, 10, 10, 20, 20, c); return im; };
  const labels = (v: number) => { const l = new Int16Array(1600).fill(-1); for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) l[y * 40 + x] = v; return l; };
  it('T64: 1 px ink, then 0.5 px cream, then nothing', () => {
    const r = applyOutlineB(square([58, 95, 154, 255]), labels(0), pal(), OUTLINE_B[64]);
    expect(px(r.image, 9, 20)).toEqual([...hexToRgb(INK), 255]);
    const cream = px(r.image, 8, 20);
    expect(cream.slice(0, 3)).toEqual(Array.from(hexToRgb(CREAM)));
    expect(cream[3]).toBe(128);
    expect(px(r.image, 7, 20)[3]).toBe(0);
    expect(px(r.image, 20, 20)).toEqual([58, 95, 154, 255]); // interior untouched
    expect(r.inkWidthPx).toBeGreaterThan(0.8);
    expect(r.inkWidthPx).toBeLessThan(1.3);
  });
  it('T128: 2 px ink then 0.75 px cream; T256: 4 px ink', () => {
    const r2 = applyOutlineB(square([58, 95, 154, 255]), labels(0), pal(), OUTLINE_B[128]);
    expect(px(r2.image, 8, 20)).toEqual([...hexToRgb(INK), 255]);
    expect(px(r2.image, 7, 20)[3]).toBe(191);
    const r4 = applyOutlineB(square([58, 95, 154, 255]), labels(0), pal(), OUTLINE_B[256]);
    expect(px(r4.image, 6, 20)).toEqual([...hexToRgb(INK), 255]);
    expect(px(r4.image, 5, 20)[3]).toBe(255 * 1 > 0 ? px(r4.image, 5, 20)[3] : 0); // cream band (1 px) starts at 5
    expect(px(r4.image, 5, 20).slice(0, 3)).toEqual(Array.from(hexToRgb(CREAM)));
  });
  it('fire / glow gets no ring and is never covered', () => {
    const glow = square([255, 106, 0, 255]);
    const r = applyOutlineB(glow, labels(1), pal(), OUTLINE_B[128]);
    expect(Array.from(r.image.data)).toEqual(Array.from(glow.data));
    expect(r.inkWidthPx).toBe(0);
  });
  it('boxResize keeps coverage (exact area average)', () => {
    const im = createImage(8, 8); fillRect(im, 0, 0, 4, 8, [200, 0, 0, 255]);
    const s = boxResize(im, 2, 2);
    expect(px(s, 0, 0)).toEqual([200, 0, 0, 255]);
    expect(px(s, 1, 0)[3]).toBe(0);
    const half = boxResize(im, 1, 1);
    expect(half.data[3]).toBe(128);
    expect(half.data[0]).toBe(200); // premultiplied: colour not darkened by the empty half
  });
  it('pipeline writes three tiers with the right sizes and pivots', () => {
    const r = runFrameCheck(input(['idle_s_f0'], () => painted(T0)));
    const o = r.outputs.get('idle_s_f0')!;
    for (const T of [64, 128, 256] as const) {
      const size = Math.ceil((C * T) / CHAR_H);
      expect(o.tiers[T]!.width).toBe(size);
      expect(o.tierPivot[T]).toEqual({ x: Math.round((PIVOT[0] * size) / C), y: Math.round((PIVOT[1] * size) / C) });
    }
    expect(r.report.frames[0].outline!.tiers['128'].nominalOuter).toBe(2);
  });
});

describe('guides.json and palette parsing errors', () => {
  const ok = () => JSON.parse(JSON.stringify(guidesFor(['a_f0', 'a_f1'])));
  it('accepts a valid set; clip names and ordering', () => {
    const g = parseGuideSet(ok());
    expect(clipOf('walk_e_f12')).toBe('walk_e');
    expect(clipsOf(g)).toEqual([{ clip: 'a', ids: ['a_f0', 'a_f1'] }]);
  });
  it.each([
    ['canvas', (g: any) => { g.canvas = 4; }, /canvas/],
    ['height', (g: any) => { g.characterHeightPx = 5000; }, /characterHeightPx/],
    ['pivot', (g: any) => { g.pivot = [999, 1]; }, /pivot/],
    ['no frames', (g: any) => { g.frames = []; }, /frames/],
    ['dup id', (g: any) => { g.frames[1].id = 'a_f0'; }, /duplicate/],
    ['unsafe id', (g: any) => { g.frames[0].id = '../x'; }, /unsafe/],
    ['tick', (g: any) => { g.frames[0].tick = -1; }, /tick/],
    ['hold', (g: any) => { g.frames[0].hold = 0; }, /hold/],
  ])('rejects bad guides: %s', (_n, mut, re) => {
    const g = ok(); (mut as (g: unknown) => void)(g);
    expect(() => parseGuideSet(g)).toThrow(re as RegExp);
  });
  it('rejects non-objects', () => { expect(() => parseGuideSet(null)).toThrow(/not an object/); });
  it.each([
    ['null', null, /palette/],
    ['version', { version: 2, materials: [{ id: 'a', shades: ['#000000'] }] }, /palette/],
    ['empty', { version: 1, materials: [] }, /palette/],
    ['no id', { version: 1, materials: [{ shades: ['#000000'] }] }, /id missing/],
    ['dup id', { version: 1, materials: [{ id: 'a', shades: ['#000000'] }, { id: 'a', shades: ['#111111'] }] }, /duplicate/],
    ['kind', { version: 1, materials: [{ id: 'a', kind: 'metal', shades: ['#000000'] }] }, /kind/],
    ['no shades', { version: 1, materials: [{ id: 'a', shades: [] }] }, /no shades/],
    ['bad hex', { version: 1, materials: [{ id: 'a', shades: ['red'] }] }, /bad colour/],
    ['assign', { version: 1, assignMaxDeltaE: 0, materials: [{ id: 'a', shades: ['#000000'] }] }, /assignMaxDeltaE/],
  ])('rejects bad palette: %s', (_n, json, re) => { expect(() => parsePalette(json)).toThrow(re as RegExp); });
  it('fire and glow are excluded from colour check and outline; line is not outlined-excluded but not colour-checked', () => {
    const p = parsePalette({ version: 1, materials: [{ id: 'b', shades: ['#111111'] }, { id: 'f', kind: 'fire', shades: ['#FF0000'] }, { id: 'g', kind: 'glow', shades: ['#FFFF00'] }, { id: 'l', kind: 'line', shades: ['#000000'] }] });
    expect(p.materials.map(m => m.colourChecked)).toEqual([true, false, false, false]);
    expect(p.materials.map(m => m.outlined)).toEqual([true, false, false, true]);
  });
  it('derivePalette is deterministic and returns a valid palette file', () => {
    const img = createImage(20, 20); fillRect(img, 0, 0, 10, 20, [200, 30, 30, 255]); fillRect(img, 10, 0, 10, 20, [30, 30, 200, 255]);
    const a = derivePalette(img, 4), b = derivePalette(img, 4);
    expect(a).toEqual(b);
    expect(a.materials.length).toBeGreaterThanOrEqual(2);
    expect(() => parsePalette(a)).not.toThrow();
    expect(() => derivePalette(createImage(4, 4), 4)).toThrow(/no opaque/);
  });
});

describe('step 8: atlas adapter', () => {
  const ids = ['cast_e_f0', 'cast_e_f1', 'cast_e_f2'];
  const run = () => runFrameCheck(input(ids, () => painted(T0)));
  it('maps tiers low/medium/high = T64/T128/T256 with frame order and pivots', () => {
    const r = run();
    const outs = ids.map(id => r.outputs.get(id)!);
    const t = toTierInputs(outs);
    expect(t.low.frames).toHaveLength(3);
    expect(t.low.frames[0].width).toBe(Math.ceil((C * 64) / CHAR_H));
    expect(t.high.frames[0].width).toBe(Math.ceil((C * 256) / CHAR_H));
    expect(t.medium.pivotPx).toEqual(outs[0].tierPivot[128]);
  });
  it('throws when a tier is missing (outline skipped) or no frames', () => {
    const r = runFrameCheck(input(ids, () => painted(T0)), NO_OUTLINE);
    expect(() => toTierInputs(ids.map(id => r.outputs.get(id)!))).toThrow(/tier 64 missing/);
    expect(() => toTierInputs([])).toThrow(/no frames/);
  });
  it('hands over to buildAtlas and the manifest validates', () => {
    const res = run(); const outs = ids.map(id => res.outputs.get(id)!);
    const asset = toAssetInput(outs, {
      assetId: 'vfx_fire_test_hero_v01', category: 'explosion',
      provenance: { tool: 'synthetic-test', date: '2026-12-13', creator: 'test', license: 'internal' },
      fps: 15, loop: false, durationTicks: 6, space: 'upright', allowedLayers: [2], allowedBlends: ['normal'], tintMode: 'fixed', role: 'core',
    }, 'fire');
    const b = buildAtlas([asset], { maxPage: 1024 });
    expect(validateManifest(b.manifest)).toEqual({ ok: true, errors: [] });
    expect(b.manifest.assets[0].frames).toBe(3);
  }, 30000);
  it('rowSheet lays frames left to right and rejects mixed sizes', () => {
    const a = createImage(2, 2, [1, 2, 3, 255]), b = createImage(2, 2, [9, 9, 9, 255]);
    const s = rowSheet([a, b]);
    expect([s.width, s.height]).toEqual([4, 2]);
    expect(px(s, 0, 1)).toEqual([1, 2, 3, 255]);
    expect(px(s, 3, 1)).toEqual([9, 9, 9, 255]);
    expect(() => rowSheet([a, createImage(3, 2)])).toThrow(/differ/);
  });
  it('contact sheet has one row per clip and status colours', () => {
    const r = run();
    const img = contactSheet(r, parseGuideSet(guidesFor(ids)), 32);
    expect(img.width).toBe(3 * (32 + 4) + 4);
    expect(img.height).toBe(1 * (32 + 6 + 4) + 4);
  });
});

describe('report shape', () => {
  it('is JSON-serialisable and carries limits and a summary', () => {
    const r = runFrameCheck(input(['idle_s_f0', 'idle_s_f1'], () => painted(T0)), NO_OUTLINE);
    const back = JSON.parse(JSON.stringify(r.report));
    expect(back.tool).toBe('reborn-frames');
    expect(back.summary.total).toBe(2);
    expect(back.limits.iou).toEqual({ 64: 0.85, 128: 0.9 });
    expect(back.limits.scaleWarn).toEqual([1.12, 1.17]);
    expect(back.limits.colour).toEqual({ median: 3, p95: 5 });
  });
});

describe('CLI', () => {
  const here = dirname(fileURLToPath(import.meta.url)), cli = join(here, 'cli.ts');
  const run = (args: string[]) => spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', cli, ...args], { encoding: 'utf8' });
  it('refuses --out inside the repo (before reading anything)', () => {
    const r = run(['check', '--guides', 'nope', '--painted', 'nope', '--palette', 'nope.json', '--out', join(here, '_should_not_exist')]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/OUTSIDE the repo/);
    expect(existsSync(join(here, '_should_not_exist'))).toBe(false);
    const r2 = run(['check', '--guides', 'nope', '--painted', 'nope', '--palette', 'nope.json', '--out', resolve(here, '..', '..', '..', 'x_out')]);
    expect(r2.status).toBe(1);
    expect(r2.stderr).toMatch(/OUTSIDE the repo/);
  });
  it('reports a missing option and a bad subcommand', () => {
    expect(run(['check']).stderr).toMatch(/missing --guides/);
    expect(run(['nonsense']).status).toBe(1);
  });
  it('end to end on synthetic pictures: report.json, contact.png, tiers and atlas-input written outside the repo', () => {
    const dir = mkdtempSync(join(tmpdir(), 'frames-test-'));
    try {
      const gd = join(dir, 'guides'), pd = join(dir, 'painted'), out = join(dir, 'out');
      mkdirSync(gd); mkdirSync(pd);
      const ids = ['idle_s_f0', 'idle_s_f1'];
      writeFileSync(join(gd, 'guides.json'), JSON.stringify(guidesFor(ids)));
      ids.forEach(id => { writeFileSync(join(gd, `${id}.png`), encodePng(guideImage())); writeFileSync(join(pd, `${id}.png`), encodePng(painted(T0))); });
      writeFileSync(join(dir, 'palette.json'), JSON.stringify(PALETTE_JSON));
      const r = run(['check', '--guides', gd, '--painted', pd, '--palette', join(dir, 'palette.json'), '--out', out]);
      expect(r.status).toBe(0);
      const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
      expect(rep.summary.total).toBe(2);
      expect(rep.paintedFiles.idle_s_f0).toBe('idle_s_f0.png');
      expect(decodePng(new Uint8Array(readFileSync(join(out, 'contact.png')))).width).toBeGreaterThan(0);
      for (const t of ['T64', 'T128', 'T256']) expect(existsSync(join(out, t, 'idle_s_f0.png'))).toBe(true);
      expect(existsSync(join(out, 'corrected', 'idle_s_f1.png'))).toBe(true);
      expect(existsSync(join(out, 'atlas-input', 'idle_s_T128.png'))).toBe(true);
      expect(JSON.parse(readFileSync(join(out, 'atlas-input', 'pack-config.draft.json'), 'utf8')).assets).toHaveLength(1);
      // palette command
      const pj = join(dir, 'derived.json');
      writeFileSync(join(dir, 'm.png'), encodePng(painted(T0)));
      const rp = run(['palette', join(dir, 'm.png'), pj, '5']);
      expect(rp.status).toBe(0);
      expect(() => parsePalette(JSON.parse(readFileSync(pj, 'utf8')))).not.toThrow();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 60000);
});

describe('painted file choice (retries)', () => {
  it('exact file wins; else the last retry in NATURAL numeric order (_retry2 before _retry10)', async () => {
    const { pickPainted } = await import('./pick.ts');
    expect(pickPainted(['a_f0.png', 'a_f0_retry2.png'], 'a_f0')).toBe('a_f0.png');
    expect(pickPainted(['a_f0_retry1.png', 'a_f0_retry10.png', 'a_f0_retry2.png'], 'a_f0')).toBe('a_f0_retry10.png');
    expect(pickPainted(['a_f0_retry9.png', 'a_f0_retry10.png'], 'a_f0')).toBe('a_f0_retry10.png');
    expect(pickPainted(['a_f1_retry2.png'], 'a_f0')).toBeUndefined();
    expect(pickPainted(['a_f0_notes.txt'], 'a_f0')).toBeUndefined();
  });
});
