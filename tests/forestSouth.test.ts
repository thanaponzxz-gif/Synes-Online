// Lane stage1-forest (owner 2026-12-04, ADR-022 "ทำต่อจากเดิม"): the stage-1 forest reaches past the clearing to the boss arena's edge.
// Picture only. These checks build the forest with stand-in models (one box per part) on the real stage-1 level:
//   - the camp -> clearing part is the same with or without the stretch past the clearing (every instance matrix and tint, the casters)
//   - past the clearing nothing stands in the arena ring (+ pad), on the spring's basin, in a gateway, or south of FOREST_SOUTH.zEnd
//   - nothing solid-looking stands on walkable ground, except forest models on the sim's own collision circles
//   - the painted trail stays on walkable ground; the sim's level data is untouched (ninjaGolden.test.ts keeps the fingerprints)
import { describe, it, expect } from 'vitest';
import { BoxGeometry, MeshLambertMaterial, Matrix4, Vector3, type InstancedMesh } from 'three';
import { buildForest, forestCovers, forestSouthTrail, FOREST, FOREST_SOUTH, type ForestSet } from '../src/render/forest.ts';
import { NINJA_LEVEL } from '../shared/data/ninjaStage.ts';
import type { Shape } from '../shared/data/level.ts';

const L = NINJA_LEVEL;
const KINDS = ['tree_a', 'tree_b', 'tree_c', 'tree_s', 'birch', 'pine', 'pine_w', 'bush_r', 'bush_rf', 'bush_lf', 'bush_low', 'fl_pink', 'fl_purple', 'fl_blue', 'fl_white',
  'grass_t', 'grass_s', 'fern_a', 'fern_b', 'rock_t', 'bridge', 'p_tent', 'p_tent_s', 'p_fence', 'p_sign', 'p_logs', 'p_pot', 'p_stump', 'p_bed', 'p_ring',
  'log_l', 'mush_g', 'mush_t', 'stones', 'rock_a', 'rock_b', 'rock_c', 'rock_k'];
/** stand-in set: trees get a bark and a leaf part (as the real ones), everything else one part; 1 m boxes */
function fakeSet(): ForestSet {
  const parts = new Map(), dims = new Map(), geo = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  for (const k of KINDS) {
    const tree = /^(tree|birch|pine)/.test(k), mats = tree ? ['bark', 'leaf'] : ['m'];
    parts.set(k, mats.map((n) => { const m = new MeshLambertMaterial(); m.name = n; return { geometry: geo, material: m, matrix: new Matrix4(), look: tree ? (n === 'bark' ? 'bark' : 'leaf') : 'small' }; }));
    dims.set(k, { h: 1, r: 0.5, lx: 1, lz: 1 });
  }
  return { parts, dims } as ForestSet;
}
const shapeD = (s: Shape, x: number, z: number) => {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
  const abx = s.bx - s.ax, abz = s.bz - s.az, k = Math.max(0, Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(x - (s.ax + abx * k), z - (s.az + abz * k)) - s.r;
};
const sdf = (shapes: Shape[]) => (x: number, z: number) => Math.min(...shapes.map((s) => shapeD(s, x, z)));
const field = sdf(L.walkable), path = sdf(L.paths);
const build = (south: boolean, low = false) => buildForest({ set: fakeSet(), L, field, path, seed: 3, dens: low ? 0.45 : 0.8, low, south, fade: (m) => m.clone() });
/** every instance of every forest mesh: kind, x, z, height (from the matrix) */
function instances(b: ReturnType<typeof build>) {
  const out: { k: string; x: number; z: number; mesh: InstancedMesh; i: number }[] = [], m = new Matrix4(), p = new Vector3();
  for (const c of b.group.children) {
    const im = c as InstancedMesh; if (!im.isInstancedMesh) continue;
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.setFromMatrixPosition(m); out.push({ k: im.name.replace(/^forest_/, ''), x: p.x, z: p.z, mesh: im, i }); }
  }
  return out;
}

describe('stage-1 forest past the clearing', () => {
  for (const low of [false, true]) {
    it(`keeps the camp -> clearing forest exactly as it was (${low ? 'Low' : 'Medium'})`, () => {
      const before = build(false, low), after = build(true, low);
      const meshes = (b: ReturnType<typeof build>) => b.group.children.filter((c) => (c as InstancedMesh).isInstancedMesh) as InstancedMesh[];
      const A = meshes(before), B = meshes(after);
      expect(B.length).toBeGreaterThanOrEqual(A.length);
      A.forEach((a, j) => { // same kinds in the same order, then each one's instances as a prefix of the new list
        const b = B[j]; expect(b.name).toBe(a.name);
        expect(b.count).toBeGreaterThanOrEqual(a.count);
        expect(Array.from(b.instanceMatrix.array.subarray(0, a.count * 16))).toEqual(Array.from(a.instanceMatrix.array.subarray(0, a.count * 16)));
        expect(Array.from(b.instanceColor!.array.subarray(0, a.count * 3))).toEqual(Array.from(a.instanceColor!.array.subarray(0, a.count * 3)));
      });
      expect(after.northCasters).toBe(before.casters.length);
      expect(after.casters.slice(0, after.northCasters)).toEqual(before.casters);
      expect(after.items).toBeGreaterThan(before.items * 1.2); // the stretch past the clearing is dressed
      before.dispose(); after.dispose();
    });
  }

  it('leaves the arena ring, the spring basin, the gateways and everything south of zEnd alone', () => {
    const b = build(true), a = L.walkable.find((s) => s.id === 'arena')!;
    if (a.type !== 'circle') throw new Error('arena');
    const south = instances(b).filter((p) => p.z <= FOREST.zCut - 1.5); // (jitter: the camp pass may reach a little past zCut)
    expect(south.length).toBeGreaterThan(500);
    for (const p of south) {
      expect(p.z).toBeGreaterThan(FOREST_SOUTH.zEnd - 0.6); // rocks of a cluster sit up to 0.8 m off its centre, checked themselves
      expect(Math.hypot(p.x - a.x, p.z - a.z)).toBeGreaterThanOrEqual(a.r + FOREST_SOUTH.arenaPad - 1e-6);
      expect(Math.hypot(p.x - L.spring.x, p.z - L.spring.z)).toBeGreaterThanOrEqual(FOREST_SOUTH.springClear - 1e-6);
      for (const g of L.gates) expect(Math.abs(p.z - g.z) < 1.1 && Math.abs(p.x - g.x) < g.width / 2 + 1.0, `${p.k} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} in gateway ${g.id}`).toBe(false);
    }
    b.dispose();
  });

  it('puts nothing taller than the walk-through plants on walkable ground past the clearing, except forest models on the sim\'s collision circles', () => {
    // stand-in models are 1 m tall, so an instance's y scale is its height in metres (logs / stepping stones are sized by radius: skipped)
    const b = build(true), solid = L.obstacles.filter((o) => o.kind === 'tree' || o.kind === 'rock'), m = new Matrix4();
    for (const p of instances(b)) {
      if (p.z > FOREST.zCut || !/^(tree|birch|pine|rock|bush)/.test(p.k)) continue; // (grass, ferns, flowers are walked through at any height)
      p.mesh.getMatrixAt(p.i, m); const h = new Vector3().setFromMatrixColumn(m, 1).length();
      if (h <= 0.75 || field(p.x, p.z) > 0.2) continue; // the camp's walk-through bushes are up to 0.72 m
      expect(solid.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < 1e-3), `${p.k} ${h.toFixed(2)} m at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
    }
    b.dispose();
  });

  it('paints the trail on walkable ground, from the clearing through both gateways to the arena', () => {
    const t = forestSouthTrail(L);
    for (const s of t) {
      const pts = s.type === 'circle' ? [[s.x, s.z]] : [[s.ax, s.az], [s.bx, s.bz]];
      for (const [x, z] of pts) expect(field(x, z), `${s.id} ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(-1.0);
    }
    const end = FOREST_SOUTH.trail[FOREST_SOUTH.trail.length - 1], a = L.walkable.find((s) => s.id === 'arena')!;
    expect(shapeD(a, end[0], end[1])).toBeLessThan(0.5); // reaches the arena floor
  });

  it('gives the old kit way to the forest only in the forest\'s area', () => {
    expect(forestCovers(L, 0, -20, false)).toBe(true);
    expect(forestCovers(L, 0, -50, false)).toBe(false);
    expect(forestCovers(L, 0, -50, true)).toBe(true);
    expect(forestCovers(L, -2, -63.5, true)).toBe(false); // the arena ring + pad
    expect(forestCovers(L, -20, -70, true)).toBe(false); // the arena grove south of zEnd
  });
});
