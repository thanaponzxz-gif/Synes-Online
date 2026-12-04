// Owner 2026-12-04 "Low + 30fps on phones" (after "เล่นไปสักพัก มีกระตุก และเครื่องร้อน", docs/qa/perf-stage1/README.md รอบ 2):
// phones start at Low and draw at most 30 frames a second; both can be turned back in the pause menu.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { pickTier, AdaptiveResolution, TIERS } from '../src/render/quality.ts';
import { FrameCap, capOn, PHONE_FPS } from '../src/render/frameCap.ts';
import { LOOK_TIERS } from '../src/render/look.ts';

describe('phones start at Low', () => {
  it('every phone / tablet gets Low on "auto", whatever its cores', () => {
    for (const cores of [2, 4, 6, 8, 12]) expect(pickTier({ mobile: true, cores })).toBe('low');
  });
  it('Low on a phone has no sun shadows and no bloom / grade pass', () => {
    expect(LOOK_TIERS.low.shadows).toBe(false); expect(LOOK_TIERS.low.post).toBe(false); expect(TIERS.low.maxPixelRatio).toBe(1);
  });
  it('desktop keeps its old pick, and ?q= still wins everywhere', () => {
    expect(pickTier({ mobile: false, cores: 8 })).toBe('high'); expect(pickTier({ mobile: false, cores: 4 })).toBe('medium');
    expect(pickTier({ mobile: true, cores: 8, q: 'medium' })).toBe('medium'); expect(pickTier({ mobile: false, cores: 8, q: 'low' })).toBe('low');
  });
});

describe('30 fps cap', () => {
  const drawsPerSecond = (hz: number, cap: FrameCap, jitterMs = 0) => {
    let n = 0;
    for (let i = 0; i < hz * 10; i++) if (cap.allow(i * (1000 / hz) + (i % 2 ? jitterMs : -jitterMs))) n++;
    return n / 10;
  };
  it('on by default on phones only; the saved switch, then ?fps=, win', () => {
    expect(capOn({ mobile: true })).toBe(true); expect(capOn({ mobile: false })).toBe(false);
    expect(capOn({ mobile: true, saved: '0' })).toBe(false); expect(capOn({ mobile: false, saved: '1' })).toBe(true);
    expect(capOn({ mobile: true, saved: '1', q: '60' })).toBe(false); expect(capOn({ mobile: false, saved: '0', q: '30' })).toBe(true);
  });
  it('draws 30 frames a second on 60 Hz and 120 Hz screens, and every frame on a 30 Hz one', () => {
    expect(drawsPerSecond(60, new FrameCap(PHONE_FPS))).toBeCloseTo(30, 0);
    expect(drawsPerSecond(120, new FrameCap(PHONE_FPS))).toBeCloseTo(30, 0);
    expect(drawsPerSecond(30, new FrameCap(PHONE_FPS))).toBeCloseTo(30, 0);
  });
  it('holds 30 with frames arriving ±2 ms off the grid', () => {
    expect(drawsPerSecond(60, new FrameCap(PHONE_FPS), 2)).toBeCloseTo(30, 0);
  });
  it('off (0) lets every frame through', () => {
    expect(drawsPerSecond(60, new FrameCap(0))).toBe(60);
  });
  it('after a long gap (tab hidden, hitch) it draws at once and does not burst to catch up', () => {
    const c = new FrameCap(PHONE_FPS); c.allow(0);
    expect(c.allow(5000)).toBe(true);
    expect(c.allow(5016.7)).toBe(false); // the next 60 Hz frame is skipped, no catch-up burst
    expect(c.allow(5033.3)).toBe(true);
  });
});

describe('auto resolution under the cap', () => {
  const run = (a: AdaptiveResolution, fps: number, sec: number) => { let r: number | null = null; for (let i = 0; i < fps * sec; i++) { const x = a.sample(1 / fps); if (x !== null) r = x; } return r; };
  it('a steady 30 fps under the 30 cap does not shrink the picture (the old 60 target would have)', () => {
    expect(run(new AdaptiveResolution(1, 0.6, 30, 3), 30, 10)).toBeNull();
    expect(run(new AdaptiveResolution(1, 0.6, 60, 3), 30, 10)).not.toBeNull(); // why the target follows the cap
  });
  it('still shrinks when a capped phone falls well under 30 (20 fps)', () => {
    expect(run(new AdaptiveResolution(1, 0.6, 30, 3), 20, 4)).toBeLessThan(1);
  });
});

describe('pause menu', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  it('has the 30 fps switch (hidden until the page knows it is a phone)', () => {
    expect(html).toContain('<label id="row-fps30" hidden><input type="checkbox" id="chk-fps30" class="tg" role="switch">');
  });
});
