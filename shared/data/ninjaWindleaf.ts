// Ruleset `ninja-windleaf-1`: "ป่าใบลมผลึก" (the owner's stage 3) on its OWN layout. Owner 2026-12-04 "ร่างผังใหม่" (ADR-022): the frost
// lake (stage 2) is built on the DES-017 graybox layout, so the forest gets a new one. Team B drafts it in team A's place (ADR-016);
// DES-017 §2.1 describes it, `docs/qa/windleaf-layout/plan.png` draws it. Same NinjaWorld sim and enemy numbers as stage 1; only
// systems the sim already has (walkable shapes, gated capsules, spawn groups, the spring checkpoint, the boss arena + pillars) and the
// existing enemy kinds. `ninja-stage2-1` keeps the DES-017 graybox unchanged (its logs replay; tests/ninjaGolden.test.ts).
// Route (the field camera faces -z, so the route never runs south):
//   (1) ลานต้นน้ำ camp -> (2) ท่าข้ามลำธาร: north-west over the lumen creek (a ford) -> (3) ลานเฟิร์น small glade ->
//   (4) ทางคู่สันผลึก: one wide lane split into two by a ridge of crystals, north-east -> (5) ดงวงแหวนใบลม: the main fight around a
//   crystal-grown stump (gate A opens when its 8 guards are down) ⇢ (5ข) ถ้ำผลึก: optional grotto to the east ->
//   (6) สะพานราก over the brook -> (7) น้ำพุ spring checkpoint -> gate B -> (8) ลานบอส in the north-west.
// Shape ids camp / clearing / approach / arenaEntry / arena / hollow and the group name `clearing` are the ones the sim, Auto and
// the renderer look up. Every number is a team B placeholder.
import type { LevelDef } from './level.ts';
import { packLevel } from './packs.ts';

export const NINJA_WINDLEAF_LEVEL: LevelDef = {
  id: 'windleaf-forest-1',
  nameTh: 'ป่าใบลมผลึก',
  start: { x: 0, z: 1.5 },
  bounds: { x0: -34, x1: 34, z0: -104, z1: 16 },
  walkable: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 8.5 }, // (1) ลานต้นน้ำ (the camp landmarks stand where every stage has them)
    { id: 'ford', type: 'capsule', ax: -2, az: -6, bx: -10.5, bz: -16, r: 3.2 }, // (2) ท่าข้ามลำธาร: the creek crosses its middle
    { id: 'glade', type: 'circle', x: -12, z: -20, r: 5.5 }, // (3) ลานเฟิร์น
    { id: 'twin', type: 'capsule', ax: -11, az: -23.5, bx: 0, bz: -40.5, r: 4.6 }, // (4) ทางคู่สันผลึก (the ridge is in obstacles)
    { id: 'clearing', type: 'circle', x: 5, z: -46, r: 9.5 }, // (5) ดงวงแหวนใบลม
    { id: 'grottoPath', type: 'capsule', ax: 12.5, az: -49.5, bx: 21, bz: -57, r: 2.8 }, // (5ข) ทางไปถ้ำผลึก (optional)
    { id: 'hollow', type: 'circle', x: 24, z: -60, r: 6 },
    { id: 'approach', type: 'capsule', ax: -1.5, az: -51, bx: -9, bz: -63, r: 3, gate: 'clearingExit' }, // (6) สะพานราก + (7) น้ำพุ
    { id: 'arenaEntry', type: 'capsule', ax: -8.5, az: -62, bx: -12, bz: -73.5, r: 3, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: -13, z: -85, r: 12 }, // (8) ลานบอส
  ],
  paths: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 6.5 },
    { id: 'ford', type: 'capsule', ax: -1, az: -4, bx: -10.5, bz: -16, r: 2.2 },
    { id: 'glade', type: 'circle', x: -12, z: -20, r: 3.5 },
    { id: 'twin', type: 'capsule', ax: -11, az: -23.5, bx: 0, bz: -40.5, r: 2.2 },
    { id: 'clearing', type: 'circle', x: 5, z: -46, r: 7.5 },
    { id: 'approach', type: 'capsule', ax: -1.5, az: -51, bx: -9, bz: -63, r: 2.2, gate: 'clearingExit' },
    { id: 'arenaEntry', type: 'capsule', ax: -8.5, az: -62, bx: -12, bz: -73.5, r: 2.2, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: -13, z: -85, r: 12 },
  ],
  obstacles: [
    // ponds on the lumen creek (outside the walkable ground; the creek itself is drawn by the renderer)
    { kind: 'water', x: 10, z: -13.8, r: 2.6 }, { kind: 'water', x: -15, z: -6.5, r: 2.2 },
    // (2) a mossy rock at the ford
    { kind: 'rock', x: -9.8, z: -11.2, r: 0.7, model: 'rock_b', s: 0.9, rot: 2.2 },
    // (4) the crystal ridge down the middle of the twin lanes (on the lane's axis, so each lane keeps ~3 m)
    { kind: 'rock', x: -8.6, z: -27.3, r: 0.9, model: 'crystal_cluster', s: 1.5, rot: 0.3 },
    { kind: 'rock', x: -7.2, z: -29.4, r: 1, model: 'crystal_cluster', s: 1.7, rot: 1.9 },
    { kind: 'rock', x: -5.8, z: -31.5, r: 0.9, model: 'crystal_cluster', s: 1.5, rot: 4.1 },
    { kind: 'rock', x: -4.5, z: -33.6, r: 1, model: 'crystal_cluster', s: 1.7, rot: 5.6 },
    { kind: 'rock', x: -3.1, z: -35.7, r: 0.8, model: 'crystal_cluster', s: 1.3, rot: 0.9 },
    // (5) the crystal-grown stump in the middle of the ring grove, and three trunks on its rim as cover
    { kind: 'rock', x: 5, z: -46, r: 1.3, model: 'crystal_cluster', s: 2, rot: 0 },
    { kind: 'tree', x: -1.8, z: -43.2, r: 0.55, model: 'tree_pine', s: 1.3, rot: 0.8 },
    { kind: 'tree', x: 12.3, z: -50.8, r: 0.55, model: 'tree_round', s: 1.25, rot: 2.4 },
    { kind: 'tree', x: 10.2, z: -39.2, r: 0.5, model: 'tree_round_b', s: 1.2, rot: 4 },
    // (5ข) grotto: crystals and a boulder at its rim
    { kind: 'rock', x: 28.6, z: -57.2, r: 0.8, model: 'crystal_cluster', s: 1.4, rot: 1.2 },
    { kind: 'rock', x: 20.4, z: -63.6, r: 0.8, model: 'crystal_cluster', s: 1.4, rot: 3.3 },
    { kind: 'rock', x: 27.2, z: -64.4, r: 1.1, model: 'rock_a', s: 1.3, rot: 0.6 },
    // camp landmarks the renderer draws at fixed spots (collision only, as on every stage)
    { kind: 'prop', x: -3.6, z: -1.2, r: 1.25 }, { kind: 'prop', x: 1.6, z: 1.2, r: 0.6 }, { kind: 'prop', x: 2.6, z: -4.2, r: 0.3 },
    { kind: 'prop', x: -3.93, z: 3.32, r: 0.42 }, { kind: 'prop', x: -5.07, z: 3.68, r: 0.42 },
    { kind: 'prop', x: 5.35, z: 3.43, r: 0.42 }, { kind: 'prop', x: 4.25, z: 2.97, r: 0.42 },
  ],
  roam: true,
  gates: [
    // gate A where the approach leaves the ring grove; gate B at the arena's rim (directions run across the passage)
    { id: 'clearingExit', x: -2.25, z: -52.2, dirx: 0.848, dirz: -0.53, width: 6, startsOpen: false },
    { id: 'arenaEntry', x: -11.85, z: -73.05, dirx: 0.957, dirz: -0.291, width: 6, startsOpen: true },
  ],
  spawns: [
    // (2) ford + (3) glade + (4) one pair per lane
    { kind: 'puffcap', x: -5, z: -9.6, group: 'trail' }, { kind: 'puffcap', x: -8.6, z: -14.2, group: 'trail' },
    { kind: 'thornling', x: -12, z: -21.5, group: 'trail' }, { kind: 'puffcap', x: -14.3, z: -18.2, group: 'trail' },
    { kind: 'puffcap', x: -8.1, z: -32.4, group: 'trail' }, { kind: 'puffcap', x: -4.1, z: -29.8, group: 'trail' },
    { kind: 'thornling', x: -6, z: -35.7, group: 'trail' }, { kind: 'puffcap', x: -1.9, z: -33.1, group: 'trail' },
    // (5) the ring grove's guards, spread round the stump
    { kind: 'puffcap', x: 5, z: -40, group: 'clearing' }, { kind: 'puffcap', x: 10.6, z: -44, group: 'clearing' },
    { kind: 'thornling', x: 9.5, z: -50.5, group: 'clearing' }, { kind: 'puffcap', x: 4.6, z: -52.5, group: 'clearing' },
    { kind: 'puffcap', x: -0.8, z: -49.3, group: 'clearing' }, { kind: 'puffcap', x: -0.5, z: -41.6, group: 'clearing' },
    { kind: 'thornling', x: 7.8, z: -42.3, group: 'clearing' }, { kind: 'puffcap', x: 1.6, z: -45.8, group: 'clearing' },
    // (5ข) the grotto's pair
    { kind: 'puffcap', x: 23.5, z: -58.2, group: 'hollow' }, { kind: 'puffcap', x: 25.5, z: -61.8, group: 'hollow' },
  ],
  clearingTrigger: { x: 4, z: -44, r: 7 },
  spring: { x: -7.7, z: -61, r: 2.2 },
  boss: { kind: 'prismback', x: -13, z: -89, trigger: { x: -13, z: -85, r: 10.7 } },
  pillars: [
    { x: -19.5, z: -79, r: 0.85 }, { x: -6.5, z: -79, r: 0.85 },
    { x: -19.5, z: -91, r: 0.85 }, { x: -6.5, z: -91, r: 0.85 },
  ],
  autoZones: [
    { id: 'field', nameTh: 'ป่าใบลม', shapes: ['camp', 'ford', 'glade', 'twin', 'clearing', 'grottoPath', 'hollow'] },
    { id: 'exit', nameTh: 'ทางไปลานบอส', shapes: ['approach'] },
  ],
};

/** the scripted test player's route through this stage (tests/bot.ts): ford, glade, the east lane, round the stump, the approach */
export const WINDLEAF_ROUTE: [number, number][] = [[0, -3], [-4, -9], [-8.5, -13.5], [-11, -19.5], [-9.6, -23.6], [-6.3, -26.4], [-2.5, -32.3], [-0.2, -38.6],
  [0.2, -44.5], [-0.6, -50.2], [-3.6, -55.4], [-6.9, -59.6], [-9.6, -65.5], [-11.6, -72.5], [-12.6, -79]];

/** DES-043 §2 (team A, owner "Approve DES-043" 2026-12-07; ruleset `ninja-windleaf-2`): the wind-leaf forest in seven packs of 1
 *  หนามเขี้ยว leader + 2: the trail's eight + 1 new thornling in three, the clearing's eight + 1 in three, the hollow's two + 1 in one.
 *  21 monsters, 7 leaders; groups and the clearing gate unchanged. Some spots of this layout fail the DES-043 placement check
 *  (tests/packLeader.test.ts lists them): they are used as designed, sent back to team A, and this ruleset is not a default. */
export const NINJA_WINDLEAF_PACK_LEVEL: LevelDef = packLevel(NINJA_WINDLEAF_LEVEL, [
  { lead: 'fangleaf', members: [{ g: 'trail', i: 0 }, { g: 'trail', i: 1 }, { g: 'trail', i: 2 }] },
  { lead: 'fangleaf', members: [{ g: 'trail', i: 3 }, { g: 'trail', i: 4 }, { g: 'trail', i: 5 }] },
  { lead: 'fangleaf', members: [{ g: 'trail', i: 6 }, { g: 'trail', i: 7 }, { fill: 'trail' }] },
  { lead: 'fangleaf', members: [{ g: 'clearing', i: 0 }, { g: 'clearing', i: 1 }, { g: 'clearing', i: 2 }] },
  { lead: 'fangleaf', members: [{ g: 'clearing', i: 3 }, { g: 'clearing', i: 4 }, { g: 'clearing', i: 5 }] },
  { lead: 'fangleaf', members: [{ g: 'clearing', i: 6 }, { g: 'clearing', i: 7 }, { fill: 'clearing' }] },
  { lead: 'fangleaf', members: [{ g: 'hollow', i: 0 }, { g: 'hollow', i: 1 }, { fill: 'hollow' }] },
], 'thornling');
