// DES-050 town (team A review 2026-12-09): the stage-1 camp drawn as the town. Picture only. Built with stand-in models (one 1 m box per
// part, as tests/forestSouth.test.ts) on the real stage-1 level:
//   - no lumen well in the town (its ring at the camp read as a fourth warp); the stage keeps its four
import { describe, it, expect } from 'vitest';
import { BoxGeometry, MeshLambertMaterial, Matrix4 } from 'three';
import { buildForest, type ForestSet } from '../src/render/forest.ts';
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

describe('the stage-1 camp drawn as the town', () => {
  it('draws no lumen well (the camp one read as a fourth warp); the stage keeps them', () => {
    const t = build(TOWN), s = build(null);
    expect(t.group.getObjectByName('forest_wells')).toBeUndefined();
    expect(s.group.getObjectByName('forest_wells')).toBeDefined();
    t.dispose(); s.dispose();
  });
});
