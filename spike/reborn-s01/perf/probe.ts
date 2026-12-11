// Browser frame probe: records every presented frame interval, then reports 60 s windows.
// Engine-neutral: call probe.frame(now) once per rAF from whatever renderer the spike uses.
import { splitWindows, windowStats, meetsGate, type WindowStats } from './stats';

export interface DeviceInfo {
  ua: string; dpr: number; viewport: string; cores: number | null; memGB: number | null;
}

export interface ProbeReport {
  label: string; startedAt: string; seconds: number; device: DeviceInfo;
  overall: WindowStats; windows: WindowStats[];
  heapMB: number | null; // Chromium only; Safari reports null (UNVERIFIED there)
  gate: { target: 'pc' | 'mobile'; pass: boolean; note: string };
}

export class FrameProbe {
  private last = 0;
  private readonly frames: number[] = [];
  private readonly started = new Date().toISOString();
  private readonly label: string;
  constructor(label: string) { this.label = label; }

  frame(now: number): void {
    if (this.last > 0) this.frames.push(now - this.last);
    this.last = now;
  }

  report(target: 'pc' | 'mobile'): ProbeReport {
    const windows = splitWindows(this.frames, 60_000).map(windowStats);
    const overall = windowStats(this.frames);
    const nav = navigator as Navigator & { deviceMemory?: number };
    const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const seconds = this.frames.reduce((a, b) => a + b, 0) / 1000;
    const full = windows.filter((w) => w.frames > 0);
    return {
      label: this.label, startedAt: this.started, seconds,
      device: { ua: navigator.userAgent, dpr: devicePixelRatio, viewport: `${innerWidth}x${innerHeight}`,
        cores: navigator.hardwareConcurrency ?? null, memGB: nav.deviceMemory ?? null },
      overall, windows, heapMB: mem ? mem.usedJSHeapSize / 1048576 : null,
      gate: {
        target,
        pass: seconds >= 1800 && full.length > 0 && full.every((w) => meetsGate(w, target)),
        note: 'PASS needs a 30-minute run on the real device; shorter runs are discovery only.',
      },
    };
  }
}
