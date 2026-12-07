// Lane stage2-dressing (owner 2026-12-05 "สั่งการให้ทำ asset ด่าน 2"): the stage-2 frost lake dressed with forest_v1 models (frostDress.ts).
// Picture only. These checks run the placement on the real frost level with the frost scatter's own kit pieces (roam.ts) and stand-in
// model sizes:
//   - every kit tree / rock / bush / flower patch gets a set model on its own spot (nothing else of the layout moves)
//   - nothing solid stands on walkable ground, except set models on kit spots the scatter already used (the sim's collision circles)
//   - nothing (but the camp props on their collision props) stands on a painted trail; added pieces keep off the open ice, the
//     frozen river, the arena ring, the gateways and the spring
//   - the same seed gives the same plan; Low uses only the light pines and fewer small plants; the colours avoid the warning colours
// The sim's level data is untouched (ninjaGolden.test.ts keeps the fingerprints).
import { describe, it, expect } from 'vitest';
import { BoxGeometry, MeshLambertMaterial, Matrix4, Quaternion, Euler, Vector3, type InstancedMesh } from 'three';
import { planFrostDress, buildFrostDress, frostTakes, FROST_DRESS, type KitSlot } from '../src/render/frostDress.ts';
import { RIVER, frostArena } from '../src/render/frost.ts';
import { roamScatter, frostScatter } from '../src/render/roam.ts';
import { prng } from '../src/render/envArt.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../shared/data/ninjaStage2.ts';
import type { ForestSet } from '../src/render/forest.ts';
import type { Shape } from '../shared/data/level.ts';

const L = NINJA_STAGE2_FROST_LEVEL;
const KEYS = ['pine', 'pine_w', 'pine_b', 'pine_sm', 'bush_r', 'fl_purple', 'grass_t', 'grass_s', 'rock_a', 'rock_b', 'rock_c', 'rock_k', 'rock_t', 'log_l',
  'shard_a', 'shard_b', 'p_tent', 'p_tent_s', 'p_fence', 'p_sign', 'p_logs', 'p_pot', 'p_stump', 'p_bed', 'p_ring'];
const dims = () => new Map(KEYS.map((k) => [k, { h: 1, r: 0.5, lx: 1, lz: 1 }]));
const shapeD = (s: Shape, x: number, z: number) => {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
  const abx = s.bx - s.ax, abz = s.bz - s.az, k = Math.max(0, Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(x - (s.ax + abx * k), z - (s.az + abz * k)) - s.r;
};
const sdf = (shapes: Shape[]) => (x: number, z: number) => Math.min(...shapes.map((s) => shapeD(s, x, z)));
const field = sdf(L.walkable), path = sdf(L.paths);
/** the kit model sizes the view measures (envArt propDims of synes_kit, frost stage) */
const KIT_DIMS: Record<string, { r: number; h: number }> = { tree_pine: { r: 1.3, h: 4.1 }, rock_a: { r: 0.98, h: 1.02 }, rock_b: { r: 0.87, h: 0.68 }, bush: { r: 0.73, h: 0.88 }, flower_patch: { r: 0.4, h: 0.34 } };
/** the frost scatter's kit pieces, as view.ts collects them (roamScatter + frostScatter, frost tone tree mix) */
function kitSlots(dens: number): KitSlot[] {
  const out: KitSlot[] = [];
  const add = (name: string, x: number, z: number, s: number, rot: number) => {
    if (!frostTakes(name)) return;
    out.push({ name, m: new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromEuler(new Euler(0, rot, 0)), new Vector3(s, s, s)), ...(KIT_DIMS[name] ?? { r: 0.5, h: 1 }) });
  };
  let rs = 3 * 9301 + 49297; const rnd = () => ((rs = (rs * 9301 + 49297) % 233280) / 233280);
  roamScatter({ L, bounds: L.bounds, dens, rnd, add, field, path, treeMix: ['tree_pine'], frost: { river: RIVER } });
  frostScatter({ L, rnd: prng(3 * 733 + 1), field, river: RIVER, add });
  return out;
}
const plan = (low: boolean) => planFrostDress({ dims: dims(), L, field, path, seed: 3, low, kit: kitSlots(low ? 0.45 : 0.8) });
const pos = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);

describe('stage 2 frost lake dressing (frostDress.ts)', () => {
  const med = plan(false), low = plan(true);

  it('draws every kit tree / rock / bush / flower patch with a set model on the same spot', () => {
    const kit = kitSlots(0.8);
    expect(kit.length).toBeGreaterThan(80);
    for (const s of kit) {
      const p = pos(s.m), hit = med.some((it) => it.kit && Math.hypot(pos(it.m).x - p.x, pos(it.m).z - p.z) < (s.name === 'bush' || s.name === 'flower_patch' ? 1.6 : 1e-6));
      expect(hit, `${s.name} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
    }
    // every kit tree becomes a pine of the set (Medium: four kinds; Low: the two light ones)
    expect(new Set(med.filter((it) => it.caster === 'tree').map((it) => it.k))).toEqual(new Set(['pine', 'pine_w', 'pine_b', 'pine_sm']));
    expect([...new Set(low.filter((it) => it.caster === 'tree').map((it) => it.k))].sort()).toEqual(['pine', 'pine_w']);
  });

  it('puts nothing solid on walkable ground but on kit spots, and nothing on a trail but the camp props', () => {
    for (const items of [med, low]) for (const it of items) {
      const p = pos(it.m);
      if (it.k.startsWith('p_')) { expect(Math.hypot(p.x, p.z), it.k).toBeLessThan(9); continue; } // the camp, on its collision props (stage 1's spots)
      if (!it.small && !it.kit) expect(field(p.x, p.z), `${it.k} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThanOrEqual(FROST_DRESS.edge[0] - 0.5);
      if (!it.kit) expect(path(p.x, p.z), `${it.k} on a trail at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(0);
      if (it.small && !it.kit) { const h = new Vector3().setFromMatrixScale(it.m).y; expect(h, it.k).toBeLessThan(0.75); } // walk-through height (stand-in models are 1 m)
    }
  });

  it('keeps the added pieces off the open ice, the river, the arena ring, the gateways and the spring', () => {
    const ar = frostArena(L)!;
    for (const it of [...med, ...low]) {
      if (it.kit || it.k.startsWith('p_')) continue;
      const p = pos(it.m), at = `${it.k} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
      expect(Math.hypot(p.x - ar.x, p.z - ar.z), at).toBeGreaterThan(ar.r + 6);
      expect(p.z > RIVER.z0 - 0.4 && p.z < RIVER.z1 + 0.4, at).toBe(false);
      expect(Math.hypot(p.x - L.spring.x, p.z - L.spring.z), at).toBeGreaterThan(L.spring.r + 0.3);
      for (const g of L.gates) expect(Math.abs((p.x - g.x) * g.dirx + (p.z - g.z) * g.dirz) < g.width / 2 + 0.5 && Math.abs((p.x - g.x) * g.dirz - (p.z - g.z) * g.dirx) < 1.0, at).toBe(false);
    }
  });

  it('is the same for the same seed; Low has fewer small plants', () => {
    const again = plan(false);
    expect(again.length).toBe(med.length);
    again.forEach((it, i) => { expect(it.k).toBe(med[i].k); expect(it.m.equals(med[i].m)).toBe(true); });
    const small = (a: typeof med) => a.filter((it) => it.k === 'grass_s' || it.k === 'grass_t' || it.k === 'fl_purple').length;
    expect(small(low)).toBeLessThan(small(med) * 0.8);
    expect(low.some((it) => it.k === 'grass_t')).toBe(false); // the heavy tuft (516 tris) only from Medium up
    expect(med.filter((it) => it.k === 'log_l').length).toBe(FROST_DRESS.logs);
  });

  it('uses no warning colour (#FF7A1A / #FF3355)', () => {
    const hexes = [FROST_DRESS.straw.base, FROST_DRESS.straw.tip, FROST_DRESS.heather, FROST_DRESS.shard.ice, FROST_DRESS.shard.lumen];
    for (const h of hexes) { expect(h).not.toBe(0xff7a1a); expect(h).not.toBe(0xff3355); }
  });

  it('builds one instanced mesh per model part with casters for trees and rocks', () => {
    const parts = new Map(), geo = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    for (const k of KEYS) { const tree = k.startsWith('pine'); parts.set(k, (tree ? ['Bark', 'Leaves'] : ['m']).map((n) => { const m = new MeshLambertMaterial(); m.name = n; return { geometry: geo, material: m, matrix: new Matrix4(), look: 'small' }; })); }
    const b = buildFrostDress({ set: { parts, dims: dims() } as ForestSet, L, field, path, seed: 3, low: false, kit: kitSlots(0.8), fade: (m) => m.clone() });
    const meshes = b.group.children as InstancedMesh[];
    expect(meshes.every((m) => m.isInstancedMesh && m.name.startsWith('frost_'))).toBe(true);
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBeGreaterThanOrEqual(b.items); // trees: two parts each
    expect(b.casters.filter((c) => c.kind === 'tree').length).toBe(med.filter((it) => it.caster === 'tree').length);
    b.dispose();
  });
});
