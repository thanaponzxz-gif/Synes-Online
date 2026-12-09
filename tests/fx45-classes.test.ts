// DES-045 B1 (team A review 2026-12-09 §1, option ข): the class silhouettes come back with normal blend from the one VFX atlas: the
// mage's star / rune petal arcs / standing rune petal, the knight's curved blade and hexagonal shield, the ranger's arrow. Each one
// replaces a recipe layer; colours V / L / H only (C on a staggered counter, as the recipe). Checked without an engine.
import { describe, it, expect } from 'vitest';
import { R45, RGB, CUT, cutUV, type V3, type C4, type Pc } from '../src/seyrin/fx45.ts';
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
    expect(LOOKS.seyrin.s45.sil).toBeUndefined();
    expect([LOOKS.barbarian.s45.sil, LOOKS.rogue.s45.sil, LOOKS.rogue_hooded.s45.sil]).toEqual([{ cls: 'axe' }, { cls: 'twin' }, { cls: 'stub' }]);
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

// team A 2026-12-09 (REVIEW-teamA-2026-12-09-vfx-silhouettes-3-classes.md): the barbarian, rogue and hooded rogue get their own pieces in
// all four slots (basic, skills 1-3), V / L / H / T / P only, never gold; each replaces the recipe's stroke / core / glow / trace / rune.
type Look3 = 'barbarian' | 'rogue' | 'rogue_hooded';
const L3: readonly Look3[] = ['barbarian', 'rogue', 'rogue_hooded'];
const VLHTP = [RGB.V, RGB.L, RGB.H, RGB.T, RGB.P];
const palOnly = (col: readonly number[]) => VLHTP.some((p) => near(col, p));
const colsOf = (s: Sink, cell: FxCell) => s.tris.filter((t) => cellOf(t.uv[0]) === cell);
function basic3(look: Look3, step = 0, age = 0, low = true) {
  const c = core(look, low); c.tick(100);
  c.observe([{ t: 'action-start', id: 1, kind: 'attack', step, startTick: 95, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, hit('attack')]);
  const s = new Sink(); c.draw(s, 100 + age, CAM, at, PL, screen); return { c, s };
}
function spin3(look: Look3, t: number, low = true, hits = true) {
  const c = core(look, low); c.tick(100);
  c.observe([{ t: 'action-start', id: 1, kind: 'spin_slash', step: 0, startTick: 100, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent]);
  if (t >= 106) { c.tick(106); c.observe([{ t: 'attack-pulse', actionId: 1, kind: 'spin_slash', pulseIndex: 0, tick: 106, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, ...(hits ? [hit('spin_slash')] : [])]); }
  const s = new Sink(); c.draw(s, t, CAM, at, PL, screen); return { c, s };
}
function knot3(look: Look3, age = 0, extra: object = {}, hits = true, low = true) {
  const c = core(look, low); c.tick(114);
  c.observe([{ t: 'action-start', id: 1, kind: 'resonant_knot', step: 0, startTick: 100, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent,
    { t: 'attack-pulse', actionId: 1, kind: 'resonant_knot', pulseIndex: 0, tick: 114, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, ...(hits ? [hit('resonant_knot', extra)] : [])]);
  const s = new Sink(); c.draw(s, 114 + age, CAM, at, PL, screen); return { c, s };
}
function field3(look: Look3, age = 0, low = true) {
  const c = core(look, low); c.tick(300);
  c.observe([{ t: 'field-spawn', id: 3, actionId: 7, tick: 300, x: 0, z: 0, r: 3 } as SimEvent, { ...hit('chime_storm'), sourceActionId: 7 } as SimEvent]);
  const s = new Sink(); c.draw(s, 300 + age, CAM, at, PL, screen); return { c, s };
}
const slots = (look: Look3, low = true) => [basic3(look, 0, 0, low).s, spin3(look, 106, low).s, knot3(look, 0, {}, true, low).s, field3(look, 0, low).s];

describe('B1 three classes (team A 2026-12-09): barbarian, rogue, hooded rogue', () => {
  it('the numbers are team A\'s (§2 table)', () => {
    const T = R45.cls, row = (p: Pc) => [p.cut, p.c, p.c2 ?? null, p.w, p.len, p.ticks, p.a, p.gap ?? null, p.deg ?? null];
    expect(row(T.axe.basic)).toEqual(['axe', 'T', null, 10, 30, 3, 0.8, null, null]);
    expect([T.axe.basicCore.cell, T.axe.basicCore.c, T.axe.basicCore.px, T.axe.basicCore.ticks, T.axe.basicCore.a]).toEqual(['flare', 'H', 8, 2, 0.85]);
    expect([T.axe.basicDust.cell, T.axe.basicDust.c, T.axe.basicDust.px, T.axe.basicDust.ticks, T.axe.basicDust.a, T.dustAt]).toEqual(['smoke7', 'T', 18, 4, 0.12, 2]);
    expect(row(T.axe.spin)).toEqual(['axe', 'T', null, 10, 30, 3, 0.85, null, null]);
    expect([T.axe.spinCore.px, T.axe.spinCore.a, T.axe.spinDust.px, T.axe.spinDust.ticks]).toEqual([10, 0.9, 20, 4]);
    expect(row(T.axe.knot)).toEqual(['axe', 'T', null, 10, 32, 8, 0.9, null, null]);
    expect([T.axe.knotCore.px, T.axe.knotCore.a, T.axe.knotDust.px, T.axe.knotDust.ticks]).toEqual([12, 0.9, 24, 6]);
    expect(row(T.axe.field)).toEqual(['axe', 'T', null, 10, 24, 0, 0.65, null, null]);
    expect(row(T.axe.fieldHit)).toEqual(['axe', 'H', null, 10, 18, 2, 0.8, null, null]);
    expect([T.axe.ring.c, T.axe.ring.w, T.axe.ring.ticks, T.axe.ring.a]).toEqual(['L', 3, 6, 0.25]);
    expect(row(T.twin.basic)).toEqual(['crescent', 'P', 'V', 6, 18, 3, 0.8, 6, null]);
    expect(row(T.twin.basicX)).toEqual(['scratch', 'P', 'V', 6, 16, 2, 0.8, null, 60]);
    expect(row(T.twin.spin)).toEqual(['crescent', 'P', 'V', 6, 18, 3, 0.85, 6, null]);
    expect(row(T.twin.spinX)).toEqual(['scratch', 'P', 'V', 6, 16, 2, 0.85, null, 60]);
    expect(row(T.twin.knot)).toEqual(['crescent', 'P', 'V', 8, 24, 8, 0.9, null, 60]);
    expect(row(T.twin.knotX)).toEqual(['scratch', 'P', 'V', 6, 18, 2, 0.9, null, 60]);
    expect(row(T.twin.field)).toEqual(['crescent', 'P', 'V', 6, 18, 0, 0.65, 6, null]);
    expect(row(T.twin.fieldX)).toEqual(['scratch', 'P', 'V', 6, 16, 2, 0.8, null, 60]);
    expect([T.twin.ring.c, T.twin.ring.a, T.stub.ring.c, T.stub.ring.a]).toEqual(['V', 0.25, 'V', 0.25]);
    expect(row(T.stub.basic)).toEqual(['crescent', 'V', null, 8, 18, 3, 0.8, null, null]);
    expect(row(T.stub.basicHit)).toEqual(['stub', 'H', null, 8, 12, 2, 0.85, null, null]);
    expect(row(T.stub.spin)).toEqual(['stub', 'V', null, 8, 12, 3, 0.85, null, null]);
    expect(row(T.stub.spinHit)).toEqual(['stub', 'H', null, 8, 12, 2, 0.9, null, null]);
    expect(row(T.stub.knot)).toEqual(['stub', 'V', null, 8, 12, 8, 0.9, null, null]);
    expect(row(T.stub.knotBar)).toEqual(['stub', 'H', null, 6, 12, 2, 0.9, null, null]);
    expect(row(T.stub.field)).toEqual(['stub', 'V', null, 8, 12, 0, 0.65, 8, null]);
    expect(row(T.stub.fieldHit)).toEqual(['stub', 'H', null, 8, 12, 2, 0.8, null, null]);
    expect(T.points).toBe(4);
  });
  it('the cuts stay inside their cells (slash_02, scratch_01, trace_04) and the axe is the crescent cut short at its front', () => {
    for (const id of ['crescent', 'axe', 'scratch', 'stub'] as const) for (const q of [0, 1]) for (const w of [0, 1]) expect(cellOf(cutUV(CUT[id], q, w)), id).toBe(CUT[id].cell);
    expect(CUT.axe.o).toEqual(CUT.crescent.o); expect(CUT.axe.a[0]).toBeLessThan(CUT.crescent.a[0]);
  });
  it('every slot is V / L / H / T / P only and never gold, a ✦ / counter skill 2 too', () => {
    for (const look of L3) {
      const all = [...slots(look), knot3(look, 0, { targetStunnedAtHit: true, counterApplied: true }).s, knot3(look, 1, { targetStunnedAtHit: true }).s];
      for (const s of all) { expect(s.tris.length, look).toBeGreaterThan(0); for (const t of s.tris) for (const col of t.c) if (col[3] > 0.004) expect(palOnly(col), `${look} ${col}`).toBe(true); }
    }
  });
  it('the table pieces replace the recipe: no streaks, star, glow, rune or magic; no flare for the rogue / hooded', () => {
    for (const look of L3) for (const s of slots(look)) {
      const cs = cells(s);
      for (const bad of ['star', 'rune', 'magic', 'crack'] as const) expect(cs, `${look} ${bad}`).not.toContain(bad);
      if (look !== 'rogue_hooded') expect(cs, look).not.toContain('trace'); // the hooded's own cut is trace_04; nobody gets streaks
      if (look !== 'barbarian') expect(cs, look).not.toContain('flare');
      expect(s.tris.some((t) => cellOf(t.uv[0]) === 'flare' && Math.abs(t.c[0][3] - R45.knot.glow.a) < 1e-6), look).toBe(false); // no glow
    }
  });
  it('Medium draws the same pieces as Low (no extra smoke or streaks)', () => {
    for (const look of L3) { const lo = slots(look, true), me = slots(look, false); for (let i = 0; i < lo.length; i++) expect(me[i].tris.length, `${look} slot ${i}`).toBe(lo[i].tris.length); }
  });
  it('barbarian basic: one cut axe head (T) and a flare core at H; dust (T .12) only from H+2 to H+5; gone at H+6', () => {
    const h = basic3('barbarian').s;
    expect(colsOf(h, 'slash').length).toBe(2); expect(colsOf(h, 'flare').length).toBe(2); expect(colsOf(h, 'smoke7').length).toBe(0);
    expect(colsOf(h, 'slash').every((t) => near(t.c[0], RGB.T))).toBe(true);
    const d2 = basic3('barbarian', 0, 2).s;
    expect(colsOf(d2, 'flare').length).toBe(0); expect(colsOf(d2, 'slash').length).toBe(2); expect(colsOf(d2, 'smoke7').length).toBe(2);
    expect(colsOf(d2, 'smoke7')[0].c[0][3]).toBeCloseTo(0.12, 6);
    expect(colsOf(basic3('barbarian', 0, 3).s, 'slash').length).toBe(0);
    expect(basic3('barbarian', 0, 6).s.tris.length).toBe(0);
  });
  it('rogue basic: two crescents (P, V) and an X of two scratch lines (P, V); the X lasts 2 ticks, the crescents 3', () => {
    const h = basic3('rogue').s;
    expect(colsOf(h, 'slash').length).toBe(4); expect(colsOf(h, 'scratch').length).toBe(4);
    for (const cell of ['slash', 'scratch'] as const) { const cs = colsOf(h, cell); expect(cs.some((t) => near(t.c[0], RGB.P))).toBe(true); expect(cs.some((t) => near(t.c[0], RGB.V))).toBe(true); }
    const a2 = basic3('rogue', 0, 2).s;
    expect(colsOf(a2, 'scratch').length).toBe(0); expect(colsOf(a2, 'slash').length).toBe(4);
    expect(basic3('rogue', 0, 3).s.tris.length).toBe(0);
  });
  it('hooded basic: the knife steps get a violet crescent, the kick none; every hit a flat-headed H stroke, no flare, no bolt', () => {
    const knife = basic3('rogue_hooded', 0).s, kick = basic3('rogue_hooded', 2).s;
    expect(colsOf(knife, 'slash').length).toBe(2); expect(colsOf(knife, 'slash').every((t) => near(t.c[0], RGB.V))).toBe(true);
    expect(colsOf(kick, 'slash').length).toBe(0);
    for (const s of [knife, kick]) { expect(colsOf(s, 'trace').length).toBe(2); expect(colsOf(s, 'trace').every((t) => near(t.c[0], RGB.H))).toBe(true); }
  });
  it('skill 1: nothing before the first pulse; at a pulse the class pieces on both sides, the pulse ring in the class colour .25', () => {
    for (const look of L3) {
      const before = spin3(look, 104).s;
      expect(before.tris.some((t) => ['slash', 'trace', 'stroke6', 'stroke8', 'stroke10'].includes(cellOf(t.uv[0]) ?? '')), look).toBe(false);
      const s = spin3(look, 107).s, ring = colsOf(s, 'ring');
      expect(ring.length, look).toBeGreaterThan(0);
      expect(ring.every((t) => near(t.c[0], RGB[R45.cls[look === 'barbarian' ? 'axe' : look === 'rogue' ? 'twin' : 'stub'].ring.c]) && t.c[0][3] <= 0.25 + 1e-6), look).toBe(true);
    }
    expect(spin3('barbarian', 106).c.n45.strokes).toBe(2 + 1); // two axe heads + the pulse ring
    expect(spin3('rogue', 106).c.n45.strokes).toBe(4 + 1); // two crescents a side
    expect(spin3('rogue_hooded', 106).c.n45.strokes).toBe(2 + 1);
    const late = spin3('barbarian', 109).s; // 3 ticks after the pulse: the axe heads are gone
    expect(colsOf(late, 'slash').length).toBe(0);
    // a miss: the pieces still draw, no core / X / stroke mark
    const miss = spin3('rogue', 106, true, false).s;
    expect(colsOf(miss, 'slash').length).toBeGreaterThan(0); expect(colsOf(miss, 'scratch').length).toBe(0);
  });
  it('skill 2: the axe head along the cleave with a flare core; the rogue\'s V and X; the hooded\'s bolt ending at the hit with its cross-bar', () => {
    const ax = knot3('barbarian').s;
    expect(colsOf(ax, 'slash').length).toBe(2); expect(colsOf(ax, 'flare').length).toBe(2);
    const zs = colsOf(ax, 'slash').flatMap((t) => t.p.map((p) => p[2]));
    expect(Math.max(...zs)).toBeLessThan(3.2); // inside the cone (range 3.2 in front of the player at the origin)
    const tw = knot3('rogue').s;
    expect(colsOf(tw, 'slash').length).toBe(4); expect(colsOf(tw, 'scratch').length).toBe(4);
    const hd = knot3('rogue_hooded').s, tr = colsOf(hd, 'trace');
    expect(tr.length).toBe(4); // the bolt (V) and the bar (H)
    expect(tr.some((t) => near(t.c[0], RGB.V))).toBe(true); expect(tr.some((t) => near(t.c[0], RGB.H))).toBe(true);
    const bar2 = knot3('rogue_hooded', 2).s; // the bar is gone at H+2, the bolt stays 8 ticks
    expect(colsOf(bar2, 'trace').length).toBe(2); expect(colsOf(bar2, 'trace').every((t) => near(t.c[0], RGB.V))).toBe(true);
    const miss = knot3('rogue_hooded', 0, {}, false).s; // a miss: the bolt along the facing, no bar
    expect(colsOf(miss, 'trace').length).toBe(2); expect(colsOf(miss, 'trace').every((t) => near(t.c[0], RGB.V))).toBe(true);
    expect(knot3('barbarian', 0, {}, false).s.tris.filter((t) => cellOf(t.uv[0]) === 'flare').length).toBe(0); // a miss has no core
  });
  it('skill 3: the class pieces replace the rune ring and stay still; the edge in the class colour .25; hit marks in place of the star', () => {
    const ax = field3('barbarian').s;
    expect(colsOf(ax, 'slash').filter((t) => near(t.c[0], RGB.T)).length).toBe(2 * 6 * 2); // two axe heads x 6 segments x 2 triangles
    expect(colsOf(ax, 'slash').filter((t) => near(t.c[0], RGB.H)).length).toBe(2); // the hit mark
    const tw = field3('rogue').s;
    expect(colsOf(tw, 'slash').length).toBe(4 * 12); expect(colsOf(tw, 'scratch').length).toBe(4);
    const hd = field3('rogue_hooded').s;
    expect(colsOf(hd, 'trace').filter((t) => near(t.c[0], RGB.V)).length).toBe(4); // one pair of blunt strokes
    expect(colsOf(hd, 'trace').filter((t) => near(t.c[0], RGB.H)).length).toBe(2);
    for (const look of L3) {
      const a = field3(look, 4).s, b = field3(look, 12).s; // the same place later (no turn)
      const pa = colsOf(a, look === 'rogue_hooded' ? 'trace' : 'slash').filter((t) => !near(t.c[0], RGB.H)).map((t) => t.p), pb = colsOf(b, look === 'rogue_hooded' ? 'trace' : 'slash').map((t) => t.p);
      expect(pb).toEqual(pa);
      expect(colsOf(a, 'ring').every((t) => t.c[0][3] <= 0.25 + 1e-6)).toBe(true);
      const rMax = Math.max(...a.tris.flatMap((t) => t.p.map((p) => Math.hypot(p[0], p[2])))); expect(rMax, look).toBeLessThanOrEqual(3 + 1e-6);
    }
  });
  it('at most 4 hit points at once on Medium for these classes (6 for the others)', () => {
    const run = (look: keyof typeof LOOKS) => {
      const c = core(look, false); c.tick(100);
      const many = (i: number): (typeof at extends (id: number) => infer R ? R : never) => ({ x: i - 3, z: 3, top: 1.4, r: 0.4 });
      c.observe([{ t: 'action-start', id: 1, kind: 'attack', step: 0, startTick: 95, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, ...[10, 11, 12, 13, 14, 15].map((id, i) => ({ ...hit('attack'), target: id, x: i - 3 } as SimEvent))]);
      c.draw(new Sink(), 100, CAM, (id) => (id >= 10 ? many(id - 10) : at(id)), PL, screen); return c.last.sparks;
    };
    expect(run('rogue')).toBe(4); expect(run('rogue_hooded')).toBe(4); expect(run('barbarian')).toBe(4);
    expect(run('knight')).toBe(6);
  });
});
