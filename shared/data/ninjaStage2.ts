// Ruleset `ninja-stage2-1`: stage 2 "ป่าใบลมผลึก" GRAYBOX (DES-017 §2, step 1). Owner 2026-11-30 picked theme A and said "เริ่มเลย";
// team B PM designs in team A's place (ADR-016). Same sim as `ninja-roam-1` (NinjaWorld, NINJA_ENEMIES); only the ground, scenery
// collision, spawns, gates and boss arena differ. Existing enemy kinds and existing scenery models only: the pack leader (DES-017 §3),
// the hollow's potion reward, the new boss and the forest look are later steps. Every number here is a team B placeholder.
// Shape ids camp / clearing / approach / arenaEntry / arena and the group name `clearing` are the ones the sim and Auto look up.
import type { LevelDef } from './level.ts';
import { packLevel } from './packs.ts';

export const NINJA_STAGE2_LEVEL: LevelDef = {
  id: 'windleaf-forest-graybox',
  nameTh: 'ป่าใบลมผลึก',
  start: { x: 0, z: 1.5 },
  bounds: { x0: -34, x1: 34, z0: -104, z1: 16 },
  walkable: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 9 }, // (1) ลานต้นน้ำ
    { id: 'creekA', type: 'capsule', ax: 0, az: -7, bx: 6, bz: -17, r: 3.5 }, // (2) ทางคดริมลำธาร
    { id: 'creekB', type: 'capsule', ax: 6, az: -17, bx: -3, bz: -27, r: 3.5 },
    { id: 'creekC', type: 'capsule', ax: -3, az: -27, bx: 2, bz: -35, r: 3.5 },
    { id: 'clearing', type: 'circle', x: 2, z: -42, r: 9 }, // (3) ดงใบลม
    { id: 'groveW', type: 'circle', x: -8, z: -48, r: 7.5 },
    { id: 'groveE', type: 'circle', x: 11, z: -50, r: 7.5 },
    { id: 'groveN', type: 'circle', x: 2, z: -52, r: 6 },
    { id: 'hollowPath', type: 'capsule', ax: -12, az: -44, bx: -19, bz: -38, r: 3 }, // (3ข) โพรงผลึก (optional)
    { id: 'hollow', type: 'circle', x: -22, z: -36, r: 6 },
    { id: 'approach', type: 'capsule', ax: 2, az: -56, bx: 2, bz: -66, r: 3, gate: 'clearingExit' }, // (4) สะพานราก + น้ำพุ
    { id: 'arenaEntry', type: 'capsule', ax: 2, az: -64, bx: 2, bz: -75, r: 3, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 2, z: -86, r: 12 }, // (5) ลานบอส
  ],
  paths: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 7 },
    { id: 'creekA', type: 'capsule', ax: 0, az: -4, bx: 6, bz: -17, r: 2.5 },
    { id: 'creekB', type: 'capsule', ax: 6, az: -17, bx: -3, bz: -27, r: 2.5 },
    { id: 'creekC', type: 'capsule', ax: -3, az: -27, bx: 2, bz: -35, r: 2.5 },
    { id: 'clearing', type: 'circle', x: 2, z: -42, r: 8 },
    { id: 'approach', type: 'capsule', ax: 2, az: -50, bx: 2, bz: -66, r: 2.5, gate: 'clearingExit' },
    { id: 'arenaEntry', type: 'capsule', ax: 2, az: -64, bx: 2, bz: -75, r: 2.5, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 2, z: -86, r: 12 },
  ],
  obstacles: [
    // creek banks
    { kind: 'water', x: 10, z: -10, r: 2.6 }, { kind: 'water', x: 12, z: -14, r: 2 },
    { kind: 'water', x: -7, z: -20, r: 2.4 }, { kind: 'water', x: -9, z: -24, r: 2 },
    { kind: 'tree', x: -5, z: -10, r: 0.6, model: 'tree_pine', s: 1.3, rot: 0.4 },
    { kind: 'tree', x: 11, z: -20, r: 0.55, model: 'tree_round', s: 1.25, rot: 2.1 },
    { kind: 'tree', x: 9, z: -26, r: 0.55, model: 'tree_pine', s: 1.3, rot: 1 },
    { kind: 'tree', x: -9, z: -30, r: 0.6, model: 'tree_round_b', s: 1.2, rot: 3 },
    { kind: 'tree', x: 8, z: -32, r: 0.5, model: 'tree_pine', s: 1.2, rot: 0.7 },
    { kind: 'rock', x: -6, z: -14, r: 0.9, model: 'rock_a', s: 1.1, rot: 5.2 },
    { kind: 'rock', x: 10, z: -22.5, r: 0.6, model: 'rock_b', s: 0.8, rot: 1.8 },
    // grove: a few trunks inside the fight area as cover
    { kind: 'tree', x: -4, z: -42, r: 0.55, model: 'tree_pine', s: 1.35, rot: 4.4 },
    { kind: 'tree', x: 7, z: -44, r: 0.5, model: 'tree_round', s: 1.3, rot: 2.6 },
    { kind: 'tree', x: -10, z: -47, r: 0.55, model: 'tree_round_b', s: 1.3, rot: 0.2 },
    { kind: 'tree', x: 13, z: -47, r: 0.5, model: 'tree_pine', s: 1.3, rot: 3.7 },
    { kind: 'tree', x: 16, z: -40, r: 0.6, model: 'tree_round', s: 1.3, rot: 1.4 },
    { kind: 'tree', x: -14, z: -54, r: 0.6, model: 'tree_pine', s: 1.4, rot: 5.9 },
    // crystal hollow
    { kind: 'ruin', x: -26, z: -32, r: 0.8, model: 'ruin_column', s: 1, rot: 0.3 },
    { kind: 'ruin', x: -27, z: -39, r: 0.85, model: 'ruin_column', s: 1.1, rot: 0.6 },
    { kind: 'rock', x: -18, z: -31, r: 1.2, model: 'rock_a', s: 1.4, rot: 4 },
    // camp landmarks the renderer draws at fixed spots (collision only, same as stage 1)
    { kind: 'prop', x: -3.6, z: -1.2, r: 1.25 }, { kind: 'prop', x: 1.6, z: 1.2, r: 0.6 }, { kind: 'prop', x: 2.6, z: -4.2, r: 0.3 },
    { kind: 'prop', x: -3.93, z: 3.32, r: 0.42 }, { kind: 'prop', x: -5.07, z: 3.68, r: 0.42 },
    { kind: 'prop', x: 5.35, z: 3.43, r: 0.42 }, { kind: 'prop', x: 4.25, z: 2.97, r: 0.42 },
  ],
  roam: true,
  gates: [
    { id: 'clearingExit', x: 2, z: -58.1, dirx: 1, dirz: 0, width: 6, startsOpen: false },
    { id: 'arenaEntry', x: 2, z: -73.9, dirx: 1, dirz: 0, width: 6, startsOpen: true },
  ],
  spawns: [
    { kind: 'puffcap', x: 3, z: -12, group: 'trail' }, { kind: 'puffcap', x: 5, z: -14.5, group: 'trail' },
    { kind: 'puffcap', x: 2, z: -22, group: 'trail' }, { kind: 'thornling', x: 0, z: -24, group: 'trail' },
    { kind: 'puffcap', x: -1.5, z: -31, group: 'trail' }, { kind: 'puffcap', x: 1, z: -32.5, group: 'trail' },
    { kind: 'puffcap', x: -2, z: -39, group: 'clearing' }, { kind: 'puffcap', x: 5, z: -38, group: 'clearing' },
    { kind: 'thornling', x: 4, z: -47, group: 'clearing' }, { kind: 'puffcap', x: -6, z: -45, group: 'clearing' },
    { kind: 'puffcap', x: -9, z: -51, group: 'clearing' }, { kind: 'puffcap', x: 10, z: -50, group: 'clearing' },
    { kind: 'thornling', x: 14, z: -52, group: 'clearing' }, { kind: 'puffcap', x: 2, z: -52, group: 'clearing' },
    { kind: 'puffcap', x: -22, z: -34, group: 'hollow' }, { kind: 'puffcap', x: -21, z: -38, group: 'hollow' },
  ],
  clearingTrigger: { x: 2, z: -44, r: 7 },
  spring: { x: 2, z: -63, r: 2.2 },
  boss: { kind: 'prismback', x: 2, z: -90, trigger: { x: 2, z: -86, r: 10.7 } },
  pillars: [
    { x: -4.5, z: -80, r: 0.85 }, { x: 8.5, z: -80, r: 0.85 },
    { x: -4.5, z: -92, r: 0.85 }, { x: 8.5, z: -92, r: 0.85 },
  ],
  autoZones: [
    { id: 'field', nameTh: 'ป่าใบลม', shapes: ['camp', 'creekA', 'creekB', 'creekC', 'clearing', 'groveW', 'groveE', 'groveN', 'hollowPath', 'hollow'] },
    { id: 'exit', nameTh: 'ทางไปลานบอส', shapes: ['approach'] },
  ],
};

/** the scripted test player's route through this stage (tests/bot.ts) */
export const STAGE2_ROUTE: [number, number][] = [[0, -4], [3, -12], [6, -17], [1.5, -22], [-3, -27], [0, -31], [2, -38], [2, -46], [2, -52], [2, -60], [2, -68], [2, -78]];

/** Ruleset `ninja-stage2-2`: stage 2 re-themed as "ทะเลสาบผลึกเยือกแข็ง" (DES-023; owner 2026-12-03 "สั่งให้ทำด่าน2"). The DES-017
 *  graybox layout is kept as it is: same walkable ground, gates, spawns, triggers, spring, boss arena and pillars, and every
 *  collision circle at the same x, z, r. Only what the renderer reads changes: the id / name, the snow pines (every tree is a pine),
 *  the grove cover on the ice lake (ice crystal outcrops instead of trees) and the ice pillars of the crystal cave. `ninja-stage2-1`
 *  keeps the forest graybox unchanged (its old logs still replay). Every number is a team B placeholder. */
const ICE_COVER = new Set(['-4,-42', '7,-44', '-10,-47', '13,-47', '16,-40', '-14,-54']);
export const NINJA_STAGE2_FROST_LEVEL: LevelDef = {
  ...NINJA_STAGE2_LEVEL,
  id: 'frostglass-lake-graybox',
  nameTh: 'ทะเลสาบผลึกเยือกแข็ง',
  obstacles: NINJA_STAGE2_LEVEL.obstacles.map((o) => {
    if (o.kind === 'tree' && ICE_COVER.has(`${o.x},${o.z}`)) return { ...o, kind: 'rock' as const, model: 'crystal_cluster', s: 1.05 }; // (3) ice lake cover
    if (o.kind === 'tree') return { ...o, model: 'tree_pine' }; // (2) snow pines
    if (o.kind === 'ruin') return { ...o, kind: 'rock' as const, model: 'crystal_cluster', s: o.r * 1.7 }; // (3ข) ice pillars of the cave
    return { ...o };
  }),
};

/** DES-043 §2 (team A, owner "Approve DES-043" 2026-12-07; ruleset `ninja-stage2-3`): the frost lake in six packs of 1 เห็ดเกราะน้ำแข็ง
 *  leader + 2: the trail's six in two packs, the clearing's eight + 1 new puffcap in three, the hollow's two + 1 new puffcap in one.
 *  18 monsters, 6 leaders; groups and the clearing gate unchanged. */
export const NINJA_STAGE2_FROST_PACK_LEVEL: LevelDef = packLevel(NINJA_STAGE2_FROST_LEVEL, [
  { lead: 'frostcrown', members: [{ g: 'trail', i: 0 }, { g: 'trail', i: 1 }, { g: 'trail', i: 2 }] },
  { lead: 'frostcrown', members: [{ g: 'trail', i: 3 }, { g: 'trail', i: 4 }, { g: 'trail', i: 5 }] },
  { lead: 'frostcrown', members: [{ g: 'clearing', i: 0 }, { g: 'clearing', i: 1 }, { g: 'clearing', i: 2 }] },
  { lead: 'frostcrown', members: [{ g: 'clearing', i: 3 }, { g: 'clearing', i: 4 }, { g: 'clearing', i: 5 }] },
  { lead: 'frostcrown', members: [{ g: 'clearing', i: 6 }, { g: 'clearing', i: 7 }, { fill: 'clearing' }] },
  { lead: 'frostcrown', members: [{ g: 'hollow', i: 0 }, { g: 'hollow', i: 1 }, { fill: 'hollow' }] },
], 'puffcap');
