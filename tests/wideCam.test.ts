// Wide camera plan step 4 (docs/team/2026-12-05-wide-camera-plan.md, owner "A"): camera set A behind `?cam=wide`. The default camera
// (no query) must stay as it was; set A carries the plan's numbers.
import { describe, it, expect } from 'vitest';
import { LOOK, DEFAULT_CAM, WIDE, WIDE_CAM } from '../src/render/look.ts';

describe('camera set A (?cam=wide)', () => {
  it('without the query the default camera is unchanged (DES-032 candidate B)', () => {
    expect(WIDE_CAM).toBe(false);
    expect(LOOK.cam).toEqual({ pitch: 47, dist: 11.5, ahead: 1.5, bossDist: 14.5, bossLean: 0.35, nearFade: 0.55 });
    expect(LOOK.cam).toBe(DEFAULT_CAM); expect(LOOK.shadowExtent).toBe(17);
  });
  it('set A: pitch 50 / eye 16 / look point 2.1 ahead; boss eye max(old, new + 2); portrait x1.3; pinch 0.7-1.3; back-off cap 2x', () => {
    expect(WIDE.cam).toMatchObject({ pitch: 50, dist: 16, ahead: 2.1, bossDist: 18 });
    expect(WIDE.cam.bossDist).toBe(Math.max(DEFAULT_CAM.bossDist, WIDE.cam.dist + 2));
    expect(WIDE.portraitK).toBe(1.3); expect(WIDE.zoom).toEqual([0.7, 1.3]); expect(WIDE.backMax).toBe(2.0);
  });
  it('the back-off cap leaves room to pull back in the field and in the fight', () => {
    // pull cap = backMax * default eye / wide eye - 1 (view.ts updateCamera)
    const field = (WIDE.backMax * DEFAULT_CAM.dist) / WIDE.cam.dist - 1, fight = (WIDE.backMax * DEFAULT_CAM.bossDist) / WIDE.cam.bossDist - 1;
    expect(field).toBeCloseTo(0.4375); expect(fight).toBeGreaterThan(0.6);
  });
});
