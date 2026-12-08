// DES-050 town (team A review 2026-12-09): the stage-1 camp drawn as the town. Picture only. Built with stand-in models (one 1 m box per
// part, as tests/forestSouth.test.ts) on the real stage-1 level:
//   - no lumen well in the town (its ring at the camp read as a fourth warp); the stage keeps its four
//   - A1: everything stands within the town's scenery radius, in the town's few kinds, and DES-044's open view toward the camera stays
//     low; the stage's own forest is unchanged by the town option (same instances with it off)
//   - the town forest's worst case (every instance drawn at once) with the real models' triangle counts fits inside the hub budget
import { describe, it, expect } from 'vitest';
import { BoxGeometry, MeshLambertMaterial, Matrix4 } from 'three';
import { buildForest, townCap, type ForestSet } from '../src/render/forest.ts';
import { readFileSync } from 'node:fs';
import { NINJA_HUNT_LEVEL } from '../shared/data/ninjaStage.ts';
import { CAMP_LUMEN } from '../src/hub/route.ts';
import type { Shape } from '../shared/data/level.ts';

const L = NINJA_HUNT_LEVEL;
const KINDS = ['tree_a', 'tree_b', 'tree_c', 'tree_s', 'birch', 'pine', 'pine_w', 'bush_r', 'bush_rf', 'bush_lf', 'bush_low', 'fl_pink', 'fl_purple', 'fl_blue', 'fl_white',
  'grass_t', 'grass_s', 'fern_a', 'fern_b', 'rock_t', 'bridge', 'p_tent', 'p_tent_s', 'p_fence', 'p_sign', 'p_logs', 'p_pot', 'p_stump', 'p_bed', 'p_ring',
  'log_l', 'mush_g', 'mush_t', 'stones', 'rock_a', 'rock_b', 'rock_c', 'rock_k'];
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
const TOWN = { ...CAMP_LUMEN.area, keep: CAMP_LUMEN.keep };
const build = (town: typeof TOWN | null, low = true) => buildForest({ set: fakeSet(), L, field, path, seed: 7, dens: low ? 0.45 : 0.8, low, south: true, town, fade: (m) => m.clone() });

const FILES: Record<string, string> = { tree_b: 'env_tree_round_b_v01.glb', pine_w: 'env_pine_wide_v01.glb', bush_rf: 'env_bush_round_flowers_v01.glb', bush_low: 'env_bush_low_flowers_v01.glb',
  rock_a: 'env_rock_a_v01.glb', rock_k: 'env_rock_cluster_v01.glb', rock_t: 'env_rock_tall_v01.glb', fern_b: 'env_grass_leafy_b_v01.glb', fl_pink: 'env_flower_pink_clump_v01.glb',
  fl_purple: 'env_flower_purple_clump_v01.glb', grass_s: 'env_grass_tuft_small_v01.glb', p_tent: 'prop_tent_open_v01.glb', p_tent_s: 'prop_tent_small_v01.glb', p_fence: 'prop_fence_simple_v01.glb',
  p_sign: 'prop_sign_v01.glb', p_logs: 'prop_log_stack_v01.glb', p_pot: 'prop_pot_large_v01.glb', p_stump: 'prop_stump_round_v01.glb', p_bed: 'prop_bedroll_v01.glb', p_ring: 'prop_campfire_stones_v01.glb' };
const TRIS = new Map<string, number>((JSON.parse(readFileSync(new URL('../public/assets/models/forest_v1/manifest.json', import.meta.url), 'utf8')).items as { file: string; tris: number }[]).map((i) => [i.file, i.tris]));
/** instances per kind (a tree's bark and leaf meshes hold the same instances) */
const counts = (b: ReturnType<typeof build>) => { const m = new Map<string, number>(); for (const c of b.group.children) { const im = c as import('three').InstancedMesh; if (im.isInstancedMesh) m.set(im.name.replace(/^forest_/, ''), im.count); } return m; };

describe('the stage-1 camp drawn as the town', () => {
  for (const low of [true, false]) {
    it(`stands within the scenery radius, in the town's kinds, low in the open view (${low ? 'Low' : 'Medium'})`, () => {
      const b = build(TOWN, low), m = new Matrix4();
      const kinds = new Set(Object.keys(FILES));
      let n = 0;
      for (const c of b.group.children) {
        const im = c as import('three').InstancedMesh; if (!im.isInstancedMesh) continue;
        const k = im.name.replace(/^forest_/, ''); expect(kinds.has(k), k).toBe(true);
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, m); const e = m.elements, x = e[12], z = e[14], h = Math.hypot(e[4], e[5], e[6]); n++;
          expect(Math.hypot(x - TOWN.x, z - TOWN.z), `${k} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThanOrEqual(TOWN.keep + 1e-6);
          if (!k.startsWith('p_')) expect(h, `${k} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThanOrEqual(townCap(TOWN, x, z) + 1e-6); // (stand-ins are 1 m: y scale = height)
        }
      }
      expect(n).toBeGreaterThan(100);
      expect(b.group.getObjectByName('forest_stream')).toBeUndefined(); expect(b.group.getObjectByName('forest_veil')).toBeUndefined();
      b.dispose();
    });
  }
  it('the town forest at its worst (every instance drawn) stays inside the hub budget on Low: <= 150k triangles (real model sizes)', () => {
    const b = build(TOWN, true), c = counts(b); let tris = 0; const rows: string[] = [];
    for (const [k, n] of c) { const t = (TRIS.get(FILES[k]) ?? 0) * n; tris += t; rows.push(`${k} ${n} x ${TRIS.get(FILES[k])} = ${t}`); }
    console.log(`town forest (Low): ${tris} tris\n  ${rows.join('\n  ')}`);
    expect(tris).toBeLessThanOrEqual(150000);
    b.dispose();
  });
  it('the stage forest is the same with the town option off', () => {
    const a = buildForest({ set: fakeSet(), L, field, path, seed: 7, dens: 0.45, low: true, south: true, fade: (m) => m.clone() }), b = build(null);
    const ms = (x: typeof a) => x.group.children.filter((o) => (o as import('three').InstancedMesh).isInstancedMesh).map((o) => { const im = o as import('three').InstancedMesh; return [im.name, im.count, Array.from(im.instanceMatrix.array.subarray(0, im.count * 16))]; });
    expect(ms(b)).toEqual(ms(a));
    a.dispose(); b.dispose();
  });
  it('draws no lumen well (the camp one read as a fourth warp); the stage keeps them', () => {
    const t = build(TOWN), s = build(null);
    expect(t.group.getObjectByName('forest_wells')).toBeUndefined();
    expect(s.group.getObjectByName('forest_wells')).toBeDefined();
    t.dispose(); s.dispose();
  });
});
