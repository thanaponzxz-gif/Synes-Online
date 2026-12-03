// Windleaf forest asset pass (the owner's stage 3, ruleset ninja-windleaf-1; DES-017 step 3, src/render/windleaf.ts): the dressing is
// placed from the stage's own shapes and never in the way.
//   - lanterns, creeks, the ford, the bridge, the guide crystal and the painted trail sit where they should
//   - nothing tall stands south of walkable ground closer than its height allows (the camera looks toward -z from behind and above)
//   - every tier keeps to its budget of model kinds; Low places fewer, lighter things; no reserved colour on the crystals
import { describe, it, expect } from 'vitest';
import { BoxGeometry, MeshLambertMaterial, InstancedMesh, Matrix4, Vector3, Quaternion, Color, type Material } from 'three';
import { NINJA_WINDLEAF_LEVEL as L } from '../shared/data/ninjaWindleaf.ts';
import type { Shape } from '../shared/data/level.ts';
import { WINDLEAF, buildWindleaf, creekSdf, windleafPaths } from '../src/render/windleaf.ts';
import type { ForestSet } from '../src/render/forest.ts';

const sdf = (s: Shape, x: number, z: number) => {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) - s.r;
};
const field = (x: number, z: number) => Math.min(...L.walkable.map((s) => sdf(s, x, z)));
const paths = windleafPaths(L), path = (x: number, z: number) => Math.min(...paths.map((s) => sdf(s, x, z)));

/** a stand-in forest set: one unit box per model (height 1 m, radius 0.5 m); trees get a bark and a leaf part like the real files */
function fakeSet(): ForestSet {
  const keys = ['tree_a', 'tree_b', 'tree_c', 'tree_s', 'birch', 'pine', 'pine_w', 'pine_b', 'bush_r', 'bush_rf', 'bush_lf', 'bush_low', 'bush_l', 'fl_pink', 'fl_purple',
    'fl_blue', 'fl_white', 'fl_teal', 'grass_t', 'grass_s', 'fern_a', 'fern_b', 'rock_t', 'bridge', 'p_tent', 'p_tent_s', 'p_fence', 'p_sign', 'p_logs', 'p_pot', 'p_stump',
    'p_bed', 'p_ring', 'log_l', 'mush_g', 'mush_t', 'stones', 'rock_a', 'rock_b', 'rock_c', 'rock_k'];
  const g = new BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
  const parts = new Map(), dims = new Map();
  for (const k of keys) {
    const tree = /^(tree|birch|pine)/.test(k), mk = (name: string) => Object.assign(new MeshLambertMaterial(), { name });
    const look = k.startsWith('rock') ? 'rock' : k.startsWith('fl_') || k.startsWith('grass') || k.startsWith('fern') ? 'small' : k.startsWith('p_') ? 'prop' : k === 'bridge' || k.startsWith('log') ? 'wood' : k.startsWith('mush') ? 'mush' : k === 'stones' ? 'plain' : k.startsWith('pine') ? 'pine' : 'leaf';
    parts.set(k, tree ? [{ geometry: g, material: mk('Bark'), matrix: new Matrix4(), look: 'bark' }, { geometry: g, material: mk('Leaves'), matrix: new Matrix4(), look }] : [{ geometry: g, material: mk('Mat'), matrix: new Matrix4(), look }]);
    dims.set(k, { h: 1, r: 0.5, lx: 1, lz: 1 });
  }
  return { parts, dims } as ForestSet;
}
const build = (tier: 'low' | 'medium') => buildWindleaf({ set: fakeSet(), L, field, path, seed: 7, low: tier === 'low', tier, fade: (m: Material) => m.clone() });
/** every instance of a mesh: position + height (the unit box: height = y scale) */
function instances(im: InstancedMesh) {
  const out: { x: number; z: number; h: number }[] = [], M = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3();
  for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); M.decompose(p, q, s); out.push({ x: p.x, z: p.z, h: s.y }); }
  return out;
}
const meshes = (b: ReturnType<typeof build>) => b.group.children.filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh);

describe('windleaf dressing: fixed pieces', () => {
  it('lanterns stand outside the walkable ground and out of the creeks', () => {
    const cd = creekSdf();
    for (const [x, z] of WINDLEAF.lanterns) { expect(field(x, z), `lantern ${x},${z}`).toBeGreaterThan(0.3); expect(cd(x, z)).toBeGreaterThan(0.3); }
  });
  it('the creeks run outside the walkable ground, except at the ford and under the root bridge', () => {
    WINDLEAF.creeks.forEach(({ pts: c }, i) => {
      for (let j = 0; j < c.length - 1; j++) for (let t = 0; t <= 1; t += 0.1) {
        const x = c[j][0] + (c[j + 1][0] - c[j][0]) * t, z = c[j][1] + (c[j + 1][1] - c[j][1]) * t;
        if (Math.hypot(x - WINDLEAF.bridge[0], z - WINDLEAF.bridge[1]) < 4.2 || Math.hypot(x - WINDLEAF.ford[0], z - WINDLEAF.ford[1]) < 4.6) continue; // the two crossings
        if (L.obstacles.some((o) => o.kind === 'water' && Math.hypot(x - o.x, z - o.z) < o.r + 0.2)) continue; // into a pond
        expect(field(x, z), `creek ${i} at ${x.toFixed(1)},${z.toFixed(1)}`).toBeGreaterThan(0.1);
      }
    });
  });
  it('the bridge sits on the approach over the brook, between gate A and the spring; the ford is on the trail in the creek', () => {
    const [x, z] = WINDLEAF.bridge, ap = L.walkable.find((s) => s.id === 'approach')!, gA = L.gates.find((g) => g.id === 'clearingExit')!;
    expect(sdf(ap, x, z)).toBeLessThan(-2.5);
    expect(creekSdf()(x, z)).toBeLessThan(0);
    const along = (px: number, pz: number) => { if (ap.type !== 'capsule') throw new Error('capsule'); const dx = ap.bx - ap.ax, dz = ap.bz - ap.az; return ((px - ap.ax) * dx + (pz - ap.az) * dz) / Math.hypot(dx, dz); };
    expect(along(x, z) - WINDLEAF.bridgeLen / 2).toBeGreaterThan(along(gA.x, gA.z) + 1);
    expect(along(x, z) + WINDLEAF.bridgeLen / 2).toBeLessThan(along(L.spring.x, L.spring.z) - L.spring.r + 0.5);
    const [fx, fz] = WINDLEAF.ford, ford = L.walkable.find((s) => s.id === 'ford')!;
    expect(sdf(ford, fx, fz)).toBeLessThan(-2.5);
    expect(creekSdf()(fx, fz)).toBeLessThan(0);
  });
  it('the opening guide crystal stands off the paths, out of the water, where the trail leads (north-west of the camp)', () => {
    for (const g of WINDLEAF.guides) { expect(field(g.x, g.z)).toBeGreaterThan(0.5); expect(creekSdf()(g.x, g.z)).toBeGreaterThan(1); expect(g.x).toBeLessThan(0); }
  });
  it('the painted trail runs on walkable ground', () => {
    for (const s of paths) {
      if (s.type === 'circle') { expect(field(s.x, s.z), s.id).toBeLessThan(0); continue; }
      for (let t = 0; t <= 1; t += 0.25) expect(field(s.ax + (s.bx - s.ax) * t, s.az + (s.bz - s.az) * t), s.id).toBeLessThan(-0.5);
    }
  });
});

describe('windleaf dressing: placement', () => {
  const med = build('medium'), low = build('low');
  it('trees grow outside the walkable ground (except the sim obstacle trees on their collision circles)', () => {
    const obst = L.obstacles.filter((o) => o.kind === 'tree');
    for (const im of meshes(med)) {
      if (!/^windleaf_(tree|pine)/.test(im.name) || !(im.material as Material).name.includes('Leaves')) continue;
      for (const t of instances(im)) if (!obst.some((o) => Math.hypot(t.x - o.x, t.z - o.z) < 0.01)) expect(field(t.x, t.z), `${im.name} ${t.x},${t.z}`).toBeGreaterThan(0.7);
    }
  });
  it('a tree is no taller than the clear ground north of it allows (camera line, 0.93 m per m of height)', () => {
    let checked = 0;
    for (const im of meshes(med)) {
      if (!/^windleaf_(tree|pine)/.test(im.name) || !(im.material as Material).name.includes('Leaves')) continue;
      for (const t of instances(im)) {
        if (L.obstacles.some((o) => o.kind === 'tree' && Math.hypot(t.x - o.x, t.z - o.z) < 0.01) || t.z > L.start.z + 5) continue;
        for (let s = 0.4; s < (t.h * 0.93 + 0.5) - 0.6; s += 0.6) expect(field(t.x, t.z - s), `${im.name} ${t.x.toFixed(1)},${t.z.toFixed(1)} h ${t.h.toFixed(1)}`).toBeGreaterThanOrEqual(0.5);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(150);
  });
  it('nothing but walk-through plants is placed inside the arena', () => {
    const a = L.walkable.find((s) => s.id === 'arena')!; if (a.type !== 'circle') throw new Error('arena');
    for (const im of meshes(med)) for (const t of instances(im)) {
      if (im.name === 'windleaf_crystals' && t.h < 0.6) continue;
      expect(Math.hypot(t.x - a.x, t.z - a.z), `${im.name} ${t.x.toFixed(1)},${t.z.toFixed(1)}`).toBeGreaterThan(a.r - 0.5);
    }
  });
  it('Low places fewer things from fewer, lighter kinds; the Medium kinds stay within the draw-call budget', () => {
    expect(low.items).toBeLessThan(med.items * 0.75);
    const kinds = (b: ReturnType<typeof build>) => new Set(meshes(b).map((m) => m.name));
    expect(kinds(low).has('windleaf_pine_b')).toBe(false);
    expect(kinds(med).size).toBeLessThanOrEqual(40);
    expect([...kinds(med)].some((k) => /birch/.test(k))).toBe(false); // the set's birches have yellow leaves
  });
  it('crystals are lumen or violet, never the reserved orange / red; particles and shafts are off on Low', () => {
    const c = meshes(med).find((m) => m.name === 'windleaf_crystals')!, col = new Color();
    expect(c.count).toBeGreaterThan(100);
    for (let i = 0; i < c.count; i++) { c.getColorAt(i, col); expect(col.r).toBeLessThan(col.b); }
    expect(low.group.getObjectByName('windleaf_leaves')).toBeUndefined();
    expect(low.group.getObjectByName('windleaf_shafts')).toBeUndefined();
    expect(med.group.getObjectByName('windleaf_leaves')).toBeDefined();
  });
});
