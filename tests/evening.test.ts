// DES-046 evening mood + music map (team A, owner approved 2026-12-07): the numbers are DES-046's, these tests keep them so.
import { describe, expect, it } from 'vitest';
import { CAMP_EVENING, DEFAULT_TONE, EVENING, EVENING_SKY, EVENING_SUN, FROST_TONE, WINDLEAF_TONE, CANYON_TONE, eveningFromQuery, eveningStage, eveningTone } from '../src/render/tones.ts';
import { BASE_SUN_OFFSET } from '../src/render/atmosphere.ts';
import { CAMP_DB, CAMP_ZONE, DEFEAT_DB, START_TRACK, campWeight, eqCurve, heldDistance, musicPlan } from '../src/sound/music.ts';
import { AMB_LOOPS, CAMP_CHIME, ambPick, campChimeGain } from '../src/sound/lane.ts';

const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const dRGB = (a: number, b: number) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const WARN = [0xff7a1a, 0xff3355];

describe('DES-046 evening tones', () => {
  it('is off by default and on with ?evening=1 only', () => {
    expect(eveningFromQuery(new URLSearchParams(''))).toBe(false);
    expect(eveningFromQuery(new URLSearchParams('evening=0'))).toBe(false);
    expect(eveningFromQuery(new URLSearchParams('evening=1'))).toBe(true);
  });
  it('maps the three stages and leaves every other tone alone', () => {
    expect(eveningStage(DEFAULT_TONE)).toBe('meadow');
    expect(eveningStage({ ...DEFAULT_TONE, id: 'dewlight-env-v2' })).toBe('meadow');
    expect(eveningStage(FROST_TONE)).toBe('frost');
    expect(eveningStage(WINDLEAF_TONE)).toBe('windleaf');
    expect(eveningStage(CANYON_TONE)).toBeNull();
    expect(eveningTone(CANYON_TONE)).toBe(CANYON_TONE);
  });
  it('takes the DES-046 §2 table values and keeps the id, rune and tree mix', () => {
    const v2 = { ...DEFAULT_TONE, id: 'dewlight-env-v2', fogNear: 34, hemiI: 1.24, sunI: 3 };
    const e = eveningTone(v2);
    expect(e.id).toBe('dewlight-env-v2'); // the v2 sky / ground hooks keyed on the id stay on (0 draw calls added or removed)
    expect(e).toMatchObject({ fog: 0xc7c2e4, fogNear: 22, fogFar: 60, hemiSky: 0xddd9fa, hemiGround: 0x86b86c, hemiI: 1.6, sun: 0xfff0d2, sunI: 1.8, exposure: 1 });
    expect(e.rune).toBe(DEFAULT_TONE.rune); expect(e.treeMix).toEqual(DEFAULT_TONE.treeMix);
    expect(eveningTone(FROST_TONE)).toMatchObject({ fog: 0xc7d2ea, fogNear: 20, fogFar: 60, hemiSky: 0xdddff7, hemiI: 1.3, sunI: 1.45, exposure: 0.92 });
    expect(eveningTone(WINDLEAF_TONE)).toMatchObject({ fog: 0xa8a4d8, fogNear: 24, fogFar: 64, hemiSky: 0xc3dbea, hemiGround: 0x4c7466, sunI: 1.9, exposure: 1 });
  });
  it('takes team A review 2026-12-08 sky colours (sky only, the fog table stays)', () => {
    expect(EVENING_SKY).toEqual({ meadow: 0xc7c2e4, frost: 0xc7d2ea, windleaf: 0xa8a4d8 });
    for (const c of Object.values(EVENING_SKY)) for (const w of WARN) expect(dRGB(c, w)).toBeGreaterThanOrEqual(60);
  });
  it('keeps each stage fog far (fogShift and the instance culler key on it)', () => {
    expect(EVENING.meadow.fogFar).toBe(DEFAULT_TONE.fogFar);
    expect(EVENING.frost.fogFar).toBe(FROST_TONE.fogFar);
    expect(EVENING.windleaf.fogFar).toBe(WINDLEAF_TONE.fogFar);
  });
  it('the sun stands 61° up, 53° from +z toward +x (DES-046 §2)', () => {
    const [x, y, z] = EVENING_SUN, h = Math.hypot(x, z);
    expect((Math.atan2(y, h) * 180) / Math.PI).toBeCloseTo(61, 0);
    expect((Math.atan2(x, z) * 180) / Math.PI).toBeCloseTo(53, 0);
    expect([BASE_SUN_OFFSET.x, BASE_SUN_OFFSET.y, BASE_SUN_OFFSET.z]).toEqual([...EVENING_SUN]);
  });
  it('every evening / camp colour is at least 60 (sRGB distance) from both warning colours (DES-046 §2: lowest ~119)', () => {
    const cols = [...Object.values(EVENING).flatMap((v) => [v.fog, v.hemiSky, v.hemiGround, v.sun, v.grassA, v.grassB, v.path, v.pathEdge]),
      CAMP_EVENING.pool.core, CAMP_EVENING.pool.edge, CAMP_EVENING.flame.gold, CAMP_EVENING.flame.lumen];
    let min = Infinity;
    for (const c of cols) for (const w of WARN) min = Math.min(min, dRGB(c, w));
    expect(min).toBeGreaterThanOrEqual(60);
    expect(Math.round(min)).toBe(119);
  });
  it('the camp pool stays faint (alpha <= 0.12) and the flame no taller than 1.2 m', () => {
    expect(CAMP_EVENING.pool.alpha).toBeLessThanOrEqual(0.12);
    expect(CAMP_EVENING.pool.r).toBe(2.5);
    expect(CAMP_EVENING.flame.maxTop).toBeLessThanOrEqual(1.2);
  });
});

describe('DES-046 music map', () => {
  const m = (o: Partial<Parameters<typeof musicPlan>[1]> = {}) => ({ bossFight: false, victory: false, down: false, camp: 0, ...o });
  it('plays the §5 tracks', () => {
    expect(START_TRACK).toBe('meadow'); // Peaceful Village on the start / loading screen, going on into the camp
    expect(musicPlan('meadow', m({ camp: 1 }))).toEqual({ id: 'meadow', db: CAMP_DB });
    expect(musicPlan('meadow', m())).toEqual({ id: 'meadow', db: 0 });
    expect(musicPlan('frost', m())).toEqual({ id: 'frost', db: 0 });
    expect(musicPlan('windleaf', m())).toEqual({ id: 'windleaf', db: 0 });
    expect(musicPlan('frost', m({ bossFight: true }))).toEqual({ id: 'boss', db: 0 });
    expect(musicPlan('frost', m({ victory: true }))).toEqual({ id: 'meadow', db: 0 }); // a win goes back to Peaceful Village
    expect(musicPlan('windleaf', m({ bossFight: true, down: true }))).toEqual({ id: 'windleaf', db: DEFEAT_DB }); // no celebration on a loss
    expect(DEFEAT_DB).toBe(-6); expect(CAMP_DB).toBe(3);
  });
  it('only the meadow takes the camp level', () => {
    expect(musicPlan('frost', m({ camp: 1 })).db).toBe(0);
  });
  it('blends the camp zone between 4 and 8 m with 1 m hysteresis', () => {
    expect(campWeight(0)).toBe(1); expect(campWeight(CAMP_ZONE.near)).toBe(1);
    expect(campWeight(CAMP_ZONE.far)).toBe(0); expect(campWeight(20)).toBe(0);
    expect(campWeight(6)).toBeCloseTo(0.5, 5);
    let h = heldDistance(Infinity, 5); expect(h).toBe(5);
    h = heldDistance(h, 5.6); expect(h).toBe(5); // under 1 m: held
    h = heldDistance(h, 4.4); expect(h).toBe(5);
    h = heldDistance(h, 6); expect(h).toBe(6); // 1 m: follows
  });
  it('fades with an equal-power curve', () => {
    const up = eqCurve(1, true), down = eqCurve(1, false);
    expect(up[0]).toBe(0); expect(up[up.length - 1]).toBeCloseTo(1, 6); expect(down[0]).toBe(1); expect(down[down.length - 1]).toBeCloseTo(0, 6);
    for (let i = 0; i < up.length; i++) expect(up[i] ** 2 + down[i] ** 2).toBeCloseTo(1, 5);
  });
});

describe('DES-046 ambience additions', () => {
  it('one added loop at a time: pot in the camp, the stream by the windleaf water, wind elsewhere, none in the boss fight', () => {
    expect(ambPick('meadow', { boss: false, atPot: true, nearStream: false })).toBe(AMB_LOOPS.pot);
    expect(ambPick('meadow', { boss: false, atPot: false, nearStream: true })).toBe(AMB_LOOPS.wind); // water sounds only where the forest has its creek
    expect(ambPick('frost', { boss: false, atPot: false, nearStream: true })).toBe(AMB_LOOPS.wind);
    expect(ambPick('windleaf', { boss: false, atPot: false, nearStream: true })).toBe(AMB_LOOPS.stream);
    expect(ambPick('windleaf', { boss: true, atPot: false, nearStream: true })).toBeNull();
  });
  it('the camp chime is silent unless the trial build asks for it (team A review 2026-12-09 B3)', () => {
    expect(campChimeGain('')).toBe(0);
    expect(campChimeGain('?evening=1')).toBe(0);
    expect(campChimeGain('?evening=1&campchime=1')).toBe(0.15);
    expect(CAMP_CHIME.gain).toBe(0.15);
  });
});
