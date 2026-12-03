// DES-023 §3.4 Hymar's effects (src/boss/hymarFxCore.ts): cold palette only (never the warning colours), always under the warnings,
// within budget, the same picture on every run, and no impact from a warning that was taken away (the player fell).
import { describe, it, expect } from 'vitest';
import { HymarFxCore, HYMAR_FX, HY_PAL, type HySnap, type HyTele, type V3, type C4 } from '../src/boss/hymarFxCore.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { FrostWorld } from '../shared/sim/frostWorld.ts';
import { quantize } from '../shared/sim/input.ts';
import { NINJA_STAGE2_FROST_RULESET } from '../shared/sim/ruleset.ts';
import { Bot } from './bot.ts';

const WARN = [[0xff / 255, 0x7a / 255, 0x1a / 255], [0xff / 255, 0x33 / 255, 0x55 / 255]];
const far = (c: ArrayLike<number>) => WARN.every((w) => Math.hypot(c[0] - w[0], c[1] - w[1], c[2] - w[2]) > 0.3);
const warm = (c: ArrayLike<number>) => c[0] > 0.85 && c[2] < 0.5; // anything orange / red-ish

function snap(tick: number, teles: HyTele[], over: Partial<HySnap> = {}): HySnap {
  return { tick, started: true, alive: true, down: false, phase: 1, boss: { x: 0, z: 0, r: 1.9, state: 'recover', atk: '', st: 1 }, teles, pillars: [{ x: 5, z: 5, alive: true }], ...over };
}
const tele = (id: number, atk: string, t: number, o: Partial<HyTele> = {}): HyTele => ({ id, atk, shape: 'circle', x: 1, z: 2, dx: 0, dz: 1, r: 2.4, t, total: 1, ...o });

/** draws everything at render tick r and returns what came out */
function draw(core: HymarFxCore, r: number) {
  const inst: { pos: V3; c: V3 }[] = [], tris: C4[] = [];
  core.draw(r, { tri: (_a, _b, _c, ca, cb, cc) => { tris.push(ca, cb, cc); } }, (x, y, z, _sx, _sy, _sz, _yaw, _t, c) => inst.push({ pos: [x, y, z], c }));
  return { inst, tris };
}

describe('Hymar effects', () => {
  it('the palette has no warning colour and nothing warm', () => {
    for (const c of Object.values(HY_PAL)) { expect(far(c)).toBe(true); expect(warm(c)).toBe(false); }
    expect(HYMAR_FX.order).toBeLessThan(10); // under every warning (renderOrder 10)
  });
  it('every resolved move makes its impact, all in the cold palette, within budget, the same on every run', () => {
    const run = () => {
      const core = new HymarFxCore(false), out: ReturnType<typeof draw>[] = [];
      const moves: [string, Partial<HyTele>][] = [['glacier_slam', {}], ['glacier_spikes', { shape: 'ring', ri: 2.4, r: 5 }], ['ice_lances', { shape: 'line', r: 14 }], ['shard_storm', { shape: 'ring', ri: 3.4, r: 5.4 }], ['ice_starfall', { r: 1.8 }], ['heart_avalanche', { shape: 'arena', r: 13, safe: [{ x: 8, z: 8, r: 1.8 }] }]];
      moves.forEach(([atk, o], i) => {
        const id = 10 + i, t0 = 100 * (i + 1);
        core.observe(snap(t0, [tele(id, atk, 0.5, o)]), []);
        core.observe(snap(t0 + 1, [tele(id, atk, 1 / 30, o)]), []);
        core.observe(snap(t0 + 2, []), atk === 'glacier_slam' ? [{ t: 'pillar-break', i: 0 }, { t: 'boss-phase' }] : []);
        for (const k of [0, 3, 8, 15]) out.push(draw(core, t0 + 2 + k));
      });
      core.observe(snap(900, [], { boss: { x: 0, z: 0, r: 1.9, state: 'cast', atk: 'shard_storm', st: 1 } }), []);
      out.push(draw(core, 900.5));
      core.observe(snap(901, [], { boss: { x: 0, z: 0, r: 1.9, state: 'ult_cast', atk: 'heart_avalanche', st: 1 } }), []);
      out.push(draw(core, 901.5));
      return out;
    };
    const a = run(), b = run();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.every((f) => f.inst.length <= HYMAR_FX.cap.medium)).toBe(true);
    expect(a.reduce((n, f) => n + f.inst.length, 0)).toBeGreaterThan(200);
    expect(a.reduce((n, f) => n + f.tris.length, 0)).toBeGreaterThan(50);
    for (const f of a) { for (const i of f.inst) { expect(far(i.c)).toBe(true); expect(warm(i.c)).toBe(false); } for (const c of f.tris) expect(far(c)).toBe(true); }
  });
  it('a warning that is taken away (the player fell) makes no impact', () => {
    const core = new HymarFxCore(false);
    core.observe(snap(10, [tele(1, 'glacier_slam', 1 / 30)]), []);
    core.observe(snap(11, [], { down: true }), []);
    expect(draw(core, 12).inst.length).toBe(0);
    // and one cleared early (still far from its end) neither
    const c2 = new HymarFxCore(false);
    c2.observe(snap(10, [tele(1, 'glacier_slam', 0.6)]), []);
    c2.observe(snap(11, []), []);
    expect(draw(c2, 12).inst.length).toBe(0);
  });
  it('Low draws no ground batch and fewer pieces', () => {
    const lo = new HymarFxCore(true), hi = new HymarFxCore(false);
    for (const c of [lo, hi]) { c.observe(snap(10, [tele(1, 'glacier_slam', 1 / 30)]), []); c.observe(snap(11, []), []); }
    const L = draw(lo, 13), M = draw(hi, 13);
    expect(L.tris.length).toBe(0);
    expect(L.inst.length).toBeLessThan(M.inst.length);
  });
  it('fed by a real fight (sim snapshots + events), it stays in budget and in the cold palette', async () => {
    const { hymarSnap } = await import('../src/boss/hymarFx.ts'); // the snapshot the scene wrapper feeds the core with
    const w = createWorld(3, { dodgeCdTicks: 17, start: 'boss' }, NINJA_STAGE2_FROST_RULESET) as FrostWorld, bot = new Bot(1), core = new HymarFxCore(false);
    let maxI = 0;
    for (let i = 0; i < 30 * 40 && !w.finished; i++) {
      const ev = w.step(i < 2 ? quantize(0, -1, 0) : bot.think(w));
      core.observe(hymarSnap(w), ev);
      const f = draw(core, w.tick - 0.5); maxI = Math.max(maxI, f.inst.length);
      for (const x of f.inst) expect(far(x.c)).toBe(true);
    }
    expect(maxI).toBeGreaterThan(0);
    expect(maxI).toBeLessThanOrEqual(HYMAR_FX.cap.medium);
  });
});
