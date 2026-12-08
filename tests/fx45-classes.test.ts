// DES-045 B1 (team A review 2026-12-09 §1, option ข): the class silhouettes come back with normal blend from the one VFX atlas: the
// mage's star / rune petal arcs / standing rune petal, the knight's curved blade and hexagonal shield, the ranger's arrow. Each one
// replaces a recipe layer; colours V / L / H only (C on a staggered counter, as the recipe). Checked without an engine.
import { describe, it, expect } from 'vitest';
import { R45, RGB, type V3, type C4 } from '../src/seyrin/fx45.ts';
import { FX_CELLS, cellUV, type FxCell } from '../src/render/fxAtlasCells.ts';
import { NinjaFxCore, type FxPal, type FxCam } from '../src/seyrin/ninjaFxCore.ts';
import { LOOKS } from '../src/exp/kaykitFx.ts';
import type { SimEvent } from '../shared/sim/world.ts';

type UV = readonly [number, number] | undefined;
class Sink { tris: { p: V3[]; c: C4[]; uv: UV[] }[] = []; tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4, ua?: UV, ub?: UV, uc?: UV) { this.tris.push({ p: [a, b, c], c: [ca, cb, cc], uv: [ua, ub, uc] }); } }
const PAL: FxPal = { lumen: RGB.L, violet: RGB.V, gold: RGB.G, white: RGB.H, teal: RGB.T, blossom: RGB.P, orchid: RGB.V };
const CAM: FxCam = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
const screen = { S: 1, reduced: false, pxPerM: () => 30, cap: () => 1 };
const at = (id: number) => (id === 9 ? { x: 0, z: 3, top: 1.4, r: 0.5 } : id === 5 ? { x: 0, z: 0, top: 1.8, r: 0.4 } : null);
const PL = { id: 5, fx: 0, fz: 1, counterReady: false, down: false };
const hit = (kind: string, extra: object = {}): SimEvent => ({ t: 'hit', target: 9, amount: 10, x: 0, z: 3, crit: false, byPlayer: true, sourceActionId: 1, sourceActionKind: kind as never, pulseIndex: 0, counterApplied: false, targetStunnedAtHit: false, markConsumed: false, ...extra } as SimEvent);
/** the atlas cell a UV falls in */
const cellOf = (u: UV): FxCell | null => { if (!u) return null; for (const c of FX_CELLS) { const r = cellUV(c); if (u[0] >= r[0] - 1e-6 && u[0] <= r[2] + 1e-6 && u[1] >= r[1] - 1e-6 && u[1] <= r[3] + 1e-6) return c; } return null; };
const cells = (s: Sink) => s.tris.map((t) => cellOf(t.uv[0]));
const core = (look: keyof typeof LOOKS, low = true) => { const c = new NinjaFxCore(PAL, low); c.fx45 = true; c.look = LOOKS[look]; c.player(99, 0, 0, false); return c; };
const near = (a: readonly number[], b: readonly number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
/** the colour lies on a line between two of V / L / H (a gradient inside one layer) or is one of them */
const onVLH = (c: readonly number[]) => {
  const P = [RGB.V, RGB.L, RGB.H];
  for (const a of P) for (const b of P) { let t = 0; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (l > 0) t = Math.max(0, Math.min(1, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1] + (c[2] - a[2]) * d[2]) / l)); if (near(c, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t])) return true; }
  return false;
};
function knot(look: keyof typeof LOOKS, age = 0, extra: object = {}) {
  const c = core(look); c.tick(114);
  c.observe([{ t: 'action-start', id: 1, kind: 'resonant_knot', step: 0, startTick: 100, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent,
    { t: 'attack-pulse', actionId: 1, kind: 'resonant_knot', pulseIndex: 0, tick: 114, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, hit('resonant_knot', extra)]);
  const s = new Sink(); c.draw(s, 114 + age, CAM, at, PL, screen); return { c, s };
}
function spin(look: keyof typeof LOOKS, t = 106) {
  const c = core(look); c.tick(100);
  c.observe([{ t: 'action-start', id: 1, kind: 'spin_slash', step: 0, startTick: 100, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent]);
  const s = new Sink(); c.draw(s, t, CAM, at, PL, screen); return { c, s };
}

describe('B1: the class silhouettes', () => {
  it('the looks name them: mage star / rune / petal, knight blade / shield, ranger arrow; the others keep the recipe', () => {
    expect(LOOKS.mage.s45.sil).toEqual({ basic: 'star', spin: 'rune', knot: 'petal' });
    expect(LOOKS.knight.s45.sil).toEqual({ spin: 'blade', knot: 'shield' });
    expect(LOOKS.ranger.s45.sil).toEqual({ knot: 'arrow' });
    for (const id of ['seyrin', 'barbarian', 'rogue', 'rogue_hooded']) expect(LOOKS[id].s45.sil, id).toBeUndefined();
  });
  it('the numbers are team A\'s (§1 table)', () => {
    const C = R45.cls;
    expect([C.star.cell, C.star.c, C.star.px, C.star.ticks, C.star.a]).toEqual(['star', 'H', 10, 2, 0.8]);
    expect([C.starSparks.c, C.starSparks.n, C.starSparks.w, C.starSparks.len, C.starSparks.ticks, C.starSparks.a]).toEqual(['V', 2, 2, 8, 4, 0.5]);
    expect([C.rune.c, C.rune.w, C.rune.tail, C.rune.a]).toEqual(['V', 6, 5, 0.85]);
    expect([C.petal.cell, C.petal.c, C.petal.w, C.petal.h, C.petal.ticks, C.petal.a]).toEqual(['magic', 'V', 24, 36, 8, 0.65]);
    expect([C.petalCore.cell, C.petalCore.c, C.petalCore.px, C.petalCore.ticks, C.petalCore.a]).toEqual(['star', 'H', 12, 2, 0.9]);
    expect([C.petalSparks.c, C.petalSparks.n, C.petalSparks.len, C.petalSparks.ticks, C.petalSparks.a]).toEqual(['L', 2, 12, 6, 0.55]);
    expect([C.blade.c, C.blade.w, C.blade.tail, C.blade.a]).toEqual(['H', 8, 3, 0.85]);
    expect([C.shield.c, C.shield.c2, C.shield.w, C.shield.h, C.shield.line, C.shield.ticks, C.shield.a]).toEqual(['H', 'L', 18, 22, 3, 4, 0.65]);
    expect([C.arrow.c, C.arrow.c2, C.arrow.w, C.arrow.len, C.arrow.ticks, C.arrow.a]).toEqual(['H', 'L', 8, 32, 8, 0.9]);
  });
  it('mage basic hit: a star where it lands (no flare core, no mark) and 2 violet traces', () => {
    const c = core('mage'); c.tick(100);
    c.observe([{ t: 'action-start', id: 1, kind: 'attack', step: 0, startTick: 95, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, hit('attack')]);
    const s = new Sink(); c.draw(s, 100, CAM, at, PL, screen);
    const cs = cells(s);
    expect(cs.filter((x) => x === 'star').length).toBe(2); // one quad
    expect(cs).not.toContain('flare');
    expect(cs.filter((x) => x === 'trace').length).toBe(4); // 2 traces
    for (const t of s.tris) if (cellOf(t.uv[0]) === 'trace') expect(near(t.c[0], RGB.V)).toBe(true);
    const gone = new Sink(); c.draw(gone, 104, CAM, at, PL, screen); expect(gone.tris.length).toBe(0);
  });
  it('mage skill 1: the two blades are rune petal arcs (the rune cell), violet, no teal under-line', () => {
    const { s } = spin('mage');
    const runes = s.tris.filter((t) => cellOf(t.uv[0]) === 'rune');
    expect(runes.length).toBeGreaterThan(0);
    expect(runes.every((t) => near(t.c[0], RGB.V))).toBe(true);
    expect(s.tris.some((t) => near(t.c[0], RGB.T))).toBe(false);
  });
  it('knight skill 1: a blade 8 px (stroke8), lumen-white, thin at its tail; no disc on the ground', () => {
    const { s } = spin('knight');
    const blade = s.tris.filter((t) => cellOf(t.uv[0]) === 'stroke8' && near(t.c[0], RGB.H));
    expect(blade.length).toBeGreaterThan(0);
    // its width grows from the tail to the head: the first segment is narrower than one near the head
    const w = (t: (typeof blade)[number]) => Math.hypot(t.p[0][0] - t.p[1][0], t.p[0][2] - t.p[1][2]);
    expect(w(blade[0])).toBeLessThan(w(blade[Math.floor(blade.length * 0.8)]));
    expect(s.tris.some((t) => cellOf(t.uv[0]) === 'circle' || cellOf(t.uv[0]) === 'magic')).toBe(false);
  });
  it('mage skill 2: a standing rune petal (magic) 24 x 36 px on the cut instead of the slash, a star core, 2 lumen traces', () => {
    const { s } = knot('mage');
    const cs = cells(s);
    expect(cs.filter((x) => x === 'magic').length).toBe(2);
    expect(cs.filter((x) => x === 'star').length).toBe(2); // the core
    expect(cs).not.toContain('stroke8'); // no slash
    expect(cs).not.toContain('crack'); // no tear under the petal
    const petal = s.tris.filter((t) => cellOf(t.uv[0]) === 'magic').flatMap((t) => t.p);
    const wM = Math.max(...petal.map((p) => p[0])) - Math.min(...petal.map((p) => p[0])), hM = Math.max(...petal.map((p) => p[1])) - Math.min(...petal.map((p) => p[1]));
    expect(hM / wM).toBeCloseTo(36 / 24, 1); // taller than wide (the quad keeps the art's proportions plus its margin)
    expect(Math.min(...petal.map((p) => p[1]))).toBeLessThan(0.15); // its foot is on the ground
    expect(s.tris.filter((t) => cellOf(t.uv[0]) === 'trace').length).toBe(4);
  });
  it('knight skill 2: the slash stays, the glow becomes a hexagonal shield outline (6 sides), H at the top to L at the foot', () => {
    const { s } = knot('knight');
    expect(s.tris.some((t) => cellOf(t.uv[0]) === 'flare' && Math.abs(t.c[0][3] - R45.knot.glow.a) < 1e-6)).toBe(false); // no glow
    const hex = s.tris.filter((t) => cellOf(t.uv[0]) === 'stroke6');
    expect(hex.length).toBe(12); // 6 sides x 2 triangles
    const ys = hex.flatMap((t) => t.p.map((p, i) => ({ y: p[1], c: t.c[i] })));
    const top = ys.reduce((m, v) => (v.y > m.y ? v : m)), foot = ys.reduce((m, v) => (v.y < m.y ? v : m));
    expect(near(top.c, RGB.H)).toBe(true); expect(near(foot.c, RGB.L)).toBe(true);
    expect(s.tris.some((t) => cellOf(t.uv[0]) === 'stroke8' && near(t.c[0], RGB.H))).toBe(true); // the slash
  });
  it('ranger skill 2: an arrow along the attack instead of the crescent, L tail to H head, its tip on the sim range', () => {
    const { s } = knot('ranger', 4);
    const arrow = s.tris.filter((t) => cellOf(t.uv[0]) === 'stroke8');
    expect(arrow.length).toBe(8); // 4 segments
    const zs = arrow.flatMap((t) => t.p.map((p, i) => ({ z: p[2], c: t.c[i] })));
    const tip = zs.reduce((m, v) => (v.z > m.z ? v : m)), tail = zs.reduce((m, v) => (v.z < m.z ? v : m));
    expect(tip.z).toBeLessThanOrEqual(3.2 + 1e-6); expect(tip.z).toBeGreaterThan(3.0); // flown in by T+4
    expect(near(tip.c, RGB.H)).toBe(true); expect(near(tail.c, RGB.L)).toBe(true);
  });
  it('every silhouette is V / L / H only (the counter core C as the recipe), normal blend from the atlas', () => {
    for (const [look, run] of [['mage', () => knot('mage').s], ['knight', () => knot('knight').s], ['ranger', () => knot('ranger').s], ['mage', () => spin('mage').s], ['knight', () => spin('knight').s]] as const) {
      for (const t of run().tris) for (const col of t.c) if (col[3] > 0.004) expect(onVLH(col) || near(col, RGB.T), `${look} ${col}`).toBe(true);
    }
  });
  it('under the fire ult (noUlt) the ult blows draw no second core over the fire\'s own', () => {
    const c = core('knight'); c.noUlt = true; c.tick(106);
    c.observe([hit('lumen_loom')]);
    const s = new Sink(); c.draw(s, 106, CAM, at, PL, screen);
    expect(c.n45.sprites).toBe(0);
  });
});
