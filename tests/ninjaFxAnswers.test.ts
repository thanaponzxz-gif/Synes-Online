// Team A's answers F1–F8 and the round-2 answers 5–9 (DES-007-vfx-sizes-answers on lane/free-roam), DES-007 §8.4.4 / §8.4.5 and
// DES-010 §11.2 item 2: sizes, windows, the damage spark, the dodge groove, the perfect diamond, the counter-ready stroke, the
// annotations that stay readable behind the faded crab, and the camera impulse of `ninja-roam-1`.
import { describe, it, expect } from 'vitest';
import { NinjaFxCore, FX, type C4, type V3, type FxCam, type FxPal, type FxPlayer, type ActorAt, type FxNotes } from '../src/seyrin/ninjaFxCore.ts';
import { CamImpulse, IMPULSE, impulseOf } from '../src/seyrin/camImpulse.ts';
import { screenS } from '../src/seyrin/screenFactor.ts';
import type { SimEvent } from '../shared/sim/world.ts';

const PAL: FxPal = { lumen: [0.1, 0, 0], violet: [0.2, 0, 0], gold: [0.3, 0, 0], white: [0.4, 0, 0] };
const CAM: FxCam = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
type Tri = { p: V3[]; c: C4[] };
class Sink {
  tris: Tri[] = [];
  tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4) { this.tris.push({ p: [[...a], [...b], [...c]] as V3[], c: [[...ca], [...cb], [...cc]] as C4[] }); }
  of(col: V3) { return this.tris.filter((t) => t.c.every((c) => c[0] === col[0])); }
  get n() { return this.tris.length; }
}
const ACT: ActorAt = (id) => (id === 1 ? { x: 0, z: 0, top: 1.5 } : id === 7 ? { x: 2, z: 0, top: 1.2 } : id === 8 ? { x: 0, z: 3, top: 2.8 } : null);
const ME: FxPlayer = { id: 1, fx: 0, fz: 1, counterReady: false, down: false };
interface Opt { pl?: FxPlayer; ppm?: number; S?: number; reduced?: boolean; at?: ActorAt; notes?: FxNotes }
/** 60 CSS px per metre is about what the game camera gives at the player (a 1.5 m hero is ~91 px tall at 844x390) */
const draw = (fx: NinjaFxCore, t: number, o: Opt = {}) => {
  const s = new Sink();
  fx.draw(s, t, CAM, o.at ?? ACT, o.pl ?? ME, { S: o.S ?? 1, pxPerM: () => o.ppm ?? 60, reduced: o.reduced }, o.notes);
  return s;
};
const start = (kind: string, tick: number, step = 0, id = 1): SimEvent => ({ t: 'action-start', id, kind: kind as never, step, startTick: tick, x: 0, z: 0, fx: 0, fz: 1 });
const hit = (kind: string, target: number, o: object = {}): SimEvent => ({ t: 'hit', target, amount: 10, x: ACT(target)!.x, z: ACT(target)!.z, crit: false, byPlayer: true,
  sourceActionId: 1, sourceActionKind: kind as never, pulseIndex: 0, counterApplied: false, targetStunnedAtHit: false, markConsumed: false, ...o });
const size = (tris: Tri[]) => { const pts = tris.flatMap((t) => t.p); return [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]))); };
const centre = (tris: Tri[]) => { const pts = tris.flatMap((t) => t.p); return [0, 1, 2].map((k) => (Math.max(...pts.map((p) => p[k])) + Math.min(...pts.map((p) => p[k]))) / 2); };
/** a ribbon's two sides in the camera plane: [long, short] */
const sides = (quad: Tri[]) => { const p = quad[0].p, d = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const e = [d(p[0], p[1]), d(p[1], p[2])]; return [Math.max(...e), Math.min(...e)]; };
const struck = (kind = 'attack', step = 0, low = false, evs: SimEvent[] = [hit(kind, 7)]) => {
  const fx = new NinjaFxCore(PAL, low);
  fx.player(49, 0, 0, false); fx.tick(50); fx.observe([start(kind, 45, step), ...evs]);
  return fx;
};

describe('F1: the trail is collected over clip ticks 3..5 / 3..5 / 6..9 only', () => {
  it.each([[0, 3, 5], [1, 3, 5], [2, 6, 9]])('step %i: nothing before tick %i, nothing collected after tick %i', (step, from, to) => {
    const fx = new NinjaFxCore(PAL, false);
    fx.observe([start('attack', 100, step)]);
    for (let k = 0; k <= to + 3; k += 0.5) fx.blade(100 + k, [k, 1, 0], [k, 1, 1]);
    expect(draw(fx, 100 + from).n).toBe(0); // the wind-up leaves no light
    const at = draw(fx, 100 + to);
    expect(at.n).toBeGreaterThan(0);
    const xs = at.tris.flatMap((t) => t.p.map((p) => p[0]));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(from); expect(Math.max(...xs)).toBeLessThanOrEqual(to);
    expect(draw(fx, 100 + to + 3).n).toBe(0);
  });
  it('peak alpha 0.70 on Medium, 0.55 on Low', () => {
    for (const [low, peak] of [[false, 0.7], [true, 0.55]] as const) {
      const fx = new NinjaFxCore(PAL, low);
      fx.observe([start('attack', 100, 0)]);
      for (let k = 3; k <= 5; k += 0.25) fx.blade(100 + k, [k, 1, 0], [k, 1, 1]);
      expect(Math.max(...draw(fx, 105).tris.flatMap((t) => t.c.map((c) => c[3])))).toBeCloseTo(peak, 6);
    }
  });
});

describe('F2: the needle that really did damage leaves a dot; nothing else does', () => {
  it('a lumen diamond 0.08 x 0.08 m at the target, 1.00 m up, 0.80 -> 0 over 3 ticks (not made larger by the round-2 table)', () => {
    const fx = new NinjaFxCore(PAL, false);
    fx.tick(50); fx.observe([hit('echo_needle', 7)]);
    const s = draw(fx, 50);
    expect(s.n).toBe(2); expect(s.of(PAL.lumen).length).toBe(2);
    const [w, h] = size(s.tris); expect(w).toBeCloseTo(0.08, 6); expect(h).toBeCloseTo(0.08, 6);
    expect(s.tris[0].c[0][3]).toBeCloseTo(0.8, 6);
    expect(centre(s.tris)[1]).toBeCloseTo(1.0, 6);
    expect(draw(fx, 51.5).tris[0].c[0][3]).toBeCloseTo(0.4, 6);
    expect(draw(fx, 53).n).toBe(0);
  });
  it('a needle hit makes no melee spark, and a needle that only went away makes nothing', () => {
    const fx = new NinjaFxCore(PAL, false);
    fx.tick(50); fx.observe([{ t: 'needle-spawn', id: 3, x: 0, z: 0, dx: 0, dz: 1, tick: 50 } as SimEvent, { t: 'needle-despawn', id: 3 } as SimEvent]);
    expect(draw(fx, 50.5).of(PAL.white).length).toBe(0);
    fx.observe([hit('echo_needle', 7)]);
    expect(draw(fx, 50.5).of(PAL.white).length).toBe(0);
  });
  it('the tail is never longer than 1.00 m', () => { expect(FX.needle.tailM).toBeLessThanOrEqual(1.0); });
});

describe('F3: the eaten mark', () => {
  const eaten = (low: boolean) => {
    const fx = new NinjaFxCore(PAL, low);
    fx.observe([{ t: 'mark-set', target: 7, tick: 10 } as SimEvent]); draw(fx, 11);
    fx.observe([{ t: 'mark-consume', target: 7, tick: 20 } as SimEvent]);
    return fx;
  };
  it('three lumen dots 0.08 m across; on Medium they move apart sideways only, up to 0.30 m', () => {
    const fx = eaten(false), a = draw(fx, 20).of(PAL.lumen), b = draw(fx, 23.9).of(PAL.lumen);
    expect(a.length).toBe(6);
    expect(size(a.slice(0, 2))[0]).toBeCloseTo(0.08, 6);
    const ys = (s: typeof a) => s.flatMap((t) => t.p.map((p) => p[1]));
    expect(Math.max(...ys(b)) - Math.max(...ys(a))).toBeCloseTo(0, 6); // no drift up
    expect(size(b)[0] - size(a)[0]).toBeGreaterThan(0.5); expect(size(b)[0] - size(a)[0]).toBeLessThanOrEqual(0.6 + 1e-9);
    expect(draw(fx, 24).n).toBe(0);
  });
  it('on Low they stay where the strokes were', () => {
    const fx = eaten(true);
    expect(size(draw(fx, 23.9).of(PAL.lumen))[0]).toBeCloseTo(size(draw(fx, 20).of(PAL.lumen))[0], 6);
  });
});

describe('§8.4.5 damage spark with the round-2 sizes (answers 6 and 9)', () => {
  it('combo 1-2: lines 0.24 / 0.14 m, 0.04 m wide, 4 ticks, alpha 0.85 falling evenly; white-lumen and violet', () => {
    const fx = struck(), s = draw(fx, 50);
    expect(s.of(PAL.white).length).toBe(2); expect(s.of(PAL.violet).length).toBe(2);
    expect(sides(s.of(PAL.white))[0]).toBeCloseTo(0.24, 6); expect(sides(s.of(PAL.violet))[0]).toBeCloseTo(0.14, 6);
    expect(sides(s.of(PAL.white))[1]).toBeCloseTo(0.04, 6);
    expect(s.of(PAL.white)[0].c[0][3]).toBeCloseTo(0.85, 6);
    expect(draw(fx, 52).of(PAL.white)[0].c[0][3]).toBeCloseTo(0.425, 6);
    expect(draw(fx, 53.9).of(PAL.white).length).toBe(2); expect(draw(fx, 54).n).toBe(0);
  });
  it('combo 3, melee skills and the ult: 0.32 / 0.18 m for 5 ticks', () => {
    for (const [kind, step] of [['attack', 2], ['shadow_thread', 0], ['resonant_knot', 0], ['lumen_loom', 0]] as const) {
      const fx = struck(kind, step), s = draw(fx, 50);
      expect(sides(s.of(PAL.white))[0], kind).toBeCloseTo(0.32, 6); expect(sides(s.of(k2(kind)))[0], kind).toBeCloseTo(0.18, 6);
      expect(draw(fx, 54.9).of(PAL.white).length, kind).toBe(2); expect(draw(fx, 55).of(PAL.white).length, kind).toBe(0);
    }
    function k2(_: string) { return PAL.violet; }
  });
  it('the two lines sit 0.05 m apart across and the short one is shifted 0.03 m along', () => {
    const s = draw(struck(), 50), a = centre(s.of(PAL.white)), b = centre(s.of(PAL.violet));
    const d = [b[0] - a[0], b[1] - a[1]], along = (d[0] + d[1]) * Math.SQRT1_2, across = (d[0] - d[1]) * Math.SQRT1_2;
    expect(Math.abs(across)).toBeCloseTo(0.05, 6); expect(Math.abs(along)).toBeCloseTo(0.03, 6);
  });
  it('line width: 0.04 m, at least 1.5 S px and at most 2.5 S px on screen, never wider than 0.08 m', () => {
    const width = (ppm: number, S = 1) => sides(draw(struck(), 50, { ppm, S }).of(PAL.white))[1];
    expect(width(60)).toBeCloseTo(0.04, 6);            // 2.4 px: inside 1.5..2.5
    expect(width(100)).toBeCloseTo(2.5 / 100, 6);      // 4 px would be too thick: 2.5 px
    expect(width(30)).toBeCloseTo(1.5 / 30, 6);        // 1.2 px would be too thin: 1.5 px
    expect(width(10)).toBeCloseTo(0.08, 6);            // the world cap wins far away
    expect(width(100, 1.25)).toBeCloseTo(2.5 * 1.25 / 100, 6);
  });
  it('far away the pair grows to 6 S / 8 S px but the long line never passes 0.40 / 0.55 m', () => {
    const E = Math.hypot(0.24, 0.05);
    const long = (ppm: number, step = 0) => sides(draw(struck('attack', step), 50, { ppm }).of(PAL.white))[0];
    expect(long(60)).toBeCloseTo(0.24, 6);
    expect(long(20)).toBeCloseTo(0.24 * 6 / (E * 20), 5);   // 4.9 px at base size -> 6 px
    expect(long(5)).toBeCloseTo(0.40, 6);                   // would need x4.9: capped by the 0.40 m long line
    expect(long(5, 2)).toBeCloseTo(0.55, 6);
    const s = draw(struck(), 50, { ppm: 20 }), a = centre(s.of(PAL.white)), b = centre(s.of(PAL.violet));
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeCloseTo(Math.hypot(0.05, 0.03) * 6 / (E * 20), 5); // the gap and the shift grow with it
  });
  it('near the camera the whole point shrinks to 18 S / 24 S px, and a thin piece that would leave that is dropped first', () => {
    const E = Math.hypot(0.24, 0.05), fx = struck();
    expect(sides(draw(fx, 50, { ppm: 400 }).of(PAL.white))[0]).toBeCloseTo(0.24 * 18 / (E * 400), 6);
    expect(fx.last.bits).toBe(3);
    draw(fx, 53.6, { ppm: 400 }); expect(fx.last.bits).toBe(0);
    draw(fx, 53.6, { ppm: 60 }); expect(fx.last.bits).toBe(3);
    expect(sides(draw(struck('attack', 2), 50, { ppm: 400 }).of(PAL.white))[0]).toBeCloseTo(0.32 * 24 / (Math.hypot(0.32, 0.05) * 400), 6);
  });
  it('thin pieces (Medium): three triangles 0.05 x 0.015 m, from 0.04 m out, moving 0.14 m, shrinking to nothing, alpha <= 0.60 (1 - u)', () => {
    const fx = struck(), a = draw(fx, 50).of(PAL.lumen), b = draw(fx, 52).of(PAL.lumen);
    expect(a.length).toBe(3); expect(b.length).toBe(3);
    const long = (t: Tri) => Math.max(...t.p.flatMap((p) => t.p.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))));
    expect(long(a[0])).toBeCloseTo(Math.hypot(0.05, 0.0075), 4); expect(long(b[0])).toBeCloseTo(Math.hypot(0.025, 0.00375), 4);
    expect(a[0].c[0][3]).toBeCloseTo(0.6, 6); expect(b[0].c[0][3]).toBeCloseTo(0.3, 6);
    const c0 = centre(draw(fx, 50).of(PAL.white)), near = (t: Tri) => Math.min(...[0, 1].map((i) => Math.hypot((t.p[1][i === 0 ? 0 : 0] + t.p[2][0]) / 2 - c0[0], (t.p[1][1] + t.p[2][1]) / 2 - c0[1])));
    expect(near(a[0])).toBeCloseTo(0.04, 4); expect(near(b[0])).toBeCloseTo(0.04 + 0.07, 4); // the base of the triangle: 0.04 m out, then + 0.14 u
  });
  it('where it sits: the side of the target facing the player, radius from the shown bounds (not past target.r), else target.r, else 0.45 m; +0.02 m', () => {
    const x = (at: ActorAt) => centre(draw(struck(), 50, { at }).of(PAL.white))[0];
    expect(x(ACT)).toBeCloseTo(2 - 0.47, 6);
    expect(x((id) => (id === 7 ? { x: 2, z: 0, top: 1.2, r: 0.3 } : ACT(id)))).toBeCloseTo(2 - 0.32, 6);
    expect(x((id) => (id === 7 ? { x: 2, z: 0, top: 1.2, r: 0.8, box: [1.5, 2.5, -0.5, 0.5] } : ACT(id)))).toBeCloseTo(2 - 0.52, 6);
    expect(x((id) => (id === 7 ? { x: 2, z: 0, top: 1.2, r: 0.4, box: [0.5, 3.5, -1, 1] } : ACT(id)))).toBeCloseTo(2 - 0.42, 6);
    expect(x((id) => (id === 7 ? { x: 2, z: 0, top: 1.2, box: [1.4, 2.6, -1, 1] } : ACT(id)))).toBeCloseTo(2 - 0.62, 6);
  });
  it('height 0.55 x the shown height within 0.35..1.0 m; a player standing inside the target: the side opposite its facing', () => {
    const fx = struck('attack', 0, false, [hit('attack', 7), hit('attack', 8)]);
    const s = draw(fx, 50).of(PAL.white), a = centre(s.slice(0, 2)), b = centre(s.slice(2, 4)), near7 = a[0] > 1 ? a : b, near8 = a[0] > 1 ? b : a;
    expect(near7[1]).toBeCloseTo(0.55 * 1.2, 6); expect(near8[1]).toBeCloseTo(1.0, 6); expect(near8[2]).toBeLessThan(3);
    const fx2 = new NinjaFxCore(PAL, false);
    fx2.player(49, 2, 0, false); fx2.tick(50); fx2.observe([start('attack', 45, 0), hit('attack', 7)]);
    const c = centre(draw(fx2, 50, { at: (id) => (id === 7 ? { x: 2, z: 0, top: 1.2, fx: 1, fz: 0 } : ACT(id)) }).of(PAL.white));
    expect(c[0]).toBeCloseTo(2 - 0.47, 6);
  });
  it('gold takes the place of the violet line only for a knot hit on a ✦ target', () => {
    const fx = new NinjaFxCore(PAL, false);
    fx.player(49, 0, 0, false); fx.tick(50); fx.observe([start('resonant_knot', 36, 0), hit('resonant_knot', 7, { targetStunnedAtHit: true })]);
    expect(draw(fx, 50).of(PAL.gold).length).toBeGreaterThanOrEqual(2);
    expect(draw(struck('attack', 2, false, [hit('attack', 7, { targetStunnedAtHit: true })]), 50).of(PAL.gold).length).toBe(0);
  });
  it('one point per real hit, at most 6 points on Medium and 3 on Low; Low has the long line only, no pieces, the same length and life', () => {
    for (const low of [false, true]) {
      const evs: SimEvent[] = []; for (let i = 0; i < 9; i++) evs.push(hit('lumen_loom', 7, { pulseIndex: i }));
      const fx = struck('lumen_loom', 0, low, [...evs, evs[0]]), s = draw(fx, 50); // the same hit sent twice is one point
      expect(s.of(PAL.white).length).toBe(low ? 6 : 12);
      expect(s.of(PAL.violet).length).toBe(low ? 0 : 12);
      expect(s.of(PAL.lumen).length).toBe(low ? 0 : 18);
      expect(fx.last.sparks).toBe(low ? 3 : 6);
      expect(sides(s.of(PAL.white))[0]).toBeCloseTo(0.32, 6);
      expect(draw(fx, 54.9).of(PAL.white).length).toBeGreaterThan(0);
    }
  });
  it('nothing is drawn for a point that is not on screen', () => { expect(draw(struck(), 50, { ppm: 0 }).n).toBe(0); });
  it('a swing that hit nothing, an enemy hitting the player, and a hit with no source make no spark', () => {
    const fx = new NinjaFxCore(PAL, false);
    fx.player(49, 0, 0, false); fx.tick(50);
    fx.observe([start('attack', 45, 0), { t: 'attack-pulse', actionId: 1, kind: 'attack', pulseIndex: 0, tick: 50, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent,
      { t: 'hit', target: 1, amount: 5, x: 0, z: 0, crit: false, byPlayer: false }, { t: 'hit', target: 7, amount: 5, x: 2, z: 0, crit: false, byPlayer: true }]);
    expect(draw(fx, 50).n).toBe(0);
  });
});

describe('dodge groove (answer 9), perfect, counter ready', () => {
  const dodged = (low = false) => { const fx = new NinjaFxCore(PAL, low); fx.player(10, 0, 0, false); fx.player(11, 0.5, 0, true); fx.player(12, 1.0, 0, true); fx.player(13, 1.0, 0, true); fx.player(14, 1.4, 0, false); return fx; };
  it('two ribbons along the way really dodged, 0.06 m up: violet outside 0.45 -> 0, a lumen core half as wide 0.80 -> 0, 6 ticks per piece', () => {
    const fx = dodged(), s = draw(fx, 12, { ppm: 30 });
    expect(fx.last.groove).toBe(2);
    const v = s.of(PAL.violet), l = s.of(PAL.lumen);
    expect(v.length).toBe(4); expect(l.length).toBe(4);
    expect(size(v)[0]).toBeCloseTo(1.0, 6); expect(size(v)[1]).toBeCloseTo(0, 6); expect(size(v)[2]).toBeCloseTo(0.10, 6); expect(size(l)[2]).toBeCloseTo(0.05, 6);
    expect(v[0].p[0][1]).toBeCloseTo(0.06, 6);
    expect(Math.max(...v.flatMap((t) => t.c.map((c) => c[3])))).toBeCloseTo(0.45, 6); expect(Math.max(...l.flatMap((t) => t.c.map((c) => c[3])))).toBeCloseTo(0.80, 6);
    expect(Math.min(...l.flatMap((t) => t.c.map((c) => c[3])))).toBeCloseTo(0.80 * (5 / 6), 6); // the piece of tick 11, one tick old
    draw(fx, 17.5, { ppm: 30 }); expect(fx.last.groove).toBe(1);
    draw(fx, 18, { ppm: 30 }); expect(fx.last.groove).toBe(0);
  });
  it('width on screen: min(0.18, max(0.10, 2 S / ppm), 4 S / ppm) metres', () => {
    const w = (ppm: number, S = 1) => size(draw(dodged(), 12, { ppm, S }).of(PAL.violet))[2];
    expect(w(60)).toBeCloseTo(4 / 60, 6);   // 0.10 m would be 6 px: 4 px
    expect(w(30)).toBeCloseTo(0.10, 6);     // 3 px
    expect(w(15)).toBeCloseTo(2 / 15, 6);   // 0.10 m would be 1.5 px: 2 px
    expect(w(5)).toBeCloseTo(0.18, 6);      // the cap wins far away
    expect(w(60, 1.25)).toBeCloseTo(5 / 60, 6);
  });
  it('none on Low, none with reduced motion, none for a point off screen; the perfect diamond stays in all three', () => {
    for (const o of [{ low: true, reduced: false }, { low: false, reduced: true }]) {
      const fx = dodged(o.low);
      fx.tick(12); fx.observe([{ t: 'perfect', x: 0, z: 0 }]);
      const s = draw(fx, 12, { reduced: o.reduced });
      expect(fx.last.groove).toBe(0); expect(fx.last.perfect).toBe(1); expect(s.n).toBe(2);
    }
    const fx = dodged(); draw(fx, 12, { ppm: 0 }); expect(fx.last.groove).toBe(0);
  });
  it('perfect: a lumen diamond 0.28 x 0.28 m, 1.60 m above the player, 0.90 -> 0 in 6 ticks, the same size all the way (Medium too)', () => {
    const fx = new NinjaFxCore(PAL, false);
    fx.tick(30); fx.observe([{ t: 'perfect', x: 0, z: 0 }]);
    const a = draw(fx, 30), b = draw(fx, 33);
    expect(size(a.tris).slice(0, 2).map((v) => +v.toFixed(6))).toEqual([0.28, 0.28]);
    expect(size(b.tris).slice(0, 2).map((v) => +v.toFixed(6))).toEqual([0.28, 0.28]);
    expect(centre(a.tris)[1]).toBeCloseTo(1.6, 6);
    expect(a.tris[0].c[0][3]).toBeCloseTo(0.9, 6); expect(b.tris[0].c[0][3]).toBeCloseTo(0.45, 6);
    expect(draw(fx, 36).n).toBe(0);
  });
  it('counter ready: a lumen stroke 0.24 x 0.035 m, 1.10 m up, 0.12 m in front, only while the sim has it and the player stands', () => {
    const fx = new NinjaFxCore(PAL, false);
    expect(draw(fx, 5).n).toBe(0);
    const s = draw(fx, 5, { pl: { ...ME, counterReady: true } });
    expect(s.n).toBe(2);
    const [w, h] = size(s.tris); expect(w).toBeCloseTo(0.24, 6); expect(h).toBeCloseTo(0.035, 6);
    const c = centre(s.tris); expect(c[1]).toBeCloseTo(1.1, 6); expect(c[2]).toBeCloseTo(0.12, 6);
    expect(s.tris[0].c[0][3]).toBeCloseTo(0.8, 6);
    expect(draw(fx, 5, { pl: { ...ME, counterReady: true, down: true } }).n).toBe(0);
  });
});

describe('DES-010 §11.2 item 2: annotations that must stay readable go to their own sink when the faded crab hides them', () => {
  const setup = () => {
    const fx = new NinjaFxCore(PAL, false);
    fx.observe([{ t: 'mark-set', target: 7, tick: 10 } as SimEvent]);
    fx.tick(30); fx.observe([{ t: 'perfect', x: 0, z: 0 }]);
    fx.player(30, 0, 0, false); fx.player(31, 0.5, 0, true);
    return fx;
  };
  it('the hidden player: the perfect diamond and the counter stroke; the faded target: its mark. Nothing else moves over', () => {
    const fx = setup(), notes = new Sink();
    const s = draw(fx, 31, { ppm: 30, pl: { ...ME, counterReady: true }, notes: { sink: notes, player: true, mark: (id) => id === 7 } });
    expect(notes.of(PAL.lumen).length).toBe(4);   // diamond + stroke
    expect(notes.of(PAL.violet).length).toBe(6);  // the three strokes of the mark on 7
    expect(s.of(PAL.violet).length).toBe(2); expect(s.of(PAL.lumen).length).toBe(2); // the groove stays in the depth-tested batch
    expect(fx.last.notes).toBe(10);
  });
  it('with nothing hidden, everything stays in the one batch', () => {
    const fx = setup(), notes = new Sink();
    const s = draw(fx, 31, { ppm: 30, pl: { ...ME, counterReady: true }, notes: { sink: notes, player: false, mark: () => false } });
    expect(notes.n).toBe(0); expect(s.n).toBe(4 + 6 + 4); expect(fx.last.notes).toBe(0);
  });
});

describe('answer 5: the screen factor S comes from the safe area', () => {
  it('S = clamp(0.85, min(safeW / 844, safeH / 390), 1.25)', () => {
    expect(screenS(844, 390, { l: 0, r: 0, t: 0, b: 0 })).toBe(1);
    expect(screenS(844, 390, { l: 44, r: 44, t: 0, b: 0 })).toBeCloseTo(756 / 844, 6); // 0.8957
    expect(screenS(390, 844, { l: 0, r: 0, t: 47, b: 34 })).toBe(0.85);
    expect(screenS(1600, 900, { l: 0, r: 0, t: 0, b: 0 })).toBe(1.25);
    expect(screenS(1000, 440, { l: 0, r: 0, t: 0, b: 21 })).toBeCloseTo(419 / 390, 6);
  });
});

describe('§8.4.4 camera impulse (answer 8: nothing for a stun or a roar)', () => {
  it('the shape: 0 / 1 / -0.5 / 0.25 / 0 of A at 0 / 0.2 / 0.45 / 0.7 / 1 of 90 ms, straight lines between', () => {
    const c = new CamImpulse(); c.event(100, 1.0);
    const at = (q: number) => c.offset(100 + q * IMPULSE.ticks);
    expect(at(0.2)).toBeCloseTo(1, 6); expect(at(0.45)).toBeCloseTo(-0.5, 6); expect(at(0.7)).toBeCloseTo(0.25, 6);
    expect(at(0.1)).toBeCloseTo(0.5, 6); expect(at(0)).toBe(0); expect(at(1)).toBe(0); expect(at(1.5)).toBe(0);
    expect(IMPULSE.ticks).toBeCloseTo(90 / (1000 / 30), 6);
  });
  it('one impulse: a second event inside it keeps the age and takes the larger A, never above 1.5 px', () => {
    const c = new CamImpulse(); c.event(100, 0.8); c.event(101, 1.5); c.event(101, 9);
    expect(c.offset(100 + 0.2 * IMPULSE.ticks)).toBeCloseTo(1.5, 6);
    expect(c.offset(100 + IMPULSE.ticks)).toBe(0);
  });
  it('a new one starts no sooner than 6 ticks after the last start; one in the quiet time is dropped', () => {
    const c = new CamImpulse(); c.event(100, 1); c.event(104, 1);
    expect(c.offset(104 + 0.2 * IMPULSE.ticks)).toBe(0);
    c.event(106, 1);
    expect(c.offset(106 + 0.2 * IMPULSE.ticks)).toBeCloseTo(1, 6);
  });
  it('Low / reduced motion: always 0', () => { const c = new CamImpulse(); c.event(100, 1.5); expect(c.offset(100.5, false)).toBe(0); });
  it('amplitudes: combo 1 / 2 and the needle 0; combo 3, shadow step, knot, each ult pulse that hit 1.0; perfect 0.8; player hit and pillar 1.5', () => {
    const step = (s: number) => () => s;
    expect(impulseOf(hit('attack', 7), 1, step(0))).toBe(0);
    expect(impulseOf(hit('attack', 7), 1, step(1))).toBe(0);
    expect(impulseOf(hit('attack', 7), 1, step(2))).toBe(1.0);
    expect(impulseOf(hit('echo_needle', 7), 1)).toBe(0);
    for (const k of ['shadow_thread', 'resonant_knot', 'lumen_loom']) expect(impulseOf(hit(k, 7), 1)).toBe(1.0);
    expect(impulseOf({ t: 'perfect', x: 0, z: 0 }, 1)).toBe(0.8);
    expect(impulseOf({ t: 'hit', target: 1, amount: 5, x: 0, z: 0, crit: false, byPlayer: false }, 1)).toBe(1.5);
    expect(impulseOf({ t: 'pillar-break', i: 0 }, 1)).toBe(1.5);
    expect(impulseOf({ t: 'attack-pulse', actionId: 1, kind: 'lumen_loom', pulseIndex: 0, tick: 5, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, 1)).toBe(0); // a pulse that hit nothing
  });
  it('a stun, the intro, a roar and a phase change do not move the camera', () => {
    for (const t of ['boss-stun', 'stun', 'boss-roar', 'boss-phase', 'boss-intro']) expect(impulseOf({ t } as unknown as SimEvent, 1), t).toBe(0);
  });
});
