// "ป่าใบลมผลึก" windleaf forest, the owner's stage 3: ruleset `ninja-windleaf-1` on its own layout (shared/data/ninjaWindleaf.ts,
// ADR-022 "ร่างผังใหม่"), opened with `?stage=windleaf`. DES-017 step 3 "ฉากและแสง" (owner 2026-12-04 "ให้ทีมใส่ asset เข้าไปด้วย").
// Gated by the level id only (view.ts): no other stage gets any of this.
// Team B designs in team A's place (ADR-016) under the lean proof mode (ADR-020): every value below is a team B pick, written down for
// team A's review afterwards (DES-017 §2.1, §7.2). Render only: the sim never reads any of this and no collision is added or moved
// (the obstacle trees / rocks / crystals keep their sim circles; their picture is drawn on the same spot).
//   - assets: the forest_v1 set already in the repo (CC0, docs/ASSETS.md) incl. 3 pieces stage 1 does not use; crystal shards in the
//     shape language of the kit crystals (lumen + violet only); Kenney Particle Pack `star_06` for crystal glints; nothing downloaded
//   - taller, cooler woods (mostly tall pines; the set's birches have yellow leaves and are left out) placed from the stage's own
//     shapes; a tree is only as tall as the ground north of it allows (the camera looks toward -z from behind and above: a crown south
//     of a path would cover it), and any crown / rock / crystal that still lands between the camera and the player is dithered away
//     (the player stays visible, ADR-005)
//   - the lumen creek through two pools with a shallow stone ford on the trail, and a brook under the root bridge before the spring
//   - the crystal ridge between the twin lanes, the crystal-grown stump in the ring grove, crystals on the creek banks, round the
//     grotto and the arena rim; glinting crystal leaves in the crowns
//   - drifting crystal-leaf particles, Kenney star glints over the crystals and soft light shafts (all off on Low)
// Low tier: cheaper models, fewer of everything. Every instanced mesh goes through InstanceCuller (view.ts), like the stage-1 forest.
// `?forest=0` = the graybox picture.
import {
  Group, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Color, Box3, Mesh, DoubleSide, MeshLambertMaterial, OctahedronGeometry,
  BufferGeometry, BufferAttribute, ShaderMaterial, AdditiveBlending, Points, type Material, type Object3D, type Texture,
} from 'three';
import { loadAsset } from './models.ts';
import { patchGroundDark } from './groundDark.ts';
import { prng, type Caster } from './envArt.ts';
import { FOREST_GRASS_H, lookOf, nz, patchLook, tint, trail, type ForestBuild, type ForestSet, type Look } from './forest.ts';
import type { LevelDef, Shape } from '../../shared/data/level.ts';

type P2 = [number, number];
/** picked values (team B, ADR-016 / ADR-020; team A reviews afterwards) */
export const WINDLEAF = {
  /** painted trail half width (m) and the side trail to the hollow */
  trailR: 1.45, branchR: 1.05,
  /** creeks (Catmull-Rom points, half width r). The lumen creek comes down from the north-east hills into pool 1, crosses the trail at
   *  the ford, runs through pool 2 and away to the south-west (split at the pools: the water obstacles draw the pools); the brook
   *  crosses the approach under the root bridge, between gate A and the spring */
  creeks: [
    { r: 0.75, pts: [[34, -21], [24, -17.6], [16, -15.4], [12.4, -14.4]] },
    { r: 0.75, pts: [[7.5, -13.2], [4, -12.5], [-2, -11.4], [-6, -10.6], [-10.5, -8.9], [-13.2, -7.4]] },
    { r: 0.75, pts: [[-16.8, -5.6], [-24, 0], [-30, 7], [-34, 12]] },
    { r: 0.6, pts: [[-34, -50], [-18, -54], [-4.7, -56.4], [1, -60], [8, -63], [16, -64], [22, -69], [30, -74], [34, -76]] },
  ] as { r: number; pts: P2[] }[],
  /** the shallow stone ford where the creek crosses the trail: x, z, radius (the water turns shallow and light around it) */
  ford: [-6, -10.6, 2.6] as [number, number, number],
  /** root bridge over the brook on the approach: centre, deck length along the road (m), deck width (m); its heading is the approach's */
  bridge: [-4.8, -56.3] as P2, bridgeLen: 3.4, bridgeW: 2.7,
  /** lantern posts by the trail (the stage-1 spots would stand on this stage's paths) */
  lanterns: [[2.2, -8.6], [-18, -19.2], [-6.4, -41.2], [14.8, -42.5], [-11.2, -59], [-4.2, -63.5]] as P2[],
  /** fallen logs with mushrooms [x, z, rot] */
  logs: [[6.8, -7.5, 0.4], [-17.5, -24.5, 1.2], [-12, -34, 2.0], [13.8, -38.5, 0.7], [-6, -46.5, 2.6], [13.5, -57.5, 1.5]] as [number, number, number][],
  /** the opening's guide crystal (view.ts): by the far end of the ford, where the trail leads (the stage-1 spot is in this creek) */
  guides: [{ x: -6.2, z: -17.2, s: 1.45, rot: 3.3 }] as { x: number; z: number; s: number; rot: number }[],
  /** Kenney Particle Pack (ADR-022: the stage's designer picks): `star_06`, a soft four-point star = a crystal's glint; one or two per
   *  crystal cluster, twinkling now and then (Medium/High). The pack has no leaf sprite, so the drifting leaves stay procedural. */
  glintSprite: './assets/fx/kenney/fx_kenney_star_06.png', glintsMax: 90,
  /** water (linear rgb multipliers / sRGB): creek deep, shallow, lumen glow */
  water: { deep: 0x0f5a6e, shallow: 0x2fa7b0, glow: 0x5cf2e6 },
  /** crystals (sRGB): the palette lumen and violet only (blossom is kept for small flowers, DES-017 §5) */
  crystal: { lumen: 0x5cf2e6, violet: 0xa78bfa, emissive: 0.38, violetShare: 0.3 },
  /** instance colour multiplier for crowns and the pine material colour (stage 1 pulls pines to (0.62, 0.95, 0.6)) */
  leaf: [0.95, 1.0, 1.03] as [number, number, number], pine: [0.78, 0.95, 0.9] as [number, number, number],
  /** crowns and bushes shifted toward a cool teal green in the shader: rgb' = (r * a, g * b, g * c + b * d) (the textures are lime / olive) */
  cool: [0.6, 0.92, 0.42, 0.7] as [number, number, number, number],
  /** crystal glints in the crowns: emissive lumen sparkles (0 = off) */
  glint: 0.55,
  /** forest floor multiply (0..1 rgb) under the woods, and on open ground */
  floor: [0.36, 0.52, 0.55], meadow: 0.22,
  /** cool light flecks under the canopy edge and the shafts' colour */
  fleck: 0xe6fff8, shaft: 0xd2fff4,
  /** crystal-leaf particles per tier (Low: off) */
  leaves: { low: 0, medium: 170, high: 240 },
  /** light shafts [x, z] at the walkable edges, never over a fight's centre (Medium/High) */
  shafts: [[-16.8, -16.5], [-13, -31], [-4.5, -45.5], [15.3, -44.5], [26.5, -57.5], [8.5, -5.5], [-13.5, -63]] as P2[],
} as const;

/** grass clumps (envArt buildGrass `mult`) per tier on this stage; stage 1's forest uses 3 */
export const WINDLEAF_GRASS = { low: 1.4, medium: 1.8, high: 2.4 } as const;

/** forest_v1 pieces stage 1 does not load (already in the repo and registered, docs/ASSETS.md) */
const EXTRA: Record<string, string> = {
  pine_b: 'env_pine_tall_b_v01.glb',
  fl_teal: 'env_flower_teal_clump_v01.glb',
};
/** Add this stage's extra pieces to the forest set (stage 1 never reads these keys). False when any file is missing. */
export async function addWindleafPieces(set: ForestSet, base = './assets/models/forest_v1/'): Promise<boolean> {
  const roots = await Promise.all(Object.entries(EXTRA).map(async ([k, f]) => [k, await loadAsset(base + f)] as const));
  if (roots.some(([, r]) => !r)) { console.warn('[synes] windleaf forest pieces incomplete'); return false; }
  const box = new Box3();
  for (const [k, root] of roots) {
    root!.updateMatrixWorld(true);
    const list: { geometry: BufferGeometry; material: Material; matrix: Matrix4; look: Look }[] = [];
    root!.traverse((o: Object3D) => {
      const m = o as Mesh; if (!m.isMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      list.push({ geometry: m.geometry, material: mat, matrix: m.matrixWorld.clone(), look: lookOf(k, mat) });
    });
    box.setFromObject(root!);
    set.dims.set(k, { h: Math.max(0.05, box.max.y), r: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2, lx: box.max.x - box.min.x, lz: box.max.z - box.min.z });
    set.parts.set(k, list);
  }
  return true;
}

// ------------------------------------------------------------------ painted paths + creeks (render only)
type Cap = Extract<Shape, { type: 'capsule' }>;
const creekCaps = (): Cap[] => WINDLEAF.creeks.flatMap((c, i) => trail(`creek${i}_`, c.pts, c.r, 4) as Cap[]);
/** distance to the nearest creek's edge (negative = in the water) */
export function creekSdf(): (x: number, z: number) => number {
  const caps = creekCaps();
  return (x, z) => {
    let best = 1e9;
    for (const c of caps) {
      const abx = c.bx - c.ax, abz = c.bz - c.az, k = Math.max(0, Math.min(1, ((x - c.ax) * abx + (z - c.az) * abz) / (abx * abx + abz * abz || 1)));
      best = Math.min(best, Math.hypot(x - (c.ax + abx * k), z - (c.az + abz * k)) - c.r);
    }
    return best;
  };
}
/** The approach (gate A -> root bridge -> spring): its axis start and unit heading (x, z) and yaw (rad) */
export function approachAxis(L: LevelDef) {
  const a = L.walkable.find((s) => s.id === 'approach');
  if (!a || a.type !== 'capsule') return { ax: 0, az: 0, dx: 0, dz: -1, yaw: Math.PI };
  const l = Math.hypot(a.bx - a.ax, a.bz - a.az) || 1, dx = (a.bx - a.ax) / l, dz = (a.bz - a.az) / l;
  return { ax: a.ax, az: a.az, dx, dz, yaw: Math.atan2(dx, dz) };
}
/** A narrow winding trail instead of the wide graybox capsules: camp -> ford -> glade, one trail down each of the twin lanes, a ring
 *  round the stump, the exit over the bridge to the arena, a side trail to the grotto; the arena keeps its circle. Paint and decoration
 *  placement only: the sim's walkable shapes are not touched. */
export function windleafPaths(L: LevelDef): Shape[] {
  const ring: P2[] = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.6; ring.push([5 + Math.cos(a) * 4.2, -46 + Math.sin(a) * 4.2]); }
  return [
    { id: 'plaza', type: 'circle', x: 0.4, z: 0.6, r: 3.4 }, { id: 'plaza2', type: 'circle', x: -0.6, z: -1.6, r: 2.3 },
    ...trail('trail', [[0.2, -2.6], [-1.6, -6.4], [-4.5, -9.6], [-7.5, -13.2], [-10.2, -16.8], [-11.6, -20.2], [-10.4, -23.2]], WINDLEAF.trailR),
    ...trail('laneW', [[-10.4, -23.2], [-11, -25.8], [-10.85, -28.2], [-8.7, -31.5], [-6.5, -34.9], [-4.4, -37.6], [-1.5, -39.8], [0.4, -42]], WINDLEAF.branchR),
    ...trail('laneE', [[-10.4, -23.2], [-8.2, -24.6], [-6.8, -25.8], [-4.6, -28.9], [-2.5, -32.3], [-0.8, -34.8], [0, -38.5], [0.4, -42]], WINDLEAF.branchR),
    ...trail('ring', ring, WINDLEAF.branchR),
    ...trail('exit', [[0.4, -42], [-0.4, -47.5], [-2.2, -52.2], [-4.8, -56.3], [-7.7, -60.4], [-9.6, -64.8], [-11, -69.5], [-12.3, -74.5]], WINDLEAF.trailR),
    ...trail('grottoT', [[9, -49.4], [13.3, -51.2], [17.5, -54.4], [21, -57.4], [23.4, -59.4]], WINDLEAF.branchR),
    { id: 'hollowFloor', type: 'circle', x: 24, z: -60, r: 3 },
    ...L.paths.filter((s) => s.id === 'arena'),
  ];
}

// ------------------------------------------------------------------ placement
type Sdf = (x: number, z: number) => number;
interface Item { k: string; x: number; z: number; s: number; sy?: number; rot: number; m?: Matrix4 }
interface Shard { x: number; z: number; h: number; w: number; tx: number; tz: number; ry: number; violet: boolean; y?: number }
/** every tier: one model per role (fewer kinds = fewer draw calls, Medium <= 150 on the busiest spot; the heavy grass tuft and rock 3
 *  are left out, one small rock, one bush, and no pink flowers on this stage) */
const SWAP: Record<string, string> = { grass_t: 'fern_b', fern_a: 'fern_b', rock_c: 'rock_a', rock_b: 'rock_a', bush_low: 'bush_r', bush_l: 'bush_r', fl_white: 'fl_teal', fl_blue: 'fl_purple', fl_pink: 'fl_purple' };
/** Low tier: lighter models for the same role (pine 5 = 838 triangles) */
const LOW_SWAP: Record<string, string> = { pine_b: 'pine_w', pine: 'pine_w', tree_c: 'tree_s' };
export interface WindleafBuild extends ForestBuild {
  /** crystal clusters [x, z, size] (the ground glow under them) */
  glows: [number, number, number][];
  /** per frame: time, the player's ground position (the crown clearing follows it), arena weight 0..1 */
  tick(time: number, px: number, pz: number, w: number): void;
}

export function buildWindleaf(o: {
  set: ForestSet; L: LevelDef; field: Sdf; path: Sdf; seed: number; low: boolean; tier: 'low' | 'medium' | 'high';
  fade: (m: Material) => Material; gdark?: boolean;
  /** Kenney `star_06` (WINDLEAF.glintSprite), loaded by the view; null / absent = no glints (tests, Low) */
  glintTex?: Texture | null;
}): WindleafBuild {
  const { set, L, field, path, low } = o, rnd = prng(o.seed * 6007 + 23);
  const items: Item[] = [], shards: Shard[] = [], glows: [number, number, number][] = [];
  const H = (k: string) => set.dims.get(k)!.h;
  const add = (k: string, x: number, z: number, h: number, rot = rnd() * 6.283) => {
    k = SWAP[k] ?? k; if (low) k = LOW_SWAP[k] ?? (k === 'tree_s' && rnd() < 0.55 ? 'pine_w' : k); // Low: about half the broadleaf trees become the light pine
    if (k.startsWith('fern')) h *= 0.62; if (k.startsWith('grass')) h *= FOREST_GRASS_H;
    items.push({ k, x, z, s: h / H(k), rot });
  };
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const waters = L.obstacles.filter((b) => b.kind === 'water'), solid = L.obstacles.filter((b) => b.kind !== 'water');
  const inWater = (x: number, z: number, pad: number) => waters.some((w) => Math.hypot(x - w.x, z - w.z) < w.r + pad);
  const nearSolid = (x: number, z: number, pad: number) => solid.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + pad);
  const cD = creekSdf();
  const arena = L.walkable.find((s) => s.id === 'arena' && s.type === 'circle') as Extract<Shape, { type: 'circle' }> | undefined;
  const hollow = L.walkable.find((s) => s.id === 'hollow' && s.type === 'circle') as Extract<Shape, { type: 'circle' }> | undefined;
  const southZ = L.start.z + 5; // south of the camp: behind the camera, low plants only
  // camera line: the field camera looks toward -z from behind and above (47 degrees), so a crown h m tall covers the ground up to about
  // 0.93 h north of its trunk. The tallest a plant may be here = the clear ground north of it (m) / 0.93.
  const hMax = (x: number, z: number) => { for (let s = 0.4; s < 14; s += 0.6) if (field(x, z - s) < 0.5 || field(x - 1, z - s) < 0.3 || field(x + 1, z - s) < 0.3) return Math.max(0, (s - 0.5) / 0.93); return 99; };
  const nearArena = (x: number, z: number, pad: number) => !!arena && Math.hypot(x - arena.x, z - arena.z) < arena.r + pad;
  const X0 = -33, X1 = 33, Z0 = -99.5, Z1 = 15.5;

  // 1. obstacle trees / rocks: a forest model on the sim's collision circle (collision unchanged)
  for (const b of L.obstacles) {
    if (!b.model) continue;
    // (these stand inside the fight areas as cover: moderate height, so their crowns hide little of the fight; stage 1 uses ~4.8 m)
    if (b.kind === 'tree') add(b.model === 'tree_pine' ? 'pine_b' : b.model === 'tree_round_b' ? 'pine' : 'tree_s', b.x, b.z, 5.0 + (b.s ?? 1) * 0.8, b.rot);
    // (crystal obstacles: step 5)
    else if (b.kind === 'rock' && b.model !== 'crystal_cluster') { const k = b.r > 0.8 ? 'rock_k' : 'rock_a', d = set.dims.get(k)!; items.push({ k, x: b.x, z: b.z, s: (b.r * 1.15) / d.r, rot: b.rot ?? 0 }); }
  }

  // 2. woods: rows by distance d outside the walkable edge (front row smaller, tall pines behind), height capped by the camera line
  const trees: [number, number, number][] = [];
  const free = (x: number, z: number, g: number) => !trees.some(([tx, tz, tg]) => Math.hypot(x - tx, z - tz) < Math.max(g, tg));
  const step = low ? 1.05 : 0.9, dMax = low ? 6.0 : 9.5, gK = low ? 1.3 : 1;
  for (let z = Z1; z > Z0; z -= step) for (let x = X0; x < X1; x += step) {
    const jx = x + (rnd() - 0.5) * 0.8, jz = z + (rnd() - 0.5) * 0.8, d = field(jx, jz), r = rnd();
    if (d < 0.8 || d > dMax || inWater(jx, jz, 1.3) || nearSolid(jx, jz, 1.0) || cD(jx, jz) < 1.4 || nearArena(jx, jz, 2.4)) continue;
    const g = (d < 2.6 ? 2.0 : d < 7 ? 2.8 : 3.6) * gK;
    if (!free(jx, jz, g)) continue;
    if (r > (d < 2.6 ? 0.9 : d < 7 ? 0.82 : 0.6)) continue;
    trees.push([jx, jz, g]);
    const n = nz(jx, jz, 1.2), hm = jz > southZ ? 1.1 : hMax(jx, jz);
    let k: string, h: number;
    if (d < 2.6) { k = n > 0.6 ? 'pine_w' : pick(['tree_s', 'pine_w']); h = 4.6 + rnd() * 1.6; }
    else if (d < 7) { k = pick(['pine', 'pine', 'pine_w', 'pine_b']); h = 8.6 + rnd() * 2.4; }
    else { k = pick(['pine_b', 'pine_b', 'pine']); h = 10.4 + rnd() * 2.6; }
    if (h > hm) { // too tall for this spot: a smaller tree, a bush, or nothing
      if (hm >= 3.4) { k = pick(['tree_s', 'pine_w']); h = Math.min(h, hm, 4.4 + rnd() * 0.8); }
      else if (hm >= 1.1) { k = pick(['bush_r', 'bush_l', 'bush_r']); h = Math.min(hm, 0.8 + rnd() * 0.5); }
      else continue;
    }
    add(k, jx, jz, h);
  }

  // 3. understory, creek banks and walk-through flowers (finer grid)
  const flowerCols = ['fl_teal', 'fl_purple', 'fl_white', 'fl_teal', 'fl_purple', 'fl_pink']; // (white -> teal, pink -> violet: SWAP)
  const flowerAt = (x: number, z: number, n: number) => { // a clump of one colour; pink (blossom) only in small, rare patches
    let c = flowerCols[Math.floor(nz(x + 31, z - 9, 2.0) * 5.99) % flowerCols.length];
    if (c === 'fl_pink' && rnd() < 0.5) c = 'fl_white';
    for (let i = 0; i < n; i++) add(c, x + (rnd() - 0.5) * 1.0, z + (rnd() - 0.5) * 1.0, 0.28 + rnd() * 0.16);
  };
  const df = low ? 0.5 : 1, ustep = low ? 0.95 : 0.75;
  for (let z = Z1; z > Z0; z -= ustep) for (let x = X0; x < X1; x += ustep) {
    const jx = x + (rnd() - 0.5) * 0.7, jz = z + (rnd() - 0.5) * 0.7, d = field(jx, jz), p = path(jx, jz), r = rnd() / df;
    if (inWater(jx, jz, 0.25) || nearSolid(jx, jz, 0.35) || nearArena(jx, jz, -0.5)) continue;
    const cd = cD(jx, jz);
    if (cd < 0.15) continue;
    if (cd < 1.0 && d > 0.3) { // creek banks: reeds, small mossy stones, teal flowers
      if (r < 0.3) add(pick(['rock_a', 'rock_b', 'rock_c']), jx, jz, 0.26 + rnd() * 0.36); else if (r < 0.62) add(pick(['grass_t', 'fern_b', 'fern_a']), jx, jz, 0.5 + rnd() * 0.3); else if (r < 0.66) flowerAt(jx, jz, 2);
      continue;
    }
    if (d > 1.3) { // under the trees
      if (d > 6.5) continue;
      if (r < 0.15) add(pick(['fern_a', 'fern_b']), jx, jz, 0.6 + rnd() * 0.4);
      else if (r < 0.2) add(pick(['bush_r', 'bush_l']), jx, jz, Math.min(hMax(jx, jz) + 0.4, 0.8 + rnd() * 0.6));
      else if (r < 0.23) add(pick(['rock_a', 'rock_b']), jx, jz, 0.45 + rnd() * 0.6);
      else if (r < 0.27) flowerAt(jx, jz, 2);
      continue;
    }
    if (d > 0.25) { // edge band just outside the walkable ground
      if (r < 0.22) add(pick(['bush_r', 'bush_l', 'bush_low', 'bush_r']), jx, jz, Math.min(hMax(jx, jz) + 0.5, 0.75 + rnd() * 0.5));
      else if (r < 0.36) add(pick(['fern_a', 'fern_b', 'grass_t']), jx, jz, 0.55 + rnd() * 0.3);
      else if (r < 0.41) add(pick(['rock_a', 'rock_b', 'rock_c']), jx, jz, 0.4 + rnd() * 0.5);
      else if (r < 0.55) flowerAt(jx, jz, 3);
      continue;
    }
    // walkable ground: walk-through flowers, grass and petals only, never on the trail; nothing inside the arena
    if (nearArena(jx, jz, 0.5)) continue;
    if (p < -0.15) continue;
    if (p < 1.6) { if (r < 0.13) flowerAt(jx, jz, 2 + Math.floor(rnd() * 3)); else if (r < 0.26) add('grass_s', jx, jz, 0.28 + rnd() * 0.18); continue; }
    const patch = nz(jx, jz, 1.7) > 0.58 ? 1 : 0.4;
    if (r < 0.1 * patch) flowerAt(jx, jz, 2 + Math.floor(rnd() * 2));
    else if (r < 0.1 * patch + 0.06) add('grass_s', jx, jz, 0.3 + rnd() * 0.2);
  }

  // 4. rock clusters at the walkable edges and tall stones around the crystal hollow
  for (let i = 0; i < (low ? 45 : 75); i++) {
    const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0), d = field(x, z);
    if (d < 0.8 || d > 3.5 || inWater(x, z, 0.8) || nearSolid(x, z, 1.2) || cD(x, z) < 1 || nearArena(x, z, 0.6)) continue;
    const n = 2 + Math.floor(rnd() * 3), hm = hMax(x, z);
    for (let j = 0; j < n; j++) {
      const ox = (rnd() - 0.5) * 1.6, oz = (rnd() - 0.5) * 1.6; if (field(x + ox, z + oz) < 0.6) continue;
      add(j ? pick(['rock_a', 'rock_b', 'rock_c']) : 'rock_k', x + ox, z + oz, Math.min(hm + 0.3, (j ? 0.5 : 1.1) + rnd() * (j ? 0.6 : 0.8)));
    }
  }
  if (hollow) for (let i = 0; i < 9; i++) { // hollow wall: tall mossy stones with crystals between (the hollow's south side stays low)
    const a = (i / 9) * 6.283 + 0.3, R = hollow.r + 1.5 + rnd() * 0.8, x = hollow.x + Math.cos(a) * R, z = hollow.z + Math.sin(a) * R;
    if (field(x, z) < 0.9 || nearSolid(x, z, 0.9) || cD(x, z) < 1) continue;
    const hm = hMax(x, z); if (hm < 1.2) continue;
    add(hm > 3 ? 'rock_t' : 'rock_k', x, z, Math.min(hm, 2.6 + rnd() * 1.2));
  }

  // 5. crystals: clusters on the creek banks, around the hollow and the arena rim, a few in the woods, tiny walk-through shards
  /** `solid`: a sim obstacle's own crystal (it has collision, like a pillar): its size is not capped by the camera line, the dithered
   *  hole round the player keeps the player visible; `y`: base height (crystals growing out of the stump) */
  const cluster = (x: number, z: number, size: number, n = 3 + Math.floor(rnd() * 3), solid = false, y = 0, spread = 1) => {
    if (!solid) { const hm = hMax(x, z); size = Math.min(size, Math.max(0.35, hm + 0.8)); } // (taller than a tree may be here: crystals also clear around the player)
    const violet = rnd() < WINDLEAF.crystal.violetShare; glows.push([x, z, size]);
    for (let i = 0; i < n; i++) {
      const h = i ? size * (0.4 + rnd() * 0.42) : size, a = rnd() * 6.283, off = i ? size * (0.18 + rnd() * 0.22) * spread : 0;
      shards.push({ x: x + Math.cos(a) * off, z: z + Math.sin(a) * off, h, w: h * (0.28 + rnd() * 0.08), tx: Math.cos(a) * (i ? 0.35 : 0.08), tz: Math.sin(a) * (i ? 0.35 : 0.08), ry: rnd() * 6.283, violet: i === n - 1 ? !violet : violet, y });
    }
  };
  // the level's crystal obstacles: the ridge between the twin lanes, the grotto's rim, and the crystal-grown stump in the ring grove
  for (const b of L.obstacles) {
    if (b.model !== 'crystal_cluster') continue;
    if (b.r >= 1.2) { // the stump: a wide low trunk (2.2 x the collision radius across, 0.75 m tall) with a crystal crown
      const sd = set.dims.get('p_stump')!, sw = (b.r * 1.1) / sd.r, sh = 0.75 / sd.h;
      items.push({ k: 'p_stump', x: b.x, z: b.z, s: sw, rot: b.rot ?? 0, m: new Matrix4().compose(new Vector3(b.x, 0, b.z), new Quaternion().setFromEuler(new Euler(0, b.rot ?? 0, 0)), new Vector3(sw, sh, sw)) });
      cluster(b.x, b.z, 1.15 * (b.s ?? 2), 6, true, 0.55, 0.55);
    } else cluster(b.x, b.z, 1.15 * (b.s ?? 1.4), 4 + Math.floor(rnd() * 2), true, 0, Math.min(1, b.r * 0.9));
  }
  { // the ford: flat stepping stones across the shallow water, along the trail (every tier)
    const sd0 = set.dims.get('stones')!, [fx, fz] = WINDLEAF.ford, f = L.walkable.find((w) => w.id === 'ford');
    if (f?.type === 'capsule') {
      const l = Math.hypot(f.bx - f.ax, f.bz - f.az), dx = (f.bx - f.ax) / l, dz = (f.bz - f.az) / l;
      for (let i = -2; i <= 2; i++) { const j = (rnd() - 0.5) * 0.5; items.push({ k: 'stones', x: fx + dx * i * 0.8 - dz * j, z: fz + dz * i * 0.8 + dx * j, s: (0.5 + rnd() * 0.12) / sd0.r, rot: rnd() * 6.283 }); }
    }
  }
  for (const cr of WINDLEAF.creeks) { // along each creek, every ~4 m, alternating banks
    const caps = trail('c', cr.pts, 1, 4) as Cap[];
    caps.forEach((c, i) => {
      if (i % 3) return;
      const tx = c.bx - c.ax, tz = c.bz - c.az, tl = Math.hypot(tx, tz) || 1, side = (i % 2 ? 1 : -1) * (1.25 + rnd() * 0.5);
      const x = c.bx - (tz / tl) * side, z = c.bz + (tx / tl) * side;
      if (field(x, z) < 0.6 || inWater(x, z, 0.4) || nearSolid(x, z, 0.6)) return;
      cluster(x, z, 0.55 + rnd() * 0.55);
    });
  }
  if (hollow) for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283 + rnd() * 0.25, R = hollow.r + 0.4 + rnd() * 1.4, x = hollow.x + Math.cos(a) * R, z = hollow.z + Math.sin(a) * R;
    if (field(x, z) < 0.4 || nearSolid(x, z, 0.7)) continue;
    cluster(x, z, 1.4 + rnd() * 1.2, 4 + Math.floor(rnd() * 3));
  }
  if (arena) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283 + 0.2, R = arena.r + 1.4 + rnd() * 1.4, x = arena.x + Math.cos(a) * R, z = arena.z + Math.sin(a) * R;
    if (field(x, z) < 0.8) continue;
    cluster(x, z, 0.8 + rnd() * 0.8);
  }
  for (let i = 0; i < 60 && shards.length < 900; i++) { // woods
    const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0), d = field(x, z);
    if (d < 1.4 || d > 6 || inWater(x, z, 0.6) || cD(x, z) < 0.8 || nearSolid(x, z, 0.8) || z > southZ) continue;
    cluster(x, z, 0.6 + rnd() * 0.7);
  }
  for (let i = 0; i < 400; i++) { // tiny walk-through shards on open ground (never on the trail, never in the arena)
    const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0);
    if (field(x, z) > -1 || path(x, z) < 0.8 || nearArena(x, z, 0.5) || nearSolid(x, z, 0.5) || rnd() > 0.12) continue;
    cluster(x, z, 0.26 + rnd() * 0.16, 2 + Math.floor(rnd() * 2));
  }

  // 6. fallen logs with mushrooms, the root bridge (deck kept low: actors walk at ground height) with root logs, lantern-side stones
  const ld = set.dims.get('log_l')!;
  for (const [lx, lz, lr] of WINDLEAF.logs) {
    items.push({ k: 'log_l', x: lx, z: lz, s: 1.9 / (2 * ld.r), rot: lr });
    add('mush_g', lx + 0.9, lz + 0.5, 0.36); add('mush_g', lx - 0.7, lz - 0.6, 0.42); add('mush_g', lx - 0.2, lz + 0.9, 0.28);
  }
  {
    const bd = set.dims.get('bridge')!, [bx, bz] = WINDLEAF.bridge, longX = bd.lx > bd.lz, s = WINDLEAF.bridgeLen / Math.max(bd.lx, bd.lz);
    const sy = s * Math.min(1, 0.7 / (bd.h * s)), wide = WINDLEAF.bridgeW / Math.min(bd.lx, bd.lz);
    const ap = approachAxis(L), yaw = ap.yaw, ux = Math.cos(yaw), uz = -Math.sin(yaw), vx = ap.dx, vz = ap.dz; // u = across the road, v = along it
    const at = (u: number, v: number): P2 => [bx + ux * u + vx * v, bz + uz * u + vz * v];
    items.push({ k: 'bridge', x: bx, z: bz, s, rot: yaw, m: new Matrix4().compose(new Vector3(bx, 0, bz), new Quaternion().setFromEuler(new Euler(0, yaw + (longX ? Math.PI / 2 : 0), 0)), longX ? new Vector3(s, sy, wide) : new Vector3(wide, sy, s)) });
    // root logs: two along the bridge sides, two ends sunk into the banks
    const logX = ld.lx > ld.lz; // the log's long axis (the kit lays it along x or z): turned to run along the rotated z
    const rl = (x: number, z: number, len: number, rotY: number, tilt: number, diam: number) => {
      const sc = len / (2 * ld.r), thick = diam / (ld.h * sc), q = new Quaternion().setFromEuler(new Euler(tilt, rotY + (logX ? Math.PI / 2 : 0), 0, 'YXZ'));
      items.push({ k: 'log_l', x, z, s: sc, rot: rotY, m: new Matrix4().compose(new Vector3(x, -0.15, z), q, logX ? new Vector3(sc, sc * thick, sc * thick) : new Vector3(sc * thick, sc * thick, sc)) });
    };
    const hw = WINDLEAF.bridgeW / 2 + 0.35;
    for (const u of [-hw, hw]) rl(...at(u, 0), 4.6, yaw, 0, 0.5);
    rl(...at(-hw - 0.8, -2.8), 2.4, yaw + 0.5, 0.25, 0.42); rl(...at(hw + 0.8, 2.9), 2.4, yaw + 0.5, -0.25, 0.42);
    // the approach (DES-017 (4) "สะพานราก"): root logs lining both sides of the road, gate A -> bridge and bridge -> spring
    for (const u of [-3.45, 3.45]) { rl(...at(u, -3.2), 2.6, yaw + u * 0.01, 0, 0.55); rl(...at(u, 3.1), 2.2, yaw - u * 0.01, 0, 0.5); }
    add('mush_g', ...at(-3.2, -2.1), 0.34); add('mush_g', ...at(3.3, 3.9), 0.4);
  }
  // camp (same spots and pieces as stage 1's camp: the collision props sit on the same spots)
  const prop = (k: string, x: number, z: number, h: number, rot: number) => items.push({ k, x, z, s: h / H(k), rot });
  prop('p_tent', -3.6, -1.2, 2.0, 0.4); prop('p_tent_s', -7.9, 3.0, 1.9, 1.1);
  for (const [fx, fz, fr] of [[-4.5, 3.5, 0.3], [4.8, 3.2, -0.4]]) items.push({ k: 'p_fence', x: fx, z: fz, s: 2.3 / set.dims.get('p_fence')!.lx, rot: fr });
  prop('p_sign', 2.6, -4.2, 1.45, -0.5); prop('p_logs', -5.5, -2.5, 0.8, 0.9); prop('p_pot', 0.5, 0.45, 0.42, 0.3); prop('p_bed', -1.9, 0.9, 0.16, 1.2);
  for (const [sx0, sz0] of [[0.35, 1.9], [2.75, 2.1], [2.7, 0.1]]) prop('p_stump', sx0, sz0, 0.42, rnd() * 6.283);
  items.push({ k: 'p_ring', x: 1.6, z: 1.2, s: 1.5 / set.dims.get('p_ring')!.lx, rot: 0.2 });
  // stepping stones along the trail (walk-through; 3 draw calls, so not on Medium/High where the call budget is tight)
  if (low) {
    const sd0 = set.dims.get('stones')!, tp = windleafPaths(L).filter((c) => c.id.startsWith('trail') && c.type === 'capsule') as Cap[];
    tp.forEach((c, i) => {
      if (i % 3 || cD(c.bx, c.bz) < 0.6 || nearArena(c.bx, c.bz, 1)) return;
      const tx = c.bx - c.ax, tz = c.bz - c.az, tl = Math.hypot(tx, tz) || 1, side = (i % 2 ? 1 : -1) * (0.3 + rnd() * 0.4);
      items.push({ k: 'stones', x: c.bx - (tz / tl) * side, z: c.bz + (tx / tl) * side, s: (0.42 + rnd() * 0.16) / sd0.r, rot: rnd() * 6.283 });
    });
  }

  // ---- instanced meshes: one per model part
  const group = new Group(); group.name = 'windleaf';
  const uT = { value: 0 }, uW = { p: { value: new Vector3(0, 0.9, 0) }, g: { value: WINDLEAF.glint }, gc: { value: new Color(WINDLEAF.crystal.lumen) } };
  const byK = new Map<string, Item[]>();
  for (const it of items) (byK.get(it.k) ?? byK.set(it.k, []).get(it.k)!).push(it);
  const matCache = new Map<string, Material>(), casters: Caster[] = [];
  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), C = new Color();
  const [lr, lg, lb] = WINDLEAF.leaf;
  for (const [k, list] of byK) {
    const dm = set.dims.get(k)!, kind: Caster['kind'] | null = k.startsWith('tree') || k.startsWith('birch') || k.startsWith('pine') ? 'tree' : k.startsWith('rock') ? 'rock' : k.startsWith('bush') ? 'bush' : null;
    const mats = list.map((it) => it.m ?? M.compose(P.set(it.x, 0, it.z), Q.setFromEuler(E.set(0, it.rot, 0)), S.set(it.s, it.s * (it.sy ?? 1), it.s)).clone());
    if (kind) for (const it of list) if (!it.m) casters.push({ x: it.x, z: it.z, s: it.s, r: dm.r, h: dm.h, kind });
    for (const part of set.parts.get(k)!) {
      const key = part.material.uuid + part.look;
      let mat = matCache.get(key);
      if (!mat) {
        mat = windLook(patchLook(o.fade(part.material), part.look, uT), part.look, uW);
        if (o.gdark && (part.look === 'small' || part.look === 'white')) patchGroundDark(mat);
        matCache.set(key, mat);
      }
      const im = new InstancedMesh(part.geometry, mat, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, M.multiplyMatrices(m, part.matrix)));
      const cool = part.look === 'leaf' || part.look === 'pine';
      mats.forEach((_, i) => { tint(part.look, i + k.length * 31, C, k.startsWith('fl_')); if (cool) C.setRGB(C.r * lr, C.g * lg, C.b * lb); im.setColorAt(i, C); });
      im.castShadow = kind === 'tree' || k === 'rock_k' || k === 'rock_t' || k.startsWith('p_tent') || k === 'p_logs' || k === 'p_fence' || k === 'p_sign';
      im.receiveShadow = true; im.name = `windleaf_${k}`;
      im.computeBoundingSphere();
      group.add(im);
    }
  }
  // crystal shards: one instanced mesh, per-instance colour (lumen / violet) drives both the lit colour and the glow
  const cg = new OctahedronGeometry(0.5, 0); cg.translate(0, 0.5, 0);
  const cBase = new MeshLambertMaterial({ color: 0x8a8a8a, emissive: 0xffffff, emissiveIntensity: WINDLEAF.crystal.emissive, flatShading: true });
  const cMat = windLook(patchLook(o.fade(cBase), 'plain', uT), 'crystal', uW);
  const crystals = new InstancedMesh(cg, cMat, shards.length);
  const cL = new Color(WINDLEAF.crystal.lumen), cV = new Color(WINDLEAF.crystal.violet);
  shards.forEach((sh, i) => {
    crystals.setMatrixAt(i, M.compose(P.set(sh.x, (sh.y ?? 0) - 0.12 * sh.h, sh.z), Q.setFromEuler(E.set(sh.tz, sh.ry, -sh.tx, 'YXZ')), S.set(sh.w, sh.h, sh.w)));
    crystals.setColorAt(i, (sh.violet ? cV : cL).clone().multiplyScalar(0.9 + ((i * 2654435761) % 1000) / 4000));
  });
  crystals.name = 'windleaf_crystals'; crystals.castShadow = false; crystals.receiveShadow = false; crystals.computeBoundingSphere();
  group.add(crystals);

  // creeks: one ribbon mesh for all of them (unlit; deep teal with moving lumen bands, sparkles and a glowing shore)
  const cp: number[] = [], cuv: number[] = [], ci: number[] = [];
  WINDLEAF.creeks.forEach((cr, ci0) => {
    const caps = trail('r', cr.pts, 1, 4) as Cap[], R = cr.r + 0.12; void ci0;
    const pts = [[caps[0].ax, caps[0].az], ...caps.map((c) => [c.bx, c.bz])], base = cp.length / 3; let run = 0;
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / tl, nzz = (b[0] - a[0]) / tl;
      if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      cp.push(x + nx * R, 0.03, z + nzz * R, x - nx * R, 0.03, z - nzz * R); cuv.push(-1, run, 1, run);
      if (i) { const k2 = base + i * 2; ci.push(k2 - 2, k2 - 1, k2, k2 - 1, k2 + 1, k2); }
    });
  });
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(new Float32Array(cp), 3)); rg.setAttribute('uv', new BufferAttribute(new Float32Array(cuv), 2)); rg.setIndex(ci);
  const rm = new ShaderMaterial({
    uniforms: { uT, uDeep: { value: new Color(WINDLEAF.water.deep) }, uShal: { value: new Color(WINDLEAF.water.shallow) }, uGlow: { value: new Color(WINDLEAF.water.glow) }, uFord: { value: new Vector3(...WINDLEAF.ford) } },
    transparent: true, depthWrite: false, side: DoubleSide, fog: false,
    vertexShader: `varying vec2 vUv; varying vec2 vXZ; void main() { vUv = uv; vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform float uT; uniform vec3 uDeep; uniform vec3 uShal; uniform vec3 uGlow; uniform vec3 uFord; varying vec2 vUv; varying vec2 vXZ;
      void main() { float e = abs( vUv.x ); float ford = 1.0 - smoothstep( uFord.z * 0.45, uFord.z, distance( vXZ, uFord.xy ) );
        float shore = max( smoothstep( 0.35, 1.0, e ), ford * 0.85 ); vec3 c = mix( uDeep, uShal, shore );
        float fl = vUv.y * 1.6 - uT * 1.1;
        float band = sin( fl + sin( vUv.x * 3.0 + vUv.y * 0.6 ) * 1.4 ) * sin( fl * 0.57 + vUv.x * 2.3 + 1.1 );
        c += uGlow * smoothstep( 0.45, 0.95, band ) * 0.42;
        float sk = sin( vXZ.x * 17.0 + uT * 2.3 ) * sin( vXZ.y * 19.0 - uT * 1.9 ) * sin( ( vXZ.x + vXZ.y ) * 11.0 + uT * 3.1 );
        c += vec3( 0.85, 1.0, 1.0 ) * smoothstep( 0.82, 0.97, sk ) * 0.5;
        c = mix( c, uGlow, smoothstep( 0.72, 0.95, e ) * 0.55 );
        gl_FragColor = vec4( c, ( 1.0 - smoothstep( 0.84, 1.0, e ) ) * mix( 0.86, 0.6, shore ) * ( 1.0 - ford * 0.35 ) ); // the ford: shallow, the bed shows
        #include <colorspace_fragment>
      }`,
  });
  const creeks = new Mesh(rg, rm); creeks.name = 'windleaf_creeks'; creeks.frustumCulled = false; creeks.renderOrder = 1;
  group.add(creeks);

  // crystal-leaf particles (Medium/High): small diamonds drifting with the wind and falling, kept in a 30 m box around the view
  const nLeaves = WINDLEAF.leaves[o.tier];
  let leaves: Points | null = null; const uC = { value: new Vector3() }, uI = { value: 1 };
  if (nLeaves) {
    const a = new Float32Array(nLeaves * 4), pos = new Float32Array(nLeaves * 3);
    for (let i = 0; i < nLeaves; i++) a.set([rnd() * 30, rnd() * 30, rnd(), rnd()], i * 4);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aS', new BufferAttribute(a, 4));
    const m = new ShaderMaterial({
      uniforms: { uT, uC, uI, uL: { value: new Color(WINDLEAF.crystal.lumen) }, uV: { value: new Color(WINDLEAF.crystal.violet) } },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `attribute vec4 aS; uniform float uT; uniform vec3 uC; varying float vA; varying float vK; varying float vR;
        void main() { float fall = fract( uT * ( 0.045 + aS.w * 0.03 ) + aS.z * 7.31 );
          vec2 q = aS.xy + vec2( uT * 0.55, uT * 0.12 ) + vec2( sin( uT * 0.9 + aS.z * 6.0 ), cos( uT * 0.7 + aS.z * 4.0 ) ) * 0.7;
          q = mod( q - uC.xz + 15.0, 30.0 ) - 15.0 + uC.xz;
          vec4 mv = modelViewMatrix * vec4( q.x, 0.25 + ( 1.0 - fall ) * 6.5, q.y, 1.0 ); gl_Position = projectionMatrix * mv;
          vA = smoothstep( 0.0, 0.1, fall ) * smoothstep( 1.0, 0.86, fall ); vK = aS.w; vR = uT * ( 1.5 + aS.w * 2.0 ) + aS.z * 20.0;
          gl_PointSize = ( 70.0 + 50.0 * aS.w ) / -mv.z; }`,
      fragmentShader: `uniform vec3 uL; uniform vec3 uV; uniform float uI; varying float vA; varying float vK; varying float vR;
        void main() { vec2 p = gl_PointCoord - 0.5; float cs = cos( vR ), sn = sin( vR ); p = vec2( cs * p.x - sn * p.y, sn * p.x + cs * p.y );
          float d = abs( p.x ) * 3.2 + abs( p.y ) * 1.5; float a = smoothstep( 0.5, 0.3, d ) * ( 0.7 + 0.3 * sin( vR * 2.0 ) );
          vec3 c = mix( uL, uV, step( 0.66, vK ) );
          gl_FragColor = vec4( c * a * vA * uI * 0.85, 1.0 ); }`,
    });
    leaves = new Points(g, m); leaves.name = 'windleaf_leaves'; leaves.frustumCulled = false; leaves.renderOrder = 2;
    group.add(leaves);
  }
  // Kenney star glints over the crystal clusters (Medium/High): one per cluster (two on big ones), each flaring now and then; one call
  let glints: Points | null = null;
  if (o.glintTex && o.tier !== 'low' && glows.length) {
    const gp: number[] = [], ga: number[] = [];
    for (const [x, z, h] of glows) {
      if (gp.length / 3 >= WINDLEAF.glintsMax) break;
      for (let j = 0; j < (h > 1.2 ? 2 : 1); j++) { gp.push(x + (rnd() - 0.5) * h * 0.5, h * (0.55 + rnd() * 0.5), z + (rnd() - 0.5) * h * 0.5); ga.push(rnd() * 6.283, 0.6 + h * 0.5, rnd() < WINDLEAF.crystal.violetShare ? 1 : 0); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(gp), 3)); g.setAttribute('aG', new BufferAttribute(new Float32Array(ga), 3));
    const m = new ShaderMaterial({
      uniforms: { uT, uI, uMap: { value: o.glintTex }, uL: { value: new Color(WINDLEAF.crystal.lumen) }, uV: { value: new Color(WINDLEAF.crystal.violet) } },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `attribute vec3 aG; uniform float uT; varying float vA; varying float vK;
        void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mv;
          float f = sin( uT * ( 0.9 + fract( aG.x ) * 0.8 ) + aG.x ); vA = pow( max( f, 0.0 ), 8.0 ); vK = aG.z;
          gl_PointSize = 210.0 * aG.y * ( 0.55 + 0.45 * vA ) / -mv.z; }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uL; uniform vec3 uV; uniform float uI; varying float vA; varying float vK;
        void main() { float a = texture2D( uMap, gl_PointCoord ).r; vec3 c = mix( uL, uV, vK ) * 0.6 + 0.4;
          gl_FragColor = vec4( c * a * vA * uI * 1.1, 1.0 ); }`,
    });
    glints = new Points(g, m); glints.name = 'windleaf_glints'; glints.frustumCulled = false; glints.renderOrder = 2;
    group.add(glints);
  }
  // light shafts through the canopy (Medium/High): two crossed soft additive planes each, leaning away from the sun; one draw call
  let shafts: Mesh | null = null; const uS = { value: 1 };
  if (o.tier !== 'low') {
    const sp: number[] = [], suv: number[] = [], si: number[] = [];
    const quad = (v: number[][]) => { const b = sp.length / 3; v.forEach((p) => sp.push(p[0], p[1], p[2])); suv.push(0, 0, 1, 0, 1, 1, 0, 1); si.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const [x, z] of WINDLEAF.shafts) {
      const w = 2.2, h = 9, lx = 2.6, lz = 1.0; // the top leans toward the sun (from +x, a little +z)
      quad([[x - w, 0, z], [x + w, 0, z], [x + w + lx, h, z + lz], [x - w + lx, h, z + lz]]);
      quad([[x, 0, z - w], [x, 0, z + w], [x + lx, h, z + w + lz], [x + lx, h, z - w + lz]]);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(suv), 2)); g.setIndex(si);
    const m = new ShaderMaterial({
      uniforms: { uT, uS, uC: { value: new Color(WINDLEAF.shaft) } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `uniform float uT; uniform float uS; uniform vec3 uC; varying vec2 vUv; varying vec3 vP;
        void main() { float ex = 1.0 - abs( vUv.x * 2.0 - 1.0 ); ex = ex * ex; float ey = smoothstep( 0.0, 0.35, vUv.y ) * ( 1.0 - smoothstep( 0.8, 1.0, vUv.y ) );
          float s = 0.75 + 0.25 * sin( vUv.x * 9.0 + uT * 0.6 + vP.z * 0.3 );
          gl_FragColor = vec4( uC * ex * ey * s * 0.075 * uS, 1.0 ); }`,
    });
    shafts = new Mesh(g, m); shafts.name = 'windleaf_shafts'; shafts.frustumCulled = false; shafts.renderOrder = 2;
    group.add(shafts);
  }
  const extra = [cg, cBase, cMat, rg, rm, leaves?.geometry, leaves?.material as Material | undefined, shafts?.geometry, shafts?.material as Material | undefined, glints?.geometry, glints?.material as Material | undefined];
  return {
    group, casters, glows, items: items.length + shards.length,
    update(time: number) { uT.value = time; },
    tick(time, px, pz, w) {
      uT.value = time; uW.p.value.set(px, 0.9, pz); uC.value.set(px, 0, pz - 6);
      uI.value = 1 - 0.55 * w; uS.value = 1 - w; if (shafts) shafts.visible = w < 0.99;
    },
    dispose() { for (const m of matCache.values()) m.dispose(); for (const x of extra) x?.dispose(); group.traverse((x) => (x as InstancedMesh).isInstancedMesh && (x as InstancedMesh).dispose()); },
  };
}

/** Stage-2 touches on the (near-faded, forest-patched) Lambert: a cooler pine colour; crowns, trunks, rocks and crystals clear a
 *  dithered hole around the line from the camera to the player (ADR-005); crowns glint with crystal leaves. */
function windLook(m: Material, look: Look | 'crystal', u: { p: { value: Vector3 }; g: { value: number }; gc: { value: Color } }): Material {
  if (look === 'pine') (m as MeshLambertMaterial).color.setRGB(...WINDLEAF.pine);
  const clear = look === 'leaf' || look === 'pine' || look === 'bark' || look === 'rock' || look === 'crystal', glint = look === 'leaf' || look === 'pine';
  if (!clear && !glint) return m;
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, { uWlP: u.p, uWlG: u.g, uWlC: u.gc });
    let f = sh.fragmentShader;
    if (clear) f = f.replace('void main() {', `void main() {
      { vec3 wlD = uWlP - cameraPosition; float wlL = length( wlD ); vec3 wlN = wlD / max( wlL, 0.001 ); vec3 wlV = vFWP - cameraPosition; float wlT = dot( wlV, wlN );
        if ( wlT > 0.3 && wlT < wlL - 0.5 ) { float wlR = length( wlV - wlN * wlT ), wlK = wlT / wlL, wlRad = 0.45 + 1.55 * wlK;
          float wlA = 1.0 - smoothstep( wlRad * 0.6, wlRad, wlR );
          float wlB = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
          if ( wlA * 0.92 > wlB ) discard; } }`);
    if (glint) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = vec3( diffuseColor.r * ${WINDLEAF.cool[0].toFixed(3)}, diffuseColor.g * ${WINDLEAF.cool[1].toFixed(3)}, diffuseColor.g * ${WINDLEAF.cool[2].toFixed(3)} + diffuseColor.b * ${WINDLEAF.cool[3].toFixed(3)} );`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wgC = floor( vFWP * 2.4 ); float wgH = fract( sin( dot( wgC, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
        totalEmissiveRadiance += uWlC * smoothstep( 0.972, 0.996, wgH ) * ( 0.65 + 0.35 * sin( uFT * 2.2 + wgH * 40.0 ) ) * uWlG * smoothstep( 0.2, 0.6, vFWN.y + 0.3 ); }`);
    if (look === 'crystal') f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_COLOR
        totalEmissiveRadiance *= vColor.rgb;
      #endif`);
    sh.fragmentShader = 'uniform vec3 uWlP; uniform float uWlG; uniform vec3 uWlC; uniform float uFT;\n' + f;
  };
  m.customProgramCacheKey = () => prevKey() + '|windleaf-' + look;
  m.needsUpdate = true;
  return m;
}

// ------------------------------------------------------------------ ground paint
interface Paint { g: CanvasRenderingContext2D; U: (x: number) => number; V: (z: number) => number; sx: number }
/** Cool forest floor under the woods, creek and pond beds, lumen glow under crystals, cool light flecks at the canopy edge. */
export function paintWindleafGround(c: Paint, casters: Caster[], L: LevelDef, field: Sdf, seed: number) {
  const { g, U, V, sx } = c, rnd = prng(seed * 2741 + 9);
  g.save();
  { // forest floor multiply (2 px per m, smoothed when drawn)
    const x0 = -34, x1 = 34, z0 = -100, z1 = 16, res = 2, mw = (x1 - x0) * res, mh = (z1 - z0) * res;
    const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh;
    const mg = cv.getContext('2d')!, img = mg.createImageData(mw, mh), [sr, sg, sb] = WINDLEAF.floor;
    const arena = L.walkable.find((s) => s.id === 'arena' && s.type === 'circle') as Extract<Shape, { type: 'circle' }> | undefined;
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
      const x = x0 + (i + 0.5) / res, z = z0 + (j + 0.5) / res, d = field(x, z);
      let a = (WINDLEAF.meadow + (1 - WINDLEAF.meadow) * Math.min(1, Math.max(0, (d - 0.3) / 3.2))) * (0.7 + 0.3 * nz(x, z, 2.5));
      if (arena) a *= Math.min(1, Math.max(0, (Math.hypot(x - arena.x, z - arena.z) - arena.r + 0.5) / 2.5)); // the arena keeps its own floor
      const o = (j * mw + i) * 4;
      img.data[o] = 255 * (1 - a * (1 - sr)); img.data[o + 1] = 255 * (1 - a * (1 - sg)); img.data[o + 2] = 255 * (1 - a * (1 - sb)); img.data[o + 3] = 255;
    }
    mg.putImageData(img, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true;
    g.drawImage(cv, U(x0), V(z0), U(x1) - U(x0), V(z1) - V(z0));
  }
  // cool light flecks where the canopy edge meets open ground
  g.globalCompositeOperation = 'soft-light';
  for (const k of casters) {
    if (k.kind !== 'tree') continue;
    const R = k.r * k.s * 0.9;
    for (let i = 0; i < 5; i++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * R, x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d;
      if (field(x, z) > 4) continue;
      const rr = (0.16 + rnd() * 0.36) * sx;
      g.fillStyle = `rgba(230,255,248,${0.45 + rnd() * 0.3})`;
      g.beginPath(); g.ellipse(U(x), V(z), rr * 1.3, rr, rnd() * 3, 0, 6.283); g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
  // creek beds (wet earth rim, deep teal) under the ribbon
  g.lineCap = 'round'; g.lineJoin = 'round';
  WINDLEAF.creeks.forEach((cr, i) => {
    const caps = trail('b', cr.pts, 1, 4) as Cap[], R = cr.r; void i;
    const stroke = (w: number, style: string) => { g.strokeStyle = style; g.lineWidth = w * sx; g.beginPath(); caps.forEach((cp, j) => { if (!j) g.moveTo(U(cp.ax), V(cp.az)); g.lineTo(U(cp.bx), V(cp.bz)); }); g.stroke(); };
    stroke((R + 0.45) * 2, 'rgba(74,72,58,0.78)'); stroke((R + 0.1) * 2, '#1d6f7c'); stroke(R, '#0f4652');
  });
  { // the ford: a light sandy bed with pebbles showing through the shallow water
    const [fx, fz, fr] = WINDLEAF.ford, gr = g.createRadialGradient(U(fx), V(fz), 0, U(fx), V(fz), fr * sx);
    gr.addColorStop(0, 'rgba(176,190,160,0.85)'); gr.addColorStop(0.6, 'rgba(150,168,140,0.55)'); gr.addColorStop(1, 'rgba(150,168,140,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(U(fx), V(fz), fr * sx, 0, 6.283); g.fill();
  }
  // pond beds (the ponds are the stage's water obstacles; the water surface is the forest water patch)
  const ws = L.obstacles.filter((b) => b.kind === 'water');
  g.fillStyle = 'rgba(74,72,58,0.8)';
  for (const w of ws) { g.beginPath(); g.arc(U(w.x), V(w.z), (w.r + 0.35) * sx, 0, 6.283); g.fill(); }
  for (const w of ws) {
    const gr = g.createRadialGradient(U(w.x), V(w.z), 0, U(w.x), V(w.z), (w.r + 0.1) * sx);
    gr.addColorStop(0, '#0f4652'); gr.addColorStop(0.65, '#1d6f7c'); gr.addColorStop(1, '#58b3ae');
    g.fillStyle = gr; g.beginPath(); g.arc(U(w.x), V(w.z), (w.r + 0.1) * sx, 0, 6.283); g.fill();
  }
  // the hollow floor: violet crystal dust fading out
  const hollow = L.walkable.find((s) => s.id === 'hollow' && s.type === 'circle') as Extract<Shape, { type: 'circle' }> | undefined;
  if (hollow) {
    const gr = g.createRadialGradient(U(hollow.x), V(hollow.z), 0, U(hollow.x), V(hollow.z), (hollow.r + 1.5) * sx);
    gr.addColorStop(0, 'rgba(167,139,250,0.32)'); gr.addColorStop(0.7, 'rgba(120,200,230,0.16)'); gr.addColorStop(1, 'rgba(120,200,230,0)');
    g.globalCompositeOperation = 'screen'; g.fillStyle = gr; g.beginPath(); g.arc(U(hollow.x), V(hollow.z), (hollow.r + 1.5) * sx, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}
/** lumen glow on the ground under the crystal clusters (WindleafBuild.glows) */
export function paintCrystalGlow(c: Paint, glows: [number, number, number][]) {
  const { g, U, V, sx } = c;
  g.save(); g.globalCompositeOperation = 'screen';
  for (const [x, z, h] of glows) {
    const R = (0.6 + h * 0.8) * sx, gr = g.createRadialGradient(U(x), V(z), 0, U(x), V(z), R);
    gr.addColorStop(0, 'rgba(92,242,230,0.42)'); gr.addColorStop(1, 'rgba(92,242,230,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(U(x), V(z), R, 0, 6.283); g.fill();
  }
  g.restore();
}
