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
  gaps: number; // pauses (page hidden, GPU context lost) whose time is excluded from the run
  gate: { target: 'pc' | 'mobile'; pass: boolean; note: string };
}

export class FrameProbe {
  private last = 0;
  private gaps = 0;
  private totalMs = 0;
  private readonly frames: number[] = [];
  private readonly started = new Date().toISOString();
  private readonly label: string;
  constructor(label: string) { this.label = label; }

  /** Call once per presented frame with the rAF timestamp. */
  frame(now: number): void {
    if (this.last > 0) { this.frames.push(now - this.last); this.totalMs += now - this.last; }
    this.last = now;
  }

  /** Measured frame time so far (s) and pauses, for the on-screen counter. */
  progress(): { seconds: number; gaps: number } { return { seconds: this.totalMs / 1000, gaps: this.gaps }; }

  /** The page stopped presenting (hidden, context lost): the time until the next frame is not frame time. */
  gap(): void {
    if (this.last > 0) this.gaps++;
    this.last = 0;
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
      overall, windows, heapMB: mem ? mem.usedJSHeapSize / 1048576 : null, gaps: this.gaps,
      gate: {
        target,
        pass: seconds >= 1800 && full.length > 0 && full.every((w) => meetsGate(w, target)),
        note: 'PASS needs a 30-minute run on the real device; shorter runs are discovery only.',
      },
    };
  }
}
