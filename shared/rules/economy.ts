// DES-039 (team B for team A, ADR-016/020; economy meeting 2026-12-04, owner "Use recommendations"): the numbers of selling junk, the
// shop and the level. Pure and deterministic (no engine/DOM, no Math.random/Date). The server decides every sale / purchase / level from
// these tables; the client only shows them and sends {id, n} with the price version it showed.
import type { JunkId } from './loot.ts';

/** A price list has a version. The client sends the version it showed; a sale / purchase against another version is refused with
 *  nothing changed, and the gold a move paid or earned is written into the server's journal, so a later change of a price never
 *  rewrites a vault that already exists. Change a price = add a new version and point PRICE_VER at it; never edit a served version. */
export interface PriceList {
  /** whole gold for one piece of junk (slice 1: only junk sells, owner 2026-12-04) */
  sell: Readonly<Record<JunkId, number>>;
}
export const PRICE_VER = 1;
export const PRICE_LISTS: Readonly<Record<number, PriceList>> = {
  1: {
    sell: { faint_spore: 5, dull_thorn: 8, chipped_bell: 30 },
  },
};
export const PRICES: PriceList = PRICE_LISTS[PRICE_VER];
