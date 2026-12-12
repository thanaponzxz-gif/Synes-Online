import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { analyzeEdges, analyzeSet, measureHead, type RGBAImage, type Warning } from './analysis.ts';
import {
  createStore, ensureItems, exportJSON, fileKey, filterItems, parseImport, localDayStamp, progress, setDecision, setNote, setWarnings,
} from './review.ts';
import { buildHtml, generate, lf } from './build.mjs';

const dir = dirname(fileURLToPath(import.meta.url));

// ---------- synthetic image helpers (all in memory) ----------
function blank(w: number, h: number): RGBAImage {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
}
function px(img: RGBAImage, x: number, y: number, r: number, g: number, b: number, a: number): void {
  const i = (y * img.width + x) * 4;
  img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
}
function rect(img: RGBAImage, x0: number, y0: number, w: number, h: number, v = 110): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(img, x, y, v, v, v, 255);
}
/** Stick figure: head (20 wide), neck (8 wide x4), body (30 wide x50). Margins keep it off the border. */
function figure(headH = 20, bodyH = 50, canvasH = 120): RGBAImage {
  const img = blank(64, canvasH);
  const top = 10;
  rect(img, 22, top, 20, headH);
  rect(img, 28, top + headH, 8, 4);
  rect(img, 17, top + headH + 4, 30, bodyH);
  return img;
}
const codes = (w: Warning[]) => w.map((x) => x.code);

describe('edge warnings', () => {
  it('clean image: no warnings', () => {
    expect(analyzeEdges(figure())).toEqual([]);
  });
  it('clean antialiased edge (same colour, partial alpha) is not a halo', () => {
    const img = figure();
    // 1px antialiased ring of the same colour around the body
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        if (img.data[(y * img.width + x) * 4 + 3] !== 0) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < img.width && ny < img.height && img.data[(ny * img.width + nx) * 4 + 3] === 255;
        });
        if (near) px(img, x, y, 110, 110, 110, 120);
      }
    }
    expect(analyzeEdges(img)).toEqual([]);
  });
  it('clipped: opaque pixels on the canvas border', () => {
    const img = blank(64, 80);
    rect(img, 17, 10, 30, 70); // runs to the bottom row
    const w = analyzeEdges(img);
    expect(codes(w)).toContain('clipped');
    const c = w.find((x) => x.code === 'clipped')!;
    expect(c.explain).toContain('ด้านล่าง');
    expect(c.count).toBe(30);
  });
  it('halo: white fringe around a mid-grey figure', () => {
    const img = figure();
    const add: Array<[number, number]> = [];
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        if (img.data[(y * img.width + x) * 4 + 3] !== 0) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < img.width && ny < img.height && img.data[(ny * img.width + nx) * 4 + 3] === 255;
        });
        if (near) add.push([x, y]);
      }
    }
    for (const [x, y] of add) px(img, x, y, 255, 255, 255, 128);
    expect(codes(analyzeEdges(img))).toContain('halo');
  });
  it('speck: isolated opaque pixel', () => {
    const img = figure();
    px(img, 3, 60, 200, 0, 0, 255);
    const w = analyzeEdges(img);
    expect(codes(w)).toContain('speck');
    expect(w.find((x) => x.code === 'speck')!.count).toBe(1);
  });
  it('fringe: faint stray semi-transparent pixels away from the figure', () => {
    const img = figure();
    for (let i = 0; i < 20; i++) px(img, 1 + (i % 4) * 2, 100 + Math.floor(i / 4) * 3, 120, 120, 120, 30);
    expect(codes(analyzeEdges(img))).toContain('fringe');
  });
  it('fringe: soft anti-aliasing close to the art is not haze', () => {
    const img = blank(60, 60);
    rect(img, 10, 10, 30, 30);
    for (let i = 0; i < 30; i++) {
      px(img, 40, 10 + i, 120, 120, 120, 120);
      px(img, 41, 10 + i, 120, 120, 120, 60);
      px(img, 42, 10 + i, 120, 120, 120, 20);
    }
    expect(codes(analyzeEdges(img))).not.toContain('fringe');
    expect(codes(analyzeEdges(img, { fringeRadius: 1 }))).toContain('fringe');
  });
  it('a larger legitimate detached part is not a speck', () => {
    const img = figure();
    rect(img, 2, 60, 5, 5); // 25 px
    expect(codes(analyzeEdges(img))).not.toContain('speck');
  });
});

describe('head/body size drift', () => {
  it('measures head ratio of the stick figure', () => {
    const m = measureHead(figure());
    expect(m.ratio).not.toBeNull();
    expect(m.bodyHeight).toBe(74);
    expect(m.ratio!).toBeGreaterThan(0.25);
    expect(m.ratio!).toBeLessThan(0.32);
  });
  it('no neck (plain rectangle): not measurable, never flagged', () => {
    const img = blank(40, 80);
    rect(img, 5, 5, 30, 70);
    expect(measureHead(img).ratio).toBeNull();
  });
  it('flags the picture with an oversized head, only that one', () => {
    const set = [figure(), figure(), figure(), figure(32), figure()];
    const r = analyzeSet(set);
    expect(r.warnings.map((w) => codes(w).includes('head_drift'))).toEqual([false, false, false, true, false]);
    expect(r.warnings[3].find((w) => w.code === 'head_drift')!.title).toContain('ใหญ่');
    expect(r.medianRatio).not.toBeNull();
  });
  it('flags an undersized head with the matching Thai title', () => {
    const set = [figure(), figure(), figure(), figure(10), figure()];
    const w = analyzeSet(set).warnings[3].find((x) => x.code === 'head_drift')!;
    expect(w.title).toContain('เล็ก');
  });
  it('tolerance is configurable', () => {
    const set = [figure(), figure(), figure(), figure(23), figure()]; // small difference
    expect(analyzeSet(set, { headTolerance: 0.12 }).warnings[3].some((w) => w.code === 'head_drift')).toBe(false);
    expect(analyzeSet(set).warnings[3].some((w) => w.code === 'head_drift')).toBe(true);
  });
  it('too few measurable pictures: no judgement', () => {
    const r = analyzeSet([figure(), figure(32)]);
    expect(r.medianRatio).toBeNull();
    expect(r.warnings.every((w) => w.length === 0)).toBe(true);
  });
});

describe('decision store + JSON', () => {
  const files = [{ name: 'a.png', size: 10 }, { name: 'b.png', size: 20 }, { name: 'c.png', size: 30 }];
  it('records decisions, notes, progress and filters', () => {
    const s = createStore('ชุดทดสอบ', '2026-01-01T00:00:00.000Z');
    expect(ensureItems(s, files)).toBe(3);
    expect(ensureItems(s, files)).toBe(0);
    setDecision(s, fileKey('a.png', 10), 'keep');
    setDecision(s, fileKey('b.png', 20), 'fix');
    setNote(s, fileKey('b.png', 20), 'หัวเล็กไป');
    setWarnings(s, fileKey('c.png', 30), ['speck']);
    expect(setDecision(s, 'nope', 'keep')).toBe(false);
    expect(progress(s)).toEqual({ total: 3, decided: 2, keep: 1, reject: 0, fix: 1 });
    expect(filterItems(s, 'undecided').map((i) => i.name)).toEqual(['c.png']);
    expect(filterItems(s, 'fix').map((i) => i.name)).toEqual(['b.png']);
    expect(filterItems(s, 'warned').map((i) => i.name)).toEqual(['c.png']);
    expect(filterItems(s, 'all')).toHaveLength(3);
  });
  it('roundtrips through JSON', () => {
    const s = createStore('ชุด', '2026-01-01T00:00:00.000Z');
    ensureItems(s, files);
    setDecision(s, fileKey('a.png', 10), 'reject');
    setNote(s, fileKey('a.png', 10), 'ขอบมีเศษ "ซ้าย"\nบรรทัดสอง');
    const r = parseImport(exportJSON(s));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.store).toEqual(s);
  });
  it('rejects invalid imports with Thai messages', () => {
    const bad = [
      'not json {',
      '[]',
      '{"schema":"other","version":1,"items":[]}',
      '{"schema":"synes-reborn-review","version":99,"items":[]}',
      '{"schema":"synes-reborn-review","version":1}',
      '{"schema":"synes-reborn-review","version":1,"items":[{"key":"a|1","name":"a","decision":"maybe","note":""}]}',
      '{"schema":"synes-reborn-review","version":1,"items":[{"key":"a|1","name":"a","decision":null,"note":5}]}',
      '{"schema":"synes-reborn-review","version":1,"items":[{"name":"a","decision":null,"note":""}]}',
    ];
    for (const t of bad) {
      const r = parseImport(t);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/[ก-๙]/);
    }
  });
});

describe('browser copies match the TS source (single source of truth)', () => {
  it('analysis.js and review.js equal type-stripped analysis.ts / review.ts', () => {
    expect(lf(readFileSync(join(dir, 'analysis.js'), 'utf8'))).toBe(generate('analysis'));
    expect(lf(readFileSync(join(dir, 'review.js'), 'utf8'))).toBe(generate('review'));
  });
  it('index.html inlines the same code', () => {
    const html = lf(readFileSync(join(dir, 'index.html'), 'utf8'));
    expect(buildHtml(html)).toBe(html);
  });
  it('a CRLF checkout (core.autocrlf=true) still compares equal', () => {
    const html = lf(readFileSync(join(dir, 'index.html'), 'utf8'));
    expect(buildHtml(html.replace(/\n/g, '\r\n'))).toBe(html);
  });
  it('the page uses the local-day helper and warns in Thai when localStorage fails', () => {
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    expect(html).toContain('localDayStamp()');
    expect(html).not.toMatch(/toISOString\(\)\.slice\(0, 10\)/);
    expect(html).toMatch(/localStorage\.setItem[^\n]*catch \(e\) \{ msg\('บันทึกอัตโนมัติ/);
  });
  it('generated analysis.js behaves like the TS module', async () => {
    const js = await import(pathToFileURL(join(dir, 'analysis.js')).href);
    const set = [figure(), figure(), figure(), figure(32), figure()];
    expect(js.analyzeSet(set)).toEqual(analyzeSet(set));
    const clipped = blank(64, 80);
    rect(clipped, 17, 10, 30, 70);
    expect(js.analyzeEdges(clipped)).toEqual(analyzeEdges(clipped));
  });
});

describe('localDayStamp', () => {
  it('uses local calendar fields, zero padded', () => {
    expect(localDayStamp(new Date(2026, 0, 5, 23, 59))).toBe('20260105');
    expect(localDayStamp(new Date(2026, 11, 13, 0, 1))).toBe('20261213');
  });
});
