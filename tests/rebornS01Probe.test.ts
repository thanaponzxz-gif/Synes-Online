import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FrameProbe } from '../spike/reborn-s01/perf/probe';

// Real-device runs: the phone may dim, lock or switch apps. Time while the page is hidden or paused
// must not count as frame time (it would fake the 30-minute total or show up as one huge frame).
describe('REBORN S01 FrameProbe gaps', () => {
  beforeEach(() => {
    vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('innerWidth', 844);
    vi.stubGlobal('innerHeight', 390);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('counts only presented frame intervals', () => {
    const p = new FrameProbe('t');
    for (const t of [1000, 1016, 1033, 1050]) p.frame(t);
    const r = p.report('mobile');
    expect(r.overall.frames).toBe(3);
    expect(r.seconds).toBeCloseTo(0.05, 6);
    expect(r.gaps).toBe(0);
  });

  it('excludes the time between a gap and the next frame', () => {
    const p = new FrameProbe('t');
    for (const t of [1000, 1016, 1033]) p.frame(t);
    p.gap();                       // page hidden / context lost
    for (const t of [600_000, 600_016]) p.frame(t);
    const r = p.report('mobile');
    expect(r.overall.frames).toBe(3);
    expect(r.seconds).toBeCloseTo(0.049, 6);
    expect(r.overall.over100).toBe(0);
    expect(r.gaps).toBe(1);
  });

  it('counts one gap per pause, however many paused frames call it', () => {
    const p = new FrameProbe('t');
    p.frame(1000); p.frame(1016);
    p.gap(); p.gap(); p.gap();
    p.frame(5000); p.frame(5016);
    p.gap();
    expect(p.report('pc').gaps).toBe(2);
  });

  it('a gap before the first frame is not a pause', () => {
    const p = new FrameProbe('t');
    p.gap();
    p.frame(1000); p.frame(1016);
    expect(p.report('pc').gaps).toBe(0);
  });
});
