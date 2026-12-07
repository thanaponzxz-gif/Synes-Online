/** Debug-only collector. Bounded rolling frame window; draw counters cover the entire session. */
export function percentile(values: readonly number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1))];
}

export class PerfSession {
  private frames: number[] = [];
  private cursor = 0;
  private count = 0;
  private calls = 0; private tris = 0;
  private maxCalls = 0; private maxTris = 0;
  private first: number | null = null;
  private last: number | null = null;
  private heapStart: number | null = null;
  private heapNow: number | null = null;
  private activeMs = 0;
  private capacity: number;
  constructor(capacity = 32768) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new Error('Invalid sample capacity');
    this.capacity = capacity;
  }
  idle() { this.last = null; }
  sample(now: number, calls: number, tris: number, heap: number | null) {
    this.first ??= now;
    if (this.last !== null) {
      const ms = now - this.last;
      if (ms > 0) {
        this.frames[this.cursor] = ms; this.cursor = (this.cursor + 1) % this.capacity;
        this.activeMs += ms;
      }
    }
    this.last = now;
    this.heapStart ??= heap; this.heapNow = heap;
    this.count++; this.calls += calls; this.tris += tris;
    this.maxCalls = Math.max(this.maxCalls, calls); this.maxTris = Math.max(this.maxTris, tris);
  }
  summary(now: number, tier: string, cap: number) {
    const fps = this.frames.map(ms => 1000 / ms), p95 = percentile(this.frames, .95);
    return {
      minutes: this.first === null ? 0 : (now - this.first) / 60000,
      activeMinutes: this.activeMs / 60000,
      frames: this.count, windowFrames: this.frames.length, windowCapacity: this.capacity,
      fpsP50: percentile(fps, .5),
      fpsP5: percentile(fps, .05), frameMsP95: p95,
      calls: { average: this.count ? this.calls / this.count : 0, max: this.maxCalls },
      triangles: { average: this.count ? this.tris / this.count : 0, max: this.maxTris },
      heap: { start: this.heapStart, now: this.heapNow, growth: this.heapStart === null || this.heapNow === null ? null : this.heapNow - this.heapStart },
      tier, cap30: cap === 30, capFps: cap,
    };
  }
}

export function formatPerf(s: ReturnType<PerfSession['summary']>): string {
  const n = (v: number | null, d = 1) => v === null ? 'n/a' : v.toFixed(d);
  const mb = (v: number | null) => v === null ? 'n/a' : `${(v / 1048576).toFixed(1)} MB`;
  return `สรุป / Perf ${s.minutes.toFixed(1)} min (active ${s.activeMinutes.toFixed(1)})\n`
    + `FPS p50/p5 ${n(s.fpsP50)} / ${n(s.fpsP5)} · frame p95 ${n(s.frameMsP95)} ms\n`
    + `Calls avg/max ${n(s.calls.average)} / ${s.calls.max} · tris ${n(s.triangles.average, 0)} / ${s.triangles.max}\n`
    + `Heap ${mb(s.heap.start)} → ${mb(s.heap.now)}\nTier ${s.tier} · cap30 ${s.cap30 ? 'ON' : 'OFF'} · window ${s.windowFrames} frames`;
}
