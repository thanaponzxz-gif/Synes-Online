// Lane stage2-dressing (owner 2026-12-05 "สั่งการให้ทำ asset ด่าน 2"): the stage-2 frost lake (ruleset `ninja-stage2-2`, `?stage=2`,
// DES-023 "ทะเลสาบผลึกเยือกแข็ง") dressed with real models, the way stage 1 got its forest_v1 pass (forest.ts). Render only: the sim
// never reads any of this and no collision is added or moved. Gated by the level (view.ts): no other stage gets any of it.
// `?frostdress=0` (or `?forest=0`) = the picture before.
//   - assets first (ADR-010): the forest_v1 set already in the repo (Quaternius Ultimate Stylized Nature + Kenney Nature Kit, CC0,
//     docs/ASSETS.md) incl. two pines stage 1 does not load, and the CX-V ice shards (fx_crystal_shard_a/b, team-made, in the repo).
//     Nothing downloaded, no new file. The kit's ice crystals (synes_kit `crystal_cluster`) stay where the frost scatter put them.
//   - every kit tree / rock / bush / flower patch the frost scatter placed (roam.ts, the DES-023 layout: ice cliffs along the creek,
//     open ice round the boss platform and over the river) becomes a set model on the same spot, same footprint, about the same
//     height: snow pines, snow-capped blue-grey stone, snowy bushes, violet heather, snow mounds
//   - added on its own random stream: dry grass with white tips and violet heather along the walkable edges, small snowy stones, ice
//     shards on the lake shore, fallen logs under snow, a few walk-through tufts on open snow (never on a painted trail, the ice, the
//     arena ring, a gateway or the spring), and the camp's tent / fences / signpost from the set (stage 1's spots: the same collision
//     props stand there on this stage too)
//   - snow on every up-facing face (frost.ts snowCover); colours from DES-023 §1.1 and natural stone / bark / straw only
//     (#FF7A1A / #FF3355 never used: they belong to the warnings)
//   - crowns, trunks, big rocks and bushes clear a dithered hole round the camera -> player line (ADR-005, as windleaf.ts)
// Low tier: lighter pines and rocks, fewer small plants. Every instanced mesh goes through InstanceCuller (view.ts).
// Every value below is a team B pick (ADR-020 / ADR-022: the stage's designer picks), written down for team A's review afterwards.
import {
  Group, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Color, Box3, type BufferGeometry, type Material, type Mesh, type Object3D,
  type MeshLambertMaterial,
} from 'three';
import { loadAsset } from './models.ts';
import { prng, type Caster } from './envArt.ts';
import { lookOf, nz, patchLook, type ForestSet, type Look } from './forest.ts';
import { RIVER, frostArena, frostLake } from './frost.ts';
import type { LevelDef } from '../../shared/data/level.ts';

/** `?frostdress=0` = the frost lake's kit picture (before this pass) */
export function frostDressFromQuery(q: URLSearchParams): boolean {
  const v = (q.get('frostdress') ?? '').toLowerCase();
  return v !== '0' && v !== 'off';
}

/** picked values (team B, ADR-020 / ADR-022; team A reviews afterwards) */
export const FROST_DRESS = {
  /** a kit pine's height times this = the set pine's height (the set pines are slimmer than the kit's cone pine) */
  treeH: 1.12,
  /** Medium+: pines by place (noise patches): small pine below `small`, tall pine B above `tallB`, else tall pine A or the wide pine */
  pine: { small: 0.3, tallB: 0.72, wide: 0.3 },
  /** Low: share of tall pine A (2,128 tris); the rest the wide pine (838 tris) */
  lowTall: 0.25,
  /** a kit rock at least this wide (footprint radius, m) is a cliff rock (tall stone / boulder / rock cluster), smaller ones stay small */
  cliffR: 1.2,
  /** a cliff rock's height = the kit rock's height x cliffH, at most its footprint radius x cliffHMax (the kit rock is flat) */
  cliffH: 1.3, cliffHMax: 1.7,
  /** colours: pine needles, bush leaves, logs (linear rgb, multiply the textures); stone (forest.ts rock look: lightness x this) */
  needle: [0.3, 0.52, 0.48] as [number, number, number], leaf: [0.34, 0.55, 0.5] as [number, number, number],
  wood: [0.34, 0.26, 0.22] as [number, number, number], stone: [0.4, 0.46, 0.56] as [number, number, number],
  /** bark: a lighter grey-brown multiplier (the dark USN bark read as black lines from the field camera) */
  bark: [1.6, 1.5, 1.5] as [number, number, number],
  /** dry grass (sRGB): base -> white tip, the tip from this share of the tuft's height */
  straw: { base: 0xbfb08c, tip: 0xf1f5f8, from: 0.4 },
  /** dry-grass clump height and heather height outside the walkable ground (m; walk-through ones on walkable snow stay lower) */
  strawH: 0.56, heatherH: 0.34,
  /** heather: the palette violet (DES-023 §1.1) over the purple clump's texture */
  heather: 0xa78bfa,
  /** ice shards (sRGB, DES-023 §1.1 ice / lumen); lumen share; emissive strength */
  shard: { ice: 0x8fd3f4, lumen: 0x5cf2e6, lumenShare: 0.3, glow: 0.28 },
  /** snow on up-facing faces per look: [amount 0..1, from, to] = how white, and the face slope (dot of its normal with up) where the
   *  snow starts / is full (the set's smooth normals catch far more "up" than the flat-shaded kit; a little noise breaks the edge) */
  snow: { pine: [0.7, 0.7, 0.97], bark: [0.35, 0.6, 0.9], rock: [0.92, 0.42, 0.78], mound: [0, 0, 1], bush: [0.6, 0.62, 0.92], wood: [0.9, 0.45, 0.8],
    prop: [0.7, 0.55, 0.88], straw: [0, 0, 1], heather: [0.25, 0.6, 0.95], shard: [0, 0, 1] } as Record<FLook, [number, number, number]>,
  /** snow colour (linear rgb, as frost.ts snowCover) */
  snowRgb: [0.8, 0.86, 0.93] as [number, number, number],
  /** edge band just outside the walkable ground (m from its edge) for dry grass / heather / stones / shards; grid step (m) */
  edge: [0.15, 1.7] as [number, number], edgeStep: 0.7,
  /** per edge spot: dry-grass clump, heather clump (more where the noise is high), small stone, ice shards (lake shore only) */
  edgeP: { straw: 0.22, heather: 0.1, stone: 0.035, shard: 0.06 },
  /** walk-through tufts on open snow: chance per spot (grid 1.1 m), at least this far from a painted trail (m) */
  openP: 0.14, openPath: 0.3,
  /** Low tier: small plants x this */
  lowSmall: 0.55,
  /** fallen logs under snow: how many, and their band outside the walkable edge (m) */
  logs: 6, logD: [1.0, 2.2] as [number, number],
} as const;

type FLook = 'pine' | 'bark' | 'rock' | 'mound' | 'bush' | 'wood' | 'prop' | 'straw' | 'heather' | 'shard';

/** forest_v1 pieces stage 1 does not load + the CX-V ice shards (all already in the repo and registered, docs/ASSETS.md) */
const EXTRA: Record<string, string> = {
  pine_b: './assets/models/forest_v1/env_pine_tall_b_v01.glb',
  pine_sm: './assets/models/forest_v1/env_pine_small_v01.glb',
  shard_a: './assets/exp/fx/kit/fx_crystal_shard_a.glb',
  shard_b: './assets/exp/fx/kit/fx_crystal_shard_b.glb',
};
/** Add this stage's extra pieces to the forest set (stage 1 never reads these keys; the windleaf stage loads `pine_b` itself).
 *  A missing piece is left out: the plan then uses a piece that is there (pine_b / pine_sm -> pine, no shards). */
export async function addFrostPieces(set: ForestSet): Promise<void> {
  const want = Object.entries(EXTRA).filter(([k]) => !set.parts.has(k));
  const roots = await Promise.all(want.map(async ([k, f]) => [k, await loadAsset(f)] as const));
  const box = new Box3();
  for (const [k, root] of roots) {
    if (!root) { console.warn('[synes] frost dress piece missing', k); continue; }
    root.updateMatrixWorld(true);
    const list: { geometry: BufferGeometry; material: Material; matrix: Matrix4; look: Look }[] = [];
    root.traverse((o: Object3D) => {
      const m = o as Mesh; if (!m.isMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      list.push({ geometry: m.geometry, material: mat, matrix: m.matrixWorld.clone(), look: lookOf(k, mat) });
    });
    box.setFromObject(root);
    set.dims.set(k, { h: Math.max(0.05, box.max.y), r: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2, lx: box.max.x - box.min.x, lz: box.max.z - box.min.z });
    set.parts.set(k, list);
  }
}

/** kit pieces this pass draws instead (the frost scatter's trees, rocks, bushes, flower patches); the kit's crystals stay */
export const frostTakes = (name: string) => name.startsWith('tree') || name === 'rock_a' || name === 'rock_b' || name === 'bush' || name === 'flower_patch';
/** one placed kit piece: name, matrix, the kit model's own footprint radius / height (envArt propDims) */
export interface KitSlot { name: string; m: Matrix4; r: number; h: number }
/** one placed set piece (k = a key of the set, or `mound` = rock_b drawn as a snow mound) */
export interface FrostItem { k: string; m: Matrix4; caster?: Caster['kind']; /** walk-through small piece (allowed on walkable ground) */ small?: boolean; /** drawn on a kit piece's spot */ kit?: boolean }
type Dims = { h: number; r: number; lx: number; lz: number };
type Sdf = (x: number, z: number) => number;
const ALIAS: Record<string, string> = { mound: 'rock_b' };
export const frostPartsKey = (k: string) => ALIAS[k] ?? k;

/** Where everything goes (pure: no three.js scene, no GPU). `dims` = the set's model sizes (forest.ts ForestSet.dims). */
export function planFrostDress(o: { dims: Map<string, Dims>; L: LevelDef; field: Sdf; path: Sdf; seed: number; low: boolean; kit: KitSlot[] }): FrostItem[] {
  const { dims, L, field, path, low } = o, FD = FROST_DRESS;
  const has = (k: string) => dims.has(frostPartsKey(k));
  const D = (k: string) => dims.get(frostPartsKey(k))!;
  const items: FrostItem[] = [];
  const P = new Vector3(), Q = new Quaternion(), S = new Vector3(), E = new Euler();
  const put = (k: string, x: number, z: number, sxz: number, sy: number, rot: number, caster?: FrostItem['caster'], small?: boolean) => {
    items.push({ k, m: new Matrix4().compose(P.set(x, 0, z), Q.setFromEuler(E.set(0, rot, 0)), S.set(sxz, sy, sxz)), caster, small });
  };
  /** height h (m), uniform scale */
  const putH = (k: string, x: number, z: number, h: number, rot: number, caster?: FrostItem['caster'], small?: boolean) => { const s = h / D(k).h; put(k, x, z, s, s, rot, caster, small); };
  const arena = frostArena(L), lake = frostLake(L), sp = L.spring;
  const onIce = (x: number, z: number) => (!!arena && Math.hypot(x - arena.x, z - arena.z) < arena.r + 6.6) || (z > RIVER.z0 - 0.6 && z < RIVER.z1 + 0.6);
  const inLake = (x: number, z: number, pad: number) => lake.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + pad);
  const nearSolid = (x: number, z: number, pad: number) => L.obstacles.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + pad);
  const inGate = (x: number, z: number) => L.gates.some((g) => Math.abs((x - g.x) * g.dirz - (z - g.z) * g.dirx) < 1.4 && Math.abs((x - g.x) * g.dirx + (z - g.z) * g.dirz) < g.width / 2 + 1.0);
  const nearSpring = (x: number, z: number, pad: number) => Math.hypot(x - sp.x, z - sp.z) < sp.r + pad;
  const hash = (x: number, z: number, salt: number) => prng(Math.round(x * 37.1) * 92821 + Math.round(z * 41.3) * 68917 + salt * 7919 + o.seed)();
  const pine = (x: number, z: number) => {
    const u = hash(x, z, 1);
    if (low) return u < FD.lowTall ? 'pine' : 'pine_w';
    const n = nz(x, z, 0.9);
    if (n < FD.pine.small && has('pine_sm')) return 'pine_sm';
    if (n > FD.pine.tallB && has('pine_b')) return 'pine_b';
    return u < FD.pine.wide ? 'pine_w' : 'pine';
  };
  const rnd = prng(o.seed * 5167 + 31);
  const strawK = () => (!low && rnd() < 0.3 ? 'grass_t' : 'grass_s');
  /** a clump of dry grass (n tufts) round x, z within spread (m); h = tuft height (m) */
  const straw = (x: number, z: number, n: number, spread: number, h: number, small = false) => { for (let i = 0; i < n; i++) { const k = strawK(); putH(k, x + (rnd() - 0.5) * spread, z + (rnd() - 0.5) * spread, h * (0.75 + rnd() * 0.5) * (k === 'grass_t' ? 1.15 : 1), rnd() * 6.283, undefined, small); } };
  const heather = (x: number, z: number, n: number, spread: number, small = false) => { for (let i = 0; i < n; i++) putH('fl_purple', x + (rnd() - 0.5) * spread, z + (rnd() - 0.5) * spread, (small ? 0.26 : FD.heatherH) + rnd() * 0.16, rnd() * 6.283, undefined, small); };

  // 1. the frost scatter's kit pieces -> set models on the same spot (footprint and height kept)
  for (const s of o.kit) {
    s.m.decompose(P, Q, S); E.setFromQuaternion(Q, 'YXZ');
    const x = P.x, z = P.z, rot = E.y, kitR = s.r * Math.max(S.x, S.z), kitH = s.h * S.y;
    if (s.name.startsWith('tree')) { putH(pine(x, z), x, z, kitH * FD.treeH, rot, 'tree'); continue; }
    if (s.name === 'rock_a') {
      const big = kitR >= FD.cliffR, u = hash(x, z, 2);
      const k = big ? (low ? (u < 0.5 ? 'rock_t' : 'rock_a') : u < 0.4 ? 'rock_t' : u < 0.7 ? 'rock_c' : 'rock_k') : u < 0.5 ? 'rock_a' : 'rock_b';
      const d = D(k), sxz = (kitR * 0.95) / d.r, h = big ? Math.min(kitH * FD.cliffH, kitR * FD.cliffHMax) : kitH;
      put(k, x, z, sxz, h / d.h, rot, big || kitR > 0.5 ? 'rock' : undefined, kitR < 0.5); // (kit pebbles by the trails stay walk-through)
      continue;
    }
    if (s.name === 'rock_b') { const d = D('mound'); put('mound', x, z, (kitR * 1.05) / d.r, (kitH * 0.75) / d.h, rot, undefined, true); continue; } // snow mound (walk-through)
    if (s.name === 'bush') {
      if (field(x, z) < 0) { heather(x, z, 2 + Math.floor(rnd() * 2), kitR * 1.2, true); straw(x, z, 1 + Math.floor(rnd() * 2), kitR * 1.4, 0.34, true); } // on walkable snow: walk-through heather + dry grass
      else { const d = D('bush_r'); put('bush_r', x, z, kitR / d.r, (kitH * 1.05) / d.h, rot, 'bush'); }
      continue;
    }
    if (s.name === 'flower_patch') { heather(x, z, 2 + Math.floor(rnd() * 2), Math.max(0.6, kitR * 1.4)); straw(x, z, 1 + Math.floor(rnd() * 2), Math.max(0.8, kitR * 1.6), 0.4); }
  }

  for (const it of items) it.kit = true;

  // 2. the walkable edges: dry grass with white tips, violet heather, small snowy stones, ice shards on the lake shore
  const B = L.bounds, df = low ? FD.lowSmall : 1, st = FD.edgeStep, shards = has('shard_a') && has('shard_b');
  const edgeOk = (x: number, z: number) => !onIce(x, z) && !nearSolid(x, z, 0.35) && !inGate(x, z) && !nearSpring(x, z, 0.8) && path(x, z) > 0.35 && z < L.start.z + 7;
  for (let z = B.z1 - 0.5; z > B.z0 + 0.5; z -= st) for (let x = B.x0 + 0.5; x < B.x1 - 0.5; x += st) {
    const jx = x + (rnd() - 0.5) * st * 0.9, jz = z + (rnd() - 0.5) * st * 0.9, d = field(jx, jz), r = rnd() / df, n = nz(jx, jz, 1.4);
    if (d < FD.edge[0] || d > FD.edge[1] || !edgeOk(jx, jz)) continue;
    const E2 = FD.edgeP;
    let c = E2.straw; if (r < c) { straw(jx, jz, 1 + Math.floor(rnd() * 3), 0.8, FD.strawH); continue; }
    c += E2.heather * (n > 0.5 ? 1.5 : 0.5); if (r < c) { heather(jx, jz, 2 + Math.floor(rnd() * 2), 0.8); continue; }
    c += E2.stone; if (r < c) { const k = rnd() < 0.5 ? 'rock_a' : 'rock_b'; putH(k, jx, jz, 0.22 + rnd() * 0.3, rnd() * 6.283); continue; }
    c += E2.shard; if (shards && r < c && inLake(jx, jz, 1.4)) { // 2-4 shards, leaning out of the snow
      for (let i = 0, m = 2 + Math.floor(rnd() * 3); i < m; i++) {
        const k = rnd() < 0.5 ? 'shard_a' : 'shard_b', h = 0.35 + rnd() * 0.55, s = h / D(k).h, sx = jx + (rnd() - 0.5) * 0.7, sz = jz + (rnd() - 0.5) * 0.7;
        items.push({ k, m: new Matrix4().compose(P.set(sx, 0, sz), Q.setFromEuler(E.set((rnd() - 0.5) * 0.7, rnd() * 6.283, (rnd() - 0.5) * 0.7, 'YXZ')), S.set(s * (0.8 + rnd() * 0.4), s, s * (0.8 + rnd() * 0.4))) });
      }
    }
  }

  // 3. a few walk-through tufts on open snow (never on a trail, the ice lake, the arena ring or round the spring)
  for (let z = B.z1 - 0.5; z > B.z0 + 0.5; z -= 1.1) for (let x = B.x0 + 0.5; x < B.x1 - 0.5; x += 1.1) {
    const jx = x + (rnd() - 0.5) * 0.9, jz = z + (rnd() - 0.5) * 0.9, r = rnd() / df;
    if (field(jx, jz) > -0.4 || r >= FD.openP || path(jx, jz) < FD.openPath || inLake(jx, jz, 0.3) || onIce(jx, jz) || nearSpring(jx, jz, 2.2) || inGate(jx, jz) || nearSolid(jx, jz, 0.4)) continue;
    if (rnd() < 0.35) heather(jx, jz, 1 + Math.floor(rnd() * 2), 0.5, true); else straw(jx, jz, 1 + Math.floor(rnd() * 2), 0.5, 0.3, true);
  }

  // 4. fallen logs under snow, along the walkable edge (outside it), apart from each other
  const logs: [number, number][] = [];
  for (let i = 0; i < 4000 && logs.length < FD.logs; i++) {
    const x = B.x0 + 2 + rnd() * (B.x1 - B.x0 - 4), z = -64 + rnd() * 68, d = field(x, z);
    if (d < FD.logD[0] || d > FD.logD[1] || !edgeOk(x, z) || path(x, z) < 1.5 || nearSolid(x, z, 1.2) || logs.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 9)) continue;
    const gx = field(x + 0.3, z) - field(x - 0.3, z), gz = field(x, z + 0.3) - field(x, z - 0.3); // the log lies along the edge
    const dl = D('log_l'), s = 1.9 / (2 * dl.r);
    put('log_l', x, z, s, s, Math.atan2(gz, -gx) + (rnd() - 0.5) * 0.4);
    straw(x + 0.9, z + 0.3, 2, 0.6, 0.4); heather(x - 0.8, z - 0.2, 1, 0.4);
    logs.push([x, z]);
  }

  // 5. the camp (stage 1's spots: the same collision props stand on this stage): tents, fences, signpost, log pile, stumps, fire ring
  {
    const prop = (k: string, x: number, z: number, h: number, rot: number) => putH(k, x, z, h, rot);
    prop('p_tent', -3.6, -1.2, 2.0, 0.4); prop('p_tent_s', -7.9, 3.0, 1.9, 1.1);
    for (const [fx, fz, fr] of [[-4.5, 3.5, 0.3], [4.8, 3.2, -0.4]]) { const s = 2.3 / D('p_fence').lx; put('p_fence', fx, fz, s, s, fr); }
    prop('p_sign', 2.6, -4.2, 1.45, -0.5); prop('p_logs', -5.5, -2.5, 0.8, 0.9); prop('p_pot', 0.5, 0.45, 0.42, 0.3); prop('p_bed', -1.9, 0.9, 0.16, 1.2);
    for (const [sx0, sz0] of [[0.35, 1.9], [2.75, 2.1], [2.7, 0.1]]) prop('p_stump', sx0, sz0, 0.42, rnd() * 6.283);
    const s = 1.5 / D('p_ring').lx; put('p_ring', 1.6, 1.2, s, s, 0.2);
  }
  return items;
}

const frostLookOf = (k: string, mat: Material): FLook => {
  const n = mat.name ?? '';
  if (k.startsWith('pine')) return /bark|trunk|wood/i.test(n) ? 'bark' : 'pine';
  if (k === 'mound') return 'mound';
  if (k.startsWith('rock')) return 'rock';
  if (k.startsWith('grass')) return 'straw';
  if (k.startsWith('fl_')) return 'heather';
  if (k.startsWith('bush')) return /bark|trunk|wood/i.test(n) ? 'bark' : 'bush';
  if (k.startsWith('log')) return 'wood';
  if (k.startsWith('shard')) return 'shard';
  return 'prop';
};

export interface FrostDressBuild { group: Group; casters: Caster[]; items: number; tick(time: number, px: number, pz: number): void; dispose(): void }

export function buildFrostDress(o: {
  set: ForestSet; L: LevelDef; field: Sdf; path: Sdf; seed: number; low: boolean; kit: KitSlot[];
  /** wrap each material (near fade); called once per source material */
  fade: (m: Material) => Material;
}): FrostDressBuild {
  const items = planFrostDress({ dims: o.set.dims, L: o.L, field: o.field, path: o.path, seed: o.seed, low: o.low, kit: o.kit });
  const group = new Group(); group.name = 'frost_dress';
  const byK = new Map<string, FrostItem[]>();
  for (const it of items) (byK.get(it.k) ?? byK.set(it.k, []).get(it.k)!).push(it);
  const u = { t: { value: 0 }, p: { value: new Vector3(0, 0, 0) } };
  const matCache = new Map<string, Material>(), casters: Caster[] = [];
  const M = new Matrix4(), C = new Color(), box = new Box3();
  for (const [k, list] of byK) {
    const parts = o.set.parts.get(frostPartsKey(k)); if (!parts) continue;
    const dm = o.set.dims.get(frostPartsKey(k))!;
    for (const it of list) if (it.caster) {
      const e = it.m.elements, sxz = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]);
      casters.push({ x: e[12], z: e[14], s: sxz, r: dm.r, h: (dm.h * sy) / sxz, kind: it.caster });
    }
    for (const part of parts) {
      const look = frostLookOf(k, part.material), straw = look === 'straw';
      const key = part.material.uuid + look + (straw ? k : '');
      let mat = matCache.get(key);
      if (!mat) {
        let yr: [number, number] | null = null;
        if (straw) { part.geometry.computeBoundingBox(); box.copy(part.geometry.boundingBox!); yr = [box.min.y, box.max.y]; }
        mat = o.fade(part.material);
        if (look === 'prop') mat = patchLook(mat, 'prop', u.t); // stage 1's recolour of the Kenney camp kit (cream canvas, teal trim, browns)
        mat = frostLook(mat, look, u, yr);
        matCache.set(key, mat);
      }
      const im = new InstancedMesh(part.geometry, mat, list.length);
      list.forEach((it, i) => { im.setMatrixAt(i, M.multiplyMatrices(it.m, part.matrix)); im.setColorAt(i, tintOf(look, i + k.length * 31, C)); });
      im.castShadow = !!list[0].caster && list[0].caster !== 'bush' && k !== 'rock_a' && k !== 'rock_b' || k === 'p_tent' || k === 'p_tent_s' || k === 'p_logs' || k === 'p_fence' || k === 'p_sign' || k === 'log_l';
      im.receiveShadow = true; im.name = `frost_${k}`;
      im.computeBoundingSphere();
      group.add(im);
    }
  }
  return {
    group, casters, items: items.length,
    tick(time, px, pz) { u.t.value = time; u.p.value.set(px, 0.9, pz); },
    dispose() { for (const m of matCache.values()) m.dispose(); group.traverse((x) => (x as InstancedMesh).isInstancedMesh && (x as InstancedMesh).dispose()); },
  };
}

/** per-instance value / hue variation (white = unchanged); ice shards: ice or lumen */
function tintOf(look: FLook, i: number, out: Color): Color {
  const r = prng(i * 2654435761 + 13);
  if (look === 'shard') return out.set(r() < FROST_DRESS.shard.lumenShare ? FROST_DRESS.shard.lumen : FROST_DRESS.shard.ice);
  if (look === 'prop' || look === 'wood') return out.setRGB(1, 1, 1);
  if (look === 'pine' || look === 'bark' || look === 'bush') { const v = 0.86 + r() * 0.22, h = r(); return out.setRGB(v * (0.95 + h * 0.06), v, v * (0.98 + (1 - h) * 0.08)); }
  if (look === 'rock' || look === 'mound') { const v = 0.86 + r() * 0.26; return out.setRGB(v, v, v * (1 + r() * 0.05)); }
  const v = 0.9 + r() * 0.24; return out.setRGB(v, v, v);
}

const lin = (hex: number) => { const c = new Color(hex); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
/** Shader touches on the (near-faded) Lambert: colours per look, wind sway on needles / grass / heather, the dithered hole round the
 *  camera -> player line on crowns / trunks / big rocks / bushes. `yr` = the part geometry's own height range (straw tips). */
function frostLook(m: Material, look: FLook, u: { t: { value: number }; p: { value: Vector3 } }, yr: [number, number] | null): Material {
  const FD = FROST_DRESS, lm = m as MeshLambertMaterial;
  if (look === 'pine') lm.color.setRGB(...FD.needle);
  else if (look === 'bush') lm.color.setRGB(...FD.leaf);
  else if (look === 'wood') lm.color.setRGB(...FD.wood);
  else if (look === 'bark') lm.color.setRGB(...FD.bark);
  else if (look === 'shard') { lm.color.setRGB(1, 1, 1); lm.emissive.setRGB(FD.shard.glow, FD.shard.glow, FD.shard.glow); lm.emissiveIntensity = 1; }
  const clear = look === 'pine' || look === 'bark' || look === 'rock' || look === 'bush';
  const sway = look === 'pine' ? [0.012, 1.2] : look === 'straw' || look === 'heather' ? [0.07, 0.05] : null;
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, { uFrT: u.t, uFrP: u.p });
    let vb = `
      #ifdef USE_INSTANCING
        mat4 frM = modelMatrix * instanceMatrix;
      #else
        mat4 frM = modelMatrix;
      #endif
      vFrY = ${yr ? `clamp( ( position.y - ${yr[0].toFixed(4)} ) / ${Math.max(1e-4, yr[1] - yr[0]).toFixed(4)}, 0.0, 1.0 )` : '0.0'};`;
    if (sway) vb += `
      { vec3 frO = frM[3].xyz; float frA = ${sway[0].toFixed(3)} * max( transformed.y - ${sway[1].toFixed(2)}, 0.0 );
        transformed.x += sin( uFrT * 1.2 + frO.x * 0.35 + frO.z * 0.21 ) * frA; transformed.z += sin( uFrT * 0.95 + frO.z * 0.3 ) * frA * 0.6; }`;
    vb += '\n      vFrP = ( frM * vec4( transformed, 1.0 ) ).xyz;';
    sh.vertexShader = 'uniform float uFrT;\nvarying vec3 vFrP; varying float vFrY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + vb);
    let f = sh.fragmentShader;
    if (clear) f = f.replace('void main() {', `void main() {
      { vec3 frD = uFrP - cameraPosition; float frL = length( frD ); vec3 frN = frD / max( frL, 0.001 ); vec3 frV = vFrP - cameraPosition; float frT = dot( frV, frN );
        if ( frT > 0.3 && frT < frL - 0.5 ) { float frR = length( frV - frN * frT ), frK = frT / frL, frRad = 0.45 + 1.55 * frK;
          float frA = 1.0 - smoothstep( frRad * 0.6, frRad, frR );
          float frB = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
          if ( frA * 0.92 > frB ) discard; } }`);
    let c = '';
    if (look === 'rock') c = `{ float frL = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ); diffuseColor.rgb = vec3( ${FD.stone.map((v) => v.toFixed(3)).join(', ')} ) * ( 0.55 + 4.0 * frL ); }`;
    else if (look === 'mound') c = `{ float frL = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ); diffuseColor.rgb = vec3( 0.80, 0.86, 0.93 ) * ( 0.9 + 0.25 * frL ); }`;
    else if (look === 'straw') c = `{ float frL = dot( diffuseColor.rgb, vec3( 0.333 ) ); diffuseColor.rgb = mix( ${lin(FD.straw.base)}, ${lin(FD.straw.tip)}, smoothstep( ${FD.straw.from.toFixed(2)}, 1.0, vFrY ) ) * ( 0.8 + 0.6 * frL ); }`;
    else if (look === 'heather') c = `{ float frL = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ); diffuseColor.rgb = mix( ${lin(FD.heather)} * ( 0.45 + 1.6 * frL ), diffuseColor.rgb * vec3( 0.55, 0.7, 0.68 ), smoothstep( 0.45, 0.15, vFrY ) ); }`;
    if (c) c += `
      #ifdef USE_COLOR
        diffuseColor.rgb *= vColor.rgb;
      #endif`;
    if (c) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n      ' + c);
    const [snA, snLo, snHi] = FD.snow[look];
    if (snA > 0) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 snUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
        float snN = 0.5 + 0.5 * sin( vFrP.x * 3.1 + sin( vFrP.z * 2.3 ) * 1.4 ) * sin( vFrP.z * 2.7 + vFrP.y * 1.9 );
        float snK = smoothstep( ${snLo.toFixed(2)}, ${snHi.toFixed(2)}, dot( normal, snUp ) + ( snN - 0.5 ) * 0.22 ) * ${snA.toFixed(2)};
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ${FD.snowRgb.map((v) => v.toFixed(3)).join(', ')} ), snK ); }`);
    if (look === 'shard') f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_COLOR
        totalEmissiveRadiance *= vColor.rgb;
      #endif`);
    sh.fragmentShader = 'uniform vec3 uFrP;\nvarying vec3 vFrP; varying float vFrY;\n' + f;
  };
  m.customProgramCacheKey = () => prevKey() + '|frostdress-' + look + (yr ? `-${yr[0].toFixed(3)}-${yr[1].toFixed(3)}` : '');
  m.needsUpdate = true;
  return m;
}
