// Engine-neutral frame statistics for the REBORN device tests (R3-S01, Performance Gate).
// Pure functions only: no DOM, no clock. The browser probe feeds frame times in milliseconds.

export interface WindowStats {
  frames: number;
  meanFps: number;
  p50: number; p95: number; p99: number; // frame time, ms
  over50: number; over100: number;       // long frames
}

/** Nearest-rank percentile of an unsorted list (p in 0..100). Empty list -> 0. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * s.length);
  return s[Math.min(s.length, Math.max(1, rank)) - 1];
}

export function windowStats(frameMs: readonly number[]): WindowStats {
  const total = frameMs.reduce((a, b) => a + b, 0);
  return {
    frames: frameMs.length,
    meanFps: total > 0 ? (frameMs.length * 1000) / total : 0,
    p50: percentile(frameMs, 50), p95: percentile(frameMs, 95), p99: percentile(frameMs, 99),
    over50: frameMs.filter((t) => t > 50).length,
    over100: frameMs.filter((t) => t > 100).length,
  };
}

/** Gate check from REBORN report §10 (proposed thresholds; PASS only for real-device runs). */
export function meetsGate(w: WindowStats, target: 'pc' | 'mobile'): boolean {
  return target === 'pc'
    ? w.meanFps >= 59 && w.p95 <= 17 && w.p99 <= 33.4
    : w.meanFps >= 29.5 && w.p95 <= 34 && w.p99 <= 66.7;
}

/** Split a run into consecutive windows of `windowMs` of frame time (e.g. 60 s). */
export function splitWindows(frameMs: readonly number[], windowMs: number): number[][] {
  const out: number[][] = []; let cur: number[] = []; let acc = 0;
  for (const t of frameMs) {
    cur.push(t); acc += t;
    if (acc >= windowMs) { out.push(cur); cur = []; acc = 0; }
  }
  if (cur.length) out.push(cur);
  return out;
}
