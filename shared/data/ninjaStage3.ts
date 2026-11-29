// Ruleset `ninja-stage3-1`: stage 3 "หุบผาลมกระดิ่ง" GRAYBOX (DES-018). Owner 2026-11-30 picked theme A and said "เริ่มเลย";
// team B PM designs in team A's place (ADR-016). Same sim as `ninja-roam-1` (NinjaWorld, NINJA_ENEMIES); only the ground, scenery
// collision, spawns, gates and boss arena differ. Existing enemy kinds and scenery models only: the canyon look (warm stone, crystal
// veins, wind chimes), cliff fading and the new boss are later steps. Every number here is a team B placeholder.
// Shape ids camp / clearing / approach / arenaEntry / arena and the group name `clearing` are the ones the sim and Auto look up.
// The cliffs are real obstacles from the start (a new level, unlike REQ-017's stage 1), placed wholly outside the walkable ground.
import type { LevelDef, Shape } from './level.ts';

const walkable: Shape[] = [
  { id: 'camp', type: 'circle', x: 0, z: 0, r: 8 }, // (1) ปากหุบ
  { id: 'gorgeA', type: 'capsule', ax: 0, az: -5, bx: -5, bz: -15, r: 3 }, // (2) ทางคดในหุบ
  { id: 'gorgeB', type: 'capsule', ax: -5, az: -15, bx: 3, bz: -25, r: 3 },
  { id: 'gorgeC', type: 'capsule', ax: 3, az: -25, bx: 0, bz: -33, r: 3 },
  { id: 'bridge', type: 'capsule', ax: 0, az: -32, bx: 0, bz: -39, r: 2.2 }, // (3) สะพานเชือก (narrow)
  { id: 'clearing', type: 'circle', x: 0, z: -46, r: 9 }, // (4) ลานกระดิ่ง
  { id: 'ledgeW', type: 'circle', x: -9, z: -51, r: 5 },
  { id: 'ledgeE', type: 'circle', x: 9, z: -49, r: 5 },
  { id: 'nookPath', type: 'capsule', ax: -7, az: -41, bx: -14, bz: -36, r: 2.5 }, // (4b) ซอกเส้นคริสตัล (optional)
  { id: 'nook', type: 'circle', x: -17, z: -34, r: 5 },
  { id: 'approach', type: 'capsule', ax: 0, az: -52, bx: 0, bz: -63, r: 3, gate: 'clearingExit' }, // (5) ทางขึ้นผา + น้ำพุ
  { id: 'arenaEntry', type: 'capsule', ax: 0, az: -61, bx: 0, bz: -72, r: 3, gate: 'arenaEntry' },
  { id: 'arena', type: 'circle', x: 0, z: -83, r: 12 }, // (6) ลานบอสบนผา
];

/** signed distance (m) from (x, z) to the walkable ground: < 0 inside */
function groundDist(x: number, z: number): number {
  let best = Infinity;
  for (const s of walkable) {
    let d: number;
    if (s.type === 'circle') d = Math.sqrt((x - s.x) * (x - s.x) + (z - s.z) * (z - s.z)) - s.r;
    else {
      const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
      const ex = x - s.ax - dx * t, ez = z - s.az - dz * t;
      d = Math.sqrt(ex * ex + ez * ez) - s.r;
    }
    if (d < best) best = d;
  }
  return best;
}

/** cliff boulders both sides of a stretch, `off` m from its centre line; kept only when the whole boulder (collision = drawn size)
 *  stays at least 0.3 m outside every walkable shape, so a cliff never pokes into the trail */
function cliffs(ax: number, az: number, bx: number, bz: number, off: number, n: number, seed: number): LevelDef['obstacles'] {
  const dx = bx - ax, dz = bz - az, L = Math.sqrt(dx * dx + dz * dz), nx = -dz / L, nz = dx / L;
  const out: LevelDef['obstacles'] = [];
  for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
    const k = (i * 7 + seed + (side > 0 ? 3 : 0)) % 5, s = 1.7 + k * 0.2, r = Math.round(72 * s) / 100;
    const x = Math.round((ax + dx * (i / n) + nx * off * side) * 100) / 100, z = Math.round((az + dz * (i / n) + nz * off * side) * 100) / 100;
    if (groundDist(x, z) < r + 0.3) continue;
    out.push({ kind: 'rock', x, z, r, model: 'rock_a', s, rot: Math.round(((i * 1.7 + seed) % 6.28) * 100) / 100 });
  }
  return out;
}

export const NINJA_STAGE3_LEVEL: LevelDef = {
  id: 'chimewind-canyon-graybox',
  nameTh: 'หุบผาลมกระดิ่ง',
  start: { x: 0, z: 1.5 },
  bounds: { x0: -32, x1: 32, z0: -100, z1: 14 },
  walkable,
  paths: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 6 },
    { id: 'gorgeA', type: 'capsule', ax: 0, az: -4, bx: -5, bz: -15, r: 2.2 },
    { id: 'gorgeB', type: 'capsule', ax: -5, az: -15, bx: 3, bz: -25, r: 2.2 },
    { id: 'gorgeC', type: 'capsule', ax: 3, az: -25, bx: 0, bz: -33, r: 2.2 },
    { id: 'bridge', type: 'capsule', ax: 0, az: -32, bx: 0, bz: -39, r: 1.6 },
    { id: 'clearing', type: 'circle', x: 0, z: -46, r: 8 },
    { id: 'approach', type: 'capsule', ax: 0, az: -52, bx: 0, bz: -63, r: 2.4, gate: 'clearingExit' },
    { id: 'arenaEntry', type: 'capsule', ax: 0, az: -61, bx: 0, bz: -72, r: 2.4, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 0, z: -83, r: 12 },
  ],
  obstacles: [
    // the creek under the rope bridge
    { kind: 'water', x: -5.2, z: -35.5, r: 2.2 }, { kind: 'water', x: 5.2, z: -35.5, r: 2.2 },
    // cover boulders in the chime clearing
    { kind: 'rock', x: -4, z: -44.5, r: 0.9, model: 'rock_a', s: 1.1, rot: 0.8 },
    { kind: 'rock', x: 4.5, z: -45, r: 0.8, model: 'rock_b', s: 1.2, rot: 2.2 },
    { kind: 'rock', x: -3, z: -51, r: 0.9, model: 'rock_a', s: 1.1, rot: 4.1 },
    // crystal veins in the nook
    { kind: 'ruin', x: -20.5, z: -31, r: 0.8, model: 'ruin_column', s: 1, rot: 0.3 },
    // cliffs along the gorge, the approach and the climb to the arena
    ...cliffs(0, -5, -5, -15, 4.9, 4, 1), ...cliffs(-5, -15, 3, -25, 4.9, 5, 2), ...cliffs(3, -25, 0, -33, 4.9, 4, 3),
    ...cliffs(0, -52, 0, -72, 4.9, 8, 4),
    // camp landmarks the renderer draws at fixed spots (collision only, same as stage 1)
    { kind: 'prop', x: -3.6, z: -1.2, r: 1.25 }, { kind: 'prop', x: 1.6, z: 1.2, r: 0.6 }, { kind: 'prop', x: 2.6, z: -4.2, r: 0.3 },
    { kind: 'prop', x: -3.93, z: 3.32, r: 0.42 }, { kind: 'prop', x: -5.07, z: 3.68, r: 0.42 },
    { kind: 'prop', x: 5.35, z: 3.43, r: 0.42 }, { kind: 'prop', x: 4.25, z: 2.97, r: 0.42 },
  ],
  roam: true,
  gates: [
    { id: 'clearingExit', x: 0, z: -55.6, dirx: 1, dirz: 0, width: 6, startsOpen: false },
    { id: 'arenaEntry', x: 0, z: -70.9, dirx: 1, dirz: 0, width: 6, startsOpen: true },
  ],
  spawns: [
    { kind: 'puffcap', x: -1, z: -7.5, group: 'trail' }, { kind: 'puffcap', x: -3.2, z: -11.5, group: 'trail' },
    { kind: 'thornling', x: -2, z: -19, group: 'trail' }, { kind: 'puffcap', x: 0.5, z: -21.5, group: 'trail' },
    { kind: 'puffcap', x: 1.5, z: -29, group: 'trail' }, { kind: 'puffcap', x: 0.5, z: -31.5, group: 'trail' },
    { kind: 'puffcap', x: -3, z: -40, group: 'clearing' }, { kind: 'puffcap', x: 4, z: -41, group: 'clearing' },
    { kind: 'thornling', x: 5, z: -50, group: 'clearing' }, { kind: 'puffcap', x: -5, z: -48, group: 'clearing' },
    { kind: 'puffcap', x: -9, z: -52, group: 'clearing' }, { kind: 'puffcap', x: 9, z: -49, group: 'clearing' },
    { kind: 'thornling', x: 11, z: -51, group: 'clearing' }, { kind: 'puffcap', x: 0, z: -53, group: 'clearing' },
    { kind: 'puffcap', x: -17, z: -32.5, group: 'nook' }, { kind: 'puffcap', x: -16, z: -36, group: 'nook' },
  ],
  clearingTrigger: { x: 0, z: -44, r: 7 },
  spring: { x: 0, z: -60, r: 2.2 },
  boss: { kind: 'prismback', x: 0, z: -87, trigger: { x: 0, z: -83, r: 10.7 } },
  pillars: [
    { x: -6.5, z: -77, r: 0.85 }, { x: 6.5, z: -77, r: 0.85 },
    { x: -6.5, z: -89, r: 0.85 }, { x: 6.5, z: -89, r: 0.85 },
  ],
  autoZones: [
    { id: 'field', nameTh: 'หุบผา', shapes: ['camp', 'gorgeA', 'gorgeB', 'gorgeC', 'bridge', 'clearing', 'ledgeW', 'ledgeE', 'nookPath', 'nook'] },
    { id: 'exit', nameTh: 'ทางขึ้นลานบอส', shapes: ['approach'] },
  ],
};

/** the scripted test player's route through this stage (tests/bot.ts) */
export const STAGE3_ROUTE: [number, number][] = [[0, -4], [-1, -8], [-3.5, -12], [-5, -15], [-2, -19], [1, -22], [3, -25], [1.5, -29], [0, -33], [0, -38], [0, -46], [0, -52], [0, -58], [0, -64], [0, -74]];
