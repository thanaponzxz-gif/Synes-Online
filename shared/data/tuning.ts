// All gameplay numbers live here. Tune from playtests; tests in tests/ guard fairness constraints.
export const TICK = 1 / 30;

export const PLAYER = {
  name: 'Wayfarer', radius: 0.42, maxHp: 120, speed: 5.2, attackMoveMul: 0.35,
  combo: [ // duration s, hit moment (fraction), damage, range m
    { dur: 0.32, hitAt: 0.4, dmg: 12, range: 2.3 },
    { dur: 0.32, hitAt: 0.4, dmg: 12, range: 2.3 },
    { dur: 0.5, hitAt: 0.45, dmg: 22, range: 2.6 },
  ],
  arcCos: 0.34, // ~70° half-arc
  comboResetS: 0.6, autoAimRange: 4.2, inputBufferS: 0.25,
  dodge: { dur: 0.3, speed: 12, iframes: 0.3, cooldown: 0.55 },
  perfect: { critMul: 1.5, skillCdRefund: 2 },
  skill: { name: 'Chime Burst', cast: 0.35, radius: 3.6, dmg: 34, cooldown: 8 },
  potion: { charges: 2, heal: 45, dur: 0.6 },
};

/** Active skills (DES-001 §2). Slot 1 = Chime Burst (legacy seconds-based code in world.ts: cast resolves on the 11th tick,
 *  i.e. 10 ticks after the start tick; cooldown timer 8 s needs 241 decrements). Slots 2-3 are integer-tick skills.
 *  Ticks are counted from the start tick (= 0). cdTicks = minimum ticks between two accepted presses. */
export interface SkillDef {
  slot: 1 | 2 | 3; id: 'chime' | 'crescent' | 'crystal'; nameTh: string; nameEn: string;
  cdTicks: number; prepTicks: number; hitTick: number; endTick: number;
  radius: number; cosHalf?: number; ahead?: number; dmg: number;
}
export const SKILLS: readonly SkillDef[] = [
  { slot: 1, id: 'chime', nameTh: 'ระฆังสะท้อน', nameEn: 'Chime Burst', cdTicks: 241, prepTicks: 10, hitTick: 10, endTick: 10, radius: PLAYER.skill.radius, dmg: PLAYER.skill.dmg },
  { slot: 2, id: 'crescent', nameTh: 'ฟันเสี้ยวจันทร์', nameEn: 'Crescent Cut', cdTicks: 135, prepTicks: 6, hitTick: 6, endTick: 12, radius: 3.0, cosHalf: 0.642788, dmg: 22 },
  { slot: 3, id: 'crystal', nameTh: 'ผลึกพิฆาต', nameEn: 'Crystal Break', cdTicks: 360, prepTicks: 15, hitTick: 15, endTick: 24, radius: 1.5, ahead: 2.6, dmg: 48 },
];
/** Ultimate: separate, locked slot in 2-B (no sim effect; BTN.ULT is ignored). */
export const ULT = { id: 'grand', nameTh: 'มหาระฆัง', nameEn: 'Grand Resonance', locked: true } as const;

/** Cone telegraphs also hit everything within this radius (m) of the origin, whatever the angle. Renderer draws the same disc. */
export const CONE_INNER_R = 1.2;

/** 'ring' (DES-023): the band between `ri` and `r`, optionally with a safe gap sector; 'arena' (DES-023 ult): everything within `r`
 *  except safe discs. Only the Hymar boss of `ninja-stage2-2` uses them. */
export type AttackShape = 'circle' | 'cone' | 'line' | 'ring' | 'arena';
/** `ri` ring inner radius · `heavy` drawn in the heavy warning colour (#FF3355) · `pierce` dodge i-frames do not stop it (only
 *  standing in a safe zone does; the DES-023 ult) */
export interface AttackDef { id: string; nameTh: string; shape: AttackShape; windup: number; dmg: number; r: number; w?: number; tipTh: string; ri?: number; heavy?: boolean; pierce?: boolean; }

export const ENEMIES = {
  puffcap: {
    nameTh: 'พัฟแคป', radius: 0.55, maxHp: 40, speed: 2.2, aggro: 7, attackRange: 3.2, recover: 1.0,
    attacks: { hop: { id: 'hop', nameTh: 'สปอร์กระโดด', shape: 'circle', windup: 1.2, dmg: 14, r: 1.7, tipTh: 'วงส้มคือจุดที่มันจะกระโดดลง ให้เดินออกนอกวงหรือกด ↯ ตอนวงใกล้เต็ม' } as AttackDef },
  },
  thornling: {
    nameTh: 'ธอร์นลิง', radius: 0.5, maxHp: 55, speed: 3.0, aggro: 9, attackRange: 7, recover: 1.2, rushSpeed: 14,
    attacks: { rush: { id: 'rush', nameTh: 'พุ่งหนาม', shape: 'line', windup: 0.9, dmg: 16, r: 7.5, w: 1.4, tipTh: 'แถบยาวคือแนวพุ่งชน ให้ก้าวออกด้านข้าง ไม่ใช่ถอยหลัง' } as AttackDef },
  },
  prismback: {
    nameTh: 'ปริซึมแบ็ก ผู้พิทักษ์ทุ่ง', radius: 1.9, maxHp: 1000, speed: 2.0, speedP2: 2.4, phase2At: 0.5,
    windupMulP2: 0.85, stunPillar: 2.6, stunMiss: 0.9, chargeSpeed: 15, stunDmgMul: 1.5, roar: 1.1,
    // phase 2: every shard rain is followed by a charge with a longer, earlier warning so the pillar lure stays the core beat
    p2FollowCharge: true, followChargeWindup: 1.35, shardStagger: 0.22, p2ShardEvery: 3, // rhythm: 2 moves → shard rain → charge
    attacks: {
      sweep: { id: 'sweep', nameTh: 'กวาดเขา', shape: 'cone', windup: 0.95, dmg: 18, r: 5.2, w: 0.5, tipTh: 'รูปพัดด้านหน้าบอส ให้หลบไปด้านข้างหรือด้านหลังบอส' } as AttackDef,
      slam: { id: 'slam', nameTh: 'กระแทกปริซึม', shape: 'circle', windup: 1.25, dmg: 26, r: 4.6, tipTh: 'วงทองรอบตัวบอส ให้วิ่งออกนอกวง หรือกด ↯ ตอนวงเต็ม' } as AttackDef,
      charge: { id: 'charge', nameTh: 'พุ่งคริสตัล', shape: 'line', windup: 1.0, dmg: 24, r: 18, w: 4.64, // = 2×(boss r 1.9 + player r 0.42): drawn width == hit width
        tipTh: 'ยืนหน้าเสาคริสตัลแล้วหลบด้านข้าง บอสจะชนเสาและมึนนาน' } as AttackDef,
      shard: { id: 'shard', nameTh: 'ฝนผลึก', shape: 'circle', windup: 1.0, dmg: 12, r: 1.5, tipTh: 'วงเล็กตกตามตำแหน่งคุณ ให้เคลื่อนที่ต่อเนื่อง อย่ายืนนิ่ง' } as AttackDef,
    },
  },
} as const;

export type EnemyKind = keyof typeof ENEMIES;
type Plain<T> = T extends AttackDef ? AttackDef : T extends number ? number : T extends string ? string : T extends boolean ? boolean : { readonly [K in keyof T]: Plain<T[K]> };
/** The shape of ENEMIES with plain number/string types: a ruleset may carry its own snapshot of it (`ninja-roam-1`). */
export type EnemyTable = Plain<typeof ENEMIES>;

/** Combo rulesets (DES-006 §1, REQ-003). `combat-1` = the shipped combo above (seconds, 62% chain window). The `combo-*` rulesets
 *  use INTEGER ticks at 30 Hz. dur = ticks per swing; hit = tick (counted from the swing's start tick = 0) at which the hit resolves.
 *  Damage, range and angle stay PLAYER.combo[step].dmg/range/arcCos. A swing can only be chained once it has ended (dur ticks). */
export const COMBO_TICKS = {
  bufferTicks: 8,   // attack input buffer (replaces 0.25 s)
  resetTicks: 18,   // idle ticks after the END of a swing before the combo resets (replaces 0.6 s)
  sets: {
    A: { dur: [12, 12, 18], hit: [5, 5, 8] },
    B: { dur: [13, 13, 20], hit: [6, 6, 9] },
    C: { dur: [15, 15, 22], hit: [6, 6, 10] },
  },
} as const;

/** Ruleset `ninja-roam-1` (DES-007 rev 4 §3, ADR-014): Seyrin. Baseline values from team A for a fun test, not a playtested
 *  balance. Integer ticks at 30 Hz; an action started on tick t0 runs on local ticks [0, end) and "hit 5" means tick t0+5. A
 *  cooldown is ready when now >= acceptedTick + cdTicks. Distances in m. The level and enemies of this ruleset are the roam-1
 *  snapshot in shared/data/ninjaStage.ts. Nothing here is read by the Wayfarer rulesets, and their tuning hashes do not cover it. */
export const NINJA = {
  id: 'seyrin', nameTh: 'เซย์ริน', radius: 0.42, maxHp: 120, speed: 5.2,
  dodgeFacingMode: 'hold-start', canJump: false,
  combo: {
    bufferTicks: 8, resetTicks: 18, moveMul: 0.35, aimRange: 3.0, cosHalf: 0.5,
    steps: [{ end: 11, hit: 5, dmg: 10, range: 1.9 }, { end: 12, hit: 5, dmg: 12, range: 2.0 }, { end: 18, hit: 9, dmg: 20, range: 2.2 }],
  },
  /** melee areas: within this distance of the target's edge (d <= r + touchPad) the angle is not checked */
  touchPad: 0.6,
  /** team A (DES-009 §10.6): a needle contact up to this far past the end of a 0.5 m move still counts, and contacts within this
   *  of the nearest one are a tie (scenery first, then the lowest actor id); the needle itself never moves more than 0.5 m */
  contactEpsilonM: 1e-9,
  dodge: { end: 9, stepM: 0.4, lastMoveTick: 8, lastIframeTick: 8, lastPerfectTick: 2, cdTicks: 24 },
  counterEcho: { ticks: 90, mul: 1.5 },
  potion: { charges: 2, heal: 45, healTick: 18, end: 19, moveMul: 0.4 },
  // charges: owner 2026-11-30 "ปาได้เพิ่ม แต่มีเวลาคูลดาวแต่ละดอกแยกกัน": 3 needles, each with its own cdTicks from its own throw (team B number)
  // DES-025 (2026-12-03, owner): slot 1 = spin slash (two pulses all around, no walking), slot 2 = knot, slot 3 = chime storm (manual only).
  spin: { id: 'spin_slash', slot: 1, hits: [6, 12], end: 18, cdTicks: 120, dmg: 14, radius: 2.4 },
  /** the old skill 1 (thrown needles + mark); no button runs it since DES-025, kept for the renderer's old clips and the needle code */
  /** DES-031: the mage's basic attack is a flying bolt (the needle's stepping). One bolt per combo step, released on the step's hit tick. */
  // dmg: owner 2026-12-03 "ยิงไกล ก็ลดดาเมจลง ไม่ให้เท่าตีใกล้": about 70% of the melee combo's 10 / 12 / 20 (team B numbers, for team A's review)
  mageBolt: { stepM: 0.5, moves: 12, radius: 0.12, aimRange: 6, standM: 4.5, dmg: [7, 8, 14] },
  needle: { id: 'echo_needle', slot: 0, releaseTick: 5, end: 18, cdTicks: 90, charges: 3, dmg: 16, radius: 0.12, stepM: 0.5, moves: 12 },
  // skill 2 since owner 2026-11-30 ("ปรับจากสกิล2 เป็นเวทวง"; team B placeholder numbers, ADR-016): a magic circle under the caster.
  // Cast `end` ticks (no walking); the field appears on cast tick `spawnTick` where the player stood, then rains `pulses` pulses,
  // `every` ticks apart from `firstPulse` ticks after it appeared, on every enemy whose circle touches `radius`; gone after `life`.
  storm: { id: 'chime_storm', slot: 3, end: 18, spawnTick: 10, cdTicks: 210, radius: 4.5, firstPulse: 18, every: 9, pulses: 7, life: 96, dmg: 6 },
  /** the old skill 2 (a dash); no button runs it since 2026-11-30, kept for the renderer's old clips */
  shadow: { id: 'shadow_thread', slot: 2, firstDashTick: 3, lastDashTick: 8, stepM: 0.5, end: 18, cdTicks: 150, halfWidth: 0.6, dmg: 18 }, // owner 2026-11-30: wider (was 0.45)
  knot: { id: 'resonant_knot', slot: 2, hit: 14, end: 24, cdTicks: 210, dmg: 32, stunnedBonus: 12, range: 3.2, cosHalf: 0.70710678 }, // owner 2026-11-30: wider (was 2.5)
  loom: { id: 'lumen_loom', meterCost: 100, end: 27, hits: [6, 12, 18], dmg: [24, 32, 64], range: 4.5, cosHalf: 0.5 }, // DES-035 par.A (owner 2026-12-03: the ult felt weaker than slot 2): 120 in 27 ticks, was 72 in 33 at 3.6 m
  mark: { ticks: 90, bonus: 8 },
  /** Auto (DES-025 §4): grid step, link distance from the player to the grid, straight-walk sample step, waypoints looked ahead (team B),
   *  replan period, standing distance from the target's edge, waypoint / centre arrival, search margin past the radius, stuck rule */
  // DES-034 (team A, 2026-12-03): common monsters walk in and use a ring-less basic attack; the ringed skill (hop / rush) is a
  // chance per attack round. Ticks count from the start of the tell. At most `ringCap` common rings in the whole sim, and two
  // common monsters never start an attack less than `gapTicks` apart.
  // DES-035 par.B (owner 2026-12-03 "นักดาบดึงได้"): the knight's slot 1 pulls common monsters in its front cone toward where the
  // spin began, on action ticks [from, to): each at most stepM per tick and maxM in all, never closer than stopM. Position only:
  // no damage, no stun, no meter; never the boss, a stunned target, or one that is warning / attacking.
  // DES-035 par.B: per-class changes to the base numbers (absent = base). combo rows = [end, hit, dmg] per step (dmg absent = base;
  // a ranged class uses boltDmg instead). mage = the DES-031 bolt with a heavier, slower circle; knight = the base numbers + the pull.
  classes: {
    mage: { ranged: true, storm: { dmg: 8, cdTicks: 240 } },
    barbarian: { combo: [[13, 6, 12], [14, 6, 14], [21, 11, 26]], spin: { dmg: 18, cdTicks: 150 } },
    ranger: { ranged: true, boltDmg: [6, 7, 12], combo: [[9, 4], [10, 4], [15, 7]] },
    rogue: { combo: [[9, 4, 8], [10, 4, 10], [15, 7, 16]], knot: { hit: 10, end: 20, dmg: 28, stunnedBonus: 12, cdTicks: 180 } },
    rogue_hooded: { storm: { spawnTick: 6, end: 14, dmg: 5, cdTicks: 180 }, knot: { dmg: 36, stunnedBonus: 12, cdTicks: 240 } },
  },
  knightPull: { range: 4, cosHalf: 0.5, from: 1, to: 7, stepM: 0.25, maxM: 1.5, stopM: 1.6 },
  mob: {
    gapTicks: 18, ringCap: 2,
    /** DES-036 par.B (DES-032 stage 2): combo step 3 or the knot landing on a common monster in its rest adds this many ticks of rest, once per attack round */
    hitStunTicks: 6,
    puffcap: { startR: 1.6, skillPct: 20, basic: { id: 'cap_bash', nameTh: 'กระแทกหมวก', hit: 21, end: 46, dmg: 6, r: 1.6, cosHalf: 0.5, tipTh: 'ท่านี้ไม่มีวง ดูตอนมันย่อตัวและขีดคู่เหนือหัว แล้วเดินออกด้านข้างหรือกด ↯' } },
    thornling: { startR: 1.8, skillPct: 25, basic: { id: 'thorn_swipe', nameTh: 'ปัดหนาม', hit: 24, end: 52, dmg: 8, r: 1.8, cosHalf: 0.70710678, tipTh: 'ท่านี้ไม่มีวง ดูตอนมันเอนหลังและขีดคู่เหนือหัว แล้วเดินออกด้านข้างหรือกด ↯' } },
  },
  auto: { stormM: 3, cell: 0.5, linkM: 1, sampleM: 0.25, look: 8, replanTicks: 15, standM: 1.6, arriveM: 0.1, waitM: 0.3, margin: 4, stuckTicks: 30, banTicks: 90, progressM: 0.02 },
  // DES-028 par.4 (owner 2026-12-03): the ult is earned by fighting. One gain per (action, pulse) that takes HP off at least one enemy.
  meter: { max: 100, perfect: 0, stunnedHit: 0, pillar: 0, attack: [4, 5, 8], spin: 6, knot: 12, storm: 2 },
  bossStunMul: 1.5,
  /** exact boss stun windows in ticks (the Wayfarer seconds timer gives 78 / 28) */
  bossStunTicks: { pillar: 78, miss: 27 },
  /** team B carry-over (not in DES-007): retry is accepted from this many ticks after the fall, as the old 0.8 s */
  retryTicks: 25,
} as const;

/** DES-023 §3 "ไฮมาร์ ยักษ์หัวใจเยือกแข็ง" (Hymar), the stage 2 boss of ruleset `ninja-stage2-2` only (shared/sim/frostWorld.ts). The sim
 *  keeps the boss actor's kind `prismback` (the boss slot: hitbox rules, pillars, victory) and runs these moves instead of the crab's.
 *  EVERY number here is a team B placeholder: DES-023 §3.3 leaves HP, damage, warning times and radii open, to be set with the
 *  ruleset and passed through the fairness tests (tests/hymar.test.ts). Times in seconds unless named *Ticks (30 Hz). S6 (ice prison)
 *  was added 2026-12-04 (owner, ADR-022: "ทำ"). */
export const HYMAR = {
  nameTh: 'ไฮมาร์ ยักษ์หัวใจเยือกแข็ง', radius: 1.9, maxHp: 1200, speed: 2.0,
  /** after S1 / S2 / S4 / S5 / S6 the boss stands still this long (the counter windows of DES-023 §3.2) */
  recover: { glacier_slam: 1.4, ice_lances: 1.0, shard_storm: 0.6, ice_starfall: 1.0, ice_prison: 0.8 }, // ice_starfall: the boss pants 1 s (S5's window)
  /** S3: slide speed (m/s) and exact stun windows in ticks (same as the crab: pillar 78, wall / end of the slide 27) */
  slideSpeed: 15, stunPillarTicks: 78, stunMissTicks: 27,
  /** S4: damage multiplier on the boss while the storm is out (the crystal heart is open) */
  heartMul: 1.5,
  /** S2: the side lances leave the centre one at 25 degrees (cos / sin given as numbers: shared/ has no trig) */
  lanceCos: 0.906308, lanceSin: 0.422618,
  /** S4: 4 rings out from the boss, `band` m wide from `r0`, each `stagger` s after the one before; a safe gap of half-angle
   *  acos(gapCos) = 30 degrees turns by 45 degrees (cos / sin below) from ring to ring, so the gaps make a spiral */
  storm: { rings: 4, r0: 3.4, band: 2.0, stagger: 0.45, gapCos: 0.866025, turnCos: 0.707107, turnSin: 0.707107 },
  /** phase 2 at 50% HP (DES-023 §3.2): a short roar (no attack, every boss warning taken away, pillars regrow), then smaller, faster,
   *  warnings x0.85; every 3rd move is S5, and after S5 a slide with a longer warning while a pillar stands (the lure stays the core) */
  phase2At: 0.5, roar: 2.4, radiusP2: 1.7, speedP2: 2.5, windupMulP2: 0.85, p2StarEvery: 3, followSlideWindup: 1.35,
  /** S5: `count` meteors, one new warning every `everyTicks`, each on the player's spot at that tick or up to 2.4 m off it; where
   *  is a hash of the tick (no random: DES-023 §3.3, ADR-002). The boss pants (recover.ice_starfall) after the last one lands. */
  starfall: { count: 6, everyTicks: 15, offsets: [0, 1.4, 2.4] },
  /** the ult "หัวใจหิมะถล่ม" once at 25% HP (phase 2): the boss rises and glides to the middle (`rise` s), then the whole platform is
   *  warned (heavy, `heart_avalanche`) except a safe disc behind each of the 4 pillars (they regrow first); dodge i-frames do not
   *  help. After it: every pillar breaks (none for the rest of the fight) and the boss falls stunned `stunTicks`. */
  ultAt: 0.25, ult: { rise: 1.2, stunTicks: 150, safeR: 1.7, safeBehind: 1.9 },
  /** S6 "คุกน้ำแข็ง" (DES-023 §3.2, phase 2 only, owner 2026-12-04 "ทำ"): ice walls rise at once in a ring of centre-line radius `R`
   *  (`wallT` m each side of it) round the spot the player stands on, with `exits` gaps of half-angle acos(exitCos) (25 degrees)
   *  whose directions come from a hash of the tick (no random); the inside is warned (heavy, `ice_prison`) and a cold wave bursts
   *  there. The walls stop the player only (not the boss, not bolts). Phase 2, at any range, choice weight `weight`. When the
   *  player is closer than `minD` (>= R + wallT + radiusP2: the boss body would stand in the ring) the boss first leaps back to
   *  `leapTo` m from the player in `leap` s (no damage, no warning: the leap is the cue), then the walls rise. At the burst the
   *  walls break into `shards` chunks of radius `shardR` that stand for `shardTicks` ticks: solid for the player and they block S2
   *  lances flying at someone behind them (the counter of DES-023 §3.2). After S6 the boss always throws S2. */
  prison: { R: 3.2, wallT: 0.35, exits: 2, exitCos: 0.906308, exitSin: 0.422618, minD: 5.6, leapTo: 6.8, leap: 0.35, weight: 1.5, shards: 6, shardR: 0.55, shardTicks: 120 },
  attacks: {
    glacier_slam: { id: 'glacier_slam', nameTh: 'ทุบธารน้ำแข็ง', shape: 'circle', windup: 1.1, dmg: 20, r: 2.4,
      tipTh: 'วงส้มหน้าบอสคือจุดที่หมัดทุบ ให้ถอยออกนอกวงก่อน แล้วกลับเข้ากลางวงก่อนหนามน้ำแข็งพุ่งเป็นวงแหวน' } as AttackDef,
    glacier_spikes: { id: 'glacier_spikes', nameTh: 'หนามธารน้ำแข็ง', shape: 'ring', windup: 0.9, dmg: 16, r: 5.0, ri: 2.4,
      tipTh: 'วงแหวนส้มรอบจุดทุบคือหนามน้ำแข็ง ให้เดินกลับเข้ากลางวง หรือออกไปนอกวงแหวน' } as AttackDef,
    ice_lances: { id: 'ice_lances', nameTh: 'หอกน้ำแข็งสามสาย', shape: 'line', windup: 1.0, dmg: 16, r: 14, w: 1.4,
      tipTh: 'เส้นส้มสามเส้นคือแนวหอก ให้ยืนในช่องระหว่างเส้น หรือออกไปด้านข้าง/ด้านหลังบอส' } as AttackDef,
    glacier_slide: { id: 'glacier_slide', nameTh: 'ไถลธารน้ำแข็ง', shape: 'line', windup: 1.0, dmg: 24, r: 18, w: 4.64, heavy: true, // w = 2 x (boss r 1.9 + player r 0.42)
      tipTh: 'แถบแดงคือแนวไถล ให้หลบด้านข้าง ยืนหน้าเสาผลึกแล้วหลบ บอสจะชนเสาและเสียหลักนาน' } as AttackDef,
    shard_storm: { id: 'shard_storm', nameTh: 'พายุเศษผลึก', shape: 'ring', windup: 1.0, dmg: 14, r: 5.4, ri: 3.4,
      tipTh: 'วงแหวนส้มขยายออกทีละวง ให้เดินผ่านช่องว่างของวง หรือเข้าใกล้บอส หัวใจผลึกเปิดอยู่ ตีได้แรงขึ้น' } as AttackDef,
    ice_starfall: { id: 'ice_starfall', nameTh: 'ฝนดาวน้ำแข็ง', shape: 'circle', windup: 1.0, dmg: 14, r: 1.8,
      tipTh: 'วงส้มขึ้นทีละวงตรงที่คุณยืน ให้เดินต่อเนื่องตามจังหวะ ออกจากวงก่อนดาวน้ำแข็งตก' } as AttackDef,
    // S6: r = R - wallT (the inside of the walls): a player standing in an exit gap or outside is clear of it
    ice_prison: { id: 'ice_prison', nameTh: 'คุกน้ำแข็ง', shape: 'circle', windup: 1.5, dmg: 26, r: 2.85, heavy: true,
      tipTh: 'กำแพงน้ำแข็งล้อมคุณ วงแดงข้างในจะระเบิด ให้วิ่งออกทางช่องที่เรืองแสงฟ้า แล้วหลบหลังเศษกำแพงตอนบอสยิงหอก' } as AttackDef,
    heart_avalanche: { id: 'heart_avalanche', nameTh: 'หัวใจหิมะถล่ม', shape: 'arena', windup: 3.2, dmg: 60, r: 13, heavy: true, pierce: true,
      tipTh: 'ทั้งลานจะถูกหิมะถล่ม ให้วิ่งไปยืนในวงสีฟ้าหลังเสาผลึก การพุ่งหลบช่วยไม่ได้ หลังจากนั้นบอสจะล้มนาน' } as AttackDef,
  },
};
export type HymarMove = keyof typeof HYMAR.attacks;

/** DES-038 (owner 2026-12-04 "มอนเตอร์น้อยไป เพิ่มในป่าสักนิดนึง ... ต้องเคลียมอนที่เกิดเรื่อยๆ เช่น 30ตัว เพื่อไปตีบอสได้"; numbers by
 *  team B in team A's place, ADR-016): ruleset `ninja-roam-2` only. The way to the boss opens after `need` enemy kills (any field enemy);
 *  until then a fallen enemy stands up again at its own spot `respawnTicks` later, once the player is at least `respawnMinDist` m away
 *  from that spot (it never pops up in front of you). After the gate opens nothing comes back. */
export const NINJA_HUNT = { need: 30, respawnTicks: 600, respawnMinDist: 15 } as const;

/** DES-040 §3 (owner 2026-12-04 "ปรับการใช้สกิลให้ใช้ใส่มอนเตอร์ที่เราทาเกตอยู่" + "Use team picks"; team meeting 2026-12-04, numbers by team B in
 *  team A's place, ADR-016): on the rulesets listed in SKILL_AIM_RULESETS (shared/sim/ruleset.ts) skills 1-3 and the ult go to the locked
 *  enemy (the gold target ring): the basic attack's own pick, else the last enemy the player hit, for `lingerTicks` after that hit (= the
 *  ring's 1.5 s linger). Skill 3's circle and the ult's burst are laid on that enemy, at most `castReach` m away along the line to it and
 *  only over open ground; with no lock, round the player. The ult there is a burst in a circle of `ultR` m (the old rulesets keep the
 *  cone), the same 24 / 32 / 64 per enemy. Kept out of NINJA so the tuning hash of every older ninja ruleset stays what it was. */
export const NINJA_SKILL_AIM = { castReach: 4.5, lingerTicks: 45, ultR: 4.5 } as const;

/** DES-042 (owner 2026-12-05 "อยากเพิ่มระบบโจมตีอัตโนมัติที่บอสได้" + "เพิ่มเลือดของผู้เล่นหน่อย"; team B in team A's place, ADR-016): on the
 *  rulesets listed in AUTO_BOSS_RULESETS (shared/sim/ruleset.ts) the player starts with `maxHp` instead of NINJA.maxHp, and Auto keeps
 *  running in the boss fight (`autoBoss`: it walks to the boss and attacks it with the combo and skills 1-3; it never walks out of a warning
 *  and never dodges, so every boss move stays the player's to dodge; shared/sim/ninjaAuto.ts). Kept out of NINJA so the tuning hash of
 *  every older ninja ruleset stays what it was. */
export const NINJA_DES042 = { maxHp: 150, autoBoss: true } as const;

/** DES-043 pack leaders (team A design, owner "Approve DES-043" 2026-12-07). Only the rulesets in PACK_RULESETS (shared/sim/ruleset.ts:
 *  ninja-roam-3, ninja-stage2-3, ninja-windleaf-2) read this; it is kept out of NINJA so every older ruleset keeps its tuning hash.
 *  Ticks at 30 Hz, counted from the round's start tick (= 0); distances in m; "centre" = the player's centre, no player radius added.
 *  · packs (§2): any member within `wakeM` of the player (a clearing guard only once the clearing is triggered) wakes its whole pack;
 *    a member that chases more than `leashM` from the pack's anchor (the leader's spot) turns the whole pack home; a pack that is home
 *    and out of the fight for `resetTicks` is healed to full (no reward). Stage 1 (hunt): a pack stands up again only as a whole, the
 *    hunt's respawn ticks after its last member fell, once the player is respawnMinDist from all three spots (NINJA_HUNT).
 *  · basic (§3, every type): a slow sweep with a ring (the exception to DES-034): starts when the player is within `startR`, a cone of
 *    radius `r` and half-angle acos(cosHalf) locked at tick 0, ring [0, hit), one hit on tick `hit`, rest (hit, end), no walking.
 *  · skill (§4): one per type instead of hop / rush, before the basic when the player is within `skillStartR` and it is ready;
 *    ready again `skillCdTicks` after its tick 0 (ready on the first aggro). Ring [0, hit), one hit on `hit`, punish (hit, end).
 *  · rings: they share NINJA.mob.gapTicks / ringCap with the minions; a ring holds its slot from tick 0 to the hit; the ring turns from
 *    #FF7A1A to #FF3355 for its last `redTicks` ticks. Requests wait in a queue by request tick, then actor id.
 *  · render only (§5 amendment, owner 2026-12-07 "ตัวเดิมเพิ่มขนาดไปก่อน"): the leader is its minion's own model drawn `heightMul` as tall
 *    (48 px vs 32 px at 844x390, default camera); hit radius and rings are the sim's (`radius`, the shapes), never the picture's.
 *  · layout (§2): the leader keeps its spawn (the anchor), the other two stand at `offsets` from it; anchors >= `anchorGapM` apart.
 *  Thai names / tips of the moves are team B wording for team A's review. */
export type LeaderType = 'crowncap' | 'fangleaf' | 'frostcrown';
export interface LeaderSkill { id: string; nameTh: string; shape: 'circle' | 'cone'; /** circle centre: on the leader or on the player's spot at tick 0 */ at: 'self' | 'player'; r: number; cosHalf?: number; hit: number; end: number; dmg: number; tipTh: string; }
export interface LeaderDef { base: 'puffcap' | 'thornling'; nameTh: string; maxHp: number; speed: number; radius: number; basicDmg: number; skill: LeaderSkill; }
export const NINJA_LEADER = {
  wakeM: 7, leashM: 10, resetTicks: 90, arriveM: 0.1,
  skillStartR: 3, skillCdTicks: 240, redTicks: 6,
  basic: { id: 'lead_sweep', nameTh: 'กวาดช้า', startR: 2.2, r: 2.2, cosHalf: 0.5, hit: 30, end: 67,
    tipTh: 'วงพัดหน้าหัวหน้าฝูง ให้ก้าวออกด้านข้างหรืออ้อมไปด้านหลัง หรือกด ↯ ตอนวงเป็นสีแดง แล้วตีสวนตอนมันพัก ✦' },
  heightMul: 1.5,
  offsets: [[-1.8, 1.2], [1.8, 1.2]] as readonly (readonly [number, number])[],
  anchorGapM: 8,
  types: {
    crowncap: { base: 'puffcap', nameTh: 'เห็ดมงกุฎ', maxHp: 144, speed: 1.76, radius: 0.75, basicDmg: 9,
      skill: { id: 'spore_slam', nameTh: 'ทุบสปอร์', shape: 'circle', at: 'self', r: 3, hit: 36, end: 82, dmg: 21,
        tipTh: 'วงกลมรอบตัวเห็ดมงกุฎ ให้วิ่งออกนอกวงหรือกด ↯ ตอนวงเป็นสีแดง แล้วตีสวนตอนมันพัก ✦' } },
    fangleaf: { base: 'thornling', nameTh: 'หนามเขี้ยว', maxHp: 144, speed: 2.4, radius: 0.7, basicDmg: 12,
      skill: { id: 'blade_sweep', nameTh: 'กวาดใบมีด', shape: 'cone', at: 'self', r: 3.6, cosHalf: 0.5, hit: 36, end: 82, dmg: 24,
        tipTh: 'วงพัดกว้างหน้าหนามเขี้ยว ให้อ้อมไปด้านหลังหรือออกด้านข้าง แล้วตีสวนตอนมันพัก ✦' } },
    frostcrown: { base: 'puffcap', nameTh: 'เห็ดเกราะน้ำแข็ง', maxHp: 144, speed: 1.76, radius: 0.75, basicDmg: 9,
      skill: { id: 'flake_slam', nameTh: 'กระแทกเกล็ด', shape: 'circle', at: 'player', r: 2.4, hit: 42, end: 88, dmg: 21,
        tipTh: 'วงกลมตกตรงจุดที่คุณยืน ให้เดินออกจากวงก่อนวงหมดเวลา แล้วตีสวนตอนมันพัก ✦' } },
  } as Record<LeaderType, LeaderDef>,
} as const;
/** DES-049 "อาชีพละเอกลักษณ์" (team A; owner approved 2026-12-07), round 1: knight + ranger. Read ONLY by the class-identity rulesets
 *  (CLASS_ID_RULESETS, shared/sim/ruleset.ts) and only for those two classes; every other class keeps the NINJA kit there. Kept out of
 *  NINJA so the tuning hash of every older ninja ruleset stays what it was. Every number is DES-049 §3 / §4 (30 Hz ticks, metres).
 *  Not listed = unchanged from NINJA: both basic attacks (knight 10 / 12 / 20 melee, ranger 6 / 7 / 12 bolts), the knight's slot 1
 *  (spin 14 x 2 + the pull, CD 120), the shared ult, the meter gains (slot 1 = 6, slot 2 = 12, slot 3 = 2 per pulse) and the counter.
 *  Slot 2 has NO "+12 on a stunned target" in this kit (DES-049 §4: the boss's own x1.5 while stunned stays).
 *  Fields (slot 3): `pulses` = ticks after the field appeared (it appears on cast tick `spawnTick` and pulses at once, so the pulses
 *  fall on ticks 10 / 25 / 40 / 55 from the press); `life` counts from the same tick (team B reading of "อายุ": the ranger's 46 only
 *  holds its last pulse that way). */
export const NINJA_CLASS_ID = {
  knight: {
    /** ตราปราการ: +1 per perfect dodge, at most `max`, all gone `lifeTicks` after the latest gain; slot 2 spends all on its press for +`bonus` each */
    ward: { max: 2, lifeTicks: 90, bonus: 8 },
    /** slot 2 คมตราปราการ: the knot's 90 degree cone, 3.2 m; W/A/R 12/1/9 */
    seal: { hit: 12, end: 22, cdTicks: 210, dmg: 32 },
    /** slot 3 เขตยืนหยัด: a circle on the locked enemy; common monsters walking in (approach) inside it are `slowPct` % slower */
    ground: { spawnTick: 10, end: 18, cdTicks: 240, radius: 2.5, life: 60, pulses: [0, 15, 30, 45], dmg: 8, slowPct: 20 },
  },
  ranger: {
    /** ตราเปลี่ยนมุม: slot 1's arrow marks the one enemy it hits for `lifeTicks`; a basic arrow that hits it gets +`bonus` when it was
     *  released >= `minM` from the reference point (where the marking arrow was released, then where the last bonus arrow was) and
     *  >= `gapTicks` after the last bonus */
    trail: { lifeTicks: 120, bonus: 4, minM: 1.5, gapTicks: 30 },
    /** slot 1 ศรตราทาง / slot 2 ศรเจาะช่อง: one arrow each (the bolt's own flight: NINJA.mageBolt), W/A/R 5/1/6 and 10/1/9 */
    seal: { release: 5, end: 12, cdTicks: 120, dmg: 16 },
    opening: { release: 10, end: 20, cdTicks: 180, dmg: 36 },
    /** slot 3 ศรสานพื้น: a circle on the locked enemy */
    volley: { spawnTick: 10, end: 18, cdTicks: 240, radius: 2.8, life: 46, pulses: [0, 15, 30, 45], dmg: 8, slowPct: 0 },
  },
} as const;
