// Ruleset `ninja-stage4-1`: stage 4 "ชานเมืองระฆังทอง" GRAYBOX (DES-019). Owner 2026-11-30 showed a reference for the feel and said
// "เริ่มเลย"; team B PM designs in team A's place (ADR-016). Same sim as `ninja-roam-1` (NinjaWorld, NINJA_ENEMIES); only the
// ground, scenery collision, spawns, gates and boss arena differ. The bell city (walls, towers, gate) is a backdrop the renderer
// draws outside the walkable ground (src/render/cityBackdrop.ts): east of the road and behind the boss arena. Every number here is
// a team B placeholder. Shape ids camp / clearing / approach / arenaEntry / arena and the group name `clearing` are the ones the sim
// and Auto look up.
import type { LevelDef } from './level.ts';

export const NINJA_STAGE4_LEVEL: LevelDef = {
  id: 'goldbell-outskirts-graybox',
  nameTh: 'ชานเมืองระฆังทอง',
  start: { x: 0, z: 1.5 },
  bounds: { x0: -32, x1: 34, z0: -100, z1: 14 },
  walkable: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 8 }, // (1) ลานพักนอกเมือง
    { id: 'wallRoadA', type: 'capsule', ax: 0, az: -6, bx: 2, bz: -20, r: 3.2 }, // (2) ทางเลียบกำแพง
    { id: 'wallRoadB', type: 'capsule', ax: 2, az: -20, bx: -1, bz: -32, r: 3.2 },
    { id: 'clearing', type: 'circle', x: 0, z: -42, r: 9 }, // (3) ลานหน้าสะพาน
    { id: 'sideW', type: 'circle', x: -9, z: -46, r: 5 },
    { id: 'orchardPath', type: 'capsule', ax: -6, az: -37, bx: -14, bz: -29, r: 2.5 }, // (3b) สวนผลไม้ทอง (optional)
    { id: 'orchard', type: 'circle', x: -17, z: -27, r: 5 },
    { id: 'approach', type: 'capsule', ax: 0, az: -48, bx: 0, bz: -59, r: 3, gate: 'clearingExit' }, // (4) ทางขึ้นประตูเมือง + น้ำพุ
    { id: 'arenaEntry', type: 'capsule', ax: 0, az: -57, bx: 0, bz: -68, r: 3, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 0, z: -79, r: 12 }, // (5) ลานบอสหน้าประตูเมือง
  ],
  paths: [
    { id: 'camp', type: 'circle', x: 0, z: 0, r: 6 },
    { id: 'wallRoadA', type: 'capsule', ax: 0, az: -4, bx: 2, bz: -20, r: 2.3 },
    { id: 'wallRoadB', type: 'capsule', ax: 2, az: -20, bx: -1, bz: -32, r: 2.3 },
    { id: 'clearing', type: 'circle', x: 0, z: -42, r: 8 },
    { id: 'approach', type: 'capsule', ax: 0, az: -48, bx: 0, bz: -59, r: 2.4, gate: 'clearingExit' },
    { id: 'arenaEntry', type: 'capsule', ax: 0, az: -57, bx: 0, bz: -68, r: 2.4, gate: 'arenaEntry' },
    { id: 'arena', type: 'circle', x: 0, z: -79, r: 12 },
  ],
  obstacles: [
    // cover in the bridge-head clearing
    { kind: 'rock', x: -3.5, z: -40.5, r: 0.9, model: 'rock_a', s: 1.1, rot: 0.8 },
    { kind: 'rock', x: 3.5, z: -43, r: 0.8, model: 'rock_b', s: 1.2, rot: 2.2 },
    { kind: 'rock', x: -2.5, z: -47, r: 0.9, model: 'rock_a', s: 1.1, rot: 4.1 },
    // orchard trees (cover in the optional pocket)
    { kind: 'tree', x: -20, z: -24.5, r: 0.55, model: 'tree_round_b', s: 1.3, rot: 1.2 },
    { kind: 'tree', x: -14.5, z: -24, r: 0.55, model: 'tree_round_b', s: 1.25, rot: 3.3 },
    // camp landmarks the renderer draws at fixed spots (collision only, same as stage 1)
    { kind: 'prop', x: -3.6, z: -1.2, r: 1.25 }, { kind: 'prop', x: 1.6, z: 1.2, r: 0.6 }, { kind: 'prop', x: 2.6, z: -4.2, r: 0.3 },
    { kind: 'prop', x: -3.93, z: 3.32, r: 0.42 }, { kind: 'prop', x: -5.07, z: 3.68, r: 0.42 },
    { kind: 'prop', x: 5.35, z: 3.43, r: 0.42 }, { kind: 'prop', x: 4.25, z: 2.97, r: 0.42 },
  ],
  roam: true,
  gates: [
    { id: 'clearingExit', x: 0, z: -51.6, dirx: 1, dirz: 0, width: 6, startsOpen: false },
    { id: 'arenaEntry', x: 0, z: -66.9, dirx: 1, dirz: 0, width: 6, startsOpen: true },
  ],
  spawns: [
    { kind: 'puffcap', x: 0.5, z: -10, group: 'trail' }, { kind: 'puffcap', x: 1.3, z: -15, group: 'trail' },
    { kind: 'thornling', x: 1.5, z: -22, group: 'trail' }, { kind: 'puffcap', x: 0.5, z: -26, group: 'trail' },
    { kind: 'puffcap', x: 0, z: -28.5, group: 'trail' }, { kind: 'puffcap', x: -0.6, z: -31, group: 'trail' },
    { kind: 'puffcap', x: -3, z: -36, group: 'clearing' }, { kind: 'puffcap', x: 4, z: -37, group: 'clearing' },
    { kind: 'thornling', x: 5, z: -46, group: 'clearing' }, { kind: 'puffcap', x: -5, z: -44, group: 'clearing' },
    { kind: 'puffcap', x: -9, z: -46, group: 'clearing' }, { kind: 'puffcap', x: 6, z: -40, group: 'clearing' },
    { kind: 'thornling', x: -11, z: -48, group: 'clearing' }, { kind: 'puffcap', x: 0, z: -49, group: 'clearing' },
    { kind: 'puffcap', x: -18, z: -27.5, group: 'orchard' }, { kind: 'puffcap', x: -16, z: -30, group: 'orchard' },
  ],
  clearingTrigger: { x: 0, z: -40, r: 7 },
  spring: { x: 0, z: -56, r: 2.2 },
  boss: { kind: 'prismback', x: 0, z: -83, trigger: { x: 0, z: -79, r: 10.7 } },
  pillars: [
    { x: -6.5, z: -73, r: 0.85 }, { x: 6.5, z: -73, r: 0.85 },
    { x: -6.5, z: -85, r: 0.85 }, { x: 6.5, z: -85, r: 0.85 },
  ],
  autoZones: [
    { id: 'field', nameTh: 'ชานเมือง', shapes: ['camp', 'wallRoadA', 'wallRoadB', 'clearing', 'sideW', 'orchardPath', 'orchard'] },
    { id: 'exit', nameTh: 'ทางขึ้นประตูเมือง', shapes: ['approach'] },
  ],
};

/** the scripted test player's route through this stage (tests/bot.ts) */
export const STAGE4_ROUTE: [number, number][] = [[0, -4], [0.5, -10], [1.3, -15], [2, -20], [1.5, -22], [0.5, -26], [0, -29], [-0.6, -31], [-0.5, -34], [0, -38], [0, -44], [0, -50], [0, -56], [0, -62], [0, -70]];
