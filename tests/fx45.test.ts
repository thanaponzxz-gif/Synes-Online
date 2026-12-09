// DES-045 (team A, owner approved 2026-12-07): effects that read on a phone. The recipe's numbers, the atlas layout, the Low hit-stop
// and shake, the rock / ice row and the per-class strokes, checked without an engine.
import { describe, it, expect } from 'vitest';
import { R45, RGB, HEX, FEEL_LOW, perLayer, hash01, lin, sprite, stroke, strokeCell, type Draw45, type V3, type C4 } from '../src/seyrin/fx45.ts';
import { FX_CELLS, FX_ART, cellUV, uvOf, WHITE_UV, quadFor, atlasBytes, FX_ATLAS } from '../src/render/fxAtlasCells.ts';
import { HitStop, holdOf } from '../src/seyrin/hitStop.ts';
import { shakeOfLow, SHAKE } from '../src/seyrin/screenShake.ts';
import { NinjaFxCore, type FxPal, type FxCam } from '../src/seyrin/ninjaFxCore.ts';
import { RockBurstCore, ROCK45, type RockSink } from '../src/render/rockBurst.ts';
import { LOOKS } from '../src/exp/kaykitFx.ts';
import { NINJA } from '../shared/data/tuning.ts';
import type { SimEvent } from '../shared/sim/world.ts';

const WARN = [0xff7a1a, 0xff3355];
const rgbOf = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const far = (h: number) => Math.min(...WARN.map((w) => { const a = rgbOf(h), b = rgbOf(w); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }));

describe('DES-045 palette', () => {
  it('no colour of the recipe is a warning colour (>= 60 apart in RGB, §3)', () => {
    for (const h of Object.values(HEX)) expect(far(h)).toBeGreaterThanOrEqual(60);
    for (const h of [ROCK45.smoke.rock, ROCK45.smoke.ice, ROCK45.crack.rock, ROCK45.crack.ice, ROCK45.flare.color, ROCK45.glow.color, ...ROCK45.shardColors]) expect(far(h)).toBeGreaterThanOrEqual(60);
  });
  it('the linear colours are what three.js gives for the hex', () => {
    expect(lin(0xffffff)).toEqual([1, 1, 1]);
    expect(RGB.L[0]).toBeCloseTo(0.107, 2); // #5C -> 0.107 linear
  });
  it('glows stay faint (alpha <= .18) and never warm (§3)', () => {
    for (const g of [R45.spin.glow, R45.knot.glow, R45.storm.glow]) { expect(g.a).toBeLessThanOrEqual(0.18); expect(['L', 'V', 'H']).toContain(g.c); }
  });
  it('the warning dim: 3 stacked layers stay within .15 in a ring and .30 near a wind-up', () => {
    const r = perLayer(R45.dim.ring, 3), w = perLayer(R45.dim.windup, 3);
    expect(1 - (1 - r) ** 3).toBeCloseTo(0.15, 6); expect(1 - (1 - w) ** 3).toBeCloseTo(0.3, 6);
  });
  it('the hash is deterministic and in [0, 1)', () => {
    expect(hash01(3, 4)).toBe(hash01(3, 4));
    for (let i = 0; i < 200; i++) { const v = hash01(i, i * 7); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
});

describe('DES-045 §7 atlas layout', () => {
  it('one atlas per tier: Low 512 px = 1 MiB, Medium / High 1024 px = 4 MiB, at most 64 cells', () => {
    expect(atlasBytes(true)).toBe(1024 * 1024); expect(atlasBytes(false)).toBe(4 * 1024 * 1024);
    expect(FX_CELLS.length).toBeLessThanOrEqual(FX_ATLAS.grid ** 2);
    expect(new Set(FX_CELLS).size).toBe(FX_CELLS.length);
  });
  it('every cell UV stays inside its own cell, inset past the gutter', () => {
    FX_CELLS.forEach((c, i) => {
      const [u0, v0, u1, v1] = cellUV(c), col = i % 8, row = Math.floor(i / 8);
      expect(u0).toBeGreaterThan(col / 8); expect(u1).toBeLessThan((col + 1) / 8);
      expect(v0).toBeGreaterThan(1 - (row + 1) / 8); expect(v1).toBeLessThan(1 - row / 8);
      expect(uvOf(c)).toEqual([u0, v0, u1, v1]);
      expect(FX_ART[c]).toBeDefined();
    });
  });
  it('an untextured triangle samples the middle of the white cell', () => {
    const [u0, v0, u1, v1] = cellUV('white');
    expect(WHITE_UV[0]).toBeCloseTo((u0 + u1) / 2); expect(WHITE_UV[1]).toBeCloseTo((v0 + v1) / 2);
  });
  it('a sprite size is the size of its art (alpha >= .2), not of the clear quad', () => {
    expect(quadFor('flare', 8)).toBeGreaterThan(8 / 0.4); // flare_01's art is ~37 % of its cell
    expect(quadFor('white', 8)).toBe(8);
  });
  it('the stroke cell keeps the edge ramp ~1.5 px per side', () => {
    expect(strokeCell(6)).toBe('stroke6'); expect(strokeCell(8)).toBe('stroke8'); expect(strokeCell(10)).toBe('stroke10');
  });
});

const hit = (kind: string, tick: number, extra: object = {}): SimEvent => ({ t: 'hit', target: 9, amount: 10, x: 0, z: 3, crit: false, byPlayer: true, sourceActionId: 1, sourceActionKind: kind as never, pulseIndex: 0, counterApplied: false, targetStunnedAtHit: false, markConsumed: false, ...extra } as SimEvent);

describe('DES-045 §5 Low hit-stop', () => {
  it('basic 1 tick, a skill 2, the ult only on its last wave 2; nothing on a monster blow', () => {
    expect(holdOf(hit('attack', 1))).toBe(FEEL_LOW.hold.basic);
    for (const k of ['spin_slash', 'resonant_knot', 'chime_storm']) expect(holdOf(hit(k, 1))).toBe(2);
    expect(holdOf(hit('lumen_loom', 1, { pulseIndex: 0 }))).toBe(0);
    expect(holdOf(hit('lumen_loom', 1, { pulseIndex: NINJA.loom.hits.length - 1 }))).toBe(2);
    // DES-041 §8 the long rain (10 beats): only its last beat holds, not beats 2..8 (they are past the classic heavy index)
    for (let i = 0; i < 9; i++) expect(holdOf(hit('lumen_loom', 1, { pulseIndex: i, beats: 10 })), `beat ${i}`).toBe(0);
    expect(holdOf(hit('lumen_loom', 1, { pulseIndex: 9, beats: 10 }))).toBe(2);
    expect(holdOf({ ...hit('attack', 1), byPlayer: false } as SimEvent)).toBe(0);
  });
  it('holds the player clock at the hit tick, then the real time again (nothing shifted later)', () => {
    const s = new HitStop();
    s.observe(100, [hit('spin_slash', 100)], true);
    expect(s.at(99.5)).toBe(99.5); expect(s.at(100)).toBe(100); expect(s.at(101.7)).toBe(100); expect(s.at(102)).toBe(102);
  });
  it('at most 2 held ticks in any 12, one hold per (action, pulse) however many targets', () => {
    const s = new HitStop();
    s.observe(100, [hit('attack', 100), hit('attack', 100, { target: 10 })], true);
    s.observe(103, [hit('attack', 103, { sourceActionId: 2 })], true);
    s.observe(106, [hit('resonant_knot', 106, { sourceActionId: 3 })], true); // the budget is used up
    expect(s.holding(100.5)).toBe(true); expect(s.holding(103.5)).toBe(true); expect(s.holding(106.5)).toBe(false);
    s.observe(120, [hit('resonant_knot', 120, { sourceActionId: 4 })], true);
    expect(s.at(121.5)).toBe(120);
  });
  it('off (Medium, reduced motion, shake menu off): no hold at all', () => {
    const s = new HitStop(); s.observe(100, [hit('resonant_knot', 100)], false); expect(s.holding(101)).toBe(false);
  });
});

describe('DES-045 §5 Low shake', () => {
  it('basic 1 px / 3 ticks, a skill 2 / 4, the ult last 4 / 6; only the player\'s own hits', () => {
    expect(shakeOfLow(hit('attack', 1), FEEL_LOW.shake)).toMatchObject({ a: 1, ticks: 3 });
    expect(shakeOfLow(hit('resonant_knot', 1), FEEL_LOW.shake)).toMatchObject({ a: 2, ticks: 4 });
    expect(shakeOfLow(hit('lumen_loom', 1, { pulseIndex: SHAKE.loom.length - 1 }), FEEL_LOW.shake)).toMatchObject({ a: 4, ticks: 6, dir: 'V' });
    expect(shakeOfLow({ ...hit('attack', 1), byPlayer: false } as SimEvent, FEEL_LOW.shake)).toBeNull();
    expect(shakeOfLow({ t: 'perfect', x: 0, z: 0 }, FEEL_LOW.shake)).toBeNull();
  });
});

// a flat screen: 30 CSS px per metre everywhere, S 1
const PAL: FxPal = { lumen: RGB.L, violet: RGB.V, gold: RGB.G, white: RGB.H, teal: RGB.T, blossom: RGB.P, orchid: RGB.V };
const CAM: FxCam = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
type UV = readonly [number, number] | undefined;
class UvSink { tris: { p: V3[]; c: C4[]; uv: UV[] }[] = []; tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4, ua?: UV, ub?: UV, uc?: UV) { this.tris.push({ p: [a, b, c], c: [ca, cb, cc], uv: [ua, ub, uc] }); } }
const PPM = 30;
const screen = (cap = () => 1) => ({ S: 1, reduced: false, pxPerM: () => PPM, cap });
const at = (id: number) => (id === 9 ? { x: 0, z: 3, top: 1.4, r: 0.5 } : id === 5 ? { x: 0, z: 0, top: 1.8, r: 0.4 } : null);

describe('DES-045 recipe in the player VFX core', () => {
  const core = (low = true) => { const c = new NinjaFxCore(PAL, low); c.fx45 = true; c.player(99, 0, 0, false); return c; };
  it('a basic hit draws a core, the pair of slashes (Seyrin) and 2 streaks, all textured, then nothing after 4 ticks', () => {
    const c = core(); c.tick(100); c.observe([{ t: 'action-start', id: 1, kind: 'attack', step: 0, startTick: 95, x: 0, z: 0, fx: 0, fz: 1 }, hit('attack', 100)]);
    const s = new UvSink(); c.draw(s, 100, CAM, at, { id: 5, fx: 0, fz: 1, counterReady: false, down: false }, screen());
    expect(c.n45.sprites).toBe(5); // flare + the pair (2 slash_02) + 2 traces
    expect(s.tris.every((t) => t.uv.every((u) => u !== undefined))).toBe(true);
    const later = new UvSink(); c.draw(later, 104, CAM, at, undefined, screen());
    expect(c.n45.sprites).toBe(0); expect(later.tris.length).toBe(0);
  });
  it('the knot hit on a staggered enemy uses the white-gold core; three hits keep Low under 32 sprite quads', () => {
    const c = core(); c.tick(114);
    c.observe([{ t: 'action-start', id: 1, kind: 'resonant_knot', step: 0, startTick: 100, x: 0, z: 0, fx: 0, fz: 1 },
      { t: 'attack-pulse', actionId: 1, kind: 'resonant_knot', pulseIndex: 0, tick: 114, x: 0, z: 0, fx: 0, fz: 1 },
      hit('resonant_knot', 114, { counterApplied: true }), hit('resonant_knot', 114, { target: 10 }), hit('resonant_knot', 114, { target: 11 })]);
    const s = new UvSink(); c.draw(s, 114, CAM, (id) => (id >= 9 && id <= 11 ? { x: id - 10, z: 3, top: 1.4, r: 0.5 } : at(id)), { id: 5, fx: 0, fz: 1, counterReady: false, down: false }, screen());
    expect(c.n45.sprites).toBeLessThanOrEqual(32);
    const goldCore = s.tris.some((t) => t.c[0][0] === RGB.C[0] && t.c[0][1] === RGB.C[1]);
    expect(goldCore).toBe(true);
  });
  it('inside a warning every layer is capped (§3)', () => {
    const c = core(); c.tick(100); c.observe([{ t: 'action-start', id: 1, kind: 'attack', step: 0, startTick: 95, x: 0, z: 0, fx: 0, fz: 1 }, hit('attack', 100)]);
    const s = new UvSink(); c.draw(s, 100, CAM, at, undefined, screen(() => 0.05));
    expect(Math.max(...s.tris.flatMap((t) => t.c.map((x) => x[3])))).toBeLessThanOrEqual(0.05 + 1e-9);
  });
  it('a monster blow on the player: a violet scratch, a flash, streaks, from its own tick only', () => {
    const c = core(); c.tick(200);
    c.observe([{ t: 'hit', target: 5, amount: 8, x: 0, z: 0, crit: false, byPlayer: false }]);
    const s = new UvSink(); c.draw(s, 199.5, CAM, at, { id: 5, fx: 0, fz: 1, counterReady: false, down: false }, screen());
    expect(c.n45.sprites).toBe(0);
    c.draw(s, 200, CAM, at, { id: 5, fx: 0, fz: 1, counterReady: false, down: false }, screen());
    expect(c.n45.sprites).toBe(4);
  });
  it('the field: a soft edge on the sim radius and a rune ring inside it, gone 6 ticks after its end', () => {
    const c = core(); c.tick(300);
    c.observe([{ t: 'field-spawn', id: 3, actionId: 1, tick: 300, x: 0, z: 0, r: NINJA.storm.radius }]);
    const s = new UvSink(); c.draw(s, 305, CAM, at, undefined, screen());
    expect(c.n45.strokes).toBe(2);
    const rMax = Math.max(...s.tris.flatMap((t) => t.p.map((p) => Math.hypot(p[0], p[2]))));
    expect(rMax).toBeLessThanOrEqual(NINJA.storm.radius + 1e-6); // never past the sim's edge
    c.observe([{ t: 'field-end', id: 3, tick: 320, reason: 'time' }]);
    c.draw(new UvSink(), 326, CAM, at, undefined, screen());
    expect(c.n45.strokes).toBe(0);
  });
  it('with the picture before (fx45 off) nothing gets a UV', () => {
    const c = new NinjaFxCore(PAL, true); c.tick(100); c.observe([{ t: 'action-start', id: 1, kind: 'attack', step: 0, startTick: 95, x: 0, z: 0, fx: 0, fz: 1 }, hit('attack', 100)]);
    const s = new UvSink(); c.draw(s, 100, CAM, at, undefined, screen());
    expect(s.tris.every((t) => t.uv.every((u) => u === undefined))).toBe(true);
  });
});

describe('DES-045 soft strokes', () => {
  const d = (): Draw45 & { s: UvSink } => { const s = new UvSink(); return { s, sink: s, r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], S: 1, ppm: () => PPM, cap: () => 1, k: 0, n: { sprites: 0, strokes: 0 } }; };
  it('a stroke is at least its px wide on screen (6 px -> 0.2 m at 30 px/m) and grows inward from the outer edge', () => {
    const D = d();
    stroke(D, [[0, 0, 0], [1, 0, 0]], [[0, 0, 1], [0, 0, 1]], 6, RGB.L, [1, 1], { inward: [[0, 0, -1], [0, 0, -1]] });
    const zs = D.s.tris.flatMap((t) => t.p.map((p) => p[2]));
    expect(Math.max(...zs)).toBeCloseTo(0); expect(Math.min(...zs)).toBeCloseTo(-6 / PPM);
  });
  it('a sprite off screen draws nothing', () => {
    const D = d(); D.ppm = () => 0;
    expect(sprite(D, 'flare', [0, 1, 0], 8, RGB.H, 0.85)).toBe(false); expect(D.s.tris.length).toBe(0);
  });
});

describe('DES-045 rock / ice row', () => {
  const sink = (): RockSink & { pieces: number; sprites: Record<string, number> } => {
    const o = { pieces: 0, sprites: {} as Record<string, number>, piece() { o.pieces++; }, sprite(k: string) { o.sprites[k] = (o.sprites[k] ?? 0) + 1; } };
    return o as never;
  };
  it('Low: 3 stone + 2 shards, one smoke, the crack, no dirt; ice adds a flash and a glow', () => {
    const c = new RockBurstCore('meadow', 'low'); c.fx45 = true;
    expect(c.counts(2)).toMatchObject({ chunk: 3, shard: 2, pebble: 0, puff: 1, crack: 1, rubble: 0, flare: 0, glow: 0 });
    const ice = new RockBurstCore('frost', 'low'); ice.fx45 = true;
    expect(ice.counts(2)).toMatchObject({ flare: 1, glow: 1 });
    const m = new RockBurstCore('meadow', 'medium'); m.fx45 = true;
    expect(m.counts(2)).toMatchObject({ chunk: 3, shard: 2, puff: 2, rubble: 1 });
  });
  it('the pieces live 24 ticks; a burst stays within the Low pools (32 bits / 10 sprites)', () => {
    const c = new RockBurstCore('frost', 'low'); c.fx45 = true;
    c.burst({ x: 0, z: 0, r: 2 }, 100);
    const s1 = sink(); c.draw(102, s1); expect(s1.pieces).toBe(5);
    expect(s1.sprites).toMatchObject({ crack: 1, puff: 1 });
    const s2 = sink(); c.draw(100 + ROCK45.life + 2, s2); expect(s2.pieces).toBe(0);
    for (let i = 0; i < 6; i++) c.burst({ x: i, z: 0, r: 2 }, 200);
    expect(c.pools.bit.cap).toBeLessThanOrEqual(32); expect(c.pools.sprite.cap).toBeLessThanOrEqual(10);
  });
});

describe('DES-045 §6 per-class strokes', () => {
  it('every look has its edge, hit mark and (ranged) bolt in Synes colours', () => {
    for (const [id, L] of Object.entries(LOOKS)) {
      expect(L.s45.edge.px, id).toBeGreaterThanOrEqual(6);
      expect(L.s45.edge.tail, id).toBeGreaterThanOrEqual(3);
    }
    expect(LOOKS.barbarian.s45.edge.px).toBe(10); expect(LOOKS.mage.s45.edge.tail).toBe(6); expect(LOOKS.ranger.s45.edge.tail).toBe(4);
    expect(LOOKS.rogue.s45.hit).toBe('cross'); expect(LOOKS.mage.s45.bolt?.kind).toBe('orb'); expect(LOOKS.ranger.s45.bolt?.kind).toBe('arrow');
  });
});
