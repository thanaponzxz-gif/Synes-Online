// Ruleset `ninja-roam-1` (DES-007 rev 4 §3.1): its own copy of the `roam-1` level and the enemy numbers, taken at the implementation
// base fc1ada5 (tests/fixtures/ruleset-golden.json "implementationBase"). Later edits to roam.ts or ENEMIES never reach this ruleset; (Since 2026-12-03 the stage has 18 extra trail-side trees, by owner decision.)
// tests/ninja.test.ts checks both fingerprints against the ones recorded at that base. Change the ninja stage here only, with team A.
import type { LevelDef } from './level.ts';
import { NINJA_HUNT, type EnemyTable } from './tuning.ts';
import { packLevel } from './packs.ts';

export const NINJA_LEVEL: LevelDef = {
  "id": "dewlight-glade-roam",
  "nameTh": "ทุ่งน้ำค้างแสง",
  "start": {"x":0,"z":1.5},
  "bounds": {"x0":-34,"x1":34,"z0":-100,"z1":16},
  "walkable": [
    {"id":"camp","type":"circle","x":0,"z":0,"r":8},
    {"id":"meadowS","type":"circle","x":-3,"z":-10,"r":12},
    {"id":"meadowE","type":"circle","x":11,"z":-13,"r":10},
    {"id":"meadowW","type":"circle","x":-14,"z":-26,"r":10.5},
    {"id":"meadowC","type":"circle","x":2,"z":-25,"r":11},
    {"id":"clearing","type":"circle","x":3,"z":-37,"r":8.5},
    {"id":"meadowEE","type":"circle","x":14,"z":-35,"r":9.5},
    {"id":"meadowSW","type":"circle","x":-13,"z":-40,"r":9},
    {"id":"meadowN","type":"circle","x":-1,"z":-47,"r":8.5},
    {"id":"approach","type":"capsule","ax":-2,"az":-54,"bx":-2,"bz":-60,"r":3,"gate":"clearingExit"},
    {"id":"arenaEntry","type":"capsule","ax":-2,"az":-58,"bx":-2,"bz":-66,"r":3,"gate":"arenaEntry"},
    {"id":"arena","type":"circle","x":-2,"z":-76,"r":11.5},
  ],
  "paths": [
    {"id":"camp","type":"circle","x":0,"z":0,"r":7},
    {"id":"trailA","type":"capsule","ax":0,"az":-4,"bx":3,"bz":-29,"r":3},
    {"id":"clearing","type":"circle","x":3,"z":-37,"r":8.5},
    {"id":"trailC","type":"capsule","ax":3,"az":-44,"bx":-2,"bz":-58,"r":3,"gate":"clearingExit"},
    {"id":"arenaEntry","type":"capsule","ax":-2,"az":-56,"bx":-2,"bz":-66,"r":3,"gate":"arenaEntry"},
    {"id":"arena","type":"circle","x":-2,"z":-76,"r":11.5},
  ],
  "obstacles": [
    {"kind":"tree","x":-9,"z":-11,"r":0.6,"model":"tree_round","s":1.2,"rot":0.4},
    {"kind":"tree","x":-11.5,"z":-14,"r":0.5,"model":"tree_round_b","s":1,"rot":2.1},
    {"kind":"tree","x":-8,"z":-15.5,"r":0.5,"model":"tree_pine","s":1,"rot":1},
    {"kind":"tree","x":12,"z":-6,"r":0.57,"model":"tree_round","s":1.15,"rot":3},
    {"kind":"tree","x":15,"z":-9.5,"r":0.5,"model":"tree_round_b","s":1,"rot":0.7},
    {"kind":"tree","x":11,"z":-19,"r":0.55,"model":"tree_pine","s":1.1,"rot":5.2},
    {"kind":"tree","x":16,"z":-18,"r":0.47,"model":"tree_round","s":0.95,"rot":1.8},
    {"kind":"tree","x":7,"z":-15,"r":0.45,"model":"tree_round_b","s":0.9,"rot":4.4},
    {"kind":"tree","x":-6,"z":-20,"r":0.5,"model":"tree_pine","s":1,"rot":2.6},
    {"kind":"tree","x":-17,"z":-19,"r":0.55,"model":"tree_round","s":1.1,"rot":0.2},
    {"kind":"tree","x":-8,"z":-36,"r":0.5,"model":"tree_round_b","s":1,"rot":3.7},
    {"kind":"tree","x":-17,"z":-45,"r":0.6,"model":"tree_pine","s":1.2,"rot":1.4},
    {"kind":"tree","x":-9,"z":-47,"r":0.5,"model":"tree_round","s":1,"rot":5.9},
    {"kind":"tree","x":6,"z":-50,"r":0.55,"model":"tree_round_b","s":1.1,"rot":2.9},
    // trail-side woods (owner 2026-12-03: narrow forest lane, camp -> clearing). Trunks >= 4.5 m off the old trail line; pond branch left open.
    {"kind":"tree","x":-5.2,"z":-6.8,"r":0.5,"model":"tree_round","s":1,"rot":1.3},
    {"kind":"tree","x":-4.9,"z":-9.8,"r":0.55,"model":"tree_round_b","s":1.1,"rot":4},
    {"kind":"tree","x":-4.6,"z":-13,"r":0.45,"model":"tree_pine","s":0.9,"rot":0.6},
    {"kind":"tree","x":-4.2,"z":-16.2,"r":0.55,"model":"tree_round","s":1.1,"rot":2.7},
    {"kind":"tree","x":-3.6,"z":-21.3,"r":0.45,"model":"tree_round_b","s":0.9,"rot":5.1},
    {"kind":"tree","x":-2.6,"z":-28.5,"r":0.5,"model":"tree_round","s":1,"rot":3.3},
    {"kind":"tree","x":5.6,"z":-6.5,"r":0.5,"model":"tree_round_b","s":1,"rot":0.9},
    {"kind":"tree","x":5.9,"z":-9.9,"r":0.55,"model":"tree_round","s":1.1,"rot":4.8},
    {"kind":"tree","x":6.4,"z":-12.4,"r":0.45,"model":"tree_pine","s":0.9,"rot":2.2},
    {"kind":"tree","x":7.3,"z":-18.2,"r":0.5,"model":"tree_round","s":1,"rot":1.6},
    {"kind":"tree","x":7.6,"z":-21.5,"r":0.5,"model":"tree_pine","s":1,"rot":3.9},
    {"kind":"tree","x":7.7,"z":-23.9,"r":0.5,"model":"tree_round_b","s":1,"rot":0.3},
    {"kind":"tree","x":8.4,"z":-27.6,"r":0.45,"model":"tree_round","s":0.9,"rot":5.5},
    {"kind":"tree","x":-8.5,"z":-8.5,"r":0.55,"model":"tree_pine","s":1.1,"rot":2},
    {"kind":"tree","x":-8.2,"z":-22.5,"r":0.5,"model":"tree_round","s":1,"rot":4.2},
    {"kind":"tree","x":9.8,"z":-11,"r":0.5,"model":"tree_round_b","s":1,"rot":3.1},
    {"kind":"tree","x":10.5,"z":-23.5,"r":0.55,"model":"tree_round","s":1.1,"rot":1.1},
    {"kind":"tree","x":11.5,"z":-27,"r":0.5,"model":"tree_pine","s":1,"rot":5},
    {"kind":"water","x":-15,"z":-30,"r":3.4},
    {"kind":"water","x":-11,"z":-32,"r":2.2},
    {"kind":"rock","x":-18.6,"z":-28,"r":0.94,"model":"rock_a","s":1.1,"rot":0.9},
    {"kind":"rock","x":-12.5,"z":-26.2,"r":0.52,"model":"rock_b","s":0.7,"rot":2.4},
    {"kind":"ruin","x":12,"z":-31,"r":0.8,"model":"ruin_column","s":1,"rot":0.3},
    {"kind":"ruin","x":16.5,"z":-33,"r":0.88,"model":"ruin_column","s":1.1,"rot":0.6},
    {"kind":"ruin","x":13,"z":-39.5,"r":0.72,"model":"ruin_column","s":0.9,"rot":2.1},
    {"kind":"rock","x":18,"z":-38.5,"r":1.36,"model":"rock_a","s":1.6,"rot":4},
    {"kind":"rock","x":20,"z":-30,"r":1.1,"model":"rock_a","s":1.3,"rot":1.2},
    // big lane-side boulders (2026-12-03, designer review: rocks larger than the hero)
    {"kind":"rock","x":-3.4,"z":-18.7,"r":1.2,"model":"rock_a","s":1.41,"rot":0.7},
    {"kind":"rock","x":6.4,"z":-3.4,"r":1.3,"model":"rock_a","s":1.53,"rot":2.3},
    {"kind":"rock","x":-6.2,"z":-23.6,"r":1.2,"model":"rock_a","s":1.41,"rot":4.1},
    {"kind":"rock","x":-4.8,"z":-33.2,"r":1.3,"model":"rock_a","s":1.53,"rot":5.2},
    {"kind":"prop","x":-3.6,"z":-1.2,"r":1.25},
    {"kind":"prop","x":1.6,"z":1.2,"r":0.6},
    {"kind":"prop","x":2.6,"z":-4.2,"r":0.3},
    {"kind":"prop","x":-3.93,"z":3.32,"r":0.42},
    {"kind":"prop","x":-5.07,"z":3.68,"r":0.42},
    {"kind":"prop","x":5.35,"z":3.43,"r":0.42},
    {"kind":"prop","x":4.25,"z":2.97,"r":0.42},
    {"kind":"prop","x":-2.4,"z":-6,"r":0.22},
    {"kind":"prop","x":2.8,"z":-10,"r":0.22},
    {"kind":"prop","x":6.5,"z":-44,"r":0.22},
    {"kind":"prop","x":-0.4,"z":-46,"r":0.22},
    {"kind":"prop","x":8.1,"z":-33.4,"r":0.6},
    {"kind":"prop","x":12.9,"z":-33.4,"r":0.6},
  ],
  "roam": true,
  "gates": [{"id":"clearingExit","x":-2,"z":-55.6,"dirx":1,"dirz":0,"width":6,"startsOpen":false},{"id":"arenaEntry","x":-2,"z":-64.2,"dirx":1,"dirz":0,"width":6,"startsOpen":true}],
  "spawns": [
    {"kind":"puffcap","x":1.4,"z":-16,"group":"trail"},
    {"kind":"puffcap","x":2.6,"z":-24,"group":"trail"},
    {"kind":"puffcap","x":0,"z":-38,"group":"clearing"},
    {"kind":"puffcap","x":6.5,"z":-36,"group":"clearing"},
    {"kind":"puffcap","x":3.5,"z":-41.5,"group":"clearing"},
    {"kind":"thornling","x":4,"z":-40,"group":"clearing"},
  ],
  "clearingTrigger": {"x":3,"z":-37,"r":6.5},
  "spring": {"x":-0.4,"z":-52,"r":2.2},
  "boss": {"kind":"prismback","x":-2,"z":-80,"trigger":{"x":-2,"z":-76,"r":10.2}},
  "pillars": [
    {"x":-8.2,"z":-70.5,"r":0.85},
    {"x":4.2,"z":-70.5,"r":0.85},
    {"x":-8.2,"z":-81.5,"r":0.85},
    {"x":4.2,"z":-81.5,"r":0.85},
  ],
  "autoZones": [{"id":"field","nameTh":"ทุ่งหญ้า","shapes":["camp","meadowS","meadowE","meadowW","meadowC","clearing","meadowEE","meadowSW","meadowN"]},{"id":"exit","nameTh":"ทางไปลานบอส","shapes":["approach"]}],
};

/** DES-038 (owner 2026-12-04 "มอนเตอร์น้อยไป เพิ่มในป่าสักนิดนึง ... เคลียมอนที่เกิดเรื่อยๆ เช่น 30ตัว เพื่อไปตีบอสได้"; ruleset
 *  `ninja-roam-2`, team B in team A's place, ADR-016): the same glade (same id, so the same forest picture) with four forest groups of
 *  three (the `?dense=2` places on meadowS / meadowE / meadowW / meadowN, so the gap rules hold; the east group is thornlings) on top
 *  of the six guards, 18 in all, and the hunt rule: 30 kills open the clearing exit, fallen enemies come back until then. */
export const NINJA_HUNT_LEVEL: LevelDef = {
  ...NINJA_LEVEL,
  spawns: [
    ...NINJA_LEVEL.spawns,
    {"kind":"puffcap","x":0.27,"z":-7.88,"group":"forest-meadowS"},
    {"kind":"puffcap","x":-1.45,"z":-6.88,"group":"forest-meadowS"},
    {"kind":"puffcap","x":-1.45,"z":-8.87,"group":"forest-meadowS"},
    {"kind":"thornling","x":9.53,"z":-14.16,"group":"forest-meadowE"},
    {"kind":"thornling","x":9.14,"z":-16.11,"group":"forest-meadowE"},
    {"kind":"thornling","x":11.03,"z":-15.47,"group":"forest-meadowE"},
    {"kind":"puffcap","x":-14.58,"z":-24.1,"group":"forest-meadowW"},
    {"kind":"puffcap","x":-12.6,"z":-23.83,"group":"forest-meadowW"},
    {"kind":"puffcap","x":-13.82,"z":-22.26,"group":"forest-meadowW"},
    {"kind":"puffcap","x":-2.27,"z":-46.12,"group":"forest-meadowN"},
    {"kind":"puffcap","x":-4.22,"z":-46.54,"group":"forest-meadowN"},
    {"kind":"puffcap","x":-2.88,"z":-48.01,"group":"forest-meadowN"},
  ],
  hunt: { gate: 'clearingExit', ...NINJA_HUNT },
};

/** DES-043 §2 (team A, owner "Approve DES-043" 2026-12-07; ruleset `ninja-roam-3`): the stage 1 hunt in six packs of 1 leader + 2.
 *  The four forest groups are packs 0-3 (meadowE's leader is the thornling-line หนามเขี้ยว, the others เห็ดมงกุฎ); the two trail
 *  guards with the first clearing guard are pack 4, the other three clearing guards pack 5. 18 monsters, 6 leaders; groups unchanged. */
export const NINJA_HUNT_PACK_LEVEL: LevelDef = packLevel(NINJA_HUNT_LEVEL, [
  { lead: 'crowncap', members: [{ g: 'forest-meadowS', i: 0 }, { g: 'forest-meadowS', i: 1 }, { g: 'forest-meadowS', i: 2 }] },
  { lead: 'fangleaf', members: [{ g: 'forest-meadowE', i: 0 }, { g: 'forest-meadowE', i: 1 }, { g: 'forest-meadowE', i: 2 }] },
  { lead: 'crowncap', members: [{ g: 'forest-meadowW', i: 0 }, { g: 'forest-meadowW', i: 1 }, { g: 'forest-meadowW', i: 2 }] },
  { lead: 'crowncap', members: [{ g: 'forest-meadowN', i: 0 }, { g: 'forest-meadowN', i: 1 }, { g: 'forest-meadowN', i: 2 }] },
  { lead: 'crowncap', members: [{ g: 'trail', i: 0 }, { g: 'trail', i: 1 }, { g: 'clearing', i: 0 }] },
  { lead: 'crowncap', members: [{ g: 'clearing', i: 1 }, { g: 'clearing', i: 2 }, { g: 'clearing', i: 3 }] },
], 'puffcap');

export const NINJA_ENEMIES: EnemyTable = {
  "puffcap": {
    "nameTh":"พัฟแคป","radius":0.55,"maxHp":72,"speed":2.2,"aggro":7,"attackRange":3.2,"recover":1,
    "attacks": {
      "hop": {"id":"hop","nameTh":"สปอร์กระโดด","shape":"circle","windup":1.2,"dmg":14,"r":1.7,"tipTh":"วงส้มคือจุดที่มันจะกระโดดลง ให้เดินออกนอกวงหรือกด ↯ ตอนวงใกล้เต็ม"},
    },
  },
  "thornling": {
    "nameTh":"ธอร์นลิง","radius":0.5,"maxHp":72,"speed":3,"aggro":9,"attackRange":7,"recover":1.2,"rushSpeed":14,
    "attacks": {
      "rush": {"id":"rush","nameTh":"พุ่งหนาม","shape":"line","windup":0.9,"dmg":16,"r":7.5,"w":1.84,"tipTh":"แถบยาวคือแนวพุ่งชน ให้ก้าวออกด้านข้าง ไม่ใช่ถอยหลัง"},
    },
  },
  "prismback": {
    "nameTh":"ปริซึมแบ็ก ผู้พิทักษ์ทุ่ง","radius":1.9,"maxHp":1000,"speed":2,"speedP2":2.4,"phase2At":0.5,"windupMulP2":0.85,"stunPillar":2.6,"stunMiss":0.9,"chargeSpeed":15,"stunDmgMul":1.5,"roar":1.1,"p2FollowCharge":true,"followChargeWindup":1.35,"shardStagger":0.22,"p2ShardEvery":3,
    "attacks": {
      "sweep": {"id":"sweep","nameTh":"กวาดเขา","shape":"cone","windup":0.95,"dmg":18,"r":5.2,"w":0.5,"tipTh":"รูปพัดด้านหน้าบอส ให้หลบไปด้านข้างหรือด้านหลังบอส"},
      "slam": {"id":"slam","nameTh":"กระแทกปริซึม","shape":"circle","windup":1.25,"dmg":26,"r":4.6,"tipTh":"วงทองรอบตัวบอส ให้วิ่งออกนอกวง หรือกด ↯ ตอนวงเต็ม"},
      "charge": {"id":"charge","nameTh":"พุ่งคริสตัล","shape":"line","windup":1,"dmg":24,"r":18,"w":4.64,"tipTh":"ยืนหน้าเสาคริสตัลแล้วหลบด้านข้าง บอสจะชนเสาและมึนนาน"},
      "shard": {"id":"shard","nameTh":"ฝนผลึก","shape":"circle","windup":1,"dmg":12,"r":1.5,"tipTh":"วงเล็กตกตามตำแหน่งคุณ ให้เคลื่อนที่ต่อเนื่อง อย่ายืนนิ่ง"},
    },
  },
};
