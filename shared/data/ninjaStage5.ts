// Ruleset `ninja-stage5-1`: stage 5 "ป่าตะวันระฆังดอก" GRAYBOX (DES-020). Owner 2026-12-01 shared a gameplay clip of another web
// game and a sheet of top-down field maps as ideas, asked the team why they feel more interesting and said "ทดลองทำแมพ 5 ก็ได้";
// team B PM designs in team A's place (ADR-016), layout by the team B level-design pass. The references are inspiration for
// structure and feeling only: nothing is copied.
// Layout: the trail forks at the camp. West = the fighting route (a glade pack, then a shallow ford through a stream with a pack
// in the water). East = the quiet route (one small glade, then a narrow crossing between two pools). Both meet at the big flower
// glade; from the east fork an optional path leads to a crystal shrine in the north-east corner with its own pack. Then the
// climb (spring) and the boss arena. Same sim as `ninja-roam-1` (NinjaWorld, NINJA_ENEMIES); only the ground, scenery collision,
// spawns, gates and boss arena differ. Every number here is a team B placeholder. Shape ids camp / clearing / approach /
// arenaEntry / arena and the group name `clearing` are the ones the sim and Auto look up.
import type { LevelDef } from './level.ts';

export const NINJA_STAGE5_LEVEL: LevelDef = {
  id: 'sunbloom-woods-graybox',
  nameTh: 'ป่าตะวันระฆังดอก',
  start: { x: 0, z: 1.5 },
  bounds: { x0: -38, x1: 36, z0: -114, z1: 14 },
  walkable: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 8 }, // (1) ลานพักชายป่า ทางแยกสองสาย
    // west: the fighting route
    { id: 'trailA', type: 'capsule', ax: -3, az: -6, bx: -11, bz: -15, r: 3 },
    { id: 'gladeW', type: 'circle', x: -14, z: -21, r: 6 }, // (2W) ลานโล่งทิศตะวันตก
    { id: 'fordW', type: 'capsule', ax: -14, az: -25, bx: -13, bz: -38, r: 3.6 }, // (3W) ลุยลำธารตื้น
    { id: 'trailC', type: 'capsule', ax: -13, az: -38, bx: -5, bz: -49, r: 3 },
    // east: the quiet route
    { id: 'trailB', type: 'capsule', ax: 3, az: -6, bx: 11, bz: -14, r: 3 },
    { id: 'gladeE', type: 'circle', x: 14, z: -19, r: 5.5 }, // (2E) ลานโล่งทิศตะวันออก
    { id: 'bridgeE', type: 'capsule', ax: 14, az: -23, bx: 12, bz: -41, r: 3.2 }, // (3E) ช่องแคบข้ามน้ำ
    { id: 'trailD', type: 'capsule', ax: 12, az: -41, bx: 6, bz: -50, r: 3 },
    // north-east, optional
    { id: 'shrinePath', type: 'capsule', ax: 12.5, az: -39, bx: 20, bz: -44, r: 2.5 },
    { id: 'shrine', type: 'circle', x: 24, z: -47, r: 5.5 }, // (ไม่บังคับ) ศาลซากคริสตัล
    { id: 'clearing', type: 'circle', x: 0, z: -56, r: 9 }, // (4) ลานดอกไม้ใหญ่ สองทางมาบรรจบ
    { id: 'approach', type: 'capsule', ax: 0, az: -62, bx: 0, bz: -73, r: 3, gate: 'clearingExit' }, // (5) ทางขึ้นเนิน + น้ำพุ
    { id: 'arenaEntry', type: 'capsule', ax: 0, az: -71, bx: 0, bz: -82, r: 3, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 0, z: -93, r: 12 }, // (6) ลานบอส
  ],
  paths: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 6 },
    { id: 'trailA', type: 'capsule', ax: -2, az: -4, bx: -11, bz: -15, r: 2.1 },
    { id: 'gladeW', type: 'circle', x: -14, z: -21, r: 4 },
    { id: 'fordW', type: 'capsule', ax: -14, az: -25, bx: -13, bz: -38, r: 2.2 },
    { id: 'trailC', type: 'capsule', ax: -13, az: -38, bx: -5, bz: -49, r: 2.1 },
    { id: 'trailB', type: 'capsule', ax: 2, az: -4, bx: 11, bz: -14, r: 2.1 },
    { id: 'gladeE', type: 'circle', x: 14, z: -19, r: 3.6 },
    { id: 'bridgeE', type: 'capsule', ax: 14, az: -23, bx: 12, bz: -41, r: 1.9 },
    { id: 'trailD', type: 'capsule', ax: 12, az: -41, bx: 6, bz: -50, r: 2.1 },
    { id: 'shrinePath', type: 'capsule', ax: 12.5, az: -39, bx: 20, bz: -44, r: 1.5 },
    { id: 'shrine', type: 'circle', x: 24, z: -47, r: 3.8 },
    { id: 'clearing', type: 'circle', x: 0, z: -56, r: 8 },
    { id: 'approach', type: 'capsule', ax: 0, az: -62, bx: 0, bz: -73, r: 2.4, gate: 'clearingExit' },
    { id: 'arenaEntry', type: 'capsule', ax: 0, az: -71, bx: 0, bz: -82, r: 2.4, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 0, z: -93, r: 12 },
  ],
  obstacles: [
    // west ford: two pools leave a 3 m wade through the middle of the trail
    { kind: 'water', x: -16.58, z: -30.5, r: 1.5 }, { kind: 'water', x: -10.58, z: -30.3, r: 1.5 },
    // east crossing: two pools leave a 2 m gap (a bridge model later)
    { kind: 'water', x: 10.7, z: -31.9, r: 1.3 }, { kind: 'water', x: 15.3, z: -32.1, r: 1.3 },
    // north-east shrine: broken columns around a big crystal
    { kind: 'ruin', x: 27.5, z: -49.5, r: 0.85, model: 'ruin_column', s: 1.1, rot: 0.5 },
    { kind: 'ruin', x: 24.5, z: -51.2, r: 0.8, model: 'ruin_column', s: 1, rot: 2.1 },
    { kind: 'ruin', x: 28.2, z: -45.5, r: 0.8, model: 'ruin_column', s: 1, rot: 4.0 },
    { kind: 'ruin', x: 25.5, z: -47.8, r: 1, model: 'crystal_cluster', s: 2.5, rot: 0.3 },
    // cover in the big glade
    { kind: 'rock', x: -4, z: -53, r: 0.9, model: 'rock_a', s: 1.1, rot: 0.6 },
    { kind: 'rock', x: 4.5, z: -58.5, r: 0.8, model: 'rock_b', s: 1.2, rot: 2.4 },
    { kind: 'tree', x: 3.5, z: -51.5, r: 0.55, model: 'tree_round', s: 1.25, rot: 1.9 },
    // one tree in each side glade (cover; the group fights around it)
    { kind: 'tree', x: -17, z: -23.5, r: 0.55, model: 'tree_round_b', s: 1.3, rot: 0.4 },
    { kind: 'tree', x: 16.5, z: -17, r: 0.55, model: 'tree_round', s: 1.3, rot: 2.8 },
    // camp landmarks the renderer draws at fixed spots (collision only, same as stage 1)
    { kind: 'prop', x: -3.6, z: -1.2, r: 1.25 }, { kind: 'prop', x: 1.6, z: 1.2, r: 0.6 }, { kind: 'prop', x: 2.6, z: -4.2, r: 0.3 },
    { kind: 'prop', x: -3.93, z: 3.32, r: 0.42 }, { kind: 'prop', x: -5.07, z: 3.68, r: 0.42 },
    { kind: 'prop', x: 5.35, z: 3.43, r: 0.42 }, { kind: 'prop', x: 4.25, z: 2.97, r: 0.42 },
  ],
  roam: true,
  gates: [
    { id: 'clearingExit', x: 0, z: -65.6, dirx: 1, dirz: 0, width: 6, startsOpen: false },
    { id: 'arenaEntry', x: 0, z: -80.9, dirx: 1, dirz: 0, width: 6, startsOpen: true },
  ],
  spawns: [
    // the two trails: a beat every few seconds on either route
    { kind: 'puffcap', x: -6, z: -9.5, group: 'trail' }, { kind: 'puffcap', x: -9, z: -13, group: 'trail' },
    { kind: 'puffcap', x: 7, z: -10, group: 'trail' },
    { kind: 'puffcap', x: -9, z: -43.5, group: 'trail' }, { kind: 'puffcap', x: 9, z: -45.5, group: 'trail' },
    // west glade pack
    { kind: 'puffcap', x: -12, z: -18, group: 'gladeW' }, { kind: 'puffcap', x: -16.5, z: -19.5, group: 'gladeW' },
    { kind: 'thornling', x: -12.5, z: -24, group: 'gladeW' },
    // east glade pair
    { kind: 'puffcap', x: 12.5, z: -16.5, group: 'gladeE' }, { kind: 'puffcap', x: 15, z: -21.5, group: 'gladeE' },
    // the ford: a pack waiting in the shallows
    { kind: 'puffcap', x: -12.2, z: -34.5, group: 'ford' }, { kind: 'puffcap', x: -14.6, z: -35.5, group: 'ford' },
    { kind: 'thornling', x: -11, z: -40, group: 'ford' },
    // the east crossing: one guard
    { kind: 'thornling', x: 12.2, z: -37, group: 'bridge' },
    // the shrine (optional)
    { kind: 'puffcap', x: 22.5, z: -44.5, group: 'shrine' }, { kind: 'puffcap', x: 21.5, z: -48.5, group: 'shrine' },
    { kind: 'thornling', x: 25, z: -43, group: 'shrine' },
    // the big glade (its group opens the climb)
    { kind: 'puffcap', x: -3, z: -50.5, group: 'clearing' }, { kind: 'puffcap', x: 4, z: -54.5, group: 'clearing' },
    { kind: 'thornling', x: 5, z: -61, group: 'clearing' }, { kind: 'puffcap', x: -5, z: -58, group: 'clearing' },
    { kind: 'puffcap', x: -7.5, z: -55, group: 'clearing' }, { kind: 'puffcap', x: 6.5, z: -52, group: 'clearing' },
    { kind: 'thornling', x: -4, z: -62, group: 'clearing' }, { kind: 'puffcap', x: 0, z: -63, group: 'clearing' },
  ],
  clearingTrigger: { x: 0, z: -54, r: 7 },
  spring: { x: 0, z: -70, r: 2.2 },
  boss: { kind: 'prismback', x: 0, z: -97, trigger: { x: 0, z: -93, r: 10.7 } },
  pillars: [
    { x: -6.5, z: -87, r: 0.85 }, { x: 6.5, z: -87, r: 0.85 },
    { x: -6.5, z: -99, r: 0.85 }, { x: 6.5, z: -99, r: 0.85 },
  ],
  autoZones: [
    { id: 'field', nameTh: 'ป่าตะวัน', shapes: ['camp', 'trailA', 'gladeW', 'fordW', 'trailC', 'trailB', 'gladeE', 'bridgeE', 'trailD', 'shrinePath', 'shrine', 'clearing'] },
    { id: 'exit', nameTh: 'ทางขึ้นเนิน', shapes: ['approach'] },
  ],
};

/** the scripted test player's route through this stage (tests/bot.ts): the west (fighting) fork through the ford */
export const STAGE5_ROUTE: [number, number][] = [[0, -4], [-3, -7], [-7, -11], [-11, -15], [-14, -20], [-13.8, -26], [-13.6, -30.5], [-13.3, -35], [-12, -39], [-8, -44], [-4, -50], [0, -55], [0, -60], [0, -66], [0, -72], [0, -84]];
/** the east (quiet) fork across the narrow crossing, for a second bot test */
export const STAGE5_ROUTE_EAST: [number, number][] = [[0, -4], [3, -7], [7, -10], [11, -14], [14, -19], [13.8, -25], [13, -32], [12.5, -38], [11, -43], [8, -47.5], [4, -52], [0, -57], [0, -62], [0, -66], [0, -72], [0, -84]];
