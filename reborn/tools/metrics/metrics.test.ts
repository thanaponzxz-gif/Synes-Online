import { describe, expect, it } from 'vitest';
import { analyzeFrames, fromFrameTimes, percentile, splitWindows, type Sample } from './windows.ts';
import { analyzeCoverage, clipToViewport, polygonArea, quadPoints } from './coverage.ts';
import { analyzeLedger, trendOf } from './ledger.ts';
import { analyze, summaryThai, parseNumArg, CliArgError } from './cli.ts';

const seq = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1); // 1..n

describe('percentile (nearest-rank)', () => {
  it('matches the definition on 1..100', () => {
    const v = seq(100);
    expect(percentile(v, 50)).toBe(50);
    expect(percentile(v, 95)).toBe(95);
    expect(percentile(v, 99)).toBe(99);
    expect(percentile(v, 100)).toBe(100);
    expect(percentile(v, 0)).toBe(1);
  });
  it('is order independent and returns an existing value', () => {
    expect(percentile([5, 1, 4, 2, 3], 50)).toBe(3);
    expect(percentile([10, 20, 30, 40], 50)).toBe(20); // rank ceil(2)=2
    expect(percentile([10, 20, 30, 40], 51)).toBe(30); // rank ceil(2.04)=3
  });
  it('empty and single', () => {
    expect(percentile([], 95)).toBe(0);
    expect(percentile([7], 99)).toBe(7);
  });
});

describe('windows', () => {
  it('empty log gives no windows and zero stats', () => {
    const r = analyzeFrames([]);
    expect(r.windows).toEqual([]);
    expect(r.overall.frames).toBe(0);
    expect(r.overall.meanFps).toBe(0);
    expect(r.overall.p95).toBe(0);
    expect(r.seconds).toBe(0);
  });

  it('single sample', () => {
    const r = analyzeFrames(fromFrameTimes([20]));
    expect(r.windows).toHaveLength(1);
    expect(r.windows[0].complete).toBe(false);
    expect(r.overall).toMatchObject({ frames: 1, p50: 20, p95: 20, p99: 20, meanFps: 50, fpsP95: 50 });
  });

  it('exact percentiles and long-frame counts on 1..100 ms (one complete window)', () => {
    const r = analyzeFrames(fromFrameTimes(seq(100)), { windowMs: 5050 }); // sum(1..100) = 5050
    expect(r.windows).toHaveLength(1);
    const w = r.windows[0];
    expect(w.complete).toBe(true);
    expect(w).toMatchObject({ frames: 100, p50: 50, p95: 95, p99: 99, max: 100, over50: 50, over100: 0 });
    expect(w.fpsP50).toBeCloseTo(20, 10);
    expect(w.fpsP95).toBeCloseTo(1000 / 95, 10);
    expect(w.meanFps).toBeCloseTo(100000 / 5050, 10);
  });

  it('>100 ms is counted strictly (100 itself is not)', () => {
    const r = analyzeFrames(fromFrameTimes([50, 50.5, 100, 100.5, 120]));
    expect(r.overall.over50).toBe(4);
    expect(r.overall.over100).toBe(2);
  });

  it('window boundary: the frame reaching the window length closes it', () => {
    const exact = splitWindows(fromFrameTimes(new Array(60).fill(1000)));
    expect(exact.windows).toHaveLength(1);
    expect(exact.windows[0].complete).toBe(true);
    const plusOne = splitWindows(fromFrameTimes(new Array(61).fill(1000)));
    expect(plusOne.windows.map((w) => [w.samples.length, w.complete])).toEqual([[60, true], [1, false]]);
    const justShort = splitWindows(fromFrameTimes([...new Array(59).fill(1000), 999]));
    expect(justShort.windows).toHaveLength(1);
    expect(justShort.windows[0].complete).toBe(false);
  });

  it('a crossing frame stays in the window it closes', () => {
    const { windows } = splitWindows(fromFrameTimes([40, 40, 40, 40]), { windowMs: 100 });
    expect(windows.map((w) => w.samples.length)).toEqual([3, 1]);
    expect(windows[0].durationMs).toBe(120);
  });

  it('excludes paused, screen-off and invalid samples; a screen-on stall is kept and reported', () => {
    const s: Sample[] = [
      { ms: 10 }, { ms: 5000, paused: true }, { ms: 16, screenOff: true }, { ms: 2500 }, // stall > 1000, screen on
      { ms: 0 }, { ms: NaN }, { ms: -3 }, { ms: 20 },
    ];
    const r = analyzeFrames(s);
    expect(r.excluded).toEqual({ paused: 1, screenOff: 1, invalid: 3 });
    expect(r.stalls).toEqual({ count: 1, totalMs: 2500, maxMs: 2500 });
    expect(r.overall.frames).toBe(3);
    expect(r.seconds).toBeCloseTo(2.53, 10);
    expect(r.overall.max).toBe(2500);
    expect(r.overall.over100).toBe(1);
    expect(r.overall.p99).toBe(2500);
  });

  it('paused time does not advance the window clock', () => {
    const s: Sample[] = [{ ms: 40 }, { ms: 40, paused: true }, { ms: 40, screenOff: true }, { ms: 40 }, { ms: 40 }];
    const { windows } = splitWindows(s, { windowMs: 100 });
    expect(windows.map((w) => w.samples.length)).toEqual([3]); // 120 ms from 3 usable frames
    expect(windows[0].complete).toBe(true);
  });

  it('gapMs is configurable; a frame equal to it is not a stall', () => {
    expect(analyzeFrames(fromFrameTimes([100, 200]), { gapMs: 100 }).stalls.count).toBe(1);
    expect(analyzeFrames(fromFrameTimes([100]), { gapMs: 100 }).overall.frames).toBe(1);
  });

  it('30 minutes at a steady 16 ms gives windows of known shape', () => {
    // 1000 ms / 8 ms = 125 frames per second exactly; 1800 s -> 30 complete windows.
    const frames = new Array(225_000).fill(8);
    const r = analyzeFrames(fromFrameTimes(frames));
    expect(r.windows).toHaveLength(30);
    expect(r.windows.every((w) => w.complete && w.frames === 7500 && w.p99 === 8)).toBe(true);
    expect(r.seconds).toBe(1800);
  });
});

describe('coverage', () => {
  const vp = { width: 200, height: 100 };

  it('empty items and a degenerate viewport', () => {
    const r = analyzeCoverage([], vp);
    expect(r).toMatchObject({ coverage: 0, unionCoverage: 0, maxOverlap: 0, maxCumulativeAlpha: 0 });
    expect(r.overlapHistogram).toEqual([1]);
    expect(analyzeCoverage([{ x: 0, y: 0, w: 10, h: 10 }], { width: 0, height: 10 }).coverage).toBe(0);
  });

  it('one rect: exact area fraction, union matches', () => {
    const r = analyzeCoverage([{ x: 0, y: 0, w: 100, h: 100 }], vp, { cell: 1 });
    expect(r.coverage).toBeCloseTo(0.5, 12);
    expect(r.unionCoverage).toBeCloseTo(0.5, 12);
    expect(r.maxOverlap).toBe(1);
  });

  it('clips to the viewport and reports the unclipped figure separately', () => {
    const r = analyzeCoverage([{ x: 150, y: 0, w: 100, h: 100 }], vp, { cell: 1 }); // half outside
    expect(r.coverage).toBeCloseTo(0.25, 12);
    expect(r.unclippedCoverage).toBeCloseTo(0.5, 12);
    expect(r.unionCoverage).toBeCloseTo(0.25, 12);
  });

  it('fully off-screen item adds nothing', () => {
    const r = analyzeCoverage([{ x: -500, y: -500, w: 10, h: 10 }], vp);
    expect(r.coverage).toBe(0);
    expect(r.maxOverlap).toBe(0);
  });

  it('rotated quad: area preserved when inside, quarter left when centred on a corner', () => {
    const sq = { x: 150 - 50, y: 50 - 50, w: 100, h: 100, rotation: Math.PI / 4 };
    expect(polygonArea(quadPoints(sq))).toBeCloseTo(10000, 6);
    const inside = analyzeCoverage([{ ...sq, x: 100, y: 100, w: 60, h: 60, rotation: Math.PI / 6 }], { width: 400, height: 400 });
    expect(inside.coverage).toBeCloseTo(3600 / 160000, 10);
    // diamond centred on the viewport corner (0,0): exactly a quarter is visible
    const corner = analyzeCoverage([{ x: -50, y: -50, w: 100, h: 100, rotation: Math.PI / 4 }], { width: 400, height: 400 }, { cell: 1 });
    expect(corner.coverage).toBeCloseTo(2500 / 160000, 10);
    expect(corner.unclippedCoverage).toBeCloseTo(10000 / 160000, 10);
  });

  it('free quad (points) and clipToViewport', () => {
    const tri = clipToViewport([{ x: -10, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: -10, y: 10 }], { width: 100, height: 100 });
    expect(polygonArea(tri)).toBeCloseTo(100, 10);
    const r = analyzeCoverage([{ points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }] }], vp);
    expect(r.coverage).toBeCloseTo(0.25, 12);
  });

  it('overlap: 5 stacked quads exceed the cap of 4 over exactly their area', () => {
    const items = Array.from({ length: 5 }, () => ({ x: 0, y: 0, w: 100, h: 50 }));
    const r = analyzeCoverage(items, vp, { cell: 1 });
    expect(r.maxOverlap).toBe(5);
    expect(r.coverage).toBeCloseTo(5 * 5000 / 20000, 12); // sum counts every layer
    expect(r.unionCoverage).toBeCloseTo(0.25, 12);
    expect(r.overCapFraction).toBeCloseTo(0.25, 12);
    expect(r.overlapHistogram[5]).toBeCloseTo(0.25, 12);
    expect(r.overlapHistogram[0]).toBeCloseTo(0.75, 12);
    expect(analyzeCoverage(items.slice(0, 4), vp, { cell: 1 }).overCapFraction).toBe(0);
  });

  it('partial overlap histogram', () => {
    const r = analyzeCoverage([{ x: 0, y: 0, w: 100, h: 100 }, { x: 50, y: 0, w: 100, h: 100 }], vp, { cell: 1 });
    expect(r.overlapHistogram[1]).toBeCloseTo(0.5, 12); // 0..50 and 100..150 columns
    expect(r.overlapHistogram[2]).toBeCloseTo(0.25, 12);
    expect(r.unionCoverage).toBeCloseTo(0.75, 12);
  });

  it('cumulative alpha is 1 - prod(1 - a); transparency never reduces coverage', () => {
    const r = analyzeCoverage([
      { x: 0, y: 0, w: 10, h: 10, alpha: 0.5 }, { x: 0, y: 0, w: 10, h: 10, alpha: 0.5 }, { x: 0, y: 0, w: 10, h: 10, alpha: 0.2 },
    ], vp, { cell: 1 });
    expect(r.maxCumulativeAlpha).toBeCloseTo(1 - 0.5 * 0.5 * 0.8, 12);
    expect(r.coverage).toBeCloseTo(300 / 20000, 12);
    const faint = analyzeCoverage([{ x: 0, y: 0, w: 10, h: 10, alpha: 0.01 }], vp);
    expect(faint.coverage).toBeCloseTo(100 / 20000, 12);
  });

  it('additive coverage counts only additive items', () => {
    const r = analyzeCoverage([{ x: 0, y: 0, w: 100, h: 100, additive: true }, { x: 100, y: 0, w: 100, h: 100 }], vp);
    expect(r.additiveCoverage).toBeCloseTo(0.5, 12);
    expect(r.coverage).toBeCloseTo(1, 12);
  });
});

describe('ledger', () => {
  const frame = (over: Partial<Sample> = {}): Sample => ({ ms: 1000, ...over });

  it('empty and unmeasured fields are null, not zero', () => {
    const e = analyzeLedger([]);
    expect(e.windows).toEqual([]);
    expect(e.totals).toEqual({ allocBytes: null, allocCount: null, gcEvents: null, gcMs: null });
    expect(e.allocTrend.label).toBe('insufficient');
    const u = analyzeLedger(new Array(60).fill(0).map(() => frame()));
    expect(u.windows[0].allocBytes).toBeNull();
    expect(u.windows[0].allocFrames).toBeNull();
  });

  it('per-window totals, GC and max per frame', () => {
    const s: Sample[] = [];
    for (let i = 0; i < 120; i++) s.push(frame({ allocBytes: i < 60 ? 10 : 30, allocCount: 1, gcEvents: i === 5 || i === 70 || i === 71 ? 1 : 0, gcMs: i === 5 ? 4 : i === 70 ? 6 : 0 }));
    s[100] = frame({ allocBytes: 500, allocCount: 2 });
    const r = analyzeLedger(s);
    expect(r.windows).toHaveLength(2);
    expect(r.windows[0]).toMatchObject({ frames: 60, allocBytes: 600, allocCount: 60, allocFrames: 60, gcEvents: 1, gcMs: 4, maxAllocBytesPerFrame: 10, allocBytesPerSec: 10 });
    expect(r.windows[1]).toMatchObject({ allocBytes: 59 * 30 + 500, gcEvents: 2, gcMs: 6, maxAllocBytesPerFrame: 500 });
    expect(r.totals).toMatchObject({ allocBytes: 600 + 59 * 30 + 500, allocCount: 121, gcEvents: 3, gcMs: 10 });
  });

  it('paused and screen-off frames are left out of the ledger too', () => {
    const s: Sample[] = [frame({ allocBytes: 5 }), frame({ allocBytes: 999, paused: true }), frame({ allocBytes: 999, screenOff: true })];
    expect(analyzeLedger(s, { windowMs: 1000 }).totals.allocBytes).toBe(5);
  });

  it('trendOf: exact slope on a straight line, flat, falling, too few windows', () => {
    const rise = trendOf([100, 200, 300, 400]);
    expect(rise.slopePerWindow).toBeCloseTo(100, 10);
    expect(rise.fittedChange).toBeCloseTo(300, 10);
    expect(rise.label).toBe('rising');
    expect(trendOf([100, 101, 100, 99, 100]).label).toBe('flat');
    expect(trendOf([400, 300, 200]).label).toBe('falling');
    expect(trendOf([1, 2]).label).toBe('insufficient');
    expect(trendOf([5, null, 7, 9]).windowsUsed).toBe(3);
    expect(trendOf([0, 0, 0]).label).toBe('flat');
  });

  it('a leak shows as a rising heap trend, a pooled run as flat', () => {
    const run = (heapAt: (w: number) => number): Sample[] =>
      Array.from({ length: 300 }, (_, i) => frame({ allocBytes: 1, heapBytes: heapAt(Math.floor(i / 60)) }));
    expect(analyzeLedger(run((w) => 50e6 + w * 5e6)).heapTrend.label).toBe('rising');
    expect(analyzeLedger(run(() => 50e6)).heapTrend.label).toBe('flat');
  });

  it('partial last window uses a per-second rate', () => {
    const s = [...Array.from({ length: 60 }, () => frame({ allocBytes: 100 })), ...Array.from({ length: 30 }, () => frame({ allocBytes: 100 }))];
    const r = analyzeLedger(s);
    expect(r.windows[1].complete).toBe(false);
    expect(r.windows[0].allocBytesPerSec).toBe(100);
    expect(r.windows[1].allocBytesPerSec).toBe(100);
  });
});

describe('cli analyze', () => {
  it('runs all three analyses and produces a Thai summary', () => {
    const a = analyze({
      frames: seq(100), viewport: { width: 200, height: 100 }, items: [{ x: 0, y: 0, w: 100, h: 100 }],
    }, { windowMs: 5050, cell: 1 });
    expect(a.frames?.windows).toHaveLength(1);
    expect(a.coverage?.coverage).toBeCloseTo(0.5, 12);
    expect(a.ledger?.totals.allocBytes).toBeNull();
    const lines = summaryThai(a);
    expect(lines.every((l) => l.startsWith('สรุป'))).toBe(true);
    expect(lines.join('\n')).toContain('50.0/95.0/99.0');
    expect(lines.join('\n')).toContain('ไม่ได้วัด');
  });
  it('empty log is reported, not crashed', () => {
    expect(summaryThai(analyze({}))).toEqual(['สรุป ไม่พบข้อมูล (ต้องมี frames/samples หรือ viewport+items)']);
  });
});

describe('cli numeric flags', () => {
  it('accepts a positive number and absent flags', () => {
    expect(parseNumArg(['f.json', '--window-ms', '30000'], '--window-ms')).toBe(30000);
    expect(parseNumArg(['f.json'], '--window-ms')).toBeUndefined();
  });
  it.each([['abc'], [''], ['0'], ['-5'], ['NaN']])('rejects %j with a Thai message', (v) => {
    expect(() => parseNumArg(['--window-ms', v], '--window-ms')).toThrow(CliArgError);
    expect(() => parseNumArg(['--window-ms', v], '--window-ms')).toThrow(/ต้องเป็นตัวเลข/);
  });
  it('rejects a missing value', () => { expect(() => parseNumArg(['--gap-ms'], '--gap-ms')).toThrow(CliArgError); });
});
