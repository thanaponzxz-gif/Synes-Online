// The vault moves as pure rules, shared by the server (server/loot/service.ts: journal + HMAC rolls) and the offline trial vault in the
// browser (src/offlineVault.ts, ADR-027: a static link with no server, items kept on that device only). Same parse, same checks, same
// prices; only where the roll comes from and where the result is kept differ. Pure and deterministic: no clock, no Math.random.
import { UPGRADE_TABLES, UPGRADE_VER, isClassId, type ClassId } from './loot.ts';
import { applyBuy, applySell, applyUpgrade, claimFitting, claimMail, cloneVault, equip, planBuy, planSell, planUpgrade, unequip, type BuyFx, type SellFx, type SellLine, type UpgradeFx, type Vault } from './vault.ts';
import { BUY_MAX, PRICE_LISTS, PRICE_VER, levelOf, type PriceList } from './economy.ts';

/** `ver` on upgrade (DES-039 step A): the table version the player was shown; absent = an older client (the current table is used). */
export type VaultOp = { kind: 'claim'; mid: number } | { kind: 'claimFitting' } | { kind: 'equip'; uid: string } | { kind: 'unequip'; classId: ClassId } | { kind: 'upgrade'; uid: string; plus: number; ver?: number }
  /** DES-039 step B: sell junk from the bag; the client sends only ids, counts and the price version it showed (never a price) */
  | { kind: 'sell'; lines: SellLine[]; priceVer: number }
  /** DES-039 step D: buy n of a shop material; again only {id, n} and the price version (never a price, never gold) */
  | { kind: 'buy'; id: string; n: number; priceVer: number };
/** DES-039 step A: what a priced move did, worked out once when it was taken and kept with it. A replay applies this, never the tables
 *  of the day, so changing a price or a table later cannot change any vault that already exists. */
export type OpFx = ({ k: 'upgrade' } & UpgradeFx) | ({ k: 'sell' } & SellFx) | ({ k: 'buy' } & BuyFx);
export const UPGRADE_ROLL_SPACE = 100;

export function parseOp(x: unknown): VaultOp | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  switch (o.kind) {
    case 'claim': return Number.isInteger(o.mid) ? { kind: 'claim', mid: o.mid as number } : null;
    case 'claimFitting': return { kind: 'claimFitting' };
    case 'equip': return typeof o.uid === 'string' && o.uid.length < 40 ? { kind: 'equip', uid: o.uid } : null;
    case 'unequip': return isClassId(o.classId) ? { kind: 'unequip', classId: o.classId } : null;
    case 'upgrade':
      if (typeof o.uid !== 'string' || o.uid.length >= 40 || !Number.isInteger(o.plus)) return null;
      if (o.ver !== undefined && !Number.isInteger(o.ver)) return null;
      return { kind: 'upgrade', uid: o.uid, plus: o.plus as number, ...(o.ver !== undefined ? { ver: o.ver as number } : {}) };
    case 'sell': {
      if (!Array.isArray(o.lines) || o.lines.length < 1 || o.lines.length > 8 || !Number.isInteger(o.priceVer)) return null;
      const lines: SellLine[] = [];
      for (const l of o.lines as unknown[]) {
        const x = l as Record<string, unknown> | null;
        if (!x || typeof x !== 'object' || typeof x.id !== 'string' || x.id.length > 40 || !Number.isInteger(x.n) || (x.n as number) < 1 || (x.n as number) > 1_000_000) return null;
        lines.push({ id: x.id as SellLine['id'], n: x.n as number });
      }
      return { kind: 'sell', lines, priceVer: o.priceVer as number };
    }
    case 'buy':
      if (typeof o.id !== 'string' || o.id.length > 40 || !Number.isInteger(o.n) || (o.n as number) < 1 || (o.n as number) > BUY_MAX || !Number.isInteger(o.priceVer)) return null;
      return { kind: 'buy', id: o.id, n: o.n as number, priceVer: o.priceVer as number };
    default: return null;
  }
}
/** the shop row of an id the client sent: own keys only (never 'toString' / '__proto__' from the prototype) */
export const shopRow = (buy: PriceList['buy'], id: string) => (Object.hasOwn(buy, id) ? buy[id as keyof PriceList['buy']] : undefined);
/** a move as a fixed string (parseOp builds every field in one order), to tell "the same move again" from "another move, same id" */
export const opKey = (o: VaultOp): string => JSON.stringify(o);

/** The roll, the table version and the worked-out effect of a move, before anything is kept; an error = the move cannot be done now
 *  (nothing kept, the id stays unused). `upgradeRoll()` is asked only for an enhancement: an integer in [0, 100) from the keeper's
 *  own source (the server: HMAC with its secret; the offline trial: a hash of the operation id). */
export function planOp(v: Vault, o: VaultOp, upgradeRoll: () => number): { roll?: number; fx?: OpFx; ver?: number } | { error: string } {
  if (o.kind === 'upgrade') {
    if (o.ver !== undefined && o.ver !== UPGRADE_VER) return { error: 'stale-price' };
    const roll = upgradeRoll();
    const r = planUpgrade(v, o.uid, o.plus, roll, UPGRADE_TABLES[UPGRADE_VER]);
    return r.ok ? { roll, fx: { k: 'upgrade', ...r.fx }, ver: UPGRADE_VER } : { error: r.error };
  }
  if (o.kind === 'sell') {
    if (o.priceVer !== PRICE_VER) return { error: 'stale-price' };
    const r = planSell(v, o.lines, PRICE_LISTS[PRICE_VER].sell);
    return r.ok ? { fx: { k: 'sell', ...r.fx }, ver: PRICE_VER } : { error: r.error };
  }
  if (o.kind === 'buy') { // the level is worked out from the vault's EXP (never sent by a client)
    if (o.priceVer !== PRICE_VER) return { error: 'stale-price' };
    const r = planBuy(v, o.id, o.n, shopRow(PRICE_LISTS[PRICE_VER].buy, o.id), levelOf(v.exp).lv, BUY_MAX);
    return r.ok ? { fx: { k: 'buy', ...r.fx }, ver: PRICE_VER } : { error: r.error };
  }
  const dry = runOp(cloneVault(v), o, 0) as { ok?: boolean; error?: string };
  return dry.ok === false ? { error: dry.error ?? 'bad-op' } : {};
}

/** The pure move; the answer always has `ok`. `fx` = the effect kept with it (DES-039): applied as it is. A record from before DES-039
 *  has none: its upgrade is worked out again with the table of its version (`ver`, absent = 1, the only one then). */
export function runOp(v: Vault, op: VaultOp, roll: number, fx?: OpFx, ver?: number): unknown {
  switch (op.kind) {
    case 'claim': { const r = claimMail(v, op.mid); return r === 'ok' ? { ok: true, kind: 'claim', mid: op.mid } : { ok: false, error: r }; }
    case 'claimFitting': return { ok: true, kind: 'claimFitting', ...claimFitting(v) };
    case 'equip': { const r = equip(v, op.uid); return r === 'ok' ? { ok: true, kind: 'equip', uid: op.uid } : { ok: false, error: r }; }
    case 'unequip': { const r = unequip(v, op.classId); return r === 'ok' || r === 'mailed' ? { ok: true, kind: 'unequip', classId: op.classId, mailed: r === 'mailed' } : { ok: false, error: r }; }
    case 'upgrade': {
      let f: UpgradeFx | null = fx?.k === 'upgrade' ? fx : null;
      if (!f) { const p = planUpgrade(v, op.uid, op.plus, roll, UPGRADE_TABLES[ver ?? 1] ?? UPGRADE_TABLES[1]); if (!p.ok) return p; f = p.fx; }
      const r = applyUpgrade(v, f);
      return r.ok ? { ...r, kind: 'upgrade' } : r;
    }
    case 'sell': {
      let f: SellFx | null = fx?.k === 'sell' ? fx : null;
      if (!f) { const p = planSell(v, op.lines, (PRICE_LISTS[ver ?? op.priceVer] ?? PRICE_LISTS[PRICE_VER]).sell); if (!p.ok) return p; f = p.fx; }
      const r = applySell(v, f);
      return r.ok ? { ...r, kind: 'sell' } : r;
    }
    case 'buy': {
      let f: BuyFx | null = fx?.k === 'buy' ? fx : null;
      if (!f) { const p = planBuy(v, op.id, op.n, shopRow((PRICE_LISTS[ver ?? op.priceVer] ?? PRICE_LISTS[PRICE_VER]).buy, op.id), levelOf(v.exp).lv, BUY_MAX); if (!p.ok) return p; f = p.fx; }
      const r = applyBuy(v, f);
      return r.ok ? { ...r, kind: 'buy' } : r;
    }
  }
}
