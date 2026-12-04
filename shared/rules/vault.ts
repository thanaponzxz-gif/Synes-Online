// DES-037 slice 1 §C/§D/§E: one player's vault (bag of 24, mailbox, weapons, gold) as plain data and the pure moves on it.
// Deterministic: the same moves on the same vault give the same vault (the server's journal replays them after a restart). The caller
// (server/loot/service.ts) owns the rolls, the operation ids and persistence; nothing here reads a clock or makes a random number.
import { JUNK, JUNK_IDS, MATS, MAX_PLUS, RARITY, UPGRADE_TABLE, WEAPON_TH, isClassId, isJunk, isMat, upgradeRow, upgradeSucceeds, weaponBonusPct, type ClassId, type JunkId, type LootItem, type MatId, type RarityId, type UpgradeRow } from './loot.ts';

export const BAG_SLOTS = 24, STACK_MAX = 99;

export interface Weapon { uid: string; classId: ClassId; rarity: RarityId; plus: number; /** failures in a row at the current target (§E pity) */ fails: number; /** 'starter' or the runId it dropped in */ src: string }
/** a stack of up to 99: a material (enhancement) or junk (sells only, DES-039 step B) */
export type StackItem = { k: 'mat'; id: MatId; n: number } | { k: 'junk'; id: JunkId; n: number };
export type StackKind = StackItem['k'];
type StackId<K extends StackKind> = K extends 'mat' ? MatId : JunkId;
export type BagSlot = StackItem | { k: 'wpn'; uid: string } | null;
export type MailItem = StackItem | { k: 'wpn'; uid: string };
export interface Mail { mid: number; item: MailItem; src: string }
export interface Vault {
  gold: number; exp: number;
  bag: BagSlot[];
  /** every weapon the player owns, wherever it is (bag, mail, equipped) */
  weapons: Record<string, Weapon>;
  /** §C: the equipped weapon has its own slot (one per class), outside the 24 */
  equipped: Partial<Record<ClassId, string>>;
  /** classes whose free starter weapon was already given (§D: once per class, ever) */
  starters: ClassId[];
  /** oldest first; never expires, never deleted or converted by itself */
  mail: Mail[];
  /** id source for weapons (w1, w2, ...) and mail entries */
  seq: number;
}

export const emptyVault = (): Vault => ({ gold: 0, exp: 0, bag: Array.from({ length: BAG_SLOTS }, () => null), weapons: {}, equipped: {}, starters: [], mail: [], seq: 0 });
export const cloneVault = (v: Vault): Vault => JSON.parse(JSON.stringify(v)) as Vault;

const isStack = <K extends StackKind>(s: BagSlot | MailItem, k: K, id: StackId<K>): s is Extract<StackItem, { k: K }> => s !== null && s.k === k && (s as StackItem).id === id;
/** How many of stack item (k, id) the bag can still take (open room on its stacks + 99 per empty slot). */
export function stackRoom<K extends StackKind>(v: Vault, k: K, id: StackId<K>): number {
  let n = 0;
  for (const s of v.bag) n += s === null ? STACK_MAX : isStack(s, k, id) ? STACK_MAX - s.n : 0;
  return n;
}
export function stackCount<K extends StackKind>(v: Vault, k: K, id: StackId<K>): number { let n = 0; for (const s of v.bag) if (s && isStack(s, k, id)) n += s.n; return n; }
export const matRoom = (v: Vault, id: MatId): number => stackRoom(v, 'mat', id);
export const matCount = (v: Vault, id: MatId): number => stackCount(v, 'mat', id);
export const junkCount = (v: Vault, id: JunkId): number => stackCount(v, 'junk', id);
export const freeSlots = (v: Vault): number => v.bag.reduce((n, s) => n + (s === null ? 1 : 0), 0);

/** §C: fill the open stacks of (k, id) left to right, then empty slots left to right. Returns what did not fit. */
function putStack<K extends StackKind>(v: Vault, k: K, id: StackId<K>, n: number): number {
  for (const s of v.bag) { if (n <= 0) break; if (s && isStack(s, k, id) && s.n < STACK_MAX) { const q = Math.min(n, STACK_MAX - s.n); s.n += q; n -= q; } }
  for (let i = 0; i < v.bag.length && n > 0; i++) if (v.bag[i] === null) { const q = Math.min(n, STACK_MAX); v.bag[i] = { k, id, n: q } as StackItem; n -= q; }
  return n;
}
function putWeapon(v: Vault, uid: string): boolean {
  const i = v.bag.indexOf(null);
  if (i < 0) return false;
  v.bag[i] = { k: 'wpn', uid };
  return true;
}
function mail(v: Vault, item: MailItem, src: string) { v.mail.push({ mid: ++v.seq, item, src }); }
function mailStack<K extends StackKind>(v: Vault, k: K, id: StackId<K>, n: number, src: string) { while (n > 0) { const q = Math.min(n, STACK_MAX); mail(v, { k, id, n: q } as StackItem, src); n -= q; } }

function newWeapon(v: Vault, classId: ClassId, rarity: RarityId, src: string): Weapon {
  const w: Weapon = { uid: `w${++v.seq}`, classId, rarity, plus: 0, fails: 0, src };
  v.weapons[w.uid] = w;
  return w;
}

export interface GrantResult { bag: LootItemOut[]; mailed: LootItemOut[] }
export type LootItemOut = StackItem | { k: 'wpn'; uid: string; classId: ClassId; rarity: RarityId };
/** A finished run's items + gold + EXP. What does not fit goes to the mailbox at once (§C), in item order. */
export function applyGrant(v: Vault, items: readonly LootItem[], gold: number, exp: number, src: string): GrantResult {
  const out: GrantResult = { bag: [], mailed: [] };
  v.gold += gold; v.exp += exp;
  for (const it of items) {
    if (it.k === 'mat' || it.k === 'junk') {
      const left = putStack(v, it.k, it.id, it.n);
      if (it.n - left > 0) out.bag.push({ k: it.k, id: it.id, n: it.n - left } as StackItem);
      if (left > 0) { mailStack(v, it.k, it.id, left, src); out.mailed.push({ k: it.k, id: it.id, n: left } as StackItem); }
    } else {
      const w = newWeapon(v, it.classId, it.rarity, src), o = { k: 'wpn' as const, uid: w.uid, classId: w.classId, rarity: w.rarity };
      if (putWeapon(v, w.uid)) out.bag.push(o); else { mail(v, { k: 'wpn', uid: w.uid }, src); out.mailed.push(o); }
    }
  }
  return out;
}

/** §D: the free common +0 of a class, once ever, straight into that class's equipped slot. Returns whether it was given now. */
export function ensureStarter(v: Vault, classId: ClassId): boolean {
  if (v.starters.includes(classId)) return false;
  v.starters.push(classId);
  const w = newWeapon(v, classId, 'common', 'starter');
  if (!v.equipped[classId]) v.equipped[classId] = w.uid;
  else if (!putWeapon(v, w.uid)) mail(v, { k: 'wpn', uid: w.uid }, 'starter');
  return true;
}

const fits = (v: Vault, it: MailItem): boolean => (it.k === 'wpn' ? freeSlots(v) > 0 : stackRoom(v, it.k, it.id) >= it.n);
/** §C "รับ": the whole entry moves when it fits, else it stays where it is. */
export function claimMail(v: Vault, mid: number): 'ok' | 'no-room' | 'missing' {
  const i = v.mail.findIndex((m) => m.mid === mid);
  if (i < 0) return 'missing';
  const m = v.mail[i];
  if (!fits(v, m.item)) return 'no-room';
  if (m.item.k === 'wpn') putWeapon(v, m.item.uid); else putStack(v, m.item.k, m.item.id, m.item.n);
  v.mail.splice(i, 1);
  return 'ok';
}
/** §C "รับที่ใส่ได้": entry by entry, oldest first, skipping what does not fit. */
export function claimFitting(v: Vault): { claimed: number[]; skipped: number[] } {
  const claimed: number[] = [], skipped: number[] = [];
  for (const m of v.mail.slice()) (claimMail(v, m.mid) === 'ok' ? claimed : skipped).push(m.mid);
  return { claimed, skipped };
}

export type VaultError = 'missing' | 'not-in-bag' | 'wrong-class' | 'not-equipped' | 'max' | 'stale' | 'not-enough' | 'bad-op' | 'not-for-sale' | 'no-room' | 'locked';
/** Wear a weapon from the bag. The one worn before (same class) takes its bag slot: a swap, no room needed. */
export function equip(v: Vault, uid: string): 'ok' | VaultError {
  const w = v.weapons[uid];
  if (!w) return 'missing';
  const i = v.bag.findIndex((s) => s?.k === 'wpn' && s.uid === uid);
  if (i < 0) return 'not-in-bag';
  const old = v.equipped[w.classId];
  v.bag[i] = old ? { k: 'wpn', uid: old } : null;
  v.equipped[w.classId] = uid;
  return 'ok';
}
/** Take the worn weapon of a class off: into the first empty bag slot, or the mailbox when the bag is full (§C overflow rule). */
export function unequip(v: Vault, classId: ClassId): 'ok' | 'mailed' | VaultError {
  if (!isClassId(classId)) return 'bad-op';
  const uid = v.equipped[classId];
  if (!uid) return 'not-equipped';
  delete v.equipped[classId];
  if (putWeapon(v, uid)) return 'ok';
  mail(v, { k: 'wpn', uid }, 'unequip');
  return 'mailed';
}
/** where a weapon is now */
export function weaponPlace(v: Vault, uid: string): 'equipped' | 'bag' | 'mail' | null {
  if (!v.weapons[uid]) return null;
  if (Object.values(v.equipped).includes(uid)) return 'equipped';
  if (v.bag.some((s) => s?.k === 'wpn' && s.uid === uid)) return 'bag';
  if (v.mail.some((m) => m.item.k === 'wpn' && m.item.uid === uid)) return 'mail';
  return null;
}

/** take n of (k, id) from the bag, rightmost stack first (the caller checked there are enough) */
function takeStack<K extends StackKind>(v: Vault, k: K, id: StackId<K>, n: number) {
  for (let i = v.bag.length - 1; i >= 0 && n > 0; i--) {
    const s = v.bag[i];
    if (!s || !isStack(s, k, id)) continue;
    const q = Math.min(n, s.n); s.n -= q; n -= q;
    if (s.n === 0) v.bag[i] = null;
  }
}
const takeMat = (v: Vault, id: MatId, n: number) => takeStack(v, 'mat', id, n);

export type UpgradeOutcome = { ok: true; success: boolean; uid: string; from: number; plus: number; fails: number; cost: { dew: number; horn: number; gold: number } } | { ok: false; error: VaultError };
/** DES-039 step A: what one try does, worked out once from the table and the roll and then written into the server's journal, so a
 *  replay applies the same cost and the same outcome whatever the table says later. */
export interface UpgradeFx { uid: string; from: number; success: boolean; cost: { dew: number; horn: number; gold: number } }
/** §E: one try on a weapon in the bag or worn (not in the mailbox). `expectPlus` = the plus the player saw (the server's version lock):
 *  a mismatch changes nothing. Not enough materials / gold: nothing is taken and no failure is counted. Costs come from the bag only.
 *  Works out the try without changing the vault (see applyUpgrade). */
export function planUpgrade(v: Vault, uid: string, expectPlus: number, roll: number, table: readonly UpgradeRow[] = UPGRADE_TABLE): { ok: true; fx: UpgradeFx } | { ok: false; error: VaultError } {
  const w = v.weapons[uid], place = weaponPlace(v, uid);
  if (!w || (place !== 'bag' && place !== 'equipped')) return { ok: false, error: 'missing' };
  if (w.plus !== expectPlus) return { ok: false, error: 'stale' };
  const row = upgradeRow(w.plus, table);
  if (!row || w.plus >= MAX_PLUS) return { ok: false, error: 'max' };
  if (matCount(v, 'dewlight_shard') < row.dew || matCount(v, 'prism_horn_fragment') < row.horn || v.gold < row.gold) return { ok: false, error: 'not-enough' };
  return { ok: true, fx: { uid, from: w.plus, success: upgradeSucceeds(w.plus, w.fails, roll, table), cost: { dew: row.dew, horn: row.horn, gold: row.gold } } };
}
/** Applies a worked-out try (from planUpgrade now, or from the journal on replay). Refuses, changing nothing, when the vault does not
 *  match it (the weapon moved, its plus changed, too little left): a journal can never push a vault below zero. */
export function applyUpgrade(v: Vault, fx: UpgradeFx): UpgradeOutcome {
  const w = v.weapons[fx.uid], place = weaponPlace(v, fx.uid);
  if (!w || (place !== 'bag' && place !== 'equipped')) return { ok: false, error: 'missing' };
  if (w.plus !== fx.from) return { ok: false, error: 'stale' };
  if (w.plus >= MAX_PLUS) return { ok: false, error: 'max' };
  const c = fx.cost;
  if (matCount(v, 'dewlight_shard') < c.dew || matCount(v, 'prism_horn_fragment') < c.horn || v.gold < c.gold) return { ok: false, error: 'not-enough' };
  takeMat(v, 'dewlight_shard', c.dew); takeMat(v, 'prism_horn_fragment', c.horn); v.gold -= c.gold;
  if (fx.success) { w.plus++; w.fails = 0; } else w.fails++;
  return { ok: true, success: fx.success, uid: fx.uid, from: fx.from, plus: w.plus, fails: w.fails, cost: { dew: c.dew, horn: c.horn, gold: c.gold } };
}
/** plan + apply in one go (the table of the current version unless given) */
export function upgrade(v: Vault, uid: string, expectPlus: number, roll: number, table: readonly UpgradeRow[] = UPGRADE_TABLE): UpgradeOutcome {
  const p = planUpgrade(v, uid, expectPlus, roll, table);
  return p.ok ? applyUpgrade(v, p.fx) : p;
}

// ------------------------------------------------------------------ DES-039 step B: selling junk
/** one line of a sale: n of junk `id`, from the bag (the mailbox is claimed first) */
export interface SellLine { id: JunkId; n: number }
export interface SellFx { lines: SellLine[]; gold: number }
export type SellOutcome = { ok: true; lines: SellLine[]; gold: number } | { ok: false; error: VaultError };
/** Works out a sale with the price list `sell` (whole gold per piece) without changing the vault. Only junk sells in slice 1 (owner
 *  2026-12-04): a material, a weapon or anything else is 'not-for-sale'. Too few in the bag = 'not-enough', nothing sold. */
export function planSell(v: Vault, lines: readonly SellLine[], sell: Readonly<Record<JunkId, number>>): { ok: true; fx: SellFx } | { ok: false; error: VaultError } {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > JUNK_IDS.length) return { ok: false, error: 'bad-op' };
  const seen = new Set<string>();
  let gold = 0;
  for (const l of lines) {
    const id: unknown = l.id;
    if (!isJunk(id)) return { ok: false, error: 'not-for-sale' };
    if (seen.has(id) || !Number.isInteger(l.n) || l.n < 1) return { ok: false, error: 'bad-op' };
    seen.add(id);
    const p = sell[id];
    if (!Number.isInteger(p) || p < 0) return { ok: false, error: 'not-for-sale' };
    if (junkCount(v, id) < l.n) return { ok: false, error: 'not-enough' };
    gold += p * l.n;
  }
  return { ok: true, fx: { lines: lines.map((l) => ({ id: l.id, n: l.n })), gold } };
}
/** Applies a worked-out sale (now, or from the journal on replay); refuses, changing nothing, when the bag no longer holds it */
export function applySell(v: Vault, fx: SellFx): SellOutcome {
  for (const l of fx.lines) if (!isJunk(l.id) || junkCount(v, l.id) < l.n) return { ok: false, error: 'not-enough' };
  if (!Number.isInteger(fx.gold) || fx.gold < 0) return { ok: false, error: 'bad-op' };
  for (const l of fx.lines) takeStack(v, 'junk', l.id, l.n);
  v.gold += fx.gold;
  return { ok: true, lines: fx.lines.map((l) => ({ id: l.id, n: l.n })), gold: fx.gold };
}
// ------------------------------------------------------------------ DES-039 step D: buying in the shop
export interface BuyFx { id: MatId; n: number; gold: number }
export type BuyOutcome = { ok: true; id: MatId; n: number; gold: number } | { ok: false; error: VaultError };
/** Works out a purchase of n of material `id` without changing the vault. `row` = the shop's price + unlock level for it (none = not
 *  sold), `lv` = the player's level as the server works it out. Refused, nothing taken: not sold ('not-for-sale'), level too low
 *  ('locked'), too little gold ('not-enough'), no room in the bag ('no-room': a purchase never goes to the mailbox). */
export function planBuy(v: Vault, id: string, n: number, row: { gold: number; lv: number } | undefined, lv: number, max = STACK_MAX): { ok: true; fx: BuyFx } | { ok: false; error: VaultError } {
  if (!Number.isInteger(n) || n < 1 || n > max) return { ok: false, error: 'bad-op' };
  if (!row || !isMat(id) || !Number.isInteger(row.gold) || row.gold < 1) return { ok: false, error: 'not-for-sale' };
  if (lv < row.lv) return { ok: false, error: 'locked' };
  const gold = row.gold * n;
  if (v.gold < gold) return { ok: false, error: 'not-enough' };
  if (stackRoom(v, 'mat', id as MatId) < n) return { ok: false, error: 'no-room' };
  return { ok: true, fx: { id: id as MatId, n, gold } };
}
/** Applies a worked-out purchase (now, or from the journal on replay); refuses, changing nothing, when it no longer fits */
export function applyBuy(v: Vault, fx: BuyFx): BuyOutcome {
  if (!isMat(fx.id) || !Number.isInteger(fx.n) || fx.n < 1 || !Number.isInteger(fx.gold) || fx.gold < 0) return { ok: false, error: 'bad-op' };
  if (v.gold < fx.gold) return { ok: false, error: 'not-enough' };
  if (stackRoom(v, 'mat', fx.id) < fx.n) return { ok: false, error: 'no-room' };
  v.gold -= fx.gold;
  putStack(v, 'mat', fx.id, fx.n);
  return { ok: true, id: fx.id, n: fx.n, gold: fx.gold };
}

/** "ขายขยะทั้งหมด": every junk stack in the bag, one line per kind (JUNK_IDS order); empty when there is none */
export const allJunkLines = (v: Vault): SellLine[] => JUNK_IDS.map((id) => ({ id, n: junkCount(v, id) })).filter((l) => l.n > 0);
export const sellTotal = (lines: readonly SellLine[], sell: Readonly<Record<JunkId, number>>): number => lines.reduce((g, l) => g + sell[l.id] * l.n, 0);

/** §D: what a run of this class fights with: the worn weapon (or nothing = +0 %). Read once when the run starts. */
export interface WeaponSnap { uid: string; classId: ClassId; rarity: RarityId; plus: number; pct: number }
export function weaponSnapshot(v: Vault, classId: ClassId): WeaponSnap | null {
  const uid = v.equipped[classId], w = uid ? v.weapons[uid] : undefined;
  return w ? { uid: w.uid, classId: w.classId, rarity: w.rarity, plus: w.plus, pct: weaponBonusPct(w.rarity, w.plus) } : null;
}

/** A short Thai label, e.g. "ดาบกังวาน หายาก +2" */
export function weaponLabel(w: Pick<Weapon, 'classId' | 'rarity' | 'plus'>): string { return `${WEAPON_TH[w.classId].nameTh} ${RARITY[w.rarity].nameTh}${w.plus ? ` +${w.plus}` : ''}`; }
export const matLabel = (id: MatId): string => MATS[id].nameTh;
export const stackLabel = (s: StackItem): string => (s.k === 'mat' ? MATS[s.id].nameTh : JUNK[s.id].nameTh);

/** Structural check of a vault read back from storage (the journal replays moves; this guards the shape for tests and tools). */
export function vaultOk(v: Vault): boolean {
  if (v.bag.length !== BAG_SLOTS || v.gold < 0) return false;
  const seen = new Set<string>();
  for (const s of v.bag) if (s && s.k !== 'wpn' && (s.n < 1 || s.n > STACK_MAX)) return false; else if (s?.k === 'wpn') { if (seen.has(s.uid) || !v.weapons[s.uid]) return false; seen.add(s.uid); }
  for (const m of v.mail) if (m.item.k === 'wpn') { if (seen.has(m.item.uid) || !v.weapons[m.item.uid]) return false; seen.add(m.item.uid); } else if (m.item.n < 1 || m.item.n > STACK_MAX) return false;
  for (const uid of Object.values(v.equipped)) { if (!uid || seen.has(uid) || !v.weapons[uid]) return false; seen.add(uid); }
  return seen.size === Object.keys(v.weapons).length; // every weapon is in exactly one place: no copies, none lost
}
