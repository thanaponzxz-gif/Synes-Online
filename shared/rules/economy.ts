// DES-039 (team B for team A, ADR-016/020; economy meeting 2026-12-04, owner "Use recommendations"): the numbers of selling junk, the
// shop and the level. Pure and deterministic (no engine/DOM, no Math.random/Date). The server decides every sale / purchase / level from
// these tables; the client only shows them and sends {id, n} with the price version it showed.
import type { JunkId, MatId } from './loot.ts';

/** A price list has a version. The client sends the version it showed; a sale / purchase against another version is refused with
 *  nothing changed, and the gold a move paid or earned is written into the server's journal, so a later change of a price never
 *  rewrites a vault that already exists. Change a price = add a new version and point PRICE_VER at it; never edit a served version. */
export interface PriceList {
  /** whole gold for one piece of junk (slice 1: only junk sells, owner 2026-12-04) */
  sell: Readonly<Record<JunkId, number>>;
  /** step D, the shop: whole gold for one piece and the level that opens it. Only enhancement materials: no potion (it changes how
   *  hard the boss is) and no weapon (it would take away the hope of a drop) — meeting 2026-12-04, all four agreed. */
  buy: Readonly<Partial<Record<MatId, { gold: number; lv: number }>>>;
}
export const PRICE_VER = 1;
export const PRICE_LISTS: Readonly<Record<number, PriceList>> = {
  1: {
    sell: { faint_spore: 5, dull_thorn: 8, chipped_bell: 30 },
    buy: { dewlight_shard: { gold: 8, lv: 1 }, prism_horn_fragment: { gold: 60, lv: 3 } },
  },
};
export const PRICES: PriceList = PRICE_LISTS[PRICE_VER];
/** the shop's shelf, in order; one purchase takes at most a stack (99) */
export const SHOP_IDS: readonly MatId[] = ['dewlight_shard', 'prism_horn_fragment'];
export const BUY_MAX = 99;

// ------------------------------------------------------------------ step C: the level (owner 2026-12-04: gives no power, unlocks only)
/** The EXP a player needs in all to reach Lv1..Lv5 (team B, DES-039: slice 1 stops at 5). EXP is the one the vault already keeps
 *  (B win 360 / A win 450): Lv2 after 1 win, Lv3 after ~3, Lv4 after ~5, Lv5 after ~7-9. The level adds no damage, HP or speed:
 *  the weapon stays the only source of power (DES-037 §E, at most 17 %), so the boss is the same at every level. */
export const LEVEL_EXP: readonly number[] = [0, 300, 900, 1800, 3000];
export const MAX_LEVEL = LEVEL_EXP.length;
export interface LevelInfo { lv: number; exp: number; /** EXP into this level */ into: number; /** EXP this level takes to the next (0 at the top) */ need: number; max: boolean }
/** The level of an EXP total. Pure: the server works it out from the vault (a client never sends a level). */
export function levelOf(exp: number): LevelInfo {
  const e = Number.isFinite(exp) && exp > 0 ? Math.floor(exp) : 0;
  let lv = 1;
  while (lv < MAX_LEVEL && e >= LEVEL_EXP[lv]) lv++;
  const max = lv >= MAX_LEVEL;
  return { lv, exp: e, into: e - LEVEL_EXP[lv - 1], need: max ? 0 : LEVEL_EXP[lv] - LEVEL_EXP[lv - 1], max };
}

/** A run that is not won: 4 EXP per monster fall, at most 40 (the old defeat EXP, reached at 10 falls). A run that felled nothing gives
 *  0 (meeting 2026-12-04 / owner: no free EXP from opening and closing empty runs); counting falls also keeps "fell one, quit" from
 *  out-earning a real run. A won run keeps the old EXP of its rank (rewardFor). */
export const LOSS_EXP = { perFall: 4, max: 40 } as const;
export function runExp(victory: boolean, falls: number, winExp: number): number {
  if (victory) return winExp;
  const f = Number.isInteger(falls) && falls > 0 ? falls : 0;
  return Math.min(LOSS_EXP.max, LOSS_EXP.perFall * f);
}
