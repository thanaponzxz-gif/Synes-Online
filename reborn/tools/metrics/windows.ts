// Frame-time windows for REBORN device runs (VFX_STANDARD §C FPS gate, QA_STANDARDS R16).
// Pure functions: no DOM, no clock. Same percentile and window rule as the S01 probe
// (spike/reborn-s01/perf/stats.ts on reborn/spike-s01) so the numbers are comparable.

/** One presented frame. `ms` is the frame interval; everything else is optional. */
export interface Sample {
  /** Timestamp in ms (informational; windows are cut by measured frame time, not by `t`). */
  t?: number;
  /** Frame time in ms (interval since previous presented frame). */
  ms: number;
  /** Page hidden / context lost / app paused: excluded. */
  paused?: boolean;
  /** Screen off or locked: excluded. */
  screenOff?: boolean;
  /** Allocations made during this frame (see ledger.ts). */
  allocBytes?: number;
  allocCount?: number;
  /** GC events observed during this frame and their total pause. */
  gcEvents?: number;
  gcMs?: number;
  /** Heap size at this frame, when the browser reports it (Chromium only). */
  heapBytes?: number;
}

export interface WindowOptions {
  /** Window length in ms of measured (non-excluded) frame time. Default 60000. */
  windowMs?: number;
  /** A frame interval above this while the screen is on is a STALL: it stays in frame time (p99, >100 ms) and is also reported separately. Pause/screen-off are the only exclusions. Default 1000. */
  gapMs?: number;
}

export interface Excluded { paused: number; screenOff: number; invalid: number }
/** Frames longer than gapMs with the screen on. Counted in the stats AND reported here. */
export interface Stalls { count: number; totalMs: number; maxMs: number }

export interface Window {
  index: number;
  /** True when the window reached `windowMs` of measured time; the last window is usually partial. */
  complete: boolean;
  durationMs: number;
  samples: Sample[];
}

export interface WindowStats {
  index: number;
  complete: boolean;
  frames: number;
  durationMs: number;
  meanFps: number;
  /** Frame time, ms (nearest-rank). */
  p50: number; p95: number; p99: number;
  /** FPS at that frame-time percentile: 1000 / p. So fpsP95 is the fps of the slow 5% boundary. */
  fpsP50: number; fpsP95: number; fpsP99: number;
  max: number;
  over50: number; over100: number;
}

/**
 * Nearest-rank percentile (p in 0..100) of an unsorted list: sort ascending, take the value at
 * rank ceil(p/100 * n), 1-based, clamped to [1, n]. Always returns a value that exists in the
 * list (no interpolation). Empty list -> 0.
 */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * s.length);
  return s[Math.min(s.length, Math.max(1, rank)) - 1];
}

/** Classify why a sample is excluded (stalls are NOT excluded, see isStall), or null when it counts as frame time. */
export function exclusion(s: Sample): keyof Excluded | null {
  if (s.paused) return 'paused';
  if (s.screenOff) return 'screenOff';
  if (!Number.isFinite(s.ms) || s.ms <= 0) return 'invalid';
  return null;
}

export const isStall = (s: Sample, gapMs: number): boolean => s.ms > gapMs;

/**
 * Cut a run into windows of `windowMs` of measured frame time. Excluded samples (paused,
 * screen off, invalid) add no time; stalls (> gapMs, screen on) DO count as frame time and are tallied in `stalls` and belong to no window. A window closes as soon as
 * its accumulated time reaches `windowMs`; the frame that crosses the boundary stays in the
 * window it closes (same rule as the S01 probe).
 */
export function splitWindows(samples: readonly Sample[], opts: WindowOptions = {}): { windows: Window[]; excluded: Excluded; stalls: Stalls } {
  const windowMs = opts.windowMs ?? 60_000;
  const gapMs = opts.gapMs ?? 1000;
  const excluded: Excluded = { paused: 0, screenOff: 0, invalid: 0 };
  const stalls: Stalls = { count: 0, totalMs: 0, maxMs: 0 };
  const windows: Window[] = [];
  let cur: Sample[] = [];
  let acc = 0;
  for (const s of samples) {
    const why = exclusion(s);
    if (why) { excluded[why]++; continue; }
    if (isStall(s, gapMs)) { stalls.count++; stalls.totalMs += s.ms; stalls.maxMs = Math.max(stalls.maxMs, s.ms); }
    cur.push(s); acc += s.ms;
    if (acc >= windowMs) {
      windows.push({ index: windows.length, complete: true, durationMs: acc, samples: cur });
      cur = []; acc = 0;
    }
  }
  if (cur.length) windows.push({ index: windows.length, complete: false, durationMs: acc, samples: cur });
  return { windows, excluded, stalls };
}

const fpsOf = (ms: number): number => (ms > 0 ? 1000 / ms : 0);

export function windowStats(w: Window): WindowStats {
  const ms = w.samples.map((s) => s.ms);
  const p50 = percentile(ms, 50), p95 = percentile(ms, 95), p99 = percentile(ms, 99);
  return {
    index: w.index, complete: w.complete, frames: ms.length, durationMs: w.durationMs,
    meanFps: w.durationMs > 0 ? (ms.length * 1000) / w.durationMs : 0,
    p50, p95, p99, fpsP50: fpsOf(p50), fpsP95: fpsOf(p95), fpsP99: fpsOf(p99),
    max: ms.reduce((a, b) => (b > a ? b : a), 0),
    over50: ms.filter((t) => t > 50).length,
    over100: ms.filter((t) => t > 100).length,
  };
}

export interface RunStats {
  windowMs: number;
  excluded: Excluded;
  /** Long frames with the screen on: included in every stat above, listed here so they are visible. */
  stalls: Stalls;
  /** Whole run (all usable frames in one pool). */
  overall: WindowStats;
  windows: WindowStats[];
  /** Measured seconds (excluded time not counted). */
  seconds: number;
}

export function analyzeFrames(samples: readonly Sample[], opts: WindowOptions = {}): RunStats {
  const { windows, excluded, stalls } = splitWindows(samples, opts);
  const all: Window = {
    index: 0, complete: false,
    durationMs: windows.reduce((a, w) => a + w.durationMs, 0),
    samples: windows.flatMap((w) => w.samples),
  };
  return {
    windowMs: opts.windowMs ?? 60_000, excluded, stalls,
    overall: windowStats(all), windows: windows.map(windowStats), seconds: all.durationMs / 1000,
  };
}

/** Frame-only convenience: a plain list of frame times in ms. */
export const fromFrameTimes = (frameMs: readonly number[]): Sample[] => frameMs.map((ms) => ({ ms }));
