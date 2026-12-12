// Allocation ledger: per-frame allocations and GC events summarised per 60 s window, with a
// growth trend (VFX_STANDARD §C "pool/lifecycle", "allocation ledger"). Works on the same
// windows as windows.ts. Fields a probe does not report are treated as "not measured"
// (null), never as zero.
import { splitWindows, type Sample, type Window, type WindowOptions } from './windows.ts';

export interface LedgerWindow {
  index: number;
  complete: boolean;
  frames: number;
  durationMs: number;
  /** null when no frame in the window reported the field. */
  allocBytes: number | null;
  allocCount: number | null;
  /** Frames that allocated anything (allocCount > 0 or allocBytes > 0). */
  allocFrames: number | null;
  maxAllocBytesPerFrame: number | null;
  gcEvents: number | null;
  gcMs: number | null;
  /** allocBytes per measured second, so partial windows compare fairly. */
  allocBytesPerSec: number | null;
  /** Last heap reading in the window. */
  heapBytes: number | null;
}

export type TrendLabel = 'rising' | 'flat' | 'falling' | 'insufficient';
export interface Trend {
  /** Needs >= 3 windows with data; otherwise 'insufficient' and slope is null. */
  label: TrendLabel;
  /** Least-squares slope per window index. */
  slopePerWindow: number | null;
  /** Fitted change from first to last window (slope * span). */
  fittedChange: number | null;
  windowsUsed: number;
}

export interface LedgerReport {
  windows: LedgerWindow[];
  totals: { allocBytes: number | null; allocCount: number | null; gcEvents: number | null; gcMs: number | null };
  /** Trend of allocBytesPerSec across windows. */
  allocTrend: Trend;
  /** Trend of the heap reading (bytes) across windows. */
  heapTrend: Trend;
  /** Relative fitted change (vs the mean) above which a trend is called rising/falling. */
  threshold: number;
}

const sumOf = (xs: ReadonlyArray<number | undefined | null>): number | null => {
  const v = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};

export function ledgerWindow(w: Window): LedgerWindow {
  const s = w.samples;
  const bytes = sumOf(s.map((x) => x.allocBytes));
  const count = sumOf(s.map((x) => x.allocCount));
  const measured = s.some((x) => x.allocBytes !== undefined || x.allocCount !== undefined);
  const heaps = s.map((x) => x.heapBytes).filter((x): x is number => typeof x === 'number');
  const perFrame = s.map((x) => x.allocBytes).filter((x): x is number => typeof x === 'number');
  return {
    index: w.index, complete: w.complete, frames: s.length, durationMs: w.durationMs,
    allocBytes: bytes, allocCount: count,
    allocFrames: measured ? s.filter((x) => (x.allocCount ?? 0) > 0 || (x.allocBytes ?? 0) > 0).length : null,
    maxAllocBytesPerFrame: perFrame.length ? perFrame.reduce((a, b) => (b > a ? b : a), -Infinity) : null,
    gcEvents: sumOf(s.map((x) => x.gcEvents)), gcMs: sumOf(s.map((x) => x.gcMs)),
    allocBytesPerSec: bytes !== null && w.durationMs > 0 ? (bytes * 1000) / w.durationMs : null,
    heapBytes: heaps.length ? heaps[heaps.length - 1] : null,
  };
}

/** Least-squares trend over the window index. Rising/falling when |fittedChange| > threshold * |mean|. */
export function trendOf(values: ReadonlyArray<number | null>, threshold = 0.1): Trend {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  const n = pts.length;
  if (n < 3) return { label: 'insufficient', slopePerWindow: null, fittedChange: null, windowsUsed: n };
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  let sxy = 0, sxx = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
  const slope = sxy / sxx;
  const change = slope * (pts[n - 1][0] - pts[0][0]);
  const ref = Math.abs(my);
  const label: TrendLabel = ref === 0 ? (change > 0 ? 'rising' : change < 0 ? 'falling' : 'flat')
    : change > threshold * ref ? 'rising' : change < -threshold * ref ? 'falling' : 'flat';
  return { label, slopePerWindow: slope, fittedChange: change, windowsUsed: n };
}

export function analyzeLedger(samples: readonly Sample[], opts: WindowOptions & { threshold?: number } = {}): LedgerReport {
  const threshold = opts.threshold ?? 0.1;
  const { windows } = splitWindows(samples, opts);
  const lw = windows.map(ledgerWindow);
  return {
    windows: lw,
    totals: {
      allocBytes: sumOf(lw.map((w) => w.allocBytes)),
      allocCount: sumOf(lw.map((w) => w.allocCount)),
      gcEvents: sumOf(lw.map((w) => w.gcEvents)),
      gcMs: sumOf(lw.map((w) => w.gcMs)),
    },
    allocTrend: trendOf(lw.map((w) => w.allocBytesPerSec), threshold),
    heapTrend: trendOf(lw.map((w) => w.heapBytes), threshold),
    threshold,
  };
}
