import { describe, expect, it } from 'vitest';
import { percentile, windowStats, meetsGate, splitWindows } from '../spike/reborn-s01/perf/stats';

describe('REBORN S01 perf stats', () => {
  it('nearest-rank percentiles', () => {
    const v = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    expect(percentile(v, 50)).toBe(50);
    expect(percentile(v, 95)).toBe(100);
    expect(percentile([], 95)).toBe(0);
  });
  it('mean FPS and long frames', () => {
    const w = windowStats([16, 16, 16, 120, 60]);
    expect(w.frames).toBe(5);
    expect(w.meanFps).toBeCloseTo(5000 / 228, 5);
    expect(w.over50).toBe(2);
    expect(w.over100).toBe(1);
  });
  it('gate thresholds for pc and mobile', () => {
    const steady60 = windowStats(Array(3600).fill(16.6));
    const steady30 = windowStats(Array(1800).fill(33.3));
    expect(meetsGate(steady60, 'pc')).toBe(true);
    expect(meetsGate(steady30, 'pc')).toBe(false);
    expect(meetsGate(steady30, 'mobile')).toBe(true);
  });
  it('splits a run into 60 s windows of frame time', () => {
    const frames = Array(5400).fill(33.3); // ~180 s at 30 FPS
    const w = splitWindows(frames, 60_000);
    expect(w.length).toBe(3);
    expect(w.reduce((a, x) => a + x.length, 0)).toBe(5400);
  });
});
