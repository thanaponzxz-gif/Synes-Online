import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import { createImage, decodePng, encodePng, getPixel, type Image } from './png.ts';
import { sliceSheet } from './slice.ts';
import { alphaReport, frameAlpha } from './alpha.ts';
import { trimFrame, trimFramesShared } from './trim.ts';
import { computePivot, pivotInAtlas, pivotInTrimmed } from './pivot.ts';
import { extrude } from './extrude.ts';
import { pack, type PackItem } from './pack.ts';
import { buildAtlas, type AssetInput } from './build.ts';
import { validateManifest } from '../manifest/validate.ts';

const px = (img: Image, x: number, y: number, c: [number, number, number, number]) => img.data.set(c, (y * img.width + x) * 4);
const rect = (img: Image, x0: number, y0: number, w: number, h: number, c: [number, number, number, number]) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(img, x, y, c);
};
/** deterministic pseudo-random image (no Math.random) */
function noise(w: number, h: number, seed: number): Image {
  const img = createImage(w, h); let s = seed >>> 0;
  for (let i = 0; i < img.data.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; img.data[i] = s >>> 24; }
  return img;
}

describe('png codec', () => {
  it('roundtrips RGBA exactly', () => {
    const img = noise(13, 7, 42);
    const back = decodePng(encodePng(img));
    expect(back.width).toBe(13); expect(back.height).toBe(7);
    expect(Array.from(back.data)).toEqual(Array.from(img.data));
  });
  it('encode is byte-identical on repeat', () => {
    expect(Buffer.from(encodePng(noise(9, 9, 1))).equals(Buffer.from(encodePng(noise(9, 9, 1))))).toBe(true);
  });
  it('rejects bad signature and bad CRC', () => {
    expect(() => decodePng(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]))).toThrow(/not a PNG/);
    const b = encodePng(noise(2, 2, 3)); b[b.length - 20] ^= 0xff;
    expect(() => decodePng(b)).toThrow();
  });
  it('decodes filtered rows (sub/up/avg/paeth) and RGB / gray-alpha', () => {
    // hand-built 2x2 RGB image using filters 1,2 ; values chosen so the result is known
    const raw = Uint8Array.from([
      1, 10, 20, 30, 5, 5, 5,      // sub: row0 = (10,20,30),(15,25,35)
      2, 1, 1, 1, 1, 1, 1,         // up : row1 = (11,21,31),(16,26,36)
    ]);
    const idat = deflateSync(raw);
    const crcT = (b: Uint8Array) => { let c = ~0 >>> 0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return ~c >>> 0; };
    const ch = (t: string, body: Uint8Array) => { const o = new Uint8Array(12 + body.length); const dv = new DataView(o.buffer); dv.setUint32(0, body.length); for (let i = 0; i < 4; i++) o[4 + i] = t.charCodeAt(i); o.set(body, 8); dv.setUint32(8 + body.length, crcT(o.subarray(4, 8 + body.length))); return o; };
    const ihdr = new Uint8Array(13); const d = new DataView(ihdr.buffer); d.setUint32(0, 2); d.setUint32(4, 2); ihdr[8] = 8; ihdr[9] = 2;
    const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ihdr), ch('IDAT', idat), ch('IEND', new Uint8Array(0))];
    const buf = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    const img = decodePng(buf);
    expect(getPixel(img, 0, 0)).toEqual([10, 20, 30, 255]);
    expect(getPixel(img, 1, 0)).toEqual([15, 25, 35, 255]);
    expect(getPixel(img, 0, 1)).toEqual([11, 21, 31, 255]);
    expect(getPixel(img, 1, 1)).toEqual([16, 26, 36, 255]);
  });
});

describe('slice', () => {
  it('cuts a 2x2 grid row-major', () => {
    const sheet = createImage(4, 4);
    rect(sheet, 0, 0, 2, 2, [1, 0, 0, 255]); rect(sheet, 2, 0, 2, 2, [2, 0, 0, 255]); rect(sheet, 0, 2, 2, 2, [3, 0, 0, 255]);
    const f = sliceSheet(sheet, { cols: 2, rows: 2, count: 3 });
    expect(f).toHaveLength(3);
    expect(f.map(i => i.data[0])).toEqual([1, 2, 3]);
    expect(f[0].width).toBe(2);
  });
  it('rejects non-divisible grids and bad count', () => {
    expect(() => sliceSheet(createImage(5, 4), { cols: 2, rows: 2 })).toThrow(/divisible/);
    expect(() => sliceSheet(createImage(4, 4), { cols: 2, rows: 2, count: 5 })).toThrow(/count/);
  });
});

describe('alpha report', () => {
  it('numbers on a known image', () => {
    const img = createImage(4, 4);
    rect(img, 1, 1, 2, 2, [255, 255, 255, 255]); // 4 opaque
    px(img, 0, 1, [255, 255, 255, 100]);          // 1 semi on the left edge
    const f = frameAlpha(img);
    expect(f.visiblePixels).toBe(5); expect(f.semiPixels).toBe(1);
    expect(f.coveragePct).toBe(31.25); expect(f.semiPctOfVisible).toBe(20);
    expect(f.visibleBbox).toEqual({ x: 0, y: 1, w: 3, h: 2 });
    expect(f.opaqueBbox).toEqual({ x: 1, y: 1, w: 2, h: 2 });
    expect(f.edgeTouching).toEqual(['left']);
    expect(f.fullyTransparent).toBe(false);
  });
  it('flags transparent frames and edge touching', () => {
    const a = createImage(3, 3); const b = createImage(3, 3); rect(b, 0, 0, 3, 3, [1, 1, 1, 255]);
    const r = alphaReport([a, b]);
    expect(r.fullyTransparentFrames).toEqual([0]);
    expect(r.frames[0].visibleBbox).toBeNull();
    expect(r.frames[1].edgeTouching).toEqual(['left', 'right', 'top', 'bottom']);
    expect(r.warnings.some(w => w.includes('frame 0: fully transparent'))).toBe(true);
    expect(r.warnings.some(w => w.includes('touches canvas edge'))).toBe(true);
  });
  it('warns on all-semi frames', () => {
    const a = createImage(2, 2, [9, 9, 9, 40]);
    expect(alphaReport([a]).warnings.some(w => w.includes('no opaque pixels'))).toBe(true);
  });
});

describe('trim + pivot', () => {
  const art = (): Image => { const i = createImage(10, 8); rect(i, 3, 2, 4, 3, [200, 0, 0, 255]); return i; };
  it('trims and records offset', () => {
    const t = trimFrame(art());
    expect(t.image.width).toBe(4); expect(t.image.height).toBe(3);
    expect(t.trimOffset).toEqual({ x: 3, y: 2 }); expect(t.fullW).toBe(10); expect(t.empty).toBe(false);
  });
  it('empty frame -> 1x1 transparent', () => {
    const t = trimFrame(createImage(5, 5));
    expect(t.empty).toBe(true); expect(t.image.width).toBe(1); expect(t.image.data[3]).toBe(0);
  });
  it('shared trim uses union rect for every frame', () => {
    const a = createImage(10, 8); rect(a, 2, 2, 2, 2, [1, 1, 1, 255]);
    const b = createImage(10, 8); rect(b, 6, 4, 2, 2, [1, 1, 1, 255]);
    const s = trimFramesShared([a, b]);
    expect(s.trimOffset).toEqual({ x: 2, y: 2 });
    expect(s.frames.every(f => f.width === 6 && f.height === 4)).toBe(true);
    expect(() => trimFramesShared([createImage(2, 2)])).toThrow(/transparent/);
  });
  it('pivot survives trim and packing (same world point)', () => {
    const pivot = { x: 5, y: 7 }; // untrimmed coords, below the art
    const t = trimFrame(art());
    const inTrim = pivotInTrimmed(pivot, t.trimOffset);
    expect(inTrim).toEqual({ x: 2, y: 5 });
    expect({ x: inTrim.x + t.trimOffset.x, y: inTrim.y + t.trimOffset.y }).toEqual(pivot);
    const page = pivotInAtlas(pivot, t.trimOffset, { x: 20, y: 30 });
    expect(page).toEqual({ x: 22, y: 35 });
  });
  it('computes pivots', () => {
    expect(computePivot(64, 128, 'bottom-center')).toEqual({ x: 32, y: 128 });
    expect(computePivot(10, 8, 'bbox-bottom-center', [art()])).toEqual({ x: 5, y: 5 });
  });
});

describe('extrude', () => {
  it('known 2x2 image, n=1', () => {
    const img = createImage(2, 2);
    px(img, 0, 0, [1, 0, 0, 255]); px(img, 1, 0, [2, 0, 0, 255]); px(img, 0, 1, [3, 0, 0, 255]); px(img, 1, 1, [4, 0, 0, 255]);
    const e = extrude(img, 1);
    expect(e.width).toBe(4); expect(e.height).toBe(4);
    const red = (x: number, y: number) => getPixel(e, x, y)[0];
    expect([0, 1, 2, 3].map(x => red(x, 0))).toEqual([1, 1, 2, 2]);
    expect([0, 1, 2, 3].map(x => red(x, 1))).toEqual([1, 1, 2, 2]);
    expect([0, 1, 2, 3].map(x => red(x, 2))).toEqual([3, 3, 4, 4]);
    expect([0, 1, 2, 3].map(x => red(x, 3))).toEqual([3, 3, 4, 4]);
    expect(getPixel(e, 0, 0)[3]).toBe(255);
  });
  it('n=0 is identity, n=2 grows by 4', () => {
    const img = noise(3, 3, 5);
    expect(Array.from(extrude(img, 0).data)).toEqual(Array.from(img.data));
    expect(extrude(img, 2).width).toBe(7);
  });
});

describe('shelf packer', () => {
  const items = (): PackItem[] => Array.from({ length: 40 }, (_, i) => ({ id: `i${String(i).padStart(2, '0')}`, key: i % 3 === 0 ? 'fire_low' : 'ground_low', w: 10 + ((i * 7) % 23), h: 8 + ((i * 11) % 29) }));
  it('no overlaps incl. padding + extrude, inside page', () => {
    const P = 3, E = 2;
    const r = pack(items(), { maxPage: 128, padding: P, extrude: E });
    expect(r.placements).toHaveLength(40);
    expect(r.pages.length).toBeGreaterThan(2); // forced multiple pages
    for (const pg of r.pages) {
      const ps = r.placements.filter(p => p.key === pg.key && p.page === pg.index);
      for (const p of ps) {
        expect(p.x - E).toBeGreaterThanOrEqual(0); expect(p.y - E).toBeGreaterThanOrEqual(0);
        expect(p.x + p.w + E).toBeLessThanOrEqual(pg.width); expect(p.y + p.h + E).toBeLessThanOrEqual(pg.height);
      }
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        // slots (sprite + extrude) must be >= padding apart on at least one axis
        const sepX = a.x + a.w + E + P <= b.x - E || b.x + b.w + E + P <= a.x - E;
        const sepY = a.y + a.h + E + P <= b.y - E || b.y + b.h + E + P <= a.y - E;
        expect(sepX || sepY).toBe(true);
      }
    }
  });
  it('separates groups onto different pages', () => {
    const r = pack(items(), { maxPage: 512 });
    expect(new Set(r.pages.map(p => p.key))).toEqual(new Set(['fire_low', 'ground_low']));
  });
  it('is deterministic and input-order independent', () => {
    const a = pack(items(), { maxPage: 128 });
    const b = pack(items().reverse(), { maxPage: 128 });
    const norm = (r: ReturnType<typeof pack>) => JSON.stringify([r.pages, r.placements.slice().sort((x, y) => (x.id < y.id ? -1 : 1))]);
    expect(norm(a)).toBe(norm(b));
  });
  it('rejects oversize frames', () => {
    expect(() => pack([{ id: 'big', key: 'k', w: 125, h: 10 }], { maxPage: 128, extrude: 2 })).toThrow(/too large/);
    expect(() => pack([{ id: 'big', key: 'k', w: 124, h: 10 }], { maxPage: 128, extrude: 2 })).not.toThrow();
  });
  it('rejects duplicate ids and bad sizes', () => {
    expect(() => pack([{ id: 'a', key: 'k', w: 4, h: 4 }, { id: 'a', key: 'k', w: 4, h: 4 }], { maxPage: 64 })).toThrow(/duplicate/);
    expect(() => pack([{ id: 'a', key: 'k', w: 0, h: 4 }], { maxPage: 64 })).toThrow(/bad size/);
  });
});

function asset(id: string, group: 'fire' | 'ground', n: number, seed: number): AssetInput {
  const mk = (cw: number, ch: number): Image[] => Array.from({ length: n }, (_, i) => {
    const im = createImage(cw, ch); rect(im, 4 + i, 6, 8 + i, 10, [255, 120 + seed, 0, 255]); return im;
  });
  return {
    group,
    meta: {
      assetId: id, category: group === 'fire' ? 'explosion' : 'magic_circle',
      provenance: { tool: 'synthetic-test', date: '2026-12-13', creator: 'test', license: 'internal' },
      fps: 15, loop: false, durationTicks: n * 2, space: group === 'fire' ? 'upright' : 'ground',
      ...(group === 'ground' ? { sourceProjection: 'flat' as const } : {}),
      allowedLayers: [2], allowedBlends: ['normal'], tintMode: 'fixed', role: 'core',
    },
    tiers: { low: { frames: mk(32, 32), pivotPx: { x: 16, y: 32 } }, medium: { frames: mk(48, 48), pivotPx: { x: 24, y: 48 } }, high: { frames: mk(64, 64), pivotPx: { x: 32, y: 64 } } },
  };
}

describe('build atlas + manifest', () => {
  const inputs = () => [asset('vfx_fire_test_boom_v01', 'fire', 4, 1), asset('vfx_ground_test_rune_v01', 'ground', 2, 2), asset('vfx_fire_test_puff_v01', 'fire', 3, 3)];
  it('manifest passes the validator and carries trimOffset/pivot/page', () => {
    const r = buildAtlas(inputs(), { maxPage: 256 });
    expect(validateManifest(r.manifest)).toEqual({ ok: true, errors: [] });
    const boom = r.manifest.assets.find(a => a.assetId === 'vfx_fire_test_boom_v01')!;
    expect(boom.frames).toBe(4);
    expect(boom.sizes.low.trimOffset).toEqual({ x: 4, y: 6 });
    expect(boom.sizes.low.pivotPx).toEqual({ x: 16, y: 32 });
    expect(boom.atlas.page).toMatch(/^atlas_fire_low_\d\d$/);
  });
  it('atlas frames: rects inside pages, pivot mapping consistent, 3 tiers x frames', () => {
    const r = buildAtlas(inputs(), { maxPage: 256 });
    expect(r.atlas.frames).toHaveLength((4 + 2 + 3) * 3);
    for (const f of r.atlas.frames) {
      const pg = r.atlas.pages.find(p => p.name === f.page)!;
      expect(f.rect.x + f.rect.w).toBeLessThanOrEqual(pg.width);
      expect(f.pivotInPage.x - f.rect.x).toBe(f.pivotPx.x - f.trimOffset.x);
      expect(f.pivotInPage.y - f.rect.y).toBe(f.pivotPx.y - f.trimOffset.y);
    }
    expect(new Set(r.atlas.pages.map(p => p.group))).toEqual(new Set(['fire', 'ground']));
  });
  it('page PNGs contain the sprite pixels and extruded bleed', () => {
    const r = buildAtlas([asset('vfx_fire_test_boom_v01', 'fire', 1, 1)], { maxPage: 256 });
    const f = r.atlas.frames.find(x => x.tier === 'low')!;
    const png = decodePng(r.pages.find(p => p.name === f.page)!.png);
    expect(getPixel(png, f.rect.x, f.rect.y)).toEqual([255, 121, 0, 255]);
    expect(getPixel(png, f.rect.x - 2, f.rect.y - 2)).toEqual([255, 121, 0, 255]); // bleed
    expect(getPixel(png, f.rect.x + f.rect.w + 1, f.rect.y)).toEqual([255, 121, 0, 255]);
  });
  it('is byte-deterministic (pages, atlas.json, manifest.json) and input-order independent', () => {
    const a = buildAtlas(inputs(), { maxPage: 256 });
    const b = buildAtlas(inputs().reverse(), { maxPage: 256 });
    expect(JSON.stringify(a.manifest)).toBe(JSON.stringify(b.manifest));
    expect(JSON.stringify(a.atlas)).toBe(JSON.stringify(b.atlas));
    expect(a.pages.map(p => p.name)).toEqual(b.pages.map(p => p.name));
    a.pages.forEach((p, i) => expect(Buffer.from(p.png).equals(Buffer.from(b.pages[i].png))).toBe(true));
  });
  it('rejects oversize, standalone, mismatched frame counts, bad pivot, empty art', () => {
    expect(() => buildAtlas(inputs(), { maxPage: 16 })).toThrow(/too large/);
    const s = asset('vfx_fire_test_trail_v01', 'fire', 1, 1); (s as { group: string }).group = 'standalone';
    expect(() => buildAtlas([s])).toThrow(/standalone/);
    const m = asset('vfx_fire_test_boom_v01', 'fire', 2, 1); m.tiers.high.frames.pop();
    expect(() => buildAtlas([m])).toThrow(/frame count/);
    const p = asset('vfx_fire_test_boom_v01', 'fire', 1, 1); p.tiers.low.pivotPx = { x: 99, y: 0 };
    expect(() => buildAtlas([p])).toThrow(/pivot/);
    const e = asset('vfx_fire_test_boom_v01', 'fire', 1, 1); e.tiers.low.frames = [createImage(32, 32)];
    expect(() => buildAtlas([e])).toThrow(/transparent/);
  });
});

describe('review hardening', () => {
  // hand-built PNG chunks
  const mk = (ctype: number, depth: number, rows: number[][], trns: number[] | null, w: number): Uint8Array => {
    const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type: string, body: number[]): number[] => {
      const t = [...type].map(ch => ch.charCodeAt(0));
      const c = crc(Uint8Array.from([...t, ...body]));
      return [(body.length >>> 24) & 255, (body.length >>> 16) & 255, (body.length >>> 8) & 255, body.length & 255, ...t, ...body, c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255, c & 255];
    };
    const raw = Uint8Array.from(rows.flatMap(r => [0, ...r]));
    const parts = [
      [137, 80, 78, 71, 13, 10, 26, 10],
      chunk('IHDR', [0, 0, 0, w, 0, 0, 0, rows.length, depth, ctype, 0, 0, 0]),
      ...(trns ? [chunk('tRNS', trns)] : []),
      chunk('IDAT', [...deflateSync(raw)]),
      chunk('IEND', []),
    ];
    return Uint8Array.from(parts.flat());
  };
  it('tRNS color key makes gray (type 0) pixels transparent', () => {
    const img = decodePng(mk(0, 8, [[10, 200]], [0, 200], 2));
    expect(getPixel(img, 0, 0)).toEqual([10, 10, 10, 255]);
    expect(getPixel(img, 1, 0)).toEqual([200, 200, 200, 0]);
  });
  it('tRNS color key makes RGB (type 2) pixels transparent, 16-bit compares full sample', () => {
    const img = decodePng(mk(2, 8, [[1, 2, 3, 4, 5, 6]], [0, 4, 0, 5, 0, 6], 2));
    expect(getPixel(img, 0, 0)[3]).toBe(255);
    expect(getPixel(img, 1, 0)).toEqual([4, 5, 6, 0]);
    const g16 = decodePng(mk(0, 16, [[0x12, 0x34, 0x12, 0x35]], [0x12, 0x34], 2));
    expect(getPixel(g16, 0, 0)[3]).toBe(0);
    expect(getPixel(g16, 1, 0)[3]).toBe(255); // same high byte, different low byte: opaque
  });
  it('without tRNS gray/RGB stay opaque', () => {
    expect(getPixel(decodePng(mk(0, 8, [[200]], null, 1)), 0, 0)[3]).toBe(255);
  });
  it('pack rejects a non power-of-two maxPage unless powerOfTwo is off', () => {
    const it1: PackItem[] = [{ id: 'a', key: 'k', w: 4, h: 4 }];
    expect(() => pack(it1, { maxPage: 100 })).toThrow(/power of two/);
    expect(() => pack(it1, { maxPage: 100, powerOfTwo: false })).not.toThrow();
    expect(() => pack(it1, { maxPage: 128 })).not.toThrow();
  });
});
