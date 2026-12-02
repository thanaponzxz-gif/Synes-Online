// W2-G `?bossfx=v2` (src/exp/bossFxCore.ts): the pure curves and guards behind the boss presentation prototype.
// Owner rules checked here: cool colours only (never #FF7A1A / #FF3355, never hue 320..50), no flicker over 3 flashes/s, no sudden
// full-screen brightening, the title card is gone before the first boss warning can appear, Prismback only (never the crab).
import { describe, it, expect } from 'vitest';
import { World } from '../shared/sim/world.ts';
import { NO_INPUT } from '../shared/sim/input.ts';
import { TICK } from '../shared/data/tuning.ts';
import {
  BFX, RESERVED, isCool, hueSat, pulse, PULSE_HZ, MAX_FLASH_HZ, envelope, cardAt, INTRO, WIN, splitName, dissolveAt, hidesPlayer,
  teleAtten, fightLevels, introLevels, phaseLevels, victoryLevels, IDLE, bossFxOn, counts, type Levels,
} from '../src/exp/bossFxCore.ts';

const lv = (): Levels => ({ ...IDLE });
const lum = (hex: number) => { const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f((hex >> 16) & 255) + 0.7152 * f((hex >> 8) & 255) + 0.0722 * f(hex & 255); };

describe('W2-G boss fx: colours', () => {
  it('every effect colour is cool; the warning colours and gold are not', () => {
    for (const [k, c] of Object.entries(BFX)) expect(isCool(c), k).toBe(true);
    for (const c of RESERVED) expect(isCool(c)).toBe(false);
    expect(isCool(0xffc857)).toBe(false); // gold (warm band)
    expect(isCool(0xff9ec7)).toBe(false); // blossom (hue ~334)
    expect(isCool(0xffffff)).toBe(true);
    expect(hueSat(0x5cf2e6).h).toBeCloseTo(175, 0);
  });
  it('the phase-2 haze colour is darker than the arena sky light (it never brightens the backdrop behind a warning)', () => {
    const arenaSky = 0xc2c0f2; // ARENA_ATMOS.hemiSky (src/render/atmosphere.ts)
    expect(lum(BFX.skyP2)).toBeLessThan(lum(arenaSky));
  });
  it('QA-G: a sky-light tint (a multiply over every lit surface, the player included) never has less green than red, so it cannot pull a gold / orange hue toward the warning band', () => {
    const g = (hex: number) => (hex >> 8) & 255, r = (hex: number) => (hex >> 16) & 255;
    const cases: Levels[] = [];
    for (const f of [0, 1]) for (const p of [0, 1]) {
      cases.push(fightLevels(f, p, lv()));
      for (let t = 0; t < 3; t += 0.05) { cases.push(introLevels(t, fightLevels(f, p, lv()))); cases.push(phaseLevels(t, fightLevels(f, p, lv()))); }
    }
    for (let t = 0; t < 6; t += 0.05) cases.push(victoryLevels(t, lv()));
    for (const L of cases) if (L.sky > 0) expect(g(L.skyTo)).toBeGreaterThanOrEqual(r(L.skyTo));
    // phase 2 and the phase shift: no sky-light tint at all (the violet goes into the haze)
    expect(fightLevels(1, 1, lv()).sky).toBe(0);
    expect(phaseLevels(0.4, fightLevels(1, 1, lv())).sky).toBe(0);
  });
});

describe('W2-G boss fx: timing guards', () => {
  it('no repeating pulse is faster than 3 flashes/s', () => {
    for (const hz of Object.values(PULSE_HZ)) expect(hz).toBeLessThanOrEqual(MAX_FLASH_HZ);
    expect(() => pulse(0.1, 3.5)).toThrow();
    expect(pulse(0, 1)).toBeCloseTo(0); expect(pulse(0.5, 1)).toBeCloseTo(1);
  });
  it('intro heartbeats: at most 2 peaks, at least 0.5 s apart', () => {
    expect(INTRO.beats.length).toBeLessThanOrEqual(2);
    expect(INTRO.beats[1] - INTRO.beats[0]).toBeGreaterThanOrEqual(0.5);
  });
  it('envelope: 0 before, 1 while held, 0 after', () => {
    expect(envelope(0.5, 1, 0.2, 0.3, 0.4)).toBe(0);
    expect(envelope(1.3, 1, 0.2, 0.3, 0.4)).toBe(1);
    expect(envelope(2.0, 1, 0.2, 0.3, 0.4)).toBe(0);
  });
  it('the victory light rises smoothly (no full-screen flash): sky light <= +15 %, never more than +1.5 % per 1/30 s frame', () => {
    let prev = victoryLevels(0, lv());
    for (let t = 1 / 30; t < 6; t += 1 / 30) {
      const cur = victoryLevels(t, lv());
      expect(cur.hemi).toBeLessThanOrEqual(1.15);
      expect(Math.abs(cur.hemi - prev.hemi)).toBeLessThan(0.015);
      expect(Math.abs(cur.fog - prev.fog)).toBeLessThan(0.04);
      prev = cur;
    }
  });
  it('the fight accent never raises the sky light and stays subtle', () => {
    for (const f of [0, 0.5, 1]) for (const p of [0, 1]) {
      const L = fightLevels(f, p, lv());
      expect(L.hemi).toBe(1); expect(L.sky).toBe(0); expect(L.fog).toBeLessThanOrEqual(0.16); expect(L.halo).toBeLessThanOrEqual(1.3);
    }
    const P = phaseLevels(0.4, fightLevels(1, 1, lv())); expect(P.fog).toBeLessThanOrEqual(0.35); expect(P.hemi).toBe(1);
    const I = introLevels(0.3, fightLevels(1, 0, lv())); expect(I.emissive).toBeGreaterThan(1); expect(I.sky).toBeLessThanOrEqual(0.1);
  });
  it('floor light under a warning is cut to 30 %', () => {
    expect(teleAtten(0)).toBe(1); expect(teleAtten(1)).toBeCloseTo(0.3); expect(teleAtten(5)).toBeCloseTo(0.3);
  });
});

describe('W2-G boss fx: title card', () => {
  it('fades in after the start, holds, and is gone before the first boss warning can appear (sim-measured)', () => {
    const w = new World(11, { dodgeCdTicks: 17, start: 'boss' });
    let startTick = -1, firstTele = -1;
    for (let i = 0; i < 30 * 30 && firstTele < 0; i++) {
      if (!w.bossStarted) { w.player.x = -2; w.player.z = -70; }
      w.player.hp = w.player.maxHp;
      const ev = w.step(NO_INPUT);
      if (ev.some((e) => e.t === 'boss-start')) startTick = w.tick;
      if (startTick >= 0 && w.tele.length) firstTele = w.tick;
    }
    expect(startTick).toBeGreaterThan(0); expect(firstTele).toBeGreaterThan(startTick);
    const tFirst = (firstTele - startTick) * TICK;
    expect(cardAt(tFirst).opacity).toBe(0);
    expect(INTRO.cardOut + INTRO.cardFade).toBeLessThanOrEqual(tFirst);
    expect(cardAt(0).opacity).toBe(0);
    expect(cardAt(1.0).opacity).toBe(1);
  });
  it('splits the boss name at the first space', () => {
    expect(splitName('ปริซึมแบ็ก ผู้พิทักษ์ทุ่ง')).toEqual(['ปริซึมแบ็ก', 'ผู้พิทักษ์ทุ่ง']);
    expect(splitName('Prismback')).toEqual(['Prismback', '']);
  });
});

describe('W2-G boss fx: victory dissolve', () => {
  it("QA-G: the body is never held past the View's own 0.45 s; it glows fully before then, and the light shards carry the dissolve to WIN.dissolve", () => {
    expect(WIN.bodyGone).toBe(0.45); // View.updateActor: a dead body shrinks away in 0.45 s (unchanged)
    expect(dissolveAt(0).glow).toBe(0); expect(dissolveAt(0).ghost).toBe(0);
    expect(dissolveAt(WIN.bodyGone * 0.8).glow).toBe(1);
    expect(dissolveAt(WIN.bodyGone).ghost).toBeCloseTo(1, 5);
    let prev = 1;
    for (let t = WIN.bodyGone; t < WIN.dissolve; t += 0.02) { const d = dissolveAt(t); expect(d.scale).toBeLessThanOrEqual(prev + 1e-9); prev = d.scale; }
    expect(dissolveAt(WIN.dissolve)).toMatchObject({ ghost: 0, scale: 0 });
    expect(WIN.peak).toBeLessThanOrEqual(WIN.bodyGone);
  });
  it('hidesPlayer matches the View fade rule (camera looks along -z: larger z = nearer the camera)', () => {
    expect(hidesPlayer(0, 2, 0, 0, 0, 1, 1.9, 3.6)).toBe(true); // between the camera and the player
    expect(hidesPlayer(0, -6, 0, 0, 0, 1, 1.9, 3.6)).toBe(false); // beyond the player
    expect(hidesPlayer(5, 2, 0, 0, 0, 1, 1.9, 3.6)).toBe(false); // off to the side
  });
});

describe('W2-G boss fx: flag', () => {
  it('only ?bossfx=v2 with the Prismback picture; never with the crab', () => {
    expect(bossFxOn(new URLSearchParams('bossfx=v2'), 'prismback')).toBe(true);
    expect(bossFxOn(new URLSearchParams('bossfx=v2'), 'crab')).toBe(false);
    expect(bossFxOn(new URLSearchParams(''), 'prismback')).toBe(false);
    expect(bossFxOn(new URLSearchParams('bossfx=1'), 'prismback')).toBe(false);
  });
  it('Low draws fewer pieces and no fight-long rim line', () => {
    const lo = counts('low'), md = counts('medium');
    expect(lo.rim).toBe(false); expect(md.rim).toBe(true);
    for (const k of ['dust', 'fall', 'pop', 'glints', 'shards', 'motes', 'after'] as const) expect(lo[k]).toBeLessThanOrEqual(md[k]);
  });
});
