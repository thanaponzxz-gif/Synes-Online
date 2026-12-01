// DES-021 §4.2 (owner 2026-12-01 "ทำเอฟเฟกต์ต่อ"): each character's VFX look. Picture only: the same sim events, other colours
// and shapes. Seyrin's look draws exactly what it drew before (checked once against a hash of the old output, docs/design/DES-021 §10).
import { describe, it, expect, beforeAll } from 'vitest';
import { Color, Scene, PerspectiveCamera, type Mesh, type BufferGeometry } from 'three';
import { HUE, LOOKS, lookOf, ground, type Hue } from '../src/exp/kaykitFx.ts';
import { PLAYER_PICKS } from '../src/exp/kaykit.ts';
import { NinjaFxCore, FX, type C4, type V3, type FxCam, type FxPal } from '../src/seyrin/ninjaFxCore.ts';
import { NINJA } from '../shared/data/tuning.ts';
import type { SimEvent } from '../shared/sim/world.ts';

const PALETTE = new Set([0x5cf2e6, 0xa78bfa, 0xff9ec7, 0xffc857, 0x2bb3a3, 0xc6faf6, 0xd395e2]);
const lin = (hex: number): V3 => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const same = (a: ArrayLike<number>, b: V3) => Math.abs(a[0] - b[0]) < 1e-5 && Math.abs(a[1] - b[1]) < 1e-5 && Math.abs(a[2] - b[2]) < 1e-5;

describe('the looks (data)', () => {
  it('every hue is from the Synes palette: never the orange / red of the warnings', () => {
    for (const hex of Object.values(HUE)) { expect(PALETTE.has(hex)).toBe(true); expect([0xff7a1a, 0xff3355]).not.toContain(hex); }
  });
  it('every pick has a look; anything unknown is Seyrin’s', () => {
    for (const p of PLAYER_PICKS) expect(lookOf(p.id)).toBe(LOOKS[p.id]);
    expect(lookOf(null)).toBe(LOOKS.seyrin); expect(lookOf('toString')).toBe(LOOKS.seyrin); expect(lookOf('nobody')).toBe(LOOKS.seyrin);
  });
  it('gold never goes to the ground', () => { expect(ground('gold')).not.toBe('gold'); for (const h of Object.keys(HUE) as Hue[]) if (h !== 'gold') expect(ground(h)).toBe(h); });
});

// ---- ninja-fx (the core): tagged palette, each hue its own red channel
const PAL: FxPal = { lumen: [0.1, 0, 0], violet: [0.2, 0, 0], gold: [0.3, 0, 0], white: [0.4, 0, 0], teal: [0.5, 0, 0], blossom: [0.6, 0, 0], orchid: [0.7, 0, 0] };
const TAG: Record<Hue, number> = { lumen: 0.1, violet: 0.2, gold: 0.3, hi: 0.4, teal: 0.5, blossom: 0.6, orchid: 0.7 };
const CAM: FxCam = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
class Sink { tris: { p: V3[]; c: C4[] }[] = []; tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4) { this.tris.push({ p: [[...a], [...b], [...c]] as V3[], c: [[...ca], [...cb], [...cc]] as C4[] }); } }
const start = (tick: number, step: number): SimEvent => ({ t: 'action-start', id: 1, kind: 'attack', step, startTick: tick, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent);
const swing = (who: string, step: number, two: boolean) => {
  const fx = new NinjaFxCore(PAL, false);
  fx.look = lookOf(who);
  fx.observe([start(100, step)]);
  const hit = NINJA.combo.steps[step].hit;
  for (let k = 0; k <= hit; k += 0.5) fx.blade(100 + k, [k * 0.1, 1, 0], [k * 0.1, 1, 1], ...(two ? [[k * 0.1, 1, -0.2] as V3, [k * 0.1, 1, -1] as V3] : []));
  const s = new Sink(); fx.draw(s, 100 + hit, CAM, () => null); return s;
};

describe('combo trail of each look', () => {
  it.each(Object.keys(LOOKS))('%s: the trail is in the look’s hue (and its rim), over the part of the blade it names', (who) => {
    const L = LOOKS[who].trail, s = swing(who, 0, true);
    const hues = new Set(s.tris.flatMap((t) => t.c.map((c) => c[0])));
    expect([...hues].sort()).toEqual([TAG[L.hue], ...(L.rim ? [TAG[L.rim]] : [])].sort());
    const zs = s.tris.filter((t) => t.c.every((c) => c[0] === TAG[L.hue])).flatMap((t) => t.p.map((p) => p[2]));
    // right-hand blade from z 0 (grip) to z 1 (far end); the left one (z -0.2 .. -1) only for a look with two trails
    expect(Math.max(...zs)).toBeCloseTo(L.reach, 9);
    expect(Math.min(...zs)).toBeCloseTo(L.two ? -0.2 - 0.8 * L.reach : L.from, 9);
  });
  it('a combo step a look skips leaves no trail (the ranger’s bow pose, the hooded rogue’s kick)', () => {
    expect(swing('ranger', 2, false).tris.length).toBe(0);
    expect(swing('rogue_hooded', 2, false).tris.length).toBe(0);
    expect(swing('ranger', 0, false).tris.length).toBeGreaterThan(0);
  });
});

describe('needle and spark of each look', () => {
  it.each(Object.keys(LOOKS))('%s: the needle keeps the sim’s width; its colour and length are the look’s', (who) => {
    const fx = new NinjaFxCore(PAL, false); fx.look = lookOf(who);
    fx.observe([{ t: 'needle-spawn', id: 7, actionId: 1, tick: 105, x: 0, z: 0, dx: 0, dz: 1 } as SimEvent]);
    const s = new Sink(); fx.draw(s, 105, CAM, () => null);
    const xs = s.tris.flatMap((t) => t.p.map((p) => p[0])), zs = s.tris.flatMap((t) => t.p.map((p) => p[2]));
    expect(Math.max(...xs)).toBeCloseTo(NINJA.needle.radius, 9);
    expect(Math.max(...zs)).toBeCloseTo(FX.needle.halfLen * LOOKS[who].shot.len, 9);
    expect(new Set(s.tris.flatMap((t) => t.c.map((c) => c[0])))).toEqual(new Set([TAG[LOOKS[who].shot.head]]));
  });
  it('the rogue’s hit mark is two crossing strokes of one length, on Low too; the others keep the parallel pair', () => {
    const hitAt = (who: string, low: boolean) => {
      const fx = new NinjaFxCore(PAL, low); fx.look = lookOf(who); fx.tick(100);
      fx.observe([start(100, 0), { t: 'hit', byPlayer: true, sourceActionKind: 'attack', sourceActionId: 1, pulseIndex: 0, target: 4, x: 0, z: 3 } as SimEvent]);
      const s = new Sink(); fx.draw(s, 100, CAM, () => ({ x: 0, z: 3, top: 1.2 })); return s;
    };
    const lines = (s: Sink) => s.tris.filter((t) => t.c.some((c) => c[3] > 0) && (t.c[0][0] === TAG.hi || t.c[0][0] === TAG.violet));
    for (const low of [false, true]) {
      const x = lines(hitAt('rogue', low)), pair = lines(hitAt('seyrin', low));
      expect(x.filter((t) => t.c[0][0] === TAG.violet).length).toBe(2); // the crossing stroke
      expect(pair.filter((t) => t.c[0][0] === TAG.violet).length).toBe(low ? 0 : 2); // Low: Seyrin's long line only (§8.4.5)
    }
  });
});

// ---- layered-fx (the module, with a stub view): no gold lying on the ground, no warning colour, under the batch's cap
describe('layered skill VFX of each look', () => {
  let withLayeredFx: typeof import('../src/exp/vfxLayered.ts').withLayeredFx, LFX: { maxTris: number };
  beforeAll(async () => {
    const g = globalThis as Record<string, unknown>;
    g.window ??= globalThis; g.matchMedia ??= () => ({ matches: false });
    ({ withLayeredFx, LFX } = await import('../src/exp/vfxLayered.ts') as never);
  });
  /** a scripted round drawn by the module for one look: 'round' = needle, field, knot, ult one after the other; 'worst' = the field,
   *  the knot, the ult and a needle all on screen at once. `cap` = another batch size, to measure demand */
  const run = (who: string, tier: string, frame: (pos: ArrayLike<number>, col: ArrayLike<number>, n: number) => void, cap?: number, plan: 'round' | 'worst' = 'round') => {
    const at = plan === 'worst' ? { needle: 150, storm: 115, knot: 130, loom: 140 } : { needle: 101, storm: 115, knot: 160, loom: 190 };
    const was = LFX.maxTris; if (cap) LFX.maxTris = cap;
    const scene = new Scene(), camera = new PerspectiveCamera(50, 1.6, 0.1, 100);
    camera.position.set(0, 9, -9); camera.lookAt(0, 0, 2); camera.updateMatrixWorld();
    const fx = withLayeredFx({ scene, camera, q: { tier }, renderer: null } as never, { onRun() {}, afterStep() {}, beforeRender() {}, look: () => who } as never);
    LFX.maxTris = was;
    const w = { tick: 100, player: { x: 0, z: 0 } };
    fx.onRun(w as never);
    const mesh = scene.getObjectByName('layered-fx') as Mesh<BufferGeometry>;
    for (let T = 100; T < 230; T++) {
      w.tick = T + 1;
      const ev: object[] = [];
      const N = at.needle, K = at.knot, L = at.loom;
      if (T === N) ev.push({ t: 'needle-spawn', id: 7, actionId: 1, tick: N, x: 0, z: 0, dx: 0.6, dz: 0.8 });
      if (T > N && T < N + 7) ev.push({ t: 'needle-move', id: 7, x: 0.3 * (T - N), z: 0.4 * (T - N) });
      if (T === N + 7) ev.push({ t: 'needle-despawn', id: 7, reason: 'hit' });
      if (T === at.storm) ev.push({ t: 'action-start', id: 115, kind: 'chime_storm', step: 0, startTick: T, x: 0, z: 0, fx: 0, fz: 1 });
      if (T === at.storm + NINJA.storm.spawnTick) ev.push({ t: 'field-spawn', id: 9, tick: T, x: 0, z: 3 });
      if (T === K) ev.push({ t: 'action-start', id: 160, kind: 'resonant_knot', step: 0, startTick: K, x: 0, z: 0, fx: 0, fz: 1 });
      if (T === K + NINJA.knot.hit) ev.push({ t: 'attack-pulse', actionId: 160, kind: 'resonant_knot', pulseIndex: 0, tick: T, x: 0, z: 0, fx: 0, fz: 1 });
      if (T === L) ev.push({ t: 'action-start', id: 190, kind: 'lumen_loom', step: 0, startTick: L, x: 0, z: 0, fx: 0, fz: 1 });
      for (const [i, k] of NINJA.loom.hits.entries()) if (T === L + k) ev.push({ t: 'attack-pulse', actionId: 190, kind: 'lumen_loom', pulseIndex: i, tick: T, x: 0, z: 0, fx: 0, fz: 1 });
      fx.afterStep(w as never, ev as never);
      for (const alpha of [0.25, 0.75]) {
        fx.beforeRender(w as never, alpha, 1 / 60);
        scene.onBeforeRender(null as never, scene, camera, null as never, null as never, null as never);
        frame(mesh.geometry.attributes.position.array, mesh.geometry.attributes.color.array, mesh.geometry.drawRange.count / 3);
      }
    }
  };
  const GOLD = lin(0xffc857), WARN = [lin(0xff7a1a), lin(0xff3355)];
  /** the most triangles a frame asks for, with a batch big enough to hold them all; a look may add at most 2 % + 64 to Seyrin's
   *  (the mage's pillar on every ult pulse: +42 on Low in the worst case) */
  const demand = (who: string, tier: string, plan: 'round' | 'worst' = 'round') => { let m = 0; run(who, tier, (_p, _c, k) => { m = Math.max(m, k); }, 20000, plan); return m; };
  it.each(Object.keys(LOOKS))('%s: the field, the knot, the ult and a needle all at once fit in the batch (nothing cut, Medium)', (who) => {
    // owner 2026-12-01 "ขยายเพดาน": at 2600 this case cut the layers drawn last (the field's rain, the needle), Seyrin's too
    const need = demand(who, 'medium', 'worst');
    expect(need).toBeGreaterThan(2600);
    expect(need).toBeLessThan(LFX.maxTris);
    let most = 0; run(who, 'medium', (_p, _c, k) => { most = Math.max(most, k); }, undefined, 'worst');
    expect(most).toBe(need);
  });
  it.each(Object.keys(LOOKS).flatMap((w) => [[w, 'medium'], [w, 'low']]))('%s (%s)', (who, tier) => {
    let drawn = 0, most = 0, warn = 0, goldDown = 0;
    run(who, tier, (pos, col, n) => {
      drawn += n; most = Math.max(most, n);
      for (let i = 0; i < n; i++) {
        const lowY = pos[i * 9 + 1] < 0.25 && pos[i * 9 + 4] < 0.25 && pos[i * 9 + 7] < 0.25;
        for (let v = 0; v < 3; v++) {
          const k = i * 12 + v * 4, c = [col[k], col[k + 1], col[k + 2]];
          if (same(c, WARN[0]) || same(c, WARN[1])) warn++;
          if (lowY && col[k + 3] > 0 && same(c, GOLD)) goldDown++;
        }
      }
    });
    expect(warn).toBe(0);
    expect(goldDown, `${who}: gold on the ground`).toBe(0);
    expect(drawn).toBeGreaterThan(0);
    expect(most, `${who}: the round fits in the batch`).toBeLessThan(LFX.maxTris);
    expect(demand(who, tier), `${who}: asks for more than Seyrin`).toBeLessThanOrEqual(demand('seyrin', tier) * 1.02 + 64);
    expect(demand(who, tier, 'worst'), `${who}: asks for more than Seyrin`).toBeLessThanOrEqual(demand('seyrin', tier, 'worst') * 1.02 + 64);
  });
});
