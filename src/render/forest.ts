// Proof week day 2-5 (ADR-020): the camp -> first meadow of stage 1 (`dewlight-glade-roam`) as a dense painted forest, from the CC0
// forest_v1 set (public/assets/models/forest_v1, docs/ASSETS.md). Render only: the sim never reads any of this, no collision is
// added or moved (obstacle trees/rocks keep their sim circles; their picture is swapped for a forest model on the same spot).
//   - layered woods around the walkable meadows (small trees at the edge, tall ones behind), bushes/ferns/mossy rocks in the
//     understory, dense flowers and grass along the trail and in the meadow (walk-through, nothing tall inside the walkable area)
//   - one InstancedMesh per model part (never one draw call per tree); fixed-seed PRNG (render side)
//   - rocks: the dark USN texture lifted to a blue-grey with moss on the up-facing side (shader); white flowers = pink clump whitened
//   - winding painted trail + camp plaza instead of the straight sand capsule (paint only: the sim's walkable shapes are unchanged)
//   - clear blue water with ripples and sparkles over the existing pond; warm sun flecks painted under the canopy
// `?forest=0` = the picture before. Values below are team B's picks (ADR-020 item 3), for team A to review afterwards.
import {
  Group, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Color, Box3, type BufferGeometry, type Material, Mesh, type Object3D, DoubleSide,
  MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, BufferGeometry as BG, BufferAttribute, ShaderMaterial, AdditiveBlending, Points,
} from 'three';
import { loadAsset } from './models.ts';
import { patchGroundDark } from './groundDark.ts';
import { prng, paintGround, type Caster, type GroundCtx } from './envArt.ts';
import type { LevelDef, Shape } from '../../shared/data/level.ts';

/** `?forest=0` (or `off`) = the old stage-1 picture */
export function forestFromQuery(q: URLSearchParams): boolean {
  const v = (q.get('forest') ?? '').toLowerCase();
  return v !== '0' && v !== 'off';
}
/** `?forest=north` = the forest as it was before it reached past the clearing (camp -> clearing only; for A/B and QA) */
export function forestSouthFromQuery(q: URLSearchParams): boolean {
  return (q.get('forest') ?? '').toLowerCase() !== 'north';
}

/** picked values (team B) */
export const FOREST = {
  /** the forest covers the camp and the first meadows: everything south of this z (the clearing's rock band and the boss road keep the old look) */
  zCut: -38,
  /** trail paint half width (m) and the pond branch */
  trailR: 1.55, branchR: 1.1,
  /** rock: blue-grey stone (linear rgb) lifted from the dark texture, two moss greens */
  stone: [0.36, 0.42, 0.5], moss: [[0.16, 0.36, 0.07], [0.32, 0.55, 0.12]],
  /** water (sRGB): deep, shallow, sparkle */
  water: { deep: 0x1d5f7e, shallow: 0x4fb3c6, op: [0.82, 0.55] as [number, number] },
  /** warm sun flecks on the ground under the canopy edge */
  fleck: 0xfff0b8,
  /** forest floor multiply (0..1 rgb) at full depth under the woods */
  floor: [0.42, 0.58, 0.52],
  /** multiply on the open meadow (0 = none): pulls the lime base toward a deeper grass green */
  meadow: 0.28,
  /** lumen wisps (sRGB): the palette teal-blue, kept cool (no orange/red) */
  wisp: 0x7fe8ff,
} as const;

// model set (file names in forest_v1); kinds group them for placement
const FILES: Record<string, string> = {
  tree_a: 'env_tree_round_a_v01.glb', tree_b: 'env_tree_round_b_v01.glb', tree_c: 'env_tree_round_c_v01.glb', tree_s: 'env_tree_round_small_v01.glb',
  birch: 'env_tree_birch_a_v01.glb', pine: 'env_pine_tall_a_v01.glb', pine_w: 'env_pine_wide_v01.glb',
  bush_r: 'env_bush_round_v01.glb', bush_rf: 'env_bush_round_flowers_v01.glb', bush_lf: 'env_bush_long_flowers_v01.glb', bush_low: 'env_bush_low_flowers_v01.glb',
  fl_pink: 'env_flower_pink_clump_v01.glb', fl_purple: 'env_flower_purple_clump_v01.glb', fl_blue: 'env_flower_blue_clump_v01.glb',
  grass_t: 'env_grass_tuft_large_v01.glb', grass_s: 'env_grass_tuft_small_v01.glb', fern_a: 'env_grass_leafy_a_v01.glb', fern_b: 'env_grass_leafy_b_v01.glb',
  rock_t: 'env_rock_tall_v01.glb', bridge: 'env_bridge_wood_v01.glb',
  p_tent: 'prop_tent_open_v01.glb', p_tent_s: 'prop_tent_small_v01.glb', p_fence: 'prop_fence_simple_v01.glb', p_sign: 'prop_sign_v01.glb', p_logs: 'prop_log_stack_v01.glb',
  p_pot: 'prop_pot_large_v01.glb', p_stump: 'prop_stump_round_v01.glb', p_bed: 'prop_bedroll_v01.glb', p_ring: 'prop_campfire_stones_v01.glb',
  log_l: 'env_log_large_v01.glb', mush_g: 'env_mushroom_group_v01.glb', mush_t: 'env_mushroom_tall_v01.glb', stones: 'env_path_stones_v01.glb',
  rock_a: 'env_rock_a_v01.glb', rock_b: 'env_rock_b_v01.glb', rock_c: 'env_rock_c_v01.glb', rock_k: 'env_rock_cluster_v01.glb',
};
export type Look = 'leaf' | 'bark' | 'rock' | 'small' | 'white' | 'pine' | 'wood' | 'mush' | 'plain' | 'prop';
export interface Part { geometry: BufferGeometry; material: Material; matrix: Matrix4; look: Look }
export interface ForestSet { parts: Map<string, Part[]>; dims: Map<string, { h: number; r: number; lx: number; lz: number }> }

export const lookOf = (kind: string, mat: Material): Look => {
  if (kind.startsWith('rock')) return 'rock';
  if (kind === 'bridge' || kind.startsWith('log')) return 'wood';
  if (kind.startsWith('mush')) return 'mush';
  if (kind === 'stones') return 'plain';
  if (kind.startsWith('p_')) return 'prop';
  if (kind.startsWith('fl_') || kind.startsWith('grass') || kind.startsWith('fern')) return 'small';
  const n = mat.name ?? '';
  if (/bark/i.test(n)) return 'bark';
  return kind.startsWith('pine') ? 'pine' : 'leaf';
};

/** Load the forest models (parallel). null when any file is missing: the level then keeps the old picture. */
export async function loadForest(base = './assets/models/forest_v1/'): Promise<ForestSet | null> {
  const roots = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await loadAsset(base + f)] as const));
  if (roots.some(([, r]) => !r)) { console.warn('[synes] forest set incomplete, old picture kept'); return null; }
  const parts = new Map<string, Part[]>(), dims = new Map<string, { h: number; r: number; lx: number; lz: number }>();
  const box = new Box3();
  for (const [k, root] of roots) {
    root!.updateMatrixWorld(true);
    const list: Part[] = [];
    root!.traverse((o: Object3D) => {
      const m = o as Mesh; if (!m.isMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      list.push({ geometry: m.geometry, material: mat, matrix: m.matrixWorld.clone(), look: lookOf(k, mat) });
    });
    box.setFromObject(root!);
    dims.set(k, { h: Math.max(0.05, box.max.y), r: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2, lx: box.max.x - box.min.x, lz: box.max.z - box.min.z });
    parts.set(k, list);
  }
  // white flowers: the pink clump's geometry, its material whitened in the shader (no new file)
  parts.set('fl_white', parts.get('fl_pink')!.map((p) => ({ ...p, look: 'white' as Look })));
  dims.set('fl_white', dims.get('fl_pink')!);
  return { parts, dims };
}

// ------------------------------------------------------------------ painted paths (render only)
/** Catmull-Rom through `pts`, as short capsules of radius r */
export function trail(id: string, pts: [number, number][], r: number, sub = 4): Shape[] {
  const out: Shape[] = [];
  const P = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  let prev = pts[0];
  for (let i = 0; i < pts.length - 1; i++) for (let s = 1; s <= sub; s++) {
    const t = s / sub, [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)], t2 = t * t, t3 = t2 * t;
    const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    const q: [number, number] = [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
    out.push({ id: `${id}${out.length}`, type: 'capsule', ax: prev[0], az: prev[1], bx: q[0], bz: q[1], r });
    prev = q;
  }
  return out;
}
/** Proof week day 3 (team B's picks, ADR-020 item 3): a stream from the pond across the trail's end, a wooden bridge over it and a
 *  mossy stone arch with a blue lumen veil at the mouth of the clearing. Render only, except the two arch pillars, which have
 *  collision props in shared/data/ninjaStage.ts. */
/** owner 2026-12-03 "เพิ่มความสูงของหญ้า": every grass tuft of the forest stage this many times taller (team B number; ?grassh=1 = before) */
export const FOREST_GRASS_H = typeof location !== 'undefined' && new URLSearchParams(location.search).get('grassh') ? Math.max(0.5, Math.min(3, +new URLSearchParams(location.search).get('grassh')!)) || 1.6 : 1.6;
export const GLADE = {
  stream: [[-9.4, -31.4], [-5.5, -30.5], [-1, -30], [3, -29.7], [7, -30.2], [11, -29.3], [15.5, -28.3], [21, -27.6], [30, -27]] as [number, number][],
  /** lumen wells: glowing blue rings on the ground with a soft light column [x, z, radius] (decoration, walk-through) */
  wells: [[-8.6, -26.0, 1.6], [10.6, -14.6, 1.5], [-11, -18.6, 1.5], [0.9, 3.6, 1.1]] as [number, number, number][],
  streamR: 0.8, bridge: [3, -29.7] as [number, number], arch: [10.5, -33.4] as [number, number] /* owner 2026-12-03: moved off the trail to the right, it hid the fight at the bridge */, archHalf: 2.4, veil: 0x4fc4ff,
} as const;
const streamCaps = () => trail('stream', GLADE.stream, GLADE.streamR, 4);
/** distance to the stream's edge (negative = in the water) */
function streamSdf(): Sdf {
  const caps = streamCaps();
  return (x, z) => {
    let best = 1e9;
    for (const c of caps) { if (c.type !== 'capsule') continue;
      const abx = c.bx - c.ax, abz = c.bz - c.az, k = Math.max(0, Math.min(1, ((x - c.ax) * abx + (z - c.az) * abz) / (abx * abx + abz * abz || 1)));
      best = Math.min(best, Math.hypot(x - (c.ax + abx * k), z - (c.az + abz * k)) - c.r); }
    return best;
  };
}

/** Lane stage1-forest (owner 2026-12-04, ADR-022 "ทำต่อจากเดิม"): the same forest from FOREST.zCut on past the clearing, the gate,
 *  the approach and the spring checkpoint to the boss arena's edge. Its own random streams, run after the camp -> clearing pass, so
 *  that part keeps every item, tint, tuft and paint stroke it had. Values are team B's picks (ADR-020 item 3) for team A's review. */
export const FOREST_SOUTH = {
  /** the forest's south end; past it, and round the arena ring, the old arena grove stays (DES-004 look). The fight camera's eye is never
   *  north of about z -60.5, so the ground it shows starts south of about -64.5: the fight draws the old grove only (the forest hides then) */
  zEnd: -64,
  /** nothing of the forest closer than this to the arena ring (m): the ring's rocks / flowers / ruins and the arena floor stay as they were */
  arenaPad: 1.5,
  /** the painted trail: out of the clearing past the lantern, over the spring checkpoint, through the gate and down the approach
   *  (paint only; the sim's walkable capsules are unchanged). It replaces the 6 m sand road of trailC / arenaEntry with the camp's
   *  narrow forest trail (owner 2026-12-03 "ทำทางแคบ") */
  trail: [[3.2, -41.5], [2.6, -45], [1.5, -48.2], [0.9, -50.6], [-0.6, -53.6], [-2, -56.2], [-1.6, -59.2], [-2.3, -62], [-2, -65.6]] as [number, number][],
  /** trodden ground round the spring checkpoint (radius m) and how far small plants keep off its stone basin (r 1.7) */
  springR: 2.0, springClear: 2.1,
  /** fallen logs with mushrooms (walk-through decoration, as in the camp meadows): x, z, rotation */
  logs: [[-6.6, -45.4, 1.4], [5.7, -50.4, 0.4], [-15.6, -43.2, 2.0]] as [number, number, number][],
  /** lumen wisps in this stretch (Low, Medium+) */
  wisps: [35, 80] as [number, number],
  /** fewer kinds of model here (each kind in view is a draw call, two with shadows; the arena's own meshes already fill this view):
   *  each of these takes the look of a close cousin in the set (small rocks go to the lightest one, rock_a ~240 tris) */
  swap: { birch: 'tree_b', tree_c: 'tree_b', pine_w: 'pine', bush_lf: 'bush_rf', bush_low: 'bush_rf', bush_r: 'bush_rf', fern_a: 'fern_b', grass_t: 'grass_s',
    fl_blue: 'fl_purple', rock_b: 'rock_a', rock_c: 'rock_a', mush_t: 'mush_g' } as Record<string, string>,
  /** from the spring on (z below this) the view takes in the whole arena too: two trees, two rocks, two flowers */
  corridorZ: -50.5, corridorSwap: { tree_s: 'tree_b', pine: 'tree_b', rock_k: 'rock_t', fl_white: 'fl_pink' } as Record<string, string>,
  /** stepping stones on the trail only up to the spring's trodden ground (z) */
  stonesTo: -49,
  /** Low: trees no farther than this from the walkable edge here (the camp part keeps 6) */
  lowWoodsD: 4.6,
} as const;

/** the trail shapes painted past the clearing (the spring's trodden ground included) */
export function forestSouthTrail(L: LevelDef): Shape[] {
  return [...trail('trailS', FOREST_SOUTH.trail, FOREST.trailR), { id: 'springPlaza', type: 'circle', x: L.spring.x, z: L.spring.z, r: FOREST_SOUTH.springR }];
}
/** The ground past the clearing paints the clearing / arena discs and the new trail (the old trailC / arenaEntry road is replaced). */
function southPaintShapes(L: LevelDef): Shape[] {
  return [...L.paths.filter((s) => s.id === 'clearing' || s.id === 'arena'), ...forestSouthTrail(L)];
}
function shapeDist(s: Shape, x: number, z: number) {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
  const abx = s.bx - s.ax, abz = s.bz - s.az, k = Math.max(0, Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / (abx * abx + abz * abz || 1)));
  return Math.hypot(x - (s.ax + abx * k), z - (s.az + abz * k)) - s.r;
}
const sdfOf = (shapes: Shape[]): Sdf => (x, z) => { let b = 1e9; for (const s of shapes) b = Math.min(b, shapeDist(s, x, z)); return b; };
const arenaOf = (L: LevelDef) => L.walkable.find((s) => s.id === 'arena' && s.type === 'circle') as Extract<Shape, { type: 'circle' }> | undefined;
/** Where the old kit's trees / bushes / rocks / flower patches give way to the forest: the camp -> clearing part (z > zCut) and, with
 *  `south`, the stretch from there to FOREST_SOUTH.zEnd outside the arena ring + arenaPad. */
export function forestCovers(L: LevelDef, x: number, z: number, south: boolean): boolean {
  if (z > FOREST.zCut) return true;
  if (!south || z <= FOREST_SOUTH.zEnd) return false;
  const a = arenaOf(L);
  return !a || Math.hypot(x - a.x, z - a.z) >= a.r + FOREST_SOUTH.arenaPad;
}

/** Paint the trail past the clearing onto the ground canvas (env-art ground only): the same paintGround run, from the same seed, for
 *  the band round the old road, with the clearing / arena discs and the new trail as its paths; blended in through a soft mask that
 *  is 0 north of the clearing's middle, so the camp -> clearing ground keeps every pixel. Everything before the path layers draws
 *  from the same random stream as the full ground, so the grass under the old road matches its surroundings. */
export function paintForestSouthTrail(c: GroundCtx, L: LevelDef) {
  const { U, V, sx, sz, bounds: B } = c;
  const shapes = southPaintShapes(L), sdf = sdfOf(shapes);
  const old = L.paths.filter((s) => s.id === 'trailC' || s.id === 'arenaEntry'), band = sdfOf([...old, ...forestSouthTrail(L)]);
  const clr = L.paths.find((s) => s.id === 'clearing'), ar = arenaOf(L);
  // band rectangle in canvas pixels (world x -9.5..10.5, z -68..-40)
  const px0 = Math.max(0, Math.floor(U(-9.5))), px1 = Math.min(c.W, Math.ceil(U(10.5))), py0 = Math.max(0, Math.floor(V(-68))), py1 = Math.min(c.H, Math.ceil(V(-40)));
  const w = px1 - px0, h = py1 - py0; if (w < 2 || h < 2) return;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!; g.translate(-px0, -py0);
  paintGround({ ...c, g, walkable: shapes, sdf });
  g.setTransform(1, 0, 0, 1, 0, 0);
  // soft mask at 4 px per metre over the same rectangle (bilinear when drawn = a feathered edge)
  const wx0 = B.x0 + px0 / sx, wz0 = B.z0 + py0 / sz, ww = w / sx, wh = h / sz, res = 4;
  const mw = Math.max(2, Math.round(ww * res)), mh = Math.max(2, Math.round(wh * res)), mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
  const mg = mc.getContext('2d')!, img = mg.createImageData(mw, mh);
  const ss = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
    const x = wx0 + ((i + 0.5) / mw) * ww, z = wz0 + ((j + 0.5) / mh) * wh;
    let a = 1 - ss(1.6, 2.4, band(x, z)); // the old road with its rim, and the new trail with its rim
    if (a > 0 && clr?.type === 'circle') a *= ss(clr.r - 1.2, clr.r - 0.4, Math.hypot(x - clr.x, z - clr.z)); // the clearing disc keeps its sand
    if (a > 0 && ar) a *= ss(ar.r - 1.2, ar.r - 0.4, Math.hypot(x - ar.x, z - ar.z)); // (under the arena floor)
    img.data[(j * mw + i) * 4 + 3] = Math.round(255 * a);
  }
  mg.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true; g.drawImage(mc, 0, 0, w, h);
  c.g.drawImage(cv, px0, py0);
}

/** Stage 1: the camp's sand disc and the straight trail capsule become a small plaza and a winding trail with a branch to the pond.
 *  Paint (and decoration placement) only: the sim's walkable shapes are not touched. Other levels keep their paths. */
export function forestPaths(L: LevelDef): Shape[] {
  const keep = L.paths.filter((s) => s.id !== 'camp' && s.id !== 'trailA');
  return [
    { id: 'plaza', type: 'circle', x: 0.6, z: 0.9, r: 3.3 }, { id: 'plaza2', type: 'circle', x: -0.8, z: -1.4, r: 2.4 },
    ...trail('trail', [[0.2, -2.5], [-0.8, -7], [0.4, -11], [2.6, -14.5], [3.6, -18.5], [2.2, -22.5], [2.6, -26.5], [3, -30.5]], FOREST.trailR),
    ...trail('branch', [[2.2, -22], [-2, -24.4], [-6.5, -26.4], [-10, -28.2]], FOREST.branchR),
    ...keep,
  ];
}

// ------------------------------------------------------------------ placement
type Sdf = (x: number, z: number) => number;
/** Low tier: the heavier small plants swap for lighter ones (grass tuft 516 tris -> fern 160, blue clump 620 -> purple 136) */
const LOW_SWAP: Record<string, string> = { grass_t: 'fern_b', fl_blue: 'fl_purple' };
/** the town's kinds (team A review 2026-12-09 A1: fewer tree / grass kinds round the town): two trees (round tree_b, the light wide
 *  pine), two bushes, three rocks, one fern, two flowers, the small grass; null = not in the town (mushrooms; logs and stepping stones
 *  are left out where they are placed) */
const TOWN_SWAP: Record<string, string | null> = {
  tree_a: 'tree_b', tree_c: 'tree_b', tree_s: 'tree_b', birch: 'pine_w', pine: 'pine_w', bush_r: 'bush_rf', bush_lf: 'bush_low',
  rock_b: 'rock_a', rock_c: 'rock_a', fern_a: 'fern_b', grass_t: 'fern_b', fl_white: 'fl_purple', fl_blue: 'fl_purple', mush_g: null, mush_t: null,
};
/** the town's woods stand this much farther apart than the stage's, and this share of the small plants is kept */
export const TOWN_DRESS = { gap: 1.3, small: 0.55, wisps: 0.4 } as const;
/** DES-044's open view toward the camera (x -10..10, z 1.5..13.5 from the camp's centre): nothing over 1.2 m, nothing over 0.25 m
 *  in its middle (|x| <= 4); elsewhere no cap */
export function townCap(T: { x: number; z: number }, x: number, z: number): number {
  const dx = x - T.x, dz = z - T.z;
  return dx >= -10 && dx <= 10 && dz >= 1.5 && dz <= 13.5 ? (Math.abs(dx) <= 4 ? 0.25 : 1.2) : Infinity;
}
interface Item { k: string; x: number; z: number; s: number; sy?: number; rot: number; /** full matrix instead of x/z/s/rot */ m?: Matrix4; /** placed by the pass past the clearing */ south?: boolean }
/** `casters`: the camp -> clearing ones first (`northCasters` of them, in their old order), then those past the clearing */
export interface ForestBuild { group: Group; casters: Caster[]; northCasters?: number; items: number; update(time: number): void; dispose(): void }
type Ok = (x: number, z: number) => boolean;
const ALL: Ok = () => true;
/** the forest past the clearing may stand here: north of FOREST_SOUTH.zEnd, outside the arena ring + pad, off the spring's stone
 *  basin, and out of each gateway (the crystal gates stay clear to read and to fade) */
function southZone(L: LevelDef): Ok {
  const FS = FOREST_SOUTH, a = arenaOf(L), sp = L.spring;
  return (x, z) => z > FS.zEnd && (!a || Math.hypot(x - a.x, z - a.z) >= a.r + FS.arenaPad) && Math.hypot(x - sp.x, z - sp.z) >= FS.springClear
    && !L.gates.some((g) => Math.abs((x - g.x) * g.dirz - (z - g.z) * g.dirx) < 1.1 && Math.abs((x - g.x) * g.dirx + (z - g.z) * g.dirz) < g.width / 2 + 1.0);
}

/** smooth value-ish noise from sines (render side: trig is fine here), about 0..1 */
export const nz = (x: number, z: number, f = 1) => 0.5 + 0.28 * Math.sin(x * 0.37 * f + Math.sin(z * 0.23 * f) * 1.7) + 0.22 * Math.sin(z * 0.41 * f + Math.sin(x * 0.29 * f) * 1.3);

export function buildForest(o: {
  set: ForestSet; L: LevelDef; field: Sdf; path: Sdf; seed: number; dens: number; low: boolean;
  /** wrap each material (near fade); called once per source material */
  fade: (m: Material) => Material;
  /** DES-029 par.2: grass + flowers take the dark-ground tint */
  gdark?: boolean;
  /** lane stage1-forest: also the stretch past the clearing to the arena's edge (false = `?forest=north`) */
  south?: boolean;
  /** DES-050 town (team A review 2026-12-09): the camp drawn as the town: centre, walkable radius, scenery radius (m); null = the stage */
  town?: { x: number; z: number; r: number; keep: number } | null;
}): ForestBuild {
  const { set, L, path } = o, zc = FOREST.zCut, T = o.town ?? null;
  // the town (DES-050, team A review 2026-12-09 A1): the same passes round the town's own disc instead of the stage's walkable ground
  // (a closed glade: the woods stand all round the camp, the field past it is never built), only inside T.keep, with fewer kinds
  // (TOWN_SWAP) and fewer small plants; DES-044's open view toward the camera stays low (townCap)
  const field: Sdf = T ? (x, z) => Math.hypot(x - T.x, z - T.z) - T.r : o.field;
  const inKeep = (x: number, z: number) => !T || Math.hypot(x - T.x, z - T.z) <= T.keep;
  let rnd = prng(o.seed * 7477 + 11); // the pass past the clearing swaps in its own stream, then this one is put back
  const items: Item[] = [];
  const H = (k: string) => set.dims.get(k)!.h;
  let swap: Record<string, string> | null = null, zoneOk: Ok | null = null; // the pass past the clearing: FOREST_SOUTH.swap, its area (final spot)
  const add = (k: string, x: number, z: number, h: number | null, rot = rnd() * 6.283, sy?: number) => {
    if (zoneOk && !zoneOk(x, z)) return; if (o.low) k = LOW_SWAP[k] ?? k; if (swap) { k = swap[k] ?? k; if (z < FOREST_SOUTH.corridorZ) k = FOREST_SOUTH.corridorSwap[k] ?? k; }
    if (T) { if (!inKeep(x, z)) return; const t = TOWN_SWAP[k]; if (t === null) return; if (t) k = t; }
    if (h !== null && k.startsWith('fern')) h *= 0.62; if (h !== null && k.startsWith('grass')) h *= FOREST_GRASS_H; /* designer review: the leafy clumps read as lettuce at full size */
    if (T && (h ?? H(k)) > townCap(T, x, z)) return;
    const s = h === null ? 1 : h / H(k); items.push({ k, x, z, s, sy, rot });
  };
  const waters = L.obstacles.filter((b) => b.kind === 'water');
  const solid = L.obstacles.filter((b) => b.kind !== 'water');
  const inWater = (x: number, z: number, pad: number) => waters.some((w) => Math.hypot(x - w.x, z - w.z) < w.r + pad);
  const nearSolid = (x: number, z: number, pad: number) => solid.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + pad);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const sD = streamSdf();
  const southZ = L.start.z + 5; // south of the camp: behind/below the camera, low plants only
  const df = o.low ? 0.55 : 1; // small plants on Low

  // 1. obstacle trees / rocks: the forest model on the sim's collision circle (collision unchanged)
  const obstacleModels = (inZone: Ok) => { for (const b of L.obstacles) {
    if (!inZone(b.x, b.z) || !b.model) continue;
    if (b.kind === 'tree') add(b.model === 'tree_pine' ? 'pine_w' : b.model === 'tree_round_b' ? 'tree_b' : pick(['tree_a', 'tree_c']), b.x, b.z, 4.1 + (b.s ?? 1) * 0.5, b.rot);
    else if (b.kind === 'rock') { let k = b.r > 0.8 ? 'rock_k' : 'rock_b'; if (swap) k = swap[k] ?? k; if (T) k = TOWN_SWAP[k] ?? k; const d = set.dims.get(k)!; items.push({ k, x: b.x, z: b.z, s: (b.r * 1.15) / d.r, rot: b.rot ?? 0 }); }
  } };
  obstacleModels(T ? inKeep : (_x, z) => z > zc);

  // 2. woods: Poisson-ish trees in layers outside the walkable area
  // (each pass below runs over rows z0 > z > zEnd and returns the row it stopped at, so the pass past the clearing continues the
  // same lattice; `ok` = also allowed here, `pth` = the painted paths' distance)
  const trees: [number, number, number][] = [];
  const free = (x: number, z: number, g: number) => !trees.some(([tx, tz, tg]) => Math.hypot(x - tx, z - tz) < Math.max(g, tg));
  // rock walls: stretches of the meadow edge are tall stacked boulders instead of trees (never on the camera side of a meadow)
  const rockWalls = (z0: number, zEnd: number, ok: Ok) => {
    let z = z0;
    for (; z > zEnd; z -= 1.5) for (let x = -31; x < 31; x += 1.5) {
      const jx = x + (rnd() - 0.5) * 0.9, jz = z + (rnd() - 0.5) * 0.9, d = field(jx, jz), back = d > 2.7;
      if (d < 1.0 || d > 4.6 || nz(jx, jz, 0.55) < 0.56 || (o.low && back) || inWater(jx, jz, 1.5) || nearSolid(jx, jz, 1.2) || sD(jx, jz) < 1.6) continue;
      if (jz > southZ || field(jx, jz - 1.2) < d - 0.6 || !ok(jx, jz)) continue;
      add(pick(['rock_t', 'rock_t', 'rock_a', 'rock_c']), jx, jz, (back ? 3.3 : 2.1) + rnd() * 1.3);
      trees.push([jx, jz, 1.7]);
    }
    return z;
  };
  const zRock = rockWalls(15.5, zc, ALL);
  // layers by distance d outside the walkable edge: the first row stands right at the edge (its crowns lean over the meadow), the
  // rows behind are taller; nothing past 14 m (fog / off screen)
  const woods = (z0: number, zEnd: number, ok: Ok, lowD = 6) => {
    let z = z0;
    for (; z > zEnd; z -= 0.9) for (let x = -31; x < 31; x += 0.9) {
      const jx = x + (rnd() - 0.5) * 0.8, jz = z + (rnd() - 0.5) * 0.8, d = field(jx, jz), r = rnd();
      if (d < 0.7 || d > (o.low ? lowD : 14) || inWater(jx, jz, 1.2) || nearSolid(jx, jz, 1.0) || sD(jx, jz) < 1.3 || !ok(jx, jz)) continue;
      // a tree on the camera side of a meadow (toward +z) or south of the camp stands between the camera and the player: keep it low
      const camSide = jz > southZ || (field(jx, jz - 1.2) < d - 0.6 && d < 6);
      const g = (d < 2.6 ? 2.0 : d < 8 ? 2.5 : 3.2) * (T ? TOWN_DRESS.gap : 1);
      if (!free(jx, jz, g)) continue;
      if (r > (d < 2.6 ? 0.92 : d < 8 ? 0.8 : 0.55)) continue;
      trees.push([jx, jz, g]);
      const n = nz(jx, jz, 1.3);
      if (camSide) { if (rnd() < 0.55) add(pick(['bush_r', 'bush_rf', 'bush_low']), jx, jz, 0.8 + rnd() * 0.5); else add('tree_s', jx, jz, 2.0 + rnd() * 0.6); continue; }
      if (d < 2.6) add(n > 0.7 ? 'tree_s' : pick(['tree_b', 'tree_c', 'tree_a', 'tree_s']), jx, jz, 5.2 + rnd() * 1.6);
      else {
        const k = n < 0.2 ? 'birch' : n > 0.84 ? pick(['pine', 'pine_w']) : pick(['tree_a', 'tree_b', 'tree_c', 'tree_a']);
        add(k, jx, jz, (d < 8 ? 6.6 : 7.8) + rnd() * 1.8);
      }
    }
    return z;
  };
  const zWood = woods(15.5, zc, ALL);

  // 3. understory + edge band + meadow flowers/grass (one pass on a finer grid)
  const flowerCols = ['fl_white', 'fl_purple', 'fl_pink', 'fl_white', 'fl_blue'];
  const flowerAt = (x: number, z: number, n: number) => { // a small clump of one colour, colour by place (patches)
    const c = flowerCols[Math.floor(nz(x + 40, z - 17, 2.1) * 4.99) % flowerCols.length];
    for (let i = 0; i < n; i++) add(c === 'fl_blue' && rnd() < 0.6 ? 'fl_purple' : c, x + (rnd() - 0.5) * 1.0, z + (rnd() - 0.5) * 1.0, 0.3 + rnd() * 0.18);
  };
  const understory = (z0: number, zEnd: number, pth: Sdf, ok: Ok) => {
  let z = z0;
  for (; z > zEnd; z -= 0.75) for (let x = -30; x < 30; x += 0.75) {
    const jx = x + (rnd() - 0.5) * 0.7, jz = z + (rnd() - 0.5) * 0.7, d = field(jx, jz), p = pth(jx, jz), r = rnd() / (df * (T ? TOWN_DRESS.small : 1)), n = nz(jx, jz, 1.7);
    if (inWater(jx, jz, 0.25) || nearSolid(jx, jz, 0.35) || !ok(jx, jz)) continue;
    const sd = sD(jx, jz);
    if (sd < 0.2) continue;
    if (sd < 1.0 && p > 0.4) { // stream banks: small mossy stones, reeds, a few flowers
      if (r < 0.33) add(pick(['rock_a', 'rock_b', 'rock_c']), jx, jz, 0.28 + rnd() * 0.4); else if (r < 0.6) add(pick(['grass_t', 'fern_b', 'fern_a']), jx, jz, 0.45 + rnd() * 0.3); else if (r < 0.62) flowerAt(jx, jz, 2);
      continue;
    }
    const wet = inWater(jx, jz, 1.3);
    if (wet) { if (r < 0.16) add(pick(['rock_a', 'rock_b', 'rock_c']), jx, jz, 0.3 + rnd() * 0.45); else if (r < 0.5) add(rnd() < 0.6 ? 'grass_t' : 'fern_b', jx, jz, 0.55 + rnd() * 0.35); else if (r < 0.6) flowerAt(jx, jz, 2); continue; }
    if (d > 1.3) { // under the trees
      if (d > 7) continue;
      if (r < 0.16) add(pick(['fern_a', 'fern_b']), jx, jz, 0.6 + rnd() * 0.4);
      else if (r < 0.24) add(pick(['bush_r', 'bush_rf', 'bush_lf']), jx, jz, 0.8 + rnd() * 0.6);
      else if (r < 0.27) add(pick(['rock_a', 'rock_b']), jx, jz, 0.5 + rnd() * 0.7);
      else if (r < 0.33) flowerAt(jx, jz, 2);
      continue;
    }
    if (d > 0.25) { // edge band just outside the walkable ground: bushes, ferns, mossy rocks, flowers
      if (r < 0.26) add(pick(['bush_rf', 'bush_r', 'bush_lf', 'bush_low', 'bush_rf']), jx, jz, 0.75 + rnd() * 0.55);
      else if (r < 0.4) add(pick(['fern_a', 'fern_b', 'grass_t']), jx, jz, 0.55 + rnd() * 0.35);
      else if (r < 0.46) { const k = pick(['rock_a', 'rock_b', 'rock_c']); add(k, jx, jz, 0.45 + rnd() * 0.6, undefined); }
      else if (r < 0.62) flowerAt(jx, jz, 3);
      continue;
    }
    // walkable ground: walk-through flowers and grass only; thick along the trail edge, patchy in the meadow, never on the trail
    if (p < -0.15) { if (p > -0.6 && r < 0.05) add('fern_b', jx, jz, 0.3 + rnd() * 0.15); continue; }
    if (p < 1.8) { if (r < 0.17 && n > 0.45) flowerAt(jx, jz, 3 + Math.floor(rnd() * 3)); else if (r < 0.3) add(pick(['grass_t', 'grass_s', 'grass_s']), jx, jz, 0.3 + rnd() * 0.2); continue; }
    const patch = n > 0.58 ? 1 : 0.35; // flower meadows in patches
    if (r < 0.12 * patch) flowerAt(jx, jz, 2 + Math.floor(rnd() * 3));
    else if (r < 0.12 * patch + 0.07) add(pick(['grass_t', 'grass_s']), jx, jz, 0.3 + rnd() * 0.22);
    // low walk-through flowering bushes away from the trail (no taller than the old walk-through bushes)
    else if (p > 2.8 && d < -1.2 && r < 0.12 * patch + 0.1) add(pick(['bush_rf', 'bush_low', 'bush_rf']), jx, jz, 0.5 + rnd() * 0.22);
  }
  return z;
  };
  const zUnder = understory(15.5, zc, path, ALL);

  // 3b. small grass: tufts leaning over the trail edge (hides the painted edge) and a carpet on the open meadow
  const smallGrass = (z0: number, zEnd: number, pth: Sdf, ok: Ok) => {
    let z = z0;
    for (; z > zEnd; z -= 0.34) for (let x = -30; x < 30; x += 0.34) {
      const jx = x + (rnd() - 0.5) * 0.3, jz = z + (rnd() - 0.5) * 0.3, r = rnd() / (df * (T ? TOWN_DRESS.small : 1)), p = pth(jx, jz);
      if (p < -0.22 || field(jx, jz) > 0.6) continue;
      const edge = p < 0.45;
      if (r > (edge ? 0.7 : p < 4 ? 0.3 : 0.16) || inWater(jx, jz, 0.2) || sD(jx, jz) < 0.15 || !ok(jx, jz)) continue;
      add('grass_s', jx, jz, edge ? 0.24 + rnd() * 0.16 : 0.26 + rnd() * 0.2);
    }
    return z;
  };
  const zGrass = smallGrass(15.5, zc, path, ALL);

  // 4. rock clusters at the meadow edges (2-4 mossy rocks each, outside the walkable ground)
  const rockClusters = (count: number, zLo: number, zHi: number, ok: Ok) => {
    for (let i = 0; i < count; i++) {
      const x = -28 + rnd() * 56, z = zLo + rnd() * (zHi - zLo), d = field(x, z);
      if (d < 0.8 || d > 3.5 || inWater(x, z, 0.8) || nearSolid(x, z, 1.2) || sD(x, z) < 1 || !ok(x, z)) continue;
      const n = 2 + Math.floor(rnd() * 3);
      for (let j = 0; j < n; j++) { const k = pick(['rock_a', 'rock_b', 'rock_c', 'rock_k']), ox = (rnd() - 0.5) * 1.6, oz = (rnd() - 0.5) * 1.6; if (field(x + ox, z + oz) > 0.6 && ok(x + ox, z + oz)) add(j || i % 4 ? k : 'rock_k', x + ox, z + oz, (j ? 0.5 : i % 4 === 0 ? 1.9 : 1.1) + rnd() * (j ? 0.6 : 0.7)); }
    }
  };
  rockClusters(70, zc, 15, ALL);

  // 5. bridge over the stream (deck kept low: actors walk at ground height) and the mossy arch at the clearing's mouth
  // (the town: the camp's own props only, below)
  if (!T) {
    const bd = set.dims.get('bridge')!, [bx, bz] = GLADE.bridge, s = 3.6 / Math.max(bd.lx, bd.lz);
    const longX = bd.lx > bd.lz, sy = s * Math.min(1, 0.7 / (bd.h * s)), wide = s * 0.74; // narrower than the kit's deck, rails kept readable
    items.push({ k: 'bridge', x: bx, z: bz, s, rot: 0, m: new Matrix4().compose(new Vector3(bx, 0, bz), new Quaternion().setFromEuler(new Euler(0, longX ? Math.PI / 2 : 0, 0)), longX ? new Vector3(s, sy, wide) : new Vector3(wide, sy, s)) });
    const rd = set.dims.get('rock_t')!, [ax, az] = GLADE.arch, hw = GLADE.archHalf, ps = 3.3 / rd.h;
    for (const sg of [-1, 1]) { items.push({ k: 'rock_t', x: ax + sg * hw, z: az, s: ps, rot: sg > 0 ? 0.6 : 3.9 }); add('rock_k', ax + sg * (hw + 0.9), az + 0.35 * sg, 0.8); add('rock_b', ax + sg * (hw - 0.1), az - 0.7, 0.5); }
    // stepping stones along the trail, and fallen logs with mushrooms by the lane (walk-through decoration)
    const sd0 = set.dims.get('stones')!, tp = forestPaths(L).filter((c) => c.id.startsWith('trail') && c.type === 'capsule') as Extract<Shape, { type: 'capsule' }>[];
    tp.forEach((c, i) => {
      if (i % 2 || sD(c.bx, c.bz) < 0.6) return;
      const tx = c.bx - c.ax, tz = c.bz - c.az, tl = Math.hypot(tx, tz) || 1, side = (i % 4 ? 1 : -1) * (0.3 + rnd() * 0.4);
      items.push({ k: 'stones', x: c.bx - (tz / tl) * side, z: c.bz + (tx / tl) * side, s: (0.42 + rnd() * 0.16) / sd0.r, rot: rnd() * 6.283 });
    });
    const ld = set.dims.get('log_l')!;
    for (const [lx, lz, lr] of [[-5.4, -14.6, 0.5], [6.9, -20.2, 2.2], [-2.6, -33.4, 1.2], [-3.4, -4.6, 2.6]]) {
      items.push({ k: 'log_l', x: lx, z: lz, s: 1.9 / (2 * ld.r), rot: lr });
      add('mush_g', lx + 0.9, lz + 0.5, 0.36); add('mush_t', lx - 0.7, lz - 0.6, 0.5); add('mush_g', lx - 0.2, lz + 0.9, 0.28);
    }
  }
  {
    const rd = set.dims.get('rock_t')!, [ax, az] = GLADE.arch, hw = GLADE.archHalf, ps = 3.3 / rd.h;
    // camp (owner 2026-12-03): the kit's tent / fences / signpost give way to these on the same spots (their collision props are unchanged);
    // the campfire and the lantern posts stay (flame + light). Sizes are heights in metres, except fences (length).
    const prop = (k: string, x: number, z: number, h: number, rot: number) => items.push({ k, x, z, s: h / H(k), rot });
    prop('p_tent', -3.6, -1.2, 2.0, 0.4); prop('p_tent_s', -7.9, 3.0, 1.9, 1.1);
    for (const [fx, fz, fr] of [[-4.5, 3.5, 0.3], [4.8, 3.2, -0.4]]) items.push({ k: 'p_fence', x: fx, z: fz, s: 2.3 / set.dims.get('p_fence')!.lx, rot: fr });
    prop('p_sign', 2.6, -4.2, 1.45, -0.5); prop('p_logs', -5.5, -2.5, 0.8, 0.9); prop('p_pot', 0.5, 0.45, 0.42, 0.3); prop('p_bed', -1.9, 0.9, 0.16, 1.2);
    for (const [sx0, sz0] of [[0.35, 1.9], [2.75, 2.1], [2.7, 0.1]]) prop('p_stump', sx0, sz0, 0.42, rnd() * 6.283);
    items.push({ k: 'p_ring', x: 1.6, z: 1.2, s: 1.5 / set.dims.get('p_ring')!.lx, rot: 0.2 });
    if (!T) {
    const span = 2 * hw + 1.7; // lintel: a tall rock laid on its side (its +y runs toward -x)
    items.push({ k: 'rock_t', x: ax, z: az, s: 1, rot: 0, m: new Matrix4().compose(new Vector3(ax + span / 2, 3.2, az), new Quaternion().setFromEuler(new Euler(0, 0, Math.PI / 2)), new Vector3(ps * 0.62, span / rd.h, ps * 0.7)) });
    }
  }

  // 6. past the clearing (lane stage1-forest): the same passes on the same lattices from zCut to FOREST_SOUTH.zEnd, from their own
  //    random stream (everything above keeps its values); never inside the arena ring + pad, on the spring's basin or in a gateway
  const southOk = o.south === false || T ? null : southZone(L);
  const nNorth = items.length;
  if (southOk) {
    const FS = FOREST_SOUTH, mainRnd = rnd, sPath = sdfOf(southPaintShapes(L));
    rnd = prng(o.seed * 6151 + 29); swap = FS.swap; zoneOk = southOk;
    obstacleModels((x, z) => z <= zc && southOk(x, z));
    rockWalls(zRock, FS.zEnd, southOk); woods(zWood, FS.zEnd, southOk, FS.lowWoodsD);
    understory(zUnder, FS.zEnd, sPath, southOk); smallGrass(zGrass, FS.zEnd, sPath, southOk);
    rockClusters(Math.round((70 * (zc - FS.zEnd)) / (15 - zc)), FS.zEnd, zc, southOk);
    // stepping stones along the new trail (not on the spring's trodden ground), fallen logs with mushrooms
    const sd0 = set.dims.get('stones')!, sp = L.spring;
    (forestSouthTrail(L).filter((c) => c.type === 'capsule') as Extract<Shape, { type: 'capsule' }>[]).forEach((c, i) => {
      if (i % 2 || c.bz < FS.stonesTo || !southOk(c.bx, c.bz) || Math.hypot(c.bx - sp.x, c.bz - sp.z) < FS.springR + 0.8) return;
      const tx = c.bx - c.ax, tz = c.bz - c.az, tl = Math.hypot(tx, tz) || 1, side = (i % 4 ? 1 : -1) * (0.3 + rnd() * 0.4);
      items.push({ k: 'stones', x: c.bx - (tz / tl) * side, z: c.bz + (tx / tl) * side, s: (0.42 + rnd() * 0.16) / sd0.r, rot: rnd() * 6.283 });
    });
    const ld = set.dims.get('log_l')!;
    for (const [lx, lz, lr] of FS.logs) {
      items.push({ k: 'log_l', x: lx, z: lz, s: 1.9 / (2 * ld.r), rot: lr });
      add('mush_g', lx + 0.9, lz + 0.5, 0.36); add('mush_t', lx - 0.7, lz - 0.6, 0.5); add('mush_g', lx - 0.2, lz + 0.9, 0.28);
    }
    rnd = mainRnd; swap = null; zoneOk = null;
    for (let i = nNorth; i < items.length; i++) items[i].south = true;
  }

  // ---- instanced meshes: one per model part (each kind's camp -> clearing items first, so they keep their index and tint)
  const group = new Group(); group.name = 'forest';
  const uT = { value: 0 }, byK = new Map<string, Item[]>();
  for (const it of items) (byK.get(it.k) ?? byK.set(it.k, []).get(it.k)!).push(it);
  const matCache = new Map<string, Material>();
  const casters: Caster[] = [], castersS: Caster[] = [];
  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), C = new Color();
  for (const [k, list] of byK) {
    const dm = set.dims.get(k)!, kind: Caster['kind'] | null = k.startsWith('tree') || k.startsWith('birch') || k.startsWith('pine') ? 'tree' : k.startsWith('rock') ? 'rock' : k.startsWith('bush') ? 'bush' : null;
    const mats = list.map((it) => it.m ?? M.compose(P.set(it.x, 0, it.z), Q.setFromEuler(E.set(0, it.rot, 0)), S.set(it.s, it.s * (it.sy ?? 1), it.s)).clone());
    if (kind) for (const it of list) if (!it.m) (it.south ? castersS : casters).push({ x: it.x, z: it.z, s: it.s, r: dm.r, h: dm.h, kind });
    for (const part of set.parts.get(k)!) {
      const key = part.material.uuid + part.look;
      let mat = matCache.get(key);
      if (!mat) { mat = patchLook(o.fade(part.material), part.look, uT); if (o.gdark && (part.look === 'small' || part.look === 'white')) patchGroundDark(mat); matCache.set(key, mat); }
      const im = new InstancedMesh(part.geometry, mat, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, M.multiplyMatrices(m, part.matrix)));
      mats.forEach((_, i) => im.setColorAt(i, tint(part.look, i + k.length * 31, C, k.startsWith("fl_"))));
      im.castShadow = !!kind || k.startsWith('p_tent') || k === 'p_logs' || k === 'p_fence' || k === 'p_sign'; im.receiveShadow = true; im.name = `forest_${k}`;
      im.computeBoundingSphere();
      group.add(im);
    }
  }
  // lumen wisps: soft blue-teal motes drifting at the wood's edge and over the pond (1 draw call, additive, never on the ground)
  const wp: number[] = [];
  for (let i = 0; i < 2400 && wp.length < Math.round((o.low ? 70 : 160) * (T ? TOWN_DRESS.wisps : 1)) * 4; i++) {
    const x = -26 + rnd() * 52, z = zc + rnd() * (14 - zc), d = field(x, z);
    if (!(inWater(x, z, 0.6) || (d > -1.5 && d < 4)) || !inKeep(x, z)) continue;
    wp.push(x, 0.6 + rnd() * 2.6, z, rnd() * 6.283);
  }
  if (southOk) { // past the clearing: own stream, appended (the same Points, 1 call)
    const FS = FOREST_SOUTH, wr = prng(o.seed * 3301 + 17), cap = wp.length + (o.low ? FS.wisps[0] : FS.wisps[1]) * 4;
    for (let i = 0; i < 1600 && wp.length < cap; i++) {
      const x = -26 + wr() * 52, z = FS.zEnd + wr() * (zc - FS.zEnd), d = field(x, z);
      if (!(d > -1.5 && d < 4) || !southOk(x, z)) continue;
      wp.push(x, 0.6 + wr() * 2.6, z, wr() * 6.283);
    }
  }
  const northCasters = casters.length; casters.push(...castersS);
  const wg = new BG(), wPos = new Float32Array(wp.length / 4 * 3), wPh = new Float32Array(wp.length / 4);
  for (let i = 0; i < wp.length / 4; i++) { wPos.set([wp[i * 4], wp[i * 4 + 1], wp[i * 4 + 2]], i * 3); wPh[i] = wp[i * 4 + 3]; }
  wg.setAttribute('position', new BufferAttribute(wPos, 3)); wg.setAttribute('aPh', new BufferAttribute(wPh, 1));
  const wm = new ShaderMaterial({
    uniforms: { uT, uC: { value: new Color(FOREST.wisp) } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float aPh; uniform float uT; varying float vA;
      void main() { vec3 p = position; p.x += sin( uT * 0.5 + aPh ) * 0.35; p.y += sin( uT * 0.8 + aPh * 1.7 ) * 0.25; p.z += cos( uT * 0.45 + aPh ) * 0.35;
        vec4 mv = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * mv;
        vA = 0.55 + 0.45 * sin( uT * 1.6 + aPh * 3.0 ); gl_PointSize = 240.0 / -mv.z; }`,
    fragmentShader: `uniform vec3 uC; varying float vA;
      void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; float a = smoothstep( 1.0, 0.0, r ); a = a * a * vA;
        gl_FragColor = vec4( uC * ( a * 1.3 + smoothstep( 0.3, 0.0, r ) * vA * 2.2 ), 1.0 ); }`,
  });
  const wisps = new Points(wg, wm); wisps.name = 'forest_wisps'; wisps.frustumCulled = false; wisps.renderOrder = 2;
  group.add(wisps);
  // stream: a ribbon along the spline (unlit, moving light bands and sparkles like the pond)
  const caps = streamCaps().filter((c) => c.type === 'capsule') as Extract<Shape, { type: 'capsule' }>[];
  const sp: number[] = [], suv: number[] = [], si: number[] = []; let run = 0;
  const pts = [[caps[0].ax, caps[0].az], ...caps.map((c) => [c.bx, c.bz])];
  pts.forEach(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / tl, nzz = (b[0] - a[0]) / tl, w = GLADE.streamR + 0.12;
    if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    sp.push(x + nx * w, 0.03, z + nzz * w, x - nx * w, 0.03, z - nzz * w); suv.push(-1, run, 1, run);
    if (i) { const k = i * 2; si.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const sg = new BG(); sg.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); sg.setAttribute('uv', new BufferAttribute(new Float32Array(suv), 2)); sg.setIndex(si);
  const sm = new ShaderMaterial({
    uniforms: { uT, uDeep: { value: new Color(FOREST.water.deep) }, uShal: { value: new Color(FOREST.water.shallow) } }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec2 vXZ; void main() { vUv = uv; vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform float uT; uniform vec3 uDeep; uniform vec3 uShal; varying vec2 vUv; varying vec2 vXZ;
      void main() { float e = abs( vUv.x ); float shore = smoothstep( 0.4, 1.0, e ); vec3 c = mix( uDeep, uShal, shore );
        float fl = vUv.y * 2.2 - uT * 1.3;
        float band = sin( fl + sin( vUv.x * 3.0 + vUv.y * 0.7 ) * 1.4 ) * sin( fl * 0.63 + vUv.x * 2.1 + 1.3 );
        c += vec3( 0.55, 0.85, 0.9 ) * smoothstep( 0.5, 0.95, band ) * 0.3;
        float sk = sin( vXZ.x * 17.0 + uT * 2.3 ) * sin( vXZ.y * 19.0 - uT * 1.9 ) * sin( ( vXZ.x + vXZ.y ) * 11.0 + uT * 3.1 );
        c += vec3( 1.0 ) * smoothstep( 0.82, 0.97, sk ) * 0.55;
        c = mix( c, vec3( 0.95, 1.0, 1.0 ), smoothstep( 0.7, 0.95, e ) * 0.45 );
        gl_FragColor = vec4( c, ( 1.0 - smoothstep( 0.82, 1.0, e ) ) * mix( 0.82, 0.55, shore ) );
        #include <colorspace_fragment>
      }`,
  });
  sg.computeBoundingSphere(); // (culled like any mesh: it was drawn from every spot of the stage; the picture where it shows is the same)
  const stream = new Mesh(sg, sm); stream.name = 'forest_stream'; stream.renderOrder = 1;
  if (!T) group.add(stream); // (the town: the stream runs past the clearing, out of it)
  // lumen veil in the arch (additive, the palette's cool blue; never orange/red)
  const vg = new PlaneGeometry(GLADE.archHalf * 2 - 0.5, 3.0); vg.translate(GLADE.arch[0], 1.55, GLADE.arch[1]);
  const vm = new ShaderMaterial({
    uniforms: { uT, uC: { value: new Color(GLADE.veil) } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec2 vUv;
      void main() { float ex = 1.0 - smoothstep( 0.5, 1.0, abs( vUv.x * 2.0 - 1.0 ) ); float ey = smoothstep( 0.0, 0.1, vUv.y ) * ( 1.0 - smoothstep( 0.7, 1.0, vUv.y ) );
        float s = 0.55 + 0.45 * sin( vUv.x * 26.0 + sin( vUv.y * 5.0 - uT * 1.4 ) * 2.0 ) * sin( vUv.y * 9.0 - uT * 2.2 );
        gl_FragColor = vec4( uC * ex * ey * ( 0.3 + 0.45 * s ) * 0.85, 1.0 ); }`,
  });
  const veil = new Mesh(vg, vm); veil.name = 'forest_veil'; veil.renderOrder = 2;
  if (!T) group.add(veil);
  // lumen wells: one additive mesh (flat ring quads + two crossed light planes each)
  const lp: number[] = [], luv: number[] = [], lk: number[] = [], li: number[] = [];
  const quad = (v: number[][], k: number) => { const b = lp.length / 3; v.forEach((p) => lp.push(p[0], p[1], p[2])); luv.push(0, 0, 1, 0, 1, 1, 0, 1); lk.push(k, k, k, k); li.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const [x, z, R] of GLADE.wells) {
    quad([[x - R, 0.045, z + R], [x + R, 0.045, z + R], [x + R, 0.045, z - R], [x - R, 0.045, z - R]], 0);
    const w = R * 0.85, h = 3.4;
    quad([[x - w, 0, z], [x + w, 0, z], [x + w, h, z], [x - w, h, z]], 1);
    quad([[x, 0, z - w], [x, 0, z + w], [x, h, z + w], [x, h, z - w]], 1);
  }
  const lg = new BG(); lg.setAttribute('position', new BufferAttribute(new Float32Array(lp), 3)); lg.setAttribute('uv', new BufferAttribute(new Float32Array(luv), 2)); lg.setAttribute('aK', new BufferAttribute(new Float32Array(lk), 1)); lg.setIndex(li);
  const lm = new ShaderMaterial({
    uniforms: { uT, uC: { value: new Color(GLADE.veil) } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `attribute float aK; varying vec2 vUv; varying float vK; void main() { vUv = uv; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec2 vUv; varying float vK;
      void main() { float a;
        if ( vK < 0.5 ) { vec2 p = vUv * 2.0 - 1.0; float r = length( p ), an = atan( p.y, p.x );
          float ring = smoothstep( 0.05, 0.0, abs( r - 0.9 ) ) + 0.7 * smoothstep( 0.03, 0.0, abs( r - 0.66 ) );
          float dash = smoothstep( 0.035, 0.0, abs( r - 0.78 ) ) * step( 0.5, fract( ( an + uT * 0.35 ) * 1.9099 ) );
          float core = ( 1.0 - smoothstep( 0.0, 0.9, r ) ); core = core * core * ( 0.55 + 0.15 * sin( uT * 1.7 ) );
          a = ( ring + dash + core ) * step( r, 1.0 );
        } else { float ex = 1.0 - abs( vUv.x * 2.0 - 1.0 ); ex = ex * ex; float ey = ( 1.0 - vUv.y ); ey = ey * ey;
          a = ex * ey * ( 0.32 + 0.1 * sin( vUv.y * 9.0 - uT * 2.0 ) ); }
        gl_FragColor = vec4( uC * a * 1.7, 1.0 ); }`,
  });
  lg.computeBoundingSphere();
  const wells = new Mesh(lg, lm); wells.name = 'forest_wells'; wells.renderOrder = 2;
  // the town draws no well: the camp's one (0.9, 3.6) read as a fourth warp (team A review 2026-12-09); the stage keeps all four
  if (!o.town) group.add(wells);
  return {
    group, casters, northCasters, items: items.length,
    update(time: number) { uT.value = time; },
    dispose() { for (const m of matCache.values()) m.dispose(); wg.dispose(); wm.dispose(); sg.dispose(); sm.dispose(); vg.dispose(); vm.dispose(); lg.dispose(); lm.dispose(); group.traverse((x) => (x as InstancedMesh).isInstancedMesh && (x as InstancedMesh).dispose()); },
  };
}

/** per-instance value / hue variation (white = unchanged) */
export function tint(look: Look, i: number, out: Color, flower = false) {
  const r = prng(i * 2654435761 + 7);
  if (look === 'leaf' || look === 'pine' || look === 'bark') { const v = 0.86 + r() * 0.24, h = r(); return out.setRGB(v * (0.94 + h * 0.1), v, v * (0.92 + (1 - h) * 0.12)); }
  if (look === 'rock') { const v = 0.85 + r() * 0.3; return out.setRGB(v, v, v * (1 + r() * 0.06)); }
  if (look === 'wood') return out.setRGB(1, 1, 1);
  if (look === 'plain') { const v = 0.62 + r() * 0.12; return out.setRGB(v, v, v * 1.05); } // stepping stones: worn grey, not white
  const v = flower ? 1.08 + r() * 0.28 : 0.9 + r() * 0.2; // flowers a little brighter than their texture (instance colour may pass 1)
  return out.setRGB(v, v, v);
}

const V3 = (v: readonly number[]) => ({ value: new Vector3(v[0], v[1], v[2]) });
/** Shader touches on the (already near-faded) Lambert: wind sway on foliage, stone + moss on rocks, whitened petals, greener pines. */
export function patchLook(m: Material, look: Look, uT: { value: number }): Material {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  if (look === 'wood') (m as MeshLambertMaterial).color.setRGB(0.4, 0.27, 0.17); // one weathered brown for the kit's orange / tan planks (orange stays reserved)
  if (look === 'prop') { // the kit's red canvas and orange wood -> cream canvas, teal trim, weathered browns (red / orange stay reserved)
    const P: Record<string, [number, number, number]> = { colorRed: [0.87, 0.81, 0.66], colorRedDark: [0.17, 0.6, 0.55], wood: [0.5, 0.34, 0.22], woodDark: [0.36, 0.24, 0.15], woodBark: [0.4, 0.28, 0.18],
      woodBarkDark: [0.33, 0.22, 0.15], woodInner: [0.8, 0.67, 0.5], woodBirch: [0.86, 0.81, 0.7], leafsDark: [0.17, 0.6, 0.55], stone: [0.5, 0.55, 0.6] };
    const c = P[m.name]; if (c) (m as MeshLambertMaterial).color.setRGB(c[0], c[1], c[2], SRGBColorSpace);
  }
  if (look === 'mush') { const c = (m as MeshLambertMaterial).color; if (c.r > c.g * 1.3) c.set(0xa78bfa); } // red caps -> the palette violet (red stays reserved)
  if (look === 'pine') (m as MeshLambertMaterial).color.setRGB(0.62, 0.95, 0.6); // the USN pines are yellow-olive: pull them toward the meadow green
  const sway = look === 'leaf' || look === 'pine' ? [0.018, 1.2] : look === 'small' || look === 'white' ? [0.07, 0.05] : null;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.uFT = uT;
    let vh = 'uniform float uFT;\nvarying vec3 vFWN; varying vec3 vFWP;\n', fh = 'varying vec3 vFWN; varying vec3 vFWP;\n';
    let vb = `
      #ifdef USE_INSTANCING
        mat4 fIM = modelMatrix * instanceMatrix;
      #else
        mat4 fIM = modelMatrix;
      #endif
      vFWN = normalize( mat3( fIM ) * objectNormal );`;
    if (sway) vb += `
      { vec3 fO = fIM[3].xyz; float fA = ${sway[0].toFixed(3)} * max( transformed.y - ${sway[1].toFixed(2)}, 0.0 );
        transformed.x += sin( uFT * 1.3 + fO.x * 0.35 + fO.z * 0.21 ) * fA; transformed.z += sin( uFT * 1.05 + fO.z * 0.3 ) * fA * 0.6; }`;
    vb += '\n      vFWP = ( fIM * vec4( transformed, 1.0 ) ).xyz;';
    sh.vertexShader = vh + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + vb);
    let frag = '';
    if (look === 'rock') {
      Object.assign(sh.uniforms, { uFStone: V3(FOREST.stone), uFMossA: V3(FOREST.moss[0]), uFMossB: V3(FOREST.moss[1]) });
      fh += 'uniform vec3 uFStone; uniform vec3 uFMossA; uniform vec3 uFMossB;\n';
      frag = `
      { float fL = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
        vec3 fRock = uFStone * ( 0.55 + 4.0 * fL );
        float fN = 0.5 + 0.25 * sin( vFWP.x * 2.3 + sin( vFWP.z * 1.7 ) * 1.5 ) + 0.25 * sin( vFWP.z * 2.9 + vFWP.y * 1.9 );
        float fM = smoothstep( 0.45, 0.9, vFWN.y + ( fN - 0.5 ) * 0.7 - max( 0.0, 0.25 - vFWP.y ) * 0.0 );
        vec3 fMoss = mix( uFMossA, uFMossB, fN ) * ( 0.75 + 2.5 * fL );
        diffuseColor.rgb = mix( fRock, fMoss, fM ); }`;
    } else if (look === 'wood') {
      frag = `
      { float fPl = smoothstep( 0.0, 0.08, abs( fract( vFWP.z * 2.4 ) - 0.5 ) - 0.04 ); // plank gaps across the walking direction
        diffuseColor.rgb *= ( 0.62 + 0.38 * fPl ) * ( 0.9 + 0.2 * sin( floor( vFWP.z * 2.4 ) * 12.9898 ) ); }`;
    } else if (look === 'white') {
      frag = `
      { vec3 c = diffuseColor.rgb; float fP = smoothstep( 0.0, 0.06, max( c.r, c.b ) - c.g );
        diffuseColor.rgb = mix( c, vec3( 0.86, 0.86, 0.8 ) * ( 0.75 + 0.6 * dot( c, vec3( 0.33 ) ) ), fP * 0.92 ); }`;
    }
    sh.fragmentShader = fh + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + frag);
  };
  m.customProgramCacheKey = () => prevKey() + '|forest-' + look;
  m.needsUpdate = true;
  return m;
}

// ------------------------------------------------------------------ ground paint + water
interface Paint { g: CanvasRenderingContext2D; U: (x: number) => number; V: (z: number) => number; sx: number }
/** Warm sun flecks where the canopy edge meets open ground (cheap stand-in for light through leaves), and a clear pond bed. */
export function paintForestGround(c: Paint, casters: Caster[], L: LevelDef, field: Sdf, seed: number, south = false) {
  const { g, U, V, sx } = c, rnd = prng(seed * 1931 + 5);
  g.save();
  // forest floor: a cool, darker green under the woods (multiply), so the sunny meadow and the trail read as a lit clearing
  // (past the clearing: the same canvas reaches FOREST_SOUTH.zEnd and fades out round the arena ring; its rows stay on the same
  // half-metre lattice, so the camp -> clearing values are the same numbers as before)
  {
    const ar = south ? arenaOf(L) : undefined, ap = ar ? ar.r + FOREST_SOUTH.arenaPad : 0;
    const x0 = -34, x1 = 34, z0 = south ? FOREST_SOUTH.zEnd : FOREST.zCut - 2, z1 = 16, res = 2; // 2 px per m, smoothed when drawn (south: none past zEnd)
    const mw = (x1 - x0) * res, mh = (z1 - z0) * res, cv = document.createElement('canvas'); cv.width = mw; cv.height = mh;
    const mg = cv.getContext('2d')!, img = mg.createImageData(mw, mh), [sr, sg, sb] = FOREST.floor;
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
      const x = x0 + (i + 0.5) / res, z = z0 + (j + 0.5) / res, d = field(x, z);
      let a = (FOREST.meadow + (1 - FOREST.meadow) * Math.min(1, Math.max(0, (d - 0.3) / 3.2))) * Math.min(1, Math.max(0, (z - z0) / 3)) * (0.7 + 0.3 * nz(x, z, 2.5)); // 0.2 on the meadow: a deeper green than the lime base
      if (ar) { const t = Math.min(1, Math.max(0, (Math.hypot(x - ar.x, z - ar.z) - ap) / 4)); if (t < 1) a *= t * t * (3 - 2 * t); }
      const o = (j * mw + i) * 4;
      img.data[o] = 255 * (1 - a * (1 - sr)); img.data[o + 1] = 255 * (1 - a * (1 - sg)); img.data[o + 2] = 255 * (1 - a * (1 - sb)); img.data[o + 3] = 255;
    }
    mg.putImageData(img, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true;
    g.drawImage(cv, U(x0), V(z0), U(x1) - U(x0), V(z1) - V(z0));
  }
  g.globalCompositeOperation = 'soft-light';
  for (const k of casters) {
    if (k.kind !== 'tree') continue;
    const R = k.r * k.s * 0.9;
    for (let i = 0; i < 7; i++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * R, x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d;
      if (field(x, z) > 4) continue;
      const rr = (0.18 + rnd() * 0.4) * sx;
      g.fillStyle = `rgba(255,240,184,${0.5 + rnd() * 0.35})`;
      g.beginPath(); g.ellipse(U(x), V(z), rr * 1.3, rr, rnd() * 3, 0, 6.283); g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
  // stream bed (sandy rim, clear blue-green) and the veil's light on the ground under the arch
  {
    const caps = streamCaps(), R = GLADE.streamR;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (w: number, style: string) => { g.strokeStyle = style; g.lineWidth = w * sx; g.beginPath(); caps.forEach((c, i) => { if (c.type !== 'capsule') return; if (!i) g.moveTo(U(c.ax), V(c.az)); g.lineTo(U(c.bx), V(c.bz)); }); g.stroke(); };
    stroke((R + 0.4) * 2, 'rgba(107,90,62,0.8)'); stroke((R + 0.08) * 2, '#22809a'); stroke(R, '#15506b');
    const [ax, az] = GLADE.arch, gr = g.createRadialGradient(U(ax), V(az), 0, U(ax), V(az), 3.2 * sx);
    gr.addColorStop(0, 'rgba(120,215,255,0.55)'); gr.addColorStop(1, 'rgba(120,215,255,0)');
    g.globalCompositeOperation = 'screen'; g.fillStyle = gr; g.beginPath(); g.arc(U(ax), V(az), 3.2 * sx, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over';
  }
  // pond bed: lighter, clear blue-green with a sandy rim (the old bed was near navy)
  const ws = L.obstacles.filter((b) => b.kind === 'water' && b.z > FOREST.zCut);
  g.fillStyle = 'rgba(107,90,62,0.8)'; // wet earth, not a pale pool rim
  for (const w of ws) { g.beginPath(); g.arc(U(w.x), V(w.z), (w.r + 0.35) * sx, 0, 6.283); g.fill(); }
  for (const w of ws) {
    const gr = g.createRadialGradient(U(w.x), V(w.z), 0, U(w.x), V(w.z), (w.r + 0.1) * sx);
    gr.addColorStop(0, '#15506b'); gr.addColorStop(0.65, '#22809a'); gr.addColorStop(1, '#5fb9b6');
    g.fillStyle = gr; g.beginPath(); g.arc(U(w.x), V(w.z), (w.r + 0.1) * sx, 0, 6.283); g.fill();
  }
  g.restore();
}

/** Clear water: brighter deep/shallow colours, moving ripple light and sparkles (no refraction). Chains on the water's Phong.
 *  The overlapping pond discs become one plane cut to their union in the shader (the overlap was blended twice: a visible seam). */
export function patchForestWater(mesh: Mesh, L: LevelDef) {
  const m = mesh.material as Material, ws = L.obstacles.filter((b) => b.kind === 'water').slice(0, 4);
  const circ = [0, 1, 2, 3].map((i) => (ws[i] ? new Vector3(ws[i].x, ws[i].z, ws[i].r + 0.05) : new Vector3(9999, 9999, 0)));
  if (ws.length) {
    const x0 = Math.min(...ws.map((w) => w.x - w.r)) - 0.2, x1 = Math.max(...ws.map((w) => w.x + w.r)) + 0.2, z0 = Math.min(...ws.map((w) => w.z - w.r)) - 0.2, z1 = Math.max(...ws.map((w) => w.z + w.r)) + 0.2;
    const ge = new PlaneGeometry(x1 - x0, z1 - z0); ge.rotateX(-Math.PI / 2); ge.translate((x0 + x1) / 2, 0.035, (z0 + z1) / 2);
    mesh.geometry = ge; // the old disc geometry is freed by RoamWater.dispose
  }
  const u = { uFWT: { value: 0 }, uFWC: { value: circ } };
  const c = (h: number) => { const k = new Color(h); return new Vector3(k.r, k.g, k.b); }; // Color(hex) is linear already
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, u, { uFWDeep: { value: c(FOREST.water.deep) }, uFWShal: { value: c(FOREST.water.shallow) }, uFWOp: { value: [...FOREST.water.op] } });
    sh.vertexShader = 'varying vec2 vFWUv; varying vec2 vFWXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFWUv = uv; vFWXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = 'uniform float uFWT; uniform vec3 uFWDeep; uniform vec3 uFWShal; uniform vec2 uFWOp; uniform vec3 uFWC[4]; varying vec2 vFWUv; varying vec2 vFWXZ;\n' + sh.fragmentShader
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        float fwD = 1e5;
        for ( int i = 0; i < 4; i++ ) fwD = min( fwD, length( vFWXZ - uFWC[ i ].xy ) - uFWC[ i ].z );
        if ( fwD > 0.0 ) discard;
        float fwR = clamp( 1.0 + fwD / 2.6, 0.0, 1.0 ); // 1 at the shore, 0 from 2.6 m in
        diffuseColor.rgb = mix( uFWDeep, uFWShal, smoothstep( 0.15, 1.0, fwR ) );
        diffuseColor.a = mix( uFWOp.x, uFWOp.y, smoothstep( 0.35, 1.0, fwR ) );`)
      .replace('#include <opaque_fragment>', `{
          vec2 q = vFWXZ; float t = uFWT;
          float band = sin( q.x * 3.1 + sin( q.y * 2.3 + t * 0.9 ) * 1.6 + t * 1.4 ) * sin( q.y * 3.7 - sin( q.x * 1.9 - t * 0.7 ) * 1.4 - t * 1.1 );
          outgoingLight += vec3( 0.55, 0.85, 0.9 ) * smoothstep( 0.55, 0.95, band ) * 0.28;
          float sp = sin( q.x * 17.0 + t * 2.3 ) * sin( q.y * 19.0 - t * 1.9 ) * sin( ( q.x + q.y ) * 11.0 + t * 3.1 );
          outgoingLight += vec3( 1.0 ) * smoothstep( 0.82, 0.97, sp ) * 0.85;
          outgoingLight = mix( outgoingLight, vec3( 0.95, 1.0, 1.0 ), smoothstep( 0.9, 1.0, fwR ) * 0.5 );
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => prevKey() + '|forestWater';
  m.needsUpdate = true;
  return { update(time: number) { u.uFWT.value = time; } };
}
