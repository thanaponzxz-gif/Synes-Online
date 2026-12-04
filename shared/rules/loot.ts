// DES-037 slice 1 (team A, owner 2026-12-03 "เริ่มเลย"): rarity tiers, the drop tables of `ninja-roam-1` (6 monsters, dense=0), the
// class weapons and the +1..+6 enhancement table. Pure and deterministic: no engine/DOM, no Math.random/Date. Every random choice takes
// an integer `roll` that only the server makes (HMAC with a server secret, server/loot/service.ts); the client never sends one.

/** §A: six tiers, low to high. Each has a name, a number, a shape and a colour, so no tier is read by colour alone.
 *  "แดง" is the top tier's name; it is drawn in blossom pink (never the reserved warning red/orange). */
export const RARITY_IDS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'relic'] as const;
export type RarityId = (typeof RARITY_IDS)[number];
export interface RarityDef { tier: number; nameTh: string; color: string; shape: 'circle' | 'square' | 'triangle' | 'diamond' | 'pentagon' | 'hexagon'; bonusPct: number }
export const RARITY: Readonly<Record<RarityId, RarityDef>> = {
  common: { tier: 1, nameTh: 'ธรรมดา', color: '#D9E2EA', shape: 'circle', bonusPct: 0 },
  uncommon: { tier: 2, nameTh: 'ประณีต', color: '#66D4AD', shape: 'square', bonusPct: 1 },
  rare: { tier: 3, nameTh: 'หายาก', color: '#76BFFF', shape: 'triangle', bonusPct: 2 },
  epic: { tier: 4, nameTh: 'ม่วง', color: '#A78BFA', shape: 'diamond', bonusPct: 3 },
  legendary: { tier: 5, nameTh: 'ทอง', color: '#FFC857', shape: 'pentagon', bonusPct: 4 },
  relic: { tier: 6, nameTh: 'แดง', color: '#FF9EC7', shape: 'hexagon', bonusPct: 5 },
};
export const isRarity = (x: unknown): x is RarityId => typeof x === 'string' && (RARITY_IDS as readonly string[]).includes(x);

/** A weighted table: integer weights; a roll is an integer in [0, total). */
export interface WeightRow<T> { v: T; w: number }
export const tableTotal = (t: readonly WeightRow<unknown>[]): number => t.reduce((n, r) => n + r.w, 0);
/** Cumulative pick: the first row whose running sum passes `roll`. Throws on a roll outside [0, total) or not an integer, so a bad
 *  roll can never quietly turn into a drop. Rows of weight 0 are never picked. */
export function pickWeighted<T>(table: readonly WeightRow<T>[], roll: number): T {
  const total = tableTotal(table);
  if (!Number.isInteger(roll) || roll < 0 || roll >= total) throw new Error(`roll ${roll} outside [0, ${total})`);
  let x = roll;
  for (const r of table) { if (x < r.w) return r.v; x -= r.w; }
  throw new Error('unreachable');
}

/** §B: each common monster killed in the run gives 1 dewlight shard and one weapon roll on this table (none / 6 tiers). */
export const MOB_WEAPON_TABLE: readonly WeightRow<RarityId | null>[] = [
  { v: null, w: 6000 }, { v: 'common', w: 2500 }, { v: 'uncommon', w: 1000 }, { v: 'rare', w: 400 }, { v: 'epic', w: 90 }, { v: 'legendary', w: 10 }, { v: 'relic', w: 0 },
];
/** §B: the boss, on a win only: 3 prism-horn fragments and always one weapon on this table. */
export const BOSS_WEAPON_TABLE: readonly WeightRow<RarityId>[] = [
  { v: 'common', w: 0 }, { v: 'uncommon', w: 0 }, { v: 'rare', w: 7000 }, { v: 'epic', w: 2500 }, { v: 'legendary', w: 480 }, { v: 'relic', w: 20 },
];
/** DES-039 step B (team B for team A, ADR-016/020): junk = items that only sell (no use in enhancement, never sold back by the shop),
 *  given ON TOP of the dewlight shard (never instead of it). They stack to 99 like the materials and look different from them in the bag.
 *  Each monster fall that carries a drop right rolls once on JUNK_TABLE: nothing / the junk of its kind / the chipped bell (any kind). */
export const JUNK_IDS = ['faint_spore', 'dull_thorn', 'chipped_bell'] as const;
export type JunkId = (typeof JUNK_IDS)[number];
export const JUNK: Readonly<Record<JunkId, { nameTh: string; shortTh: string; fromTh: string }>> = {
  faint_spore: { nameTh: 'สปอร์เสียงแผ่ว', shortTh: 'สปอร์', fromTh: 'พัฟแคป' },
  dull_thorn: { nameTh: 'หนามแสงทื่อ', shortTh: 'หนาม', fromTh: 'ธอร์นลิง' },
  chipped_bell: { nameTh: 'ระฆังผลึกบิ่น', shortTh: 'ระฆัง', fromTh: 'มอนทุกชนิด (หายาก)' },
};
export const isJunk = (x: unknown): x is JunkId => typeof x === 'string' && (JUNK_IDS as readonly string[]).includes(x);
/** 'kind' = the junk of the fallen monster's kind (KIND_JUNK); a kind with none gives nothing on that row */
export const JUNK_TABLE: readonly WeightRow<'kind' | 'chipped_bell' | null>[] = [{ v: null, w: 5000 }, { v: 'kind', w: 4800 }, { v: 'chipped_bell', w: 200 }];
export const KIND_JUNK: Readonly<Record<string, JunkId>> = { puffcap: 'faint_spore', thornling: 'dull_thorn' };

export const LOOT_TABLES = { mob: MOB_WEAPON_TABLE, boss: BOSS_WEAPON_TABLE, junk: JUNK_TABLE } as const;
export type LootTable = 'mob' | 'boss';
export type RollTable = keyof typeof LOOT_TABLES;

/** The two materials (§B, §E). They stack to 99 in one bag slot (§C). */
export const MAT_IDS = ['dewlight_shard', 'prism_horn_fragment'] as const;
export type MatId = (typeof MAT_IDS)[number];
export const MATS: Readonly<Record<MatId, { nameTh: string; rarity: RarityId }>> = {
  dewlight_shard: { nameTh: 'เศษน้ำค้างแสง', rarity: 'common' },
  prism_horn_fragment: { nameTh: 'เศษเขาปริซึม', rarity: 'uncommon' },
};
export const isMat = (x: unknown): x is MatId => typeof x === 'string' && (MAT_IDS as readonly string[]).includes(x);
export const MOB_SHARDS = 1, BOSS_FRAGMENTS = 3;

/** §D: one weapon type per class, bound to the class and the player (no trade). The picture stays the class's own model. */
export const CLASS_IDS = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'] as const;
export type ClassId = (typeof CLASS_IDS)[number];
export const isClassId = (x: unknown): x is ClassId => typeof x === 'string' && (CLASS_IDS as readonly string[]).includes(x);
export const WEAPON_TH: Readonly<Record<ClassId, { nameTh: string; shortTh: string; classTh: string }>> = {
  knight: { nameTh: 'ดาบกังวาน', shortTh: 'ดาบ', classTh: 'อัศวิน' },
  barbarian: { nameTh: 'ขวานหินเสียง', shortTh: 'ขวาน', classTh: 'นักรบเถื่อน' },
  mage: { nameTh: 'คทาสายลูเมน', shortTh: 'คทา', classTh: 'นักเวท' },
  ranger: { nameTh: 'ธนูใยแสง', shortTh: 'ธนู', classTh: 'นักธนู' },
  rogue: { nameTh: 'มีดคู่สะท้อน', shortTh: 'มีดคู่', classTh: 'นักย่อง' },
  rogue_hooded: { nameTh: 'ดาบสั้นเงาทอ', shortTh: 'ดาบสั้น', classTh: 'นักย่องฮู้ด' },
};

/** §E: +0..+6. The weapon's damage bonus = rarity % + 2 x plus % (added, not compounded): relic +6 = 17 %. */
export const MAX_PLUS = 6;
export const weaponBonusPct = (rarity: RarityId, plus: number): number => RARITY[rarity].bonusPct + 2 * plus;

/** §E: the cost and the chance of reaching `to` (= current plus + 1). A failure costs only what the row says: the plus stays, the
 *  weapon never breaks. After 2 failures in a row on the same target the 3rd try always succeeds. */
export interface UpgradeRow { to: number; dew: number; horn: number; gold: number; okW: number }
export const UPGRADE_TABLE: readonly UpgradeRow[] = [
  { to: 1, dew: 3, horn: 0, gold: 20, okW: 100 },
  { to: 2, dew: 6, horn: 0, gold: 30, okW: 100 },
  { to: 3, dew: 9, horn: 1, gold: 40, okW: 90 },
  { to: 4, dew: 12, horn: 2, gold: 60, okW: 80 },
  { to: 5, dew: 15, horn: 3, gold: 80, okW: 70 },
  { to: 6, dew: 18, horn: 4, gold: 100, okW: 60 },
];
/** DES-039 step A: the table has a version. A client sends the version it showed the player (a different one = refused, nothing paid)
 *  and the server writes what a try cost into its journal, so a later table change never rewrites an old vault on replay.
 *  Change a number = add a new version here and point UPGRADE_VER at it; never edit a version that was ever served. */
export const UPGRADE_VER = 1;
export const UPGRADE_TABLES: Readonly<Record<number, readonly UpgradeRow[]>> = { 1: UPGRADE_TABLE };
export const UPGRADE_ROLL_TOTAL = 100;
export const PITY_FAILS = 2;
export const upgradeRow = (plus: number, table: readonly UpgradeRow[] = UPGRADE_TABLE): UpgradeRow | null => table[plus] ?? null;
/** the chance (out of 100) the next try succeeds, counting the pity */
export const upgradeChance = (plus: number, fails: number, table: readonly UpgradeRow[] = UPGRADE_TABLE): number => { const r = upgradeRow(plus, table); return !r ? 0 : fails >= PITY_FAILS ? 100 : r.okW; };
/** roll ∈ [0, 100) from the server */
export function upgradeSucceeds(plus: number, fails: number, roll: number, table: readonly UpgradeRow[] = UPGRADE_TABLE): boolean {
  if (!Number.isInteger(roll) || roll < 0 || roll >= UPGRADE_ROLL_TOTAL) throw new Error(`roll ${roll} outside [0, 100)`);
  return roll < upgradeChance(plus, fails, table);
}

/** DES-039 step A (meeting 2026-12-04, owner approved the 45): what one run can give at most.
 *  - killsPerRun: only the first 45 monster falls of a run carry a drop right (the hunt stage brings monsters back; a run that felled
 *    more still counts them for the gate, they just give nothing more). `ninja-roam-1` has 6 monsters, so it never reaches it.
 *  - mobWeaponsPerRun (team B, DES-039): the weapons rolled from monsters in one run are cut to the 6 of the highest tier (earlier fall
 *    first on a tie) = the most the 6-monster stage of DES-037 could give; the boss's weapon on a win comes on top, never cut. */
export const LOOT_CAPS = { killsPerRun: 45, mobWeaponsPerRun: 6 } as const;

/** One drop right: (player, run, spawn, table). The server rolls each right once with its secret and keeps the result.
 *  `spawn` is 's<i>' (one per dead spawn) or, on the hunt stage, 's<i>#<n>' = the n-th fall of spawn i (DES-039 step A). */
export interface DropRight { spawn: string; table: LootTable; /** the fallen monster's kind (the server sets it): a mob right with a kind also rolls junk (DES-039 step B) */ kind?: string }
/** The rights a replayed run earned: every common monster that really died (the first `cap` falls), and the boss on a win only (§B). */
export function dropRights(kills: readonly string[], victory: boolean, cap: number = LOOT_CAPS.killsPerRun): DropRight[] {
  const out: DropRight[] = kills.filter((k) => k !== 'boss').slice(0, cap).map((spawn) => ({ spawn, table: 'mob' as const }));
  if (victory) out.push({ spawn: 'boss', table: 'boss' });
  return out;
}

export type LootItem = { k: 'mat'; id: MatId; n: number } | { k: 'junk'; id: JunkId; n: number } | { k: 'wpn'; classId: ClassId; rarity: RarityId };
/** The items of the rights, in order: materials first (summed), then junk (summed, JUNK_IDS order), then the weapons in right order.
 *  `roll(right)` returns the server's integer roll for that right's table; `roll(right, 'junk')` its junk roll (rights with a kind only). */
export function lootFor(rights: readonly DropRight[], classId: ClassId | null, roll: (r: DropRight, table?: 'junk') => number, cut?: { weapons: number }): LootItem[] {
  let dew = 0, horn = 0;
  const junk = new Map<JunkId, number>();
  const mobW: { rarity: RarityId; at: number }[] = [], bossW: LootItem[] = [];
  for (const r of rights) {
    if (r.table === 'mob') {
      dew += MOB_SHARDS;
      if (r.kind !== undefined) {
        const j = pickWeighted(JUNK_TABLE, roll(r, 'junk')), id = j === 'kind' ? KIND_JUNK[r.kind] : j;
        if (id) junk.set(id, (junk.get(id) ?? 0) + 1);
      }
      const rar = pickWeighted(MOB_WEAPON_TABLE, roll(r));
      if (rar && classId) mobW.push({ rarity: rar, at: mobW.length });
    } else {
      horn += BOSS_FRAGMENTS;
      const rar = pickWeighted(BOSS_WEAPON_TABLE, roll(r));
      if (classId) bossW.push({ k: 'wpn', classId, rarity: rar });
    }
  }
  const kept = keepBestWeapons(mobW, LOOT_CAPS.mobWeaponsPerRun);
  if (cut) cut.weapons = mobW.length - kept.length;
  return [...(dew ? [{ k: 'mat' as const, id: 'dewlight_shard' as const, n: dew }] : []), ...(horn ? [{ k: 'mat' as const, id: 'prism_horn_fragment' as const, n: horn }] : []),
    ...JUNK_IDS.filter((id) => junk.has(id)).map((id) => ({ k: 'junk' as const, id, n: junk.get(id)! })),
    ...kept.map((w) => ({ k: 'wpn' as const, classId: classId!, rarity: w.rarity })), ...bossW];
}
/** the `cap` weapons of the highest tier (earlier first on a tie), back in the order they dropped */
function keepBestWeapons<T extends { rarity: RarityId; at: number }>(ws: readonly T[], cap: number): T[] {
  if (ws.length <= cap) return ws.slice();
  return ws.slice().sort((a, b) => RARITY[b.rarity].tier - RARITY[a.rarity].tier || a.at - b.at).slice(0, cap).sort((a, b) => a.at - b.at);
}
