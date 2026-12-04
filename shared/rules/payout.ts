// What a closed farming run pays, as one pure rule shared by the server (rolls = HMAC with its secret) and the offline trial vault in
// the browser (ADR-027: rolls = offlineRoll from the run seed + the fall). Pure and deterministic: no clock, no Math.random, no trig.
import { rewardFor, type Rank } from './reward.ts';
import { dropRights, lootFor, LOOT_CAPS, LOOT_TABLES, tableTotal, type ClassId, type DropRight, type LootItem, type RollTable } from './loot.ts';
import { runExp } from './economy.ts';
import { levelFor, type Ruleset } from '../sim/ruleset.ts';

export interface RunSummary { victory: boolean; seconds: number; damageTaken: number; deaths: number; perfect: number }
export interface Payout { reward: { rank: Rank; gold: number; exp: number }; items: LootItem[]; cut?: { falls: number; weapons: number } }
/** `roll(right, table)` = an integer in [0, the table's total) from the keeper's own source. */
export type RollFn = (r: DropRight, table: RollTable) => number;

/** DES-037 §B + DES-039: gold / EXP / rank by the old formula (a run that felled nothing gives no EXP), items only for the monsters
 *  that really fell (the first 45 falls; each fall with its kind also rolls junk) and the boss on a win, monster weapons cut to 6. */
export function runPayout(s: RunSummary, kills: readonly string[], classId: ClassId, ruleset: Ruleset, roll: RollFn): Payout {
  const r = rewardFor({ victory: s.victory, seconds: s.seconds, damageTaken: s.damageTaken, deaths: s.deaths, perfect: s.perfect }, 0);
  const spawns = levelFor(ruleset).spawns, cutW = { weapons: 0 };
  // each monster right knows its kind ('s<i>' / 's<i>#<n>' -> level spawn i), so it also rolls the junk of that kind
  const rights = dropRights(kills, s.victory).map((x) => (x.table === 'mob' ? { ...x, kind: spawns[Number(/^s(\d+)/.exec(x.spawn)?.[1])]?.kind ?? '' } : x));
  const items = lootFor(rights, classId, (x, t) => roll(x, t ?? x.table), cutW);
  const mobFalls = kills.filter((k) => k !== 'boss').length, falls = Math.max(0, mobFalls - LOOT_CAPS.killsPerRun);
  return { reward: { rank: r.rank, gold: r.gold, exp: runExp(s.victory, mobFalls, r.exp) }, items, ...(falls || cutW.weapons ? { cut: { falls, weapons: cutW.weapons } } : {}) };
}

/** 32-bit FNV-1a then a murmur3 finaliser: a fixed, well-spread hash of a string (pure integer maths, the same on every device). */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
/** ADR-027: the offline trial's roll for one right: from the run seed and the fall ('s<i>#<n>' / 'boss') only, so the same run gives
 *  the same items. Not secret (anyone can read the code and edit the page's storage): that is why offline items never reach a server. */
export const offlineRoll = (seed: number, r: DropRight, table: RollTable): number => hash32(`offline|${seed >>> 0}|${r.spawn}|${table}`) % tableTotal(LOOT_TABLES[table]);
/** ADR-027: the offline trial's enhancement roll in [0, 100), from the operation id */
export const offlineUpgradeRoll = (opId: string): number => hash32(`offline-upgrade|${opId}`) % 100;
