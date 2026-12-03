// Free roam (ruleset roam-1) render pieces. Reads the level data the sim uses (shared/data/roam.ts); never writes sim state.
//  - roamScatter: every solid obstacle gets its model exactly on the sim's collision circle; the map edge becomes dense forest with
//    rock cliffs at the north end and along the boss corridor; inside the meadow only walk-through small props (flowers, small bushes,
//    small crystals, mushrooms) are scattered, so nothing the player can see as solid lacks collision.
//  - makeRoamWater: the pond (water obstacles) painted into the ground canvas + one transparent shiny water mesh.
import { CircleGeometry, Mesh, MeshPhongMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LevelDef } from '../../shared/data/level.ts';

type Add = (name: string, x: number, z: number, s: number, rot: number) => void;

export function roamScatter(o: {
  L: LevelDef; bounds: { x0: number; x1: number; z0: number; z1: number }; dens: number; rnd: () => number; add: Add;
  field: (x: number, z: number) => number; path: (x: number, z: number) => number; treeMix: string[];
  /** DES-018 stage 3: the edge rows are rock walls with crystal veins instead of a forest wall */
  canyon?: boolean;
  /** DES-020 stage 5 (team B in team A's place): thick sunny woods; an understory of bushes and mossy rocks right at the walkable
   *  edge, a denser forest wall, and more walk-through flowers and small bushes on the open ground. Instanced: no new draw calls. */
  lush?: boolean;
  /** DES-023 stage 2 frost lake (team B placeholders): ice cliffs with icicles along the creek, an open frozen lake ring round the
   *  boss platform and a frozen river under the ice bridge (no trees or cliffs on the ice), ice-crystal walls round the crystal cave,
   *  ice railings on the bridge, and ice crystals / snow mounds instead of flowers and mushrooms. Instanced: no new draw calls. */
  frost?: { river: { z0: number; z1: number } };
}) {
  const { L, bounds: B, rnd, add, field, path } = o;
  const F = o.frost, shape = (id: string) => L.walkable.find((s) => s.id === id);
  const fa = F ? shape('arena') : undefined;
  /** frost: open ice (the lake ring round the boss platform, the frozen river): nothing stands on it */
  const onIce = (x: number, z: number) => !!F && ((fa?.type === 'circle' && Math.hypot(x - fa.x, z - fa.z) < fa.r + 6.6) || (z > F.river.z0 - 0.6 && z < F.river.z1 + 0.6));
  // 1. solid obstacles: model on the collision circle
  for (const ob of L.obstacles) if (ob.model) add(ob.model, ob.x, ob.z, ob.s ?? 1, ob.rot ?? 0);
  const nearObstacle = (x: number, z: number, pad: number) => L.obstacles.some((ob) => Math.hypot(x - ob.x, z - ob.z) < ob.r + pad);
  // stage 5: the pools at the crossings reach past the walkable edge; keep trees and bushes out of the water (lush only, so the
  // older stages look exactly as before)
  const wet = (x: number, z: number, pad: number) => !!o.lush && L.obstacles.some((ob) => ob.kind === 'water' && Math.hypot(x - ob.x, z - ob.z) < ob.r + pad);
  // 2. cliffs: big rocks in a band just outside the edge at the north end of the meadow and both sides of the boss corridor
  const cliffs: [number, number][] = [];
  const corridor = (x: number, z: number) => z < -52 && z > -67 && x > -10 && x < 6;
  // (stage 5 lush woods: no rock band, the tree rows close the edge instead)
  if (!o.lush) for (let z = -36; z > -68; z -= 0.8) for (let x = B.x0 + 1; x < B.x1 - 1; x += 0.8) {
    const d = field(x, z);
    if (d < 1.3 || d > 3.4 || (!corridor(x, z) && z > -38) || onIce(x, z)) continue;
    if (cliffs.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 2.7)) continue;
    cliffs.push([x, z]);
    const s = 1.9 + rnd() * 0.9;
    add('rock_a', x, z, s, rnd() * 6.28);
  }
  if (F) { // (2) the narrow creek between ice cliffs: a band of big rocks (snow-capped by the shader) with icicles at their feet
    for (let z = -6; z > -35; z -= 0.8) for (let x = B.x0 + 1; x < B.x1 - 1; x += 0.8) {
      const d = field(x, z);
      if (d < 1.4 || d > 3.2 || cliffs.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 2.5)) continue;
      cliffs.push([x, z]);
      add('rock_a', x, z, 1.5 + rnd() * 0.7, rnd() * 6.28);
      if (rnd() < 0.75) { // icicles: a crystal cluster between the rock and the walkable edge (outside the walkable ground: no collision)
        const gx = x + (rnd() - 0.5) * 0.8, gz = z + (rnd() - 0.5) * 0.8;
        if (field(gx, gz) > 0.5) add('crystal_cluster', gx, gz, 0.55 + rnd() * 0.45, rnd() * 6.28);
      }
    }
  }
  const cliffNear = (x: number, z: number) => cliffs.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 2.6);
  // the field camera looks toward -z from ~5.5 m behind the player: the band south of the camp is behind it (thin it out)
  const southZ = L.start.z + 8;
  // 3. forest wall: two staggered rows of trees following the edge (continuous, so the edge reads as "too thick to enter"),
  //    then a sparse forest behind; spacing-based, so the count stays close to the path-only level's tree count
  const trees: [number, number][] = [];
  const row = (lo: number, hi: number, gap: number, gapSouth: number, sc: number) => {
    for (let z = B.z0 + 1; z < B.z1 - 0.5; z += 0.7) for (let x = B.x0 + 0.5; x < B.x1 - 0.5; x += 0.7) {
      const jx = x + (rnd() - 0.5) * 0.6, jz = z + (rnd() - 0.5) * 0.6, d = field(jx, jz);
      if (d < lo || d > hi || cliffNear(jx, jz) || wet(jx, jz, 1.3) || onIce(jx, jz)) continue;
      const g = jz > southZ ? gapSouth : gap;
      if (trees.some(([tx, tz]) => Math.hypot(jx - tx, jz - tz) < g)) continue;
      trees.push([jx, jz]);
      if (o.canyon) { // a boulder no wider than its distance to the walkable edge (it has no collision), crystals on some
        const s = Math.min(sc + rnd() * 1.1, (d - 0.3) / 0.75); add('rock_a', jx, jz, s, rnd() * 6.28);
        if (rnd() < 0.2) add('crystal_cluster', jx + (rnd() - 0.5) * s * 0.6, jz + (rnd() - 0.5) * s * 0.6, 0.9 + rnd() * 0.6, rnd() * 6.28);
        continue;
      }
      add(o.treeMix[Math.floor(rnd() * o.treeMix.length)], jx, jz, sc + rnd() * 0.45, rnd() * 6.28);
    }
  };
  if (o.canyon) { row(1.9, 3.3, 2.1, 2.6, 1.9); row(3.9, 6.2, 2.8, 4, 2.8); }
  else if (o.lush) {
    row(1.4, 2.6, 2.0, 4.5, 1.1); row(3.0, 4.6, 2.3, 6, 1.25); row(5.0, 8.5, 2.6, 9, 1.3);
    // understory: bushes and a few mossy rocks between the walkable edge and the first tree row (they stand outside the
    // walkable ground, so they need no collision)
    const under: [number, number][] = [];
    for (let z = B.z0 + 1; z < B.z1 - 0.5; z += 0.9) for (let x = B.x0 + 0.5; x < B.x1 - 0.5; x += 0.9) {
      const jx = x + (rnd() - 0.5) * 0.7, jz = z + (rnd() - 0.5) * 0.7, d = field(jx, jz);
      if (d < 0.35 || d > 1.5 || jz > southZ || wet(jx, jz, 0.9) || under.some(([ux, uz]) => Math.hypot(jx - ux, jz - uz) < 1.25)) continue;
      under.push([jx, jz]);
      const k = rnd();
      if (k < 0.7) add('bush', jx, jz, 0.75 + rnd() * 0.55, rnd() * 6.28);
      else if (k < 0.85) add('rock_b', jx, jz, 0.45 + rnd() * 0.35, rnd() * 6.28);
      else add('flower_patch', jx, jz, 0.9 + rnd() * 0.5, rnd() * 6.28);
    }
  }
  else {
  row(1.3, 2.6, 2.5, 4.5, 1.05);
  row(3.8, 5.4, 3.1, 9, 1.15);
  }
  // 4. sparse forest behind + walk-through props inside the meadow
  const tries = Math.round(2600 * o.dens);
  for (let i = 0; i < tries; i++) {
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0), r = rnd(), rot = rnd() * 6.28, k = rnd();
    const d = field(x, z);
    if (d >= 1.1) {
      if (cliffNear(x, z) || z > southZ || wet(x, z, 1.3) || onIce(x, z)) continue;
      if (d > 6.5 && r < (d < 14 ? 0.06 : 0.025)) add(d >= 14 ? 'tree_pine' : o.treeMix[Math.floor(k * o.treeMix.length)], x, z, 0.9 + rnd() * 0.5, rot);
      else if (d < 3.4 && r > 0.9) add('bush', x, z, 0.8 + k * 0.6, rot);
      continue;
    }
    if (d > -0.5 || path(x, z) < 0.6 || nearObstacle(x, z, 0.6)) continue;
    if (F) { // snow mounds, small ice crystals and a few snowy bushes; no flowers or mushrooms in the snow
      if (r < 0.03) add('bush', x, z, 0.45 + k * 0.3, rot);
      else if (r < 0.075) add('rock_b', x, z, 0.35 + k * 0.3, rot);
      else if (r < 0.105) add('crystal_cluster', x, z, 0.3 + k * 0.3, rot);
      continue;
    }
    const lushF = o.lush ? 1.8 : 1; // stage 5: more flowers and small bushes on the open ground
    if (r < 0.03 * lushF) add('bush', x, z, 0.45 + k * 0.3, rot);
    else if (r < 0.105 * lushF) add('flower_patch', x, z, 0.8 + k * 0.6, rot);
    else if (r < 0.12) add('crystal_cluster', x, z, 0.35 + k * 0.25, rot);
    else if (r < 0.14) add('mushroom_glow', x, z, 0.7 + k * 0.5, rot);
  }
}

/** DES-023 frost extras that need the scatter's `add` (called right after roamScatter on the frost stage only; own random stream) */
export function frostScatter(o: { L: LevelDef; rnd: () => number; add: Add; field: (x: number, z: number) => number; river: { z0: number; z1: number } }) {
  const { L, rnd, add, field } = o, shape = (id: string) => L.walkable.find((s) => s.id === id);
  // (3ข) the crystal cave: tall ice crystals close round the hollow (outside its walkable edge), leaving the way in open
  const h = shape('hollow'), hp = shape('hollowPath');
  if (h?.type === 'circle') {
    const placed: [number, number][] = [];
    for (let i = 0; i < 260 && placed.length < 26; i++) {
      const a = rnd() * 6.283, d = h.r + 0.5 + rnd() * 2.4, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d, f = field(x, z);
      if (f < 0.35 || f > 2.9 || placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 1.15)) continue;
      if (hp?.type === 'capsule' && Math.hypot(x - hp.ax, z - hp.az) < 4.2) continue; // the mouth of the cave
      placed.push([x, z]);
      add('crystal_cluster', x, z, Math.min(2.4, 1.15 + rnd() * 1.1 + (f - 0.35) * 0.35), rnd() * 6.28);
    }
  }
  // (4) the ice bridge: ice railings along both sides of the deck where it crosses the frozen river
  const deck = shape('approach');
  if (deck?.type === 'capsule') for (let z = o.river.z0 - 0.2; z <= o.river.z1 + 0.3; z += 0.85) for (const side of [-1, 1]) add('crystal_cluster', deck.ax + side * (deck.r + 0.35), z + (rnd() - 0.5) * 0.2, 0.45 + rnd() * 0.25, rnd() * 6.28);
  // (5) a few ice crystals standing out of the frozen lake round the boss platform
  const a = shape('arena');
  if (a?.type === 'circle') for (let i = 0; i < 9; i++) {
    const t = (i / 9) * 6.283 + rnd() * 0.4, d = a.r + 3 + rnd() * 2.5, x = a.x + Math.cos(t) * d, z = a.z + Math.sin(t) * d;
    if (z > a.z + a.r - 1) continue; // keep the camera side (and the way in) clear
    add('crystal_cluster', x, z, 1.2 + rnd() * 1.2, rnd() * 6.28);
  }
}

export interface RoamWater { mesh: Mesh; dispose(): void }
/** Paint the pond into the ground canvas (wet rim, depth gradient) and return one shiny transparent water surface (1 draw call). */
export function makeRoamWater(L: LevelDef, c: { g: CanvasRenderingContext2D; U: (x: number) => number; V: (z: number) => number; sx: number }): RoamWater | null {
  const ws = L.obstacles.filter((o) => o.kind === 'water');
  if (!ws.length) return null;
  const { g, U, V, sx } = c;
  g.save();
  // wet mud rim, then the water body (dark centre, lighter shallow edge)
  g.fillStyle = 'rgba(70,58,40,0.55)';
  for (const w of ws) { g.beginPath(); g.arc(U(w.x), V(w.z), (w.r + 0.45) * sx, 0, Math.PI * 2); g.fill(); }
  for (const w of ws) {
    const gr = g.createRadialGradient(U(w.x), V(w.z), 0, U(w.x), V(w.z), (w.r + 0.1) * sx);
    gr.addColorStop(0, '#1d4d63'); gr.addColorStop(0.7, '#2f7690'); gr.addColorStop(1, '#5fa9b6');
    g.fillStyle = gr; g.beginPath(); g.arc(U(w.x), V(w.z), (w.r + 0.1) * sx, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  const geos: BufferGeometry[] = ws.map((w, i) => { const ge = new CircleGeometry(w.r + 0.05, 48); ge.rotateX(-Math.PI / 2); ge.translate(w.x, 0.035 + i * 0.002, w.z); return ge; });
  const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false)!;
  if (geos.length > 1) for (const ge of geos) ge.dispose();
  const mat = new MeshPhongMaterial({ color: 0x4fb3cf, specular: 0xbff6ff, shininess: 90, transparent: true, opacity: 0.55, depthWrite: false });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = 1; mesh.name = 'roam_water';
  return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}
