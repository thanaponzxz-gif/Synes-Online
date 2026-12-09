// DES-045 (team A, owner approved 2026-12-07): the ult row on top of DES-041's rain (FIRE45, FireUltCore.fx45). The rain's scatter,
// timing and fades stay (tests/fireUlt.test.ts, fx45 off); here: the caps, the per-wave streaks, the alphas, the core / glow, all gone by T+48.
import { describe, it, expect } from 'vitest';
import { FireUltCore, FIRE_ULT, FIRE45, FIRE_ULT_COLOURS, type FireSprite } from '../src/render/fireUlt.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { DEFAULT_VARIANT, type RunVariant } from '../shared/sim/variant.ts';
import { NINJA, NINJA_ULT_RAIN } from '../shared/data/tuning.ts';
import type { Ruleset } from '../shared/sim/ruleset.ts';

/** one ult of the knight on stage 1 (the locked puffcap 2 m ahead), the sim's own events */
function ultEvents(variant: RunVariant = { ...DEFAULT_VARIANT, combatClass: 'knight' }, ticks = NINJA.loom.end + 2): SimEvent[] {
  const w = createWorld(3, variant, 'ninja-roam-2' as Ruleset) as NinjaWorld, p = w.player;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  p.fx = 0; p.fz = -1;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap');
  [[0, -2], [1.6, -3], [-1.6, -3]].forEach(([dx, dz], i) => Object.assign(mobs[i], { alive: true, hp: 9999, maxHp: 9999, x: p.x + dx, z: p.z + dz, state: 'recover', st: 1e9, active: true, flinch: 0 }));
  (w as unknown as { setMeter(v: number): void }).setMeter(100);
  const ev: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0))); w.player.hp = w.player.maxHp; }
  return ev;
}
const tickOf = (e: SimEvent) => ('tick' in e && typeof e.tick === 'number' ? e.tick : e.t === 'action-start' ? e.startTick : -1);
function play(ev: SimEvent[], low: boolean, fx45: boolean, horizon = 80) {
  const core = new FireUltCore(low); core.fx45 = fx45;
  const byTick = new Map<number, SimEvent[]>(); let tick = 0;
  for (const e of ev) { const t = tickOf(e); if (t >= 0) tick = t; (byTick.get(tick) ?? byTick.set(tick, []).get(tick)!).push(e); }
  const start = (ev.find((e) => e.t === 'action-start' && e.kind === 'lumen_loom') as { startTick: number }).startTick;
  const frames: { t: number; s: FireSprite[] }[] = [];
  for (let t = 0; t < start + horizon; t++) { core.observe(byTick.get(t) ?? []); frames.push({ t, s: core.frame(t + 0.5, low).map((x) => ({ ...x })) }); }
  return { frames, start };
}
const EV = ultEvents();

describe('DES-045 ult row (fx45)', () => {
  it('Low stays within 72 quads, Medium within 160, every frame', () => {
    for (const low of [true, false]) for (const f of play(EV, low, true).frames) expect(f.s.length).toBeLessThanOrEqual(low ? FIRE_ULT.cap.low : FIRE_ULT.cap.medium);
  });
  it('4 golden streaks per wave on Low (8 on Medium), on the blow\'s own meteor only, gone within 6 ticks', () => {
    for (const low of [true, false]) {
      const { frames, start } = play(EV, low, true);
      for (const h of NINJA.loom.hits) {
        const at = frames.find((f) => f.t === start + h)!.s.filter((s) => s.tag === 'spark');
        expect(at.length).toBe(low ? 4 : 8);
        expect(at.every((s) => s.cell === 'ember' && s.col === FIRE_ULT_COLOURS.core && s.a <= FIRE45.sparks.a)).toBe(true);
      }
      // the waves come 6 ticks apart, so the last one shows the end: nothing of its streaks 6 ticks after it
      const last = NINJA.loom.hits[NINJA.loom.hits.length - 1];
      expect(frames.find((f) => f.t === start + last + FIRE45.sparks.life)!.s.filter((s) => s.tag === 'spark').length).toBe(0);
    }
  });
  it('the flames stand at <= .7, smoke <= .18, cracks <= .45; the glow is faint and golden, the cores 2 ticks', () => {
    const { frames } = play(EV, true, true), all = frames.flatMap((f) => f.s);
    for (const s of all) {
      if ((s.tag === 'burn' || s.tag === 'erupt' || s.tag === 'pillar') && s.col !== FIRE_ULT_COLOURS.core) expect(s.a).toBeLessThanOrEqual(FIRE45.flameA + 1e-9);
      if (s.tag === 'smoke') expect(s.a).toBeLessThanOrEqual(FIRE45.smokeA + 1e-9);
      if (s.tag === 'crack') expect(s.a).toBeLessThanOrEqual(FIRE45.crackA + 1e-9);
      if (s.tag === 'flash' && s.sub === 0) { expect(s.col).toBe(FIRE_ULT_COLOURS.core); expect(s.a).toBeLessThanOrEqual(FIRE45.glow.a + 1e-9); }
      if (s.tag === 'flash' && s.sub === 2) expect(s.y).toBeGreaterThanOrEqual(FIRE45.core.y);
    }
    // B15 / B18: the core is one piece, white-hot in its middle (C at its rim), with its px floor
    expect(all.some((s) => s.tag === 'flash' && s.sub === 2 && s.col === FIRE_ULT_COLOURS.core && s.mid === FIRE_ULT_COLOURS.hot && (s.minPx ?? 0) > 0)).toBe(true);
  });
  it('B18: a meteor in the air is ONE quad (the projectile art), red at its tail to golden at its head; no tail streak, ball or flash copy', () => {
    for (const low of [true, false]) for (const f of play(EV, low, true).frames) {
      const air = f.s.filter((s) => s.tag === 'meteor');
      for (const s of air) { expect(s.cell).toBe('proj'); expect(s.mode).toBe('beam'); expect(s.top).toBe(FIRE_ULT_COLOURS.core); expect(s.lk).toBe(0); }
      expect(new Set(air.map((s) => s.n)).size).toBe(air.length); // one per meteor
    }
  });
  it('B18: at most 2 silhouettes over one landing spot in any frame (fireball + burn, or column + burn); no golden tongue copies', () => {
    for (const low of [true, false]) for (const f of play(EV, low, true).frames) {
      const sil = f.s.filter((s) => s.lk === 0 && s.tag !== 'meteor'), spots = new Map<string, number>();
      for (const s of sil) { const k = `${s.x.toFixed(3)},${s.z.toFixed(3)}`; spots.set(k, (spots.get(k) ?? 0) + 1); }
      for (const [k, n] of spots) expect(n, `t ${f.t} spot ${k}`).toBeLessThanOrEqual(2);
      expect(f.s.some((s) => (s.tag === 'burn' || s.tag === 'pillar' || s.tag === 'erupt') && s.col === FIRE_ULT_COLOURS.core)).toBe(false);
      expect(f.s.some((s) => s.tag === 'erupt')).toBe(false); // the eruption and the ring of flames are the one burn now
    }
  });
  it('B18: every quad carries its tier: silhouettes 0, the core 1, the crack 2, the glow 3, sparks / embers 4, smoke 5', () => {
    const want: Record<string, number[]> = { meteor: [0], ball: [0], burn: [0], pillar: [0], crack: [2], spark: [4], ember: [4], smoke: [5], flash: [1, 3] };
    for (const low of [true, false]) for (const f of play(EV, low, true).frames) for (const s of f.s) {
      expect(want[s.tag], s.tag).toBeDefined();
      expect(want[s.tag]).toContain(s.lk);
      if (s.tag === 'flash') expect(s.lk).toBe(s.sub === 2 ? 1 : 3);
    }
  });
  it('B18: the colours inside one piece (linear gradients) never come within 60 (RGB) of #FF7A1A / #FF3355 over any ground', () => {
    const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    const toLin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const toS = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
    const WARN = [0xff7a1a, 0xff3355].map(rgb), GROUNDS = [0x46783c, 0x284628, 0x6e6e76, 0xcdb98c, 0xebf2fa, 0x0f0f19].map(rgb);
    const C = FIRE_ULT_COLOURS, pairs: [number, number][] = [];
    for (const low of [true, false]) for (const f of play(EV, low, true).frames) for (const s of f.s) { if (s.top !== undefined) pairs.push([s.col, s.top]); if (s.mid !== undefined) pairs.push([s.col, s.mid]); }
    expect(pairs.length).toBeGreaterThan(0);
    let min = Infinity;
    for (const [a, b] of [...new Set(pairs.map((p) => p.join(",")))].map((k) => k.split(",").map(Number) as [number, number])) {
      const A = rgb(a).map(toLin), B = rgb(b).map(toLin);
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const m = [0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t);
        for (const g of GROUNDS) for (let al = 0.05; al <= 1.0001; al += 0.05) {
          const gl = g.map(toLin), lin = [0, 1, 2].map((i) => toS(al * m[i] + (1 - al) * gl[i])), srgb = [0, 1, 2].map((i) => al * toS(m[i]) + (1 - al) * g[i]);
          for (const c of [lin, srgb]) for (const w of WARN) min = Math.min(min, Math.hypot(c[0] - w[0], c[1] - w[1], c[2] - w[2]));
        }
      }
    }
    expect(min).toBeGreaterThanOrEqual(60);
    expect(C.blood).toBeDefined();
  });
  it('every layer of the ult is gone by T+48', () => {
    for (const low of [true, false]) { const { frames, start } = play(EV, low, true); expect(frames.find((f) => f.t === start + 48)!.s.length).toBe(0); }
  });
  it('off (fx45 = 0): the DES-041 picture is unchanged (the big white flash, the thrown sparks)', () => {
    const { frames } = play(EV, true, false), all = frames.flatMap((f) => f.s);
    expect(all.some((s) => s.tag === 'spark' && s.cell === 'flash')).toBe(true);
    expect(all.some((s) => s.minPx !== undefined)).toBe(false);
  });
});

// DES-041 §8 (owner 2026-12-08, merged on main 097be8a): the long rain, 10 beats over 3.5 s, one meteor per beat (every 3rd the 02 look,
// the last the big 03). Team A's B18 rules hold for it the same: one quad per piece, at most 2 silhouettes over a spot, the caps.
describe('DES-045 B18 on the long rain (10 beats)', () => {
  const RAIN = ultEvents({ ...DEFAULT_VARIANT, combatClass: 'knight', ult: 'rain' }, NINJA_ULT_RAIN.beats[NINJA_ULT_RAIN.beats.length - 1] + 4);
  const LAST = NINJA_ULT_RAIN.beats[NINJA_ULT_RAIN.beats.length - 1], H = LAST + 60;
  it('the sim really rains: 10 blows', () => {
    expect(RAIN.filter((e) => e.t === 'attack-pulse' && e.kind === 'lumen_loom').length).toBe(NINJA_ULT_RAIN.beats.length);
  });
  it('Low within 72 quads, Medium within 160, every frame; a meteor in the air is one quad', () => {
    for (const low of [true, false]) for (const f of play(RAIN, low, true, H).frames) {
      expect(f.s.length).toBeLessThanOrEqual(low ? FIRE_ULT.cap.low : FIRE_ULT.cap.medium);
      const air = f.s.filter((s) => s.tag === 'meteor');
      for (const s of air) { expect(s.cell).toBe('proj'); expect(s.lk).toBe(0); }
      expect(new Set(air.map((s) => s.n)).size).toBe(air.length);
    }
  });
  it('at most 2 silhouettes over one spot; every quad has its tier; the column only on the last beat', () => {
    const want: Record<string, number[]> = { meteor: [0], ball: [0], burn: [0], pillar: [0], crack: [2], spark: [4], ember: [4], smoke: [5], flash: [1, 3] };
    for (const low of [true, false]) {
      const { frames, start } = play(RAIN, low, true, H);
      for (const f of frames) {
        const spots = new Map<string, number>();
        for (const s of f.s) {
          expect(want[s.tag], s.tag).toContain(s.lk);
          if (s.lk === 0 && s.tag !== 'meteor') { const k = `${s.x.toFixed(3)},${s.z.toFixed(3)}`; spots.set(k, (spots.get(k) ?? 0) + 1); }
          if (s.tag === 'pillar') expect(f.t).toBeGreaterThanOrEqual(start + LAST);
        }
        for (const [k, n] of spots) expect(n, `t ${f.t} spot ${k}`).toBeLessThanOrEqual(2);
      }
      expect(frames.some((f) => f.s.some((s) => s.tag === 'pillar'))).toBe(true);
    }
  });
  it('every layer is gone 48 ticks after the last beat', () => {
    for (const low of [true, false]) { const { frames, start } = play(RAIN, low, true, H); expect(frames.find((f) => f.t === start + LAST + 48)!.s.length).toBe(0); }
  });
});
