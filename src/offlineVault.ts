// ADR-027 (owner 2026-12-05 "Do both"): the offline TRIAL vault. On a link with no game server (`/seyrin/` on static hosting, or
// `?offline`) the bag, mailbox, enhancement, junk selling, the shop and the level still work, kept in this browser's localStorage.
//  - the same rules as the server: shared/rules/vaultOps.ts (moves), shared/rules/payout.ts (what a run pays), vault.ts, economy.ts;
//  - drops come from the run seed + the order of the falls (offlineRoll), enhancement from the operation id: deterministic, NOT secret;
//  - so it is a demo only: these items never go to a server (nothing here sends anything; a page with a server never opens this
//    store: src/net.ts), and every place that shows them says "ทดลองออฟไลน์ · เก็บในเครื่องนี้ ไม่บันทึกที่ server".
// The saved data has a version; anything that does not read back as a whole, valid vault starts a fresh one (never a half vault).
import { applyGrant, cloneVault, emptyVault, ensureStarter, vaultOk, weaponSnapshot, BAG_SLOTS, type LootItemOut, type Vault } from '../shared/rules/vault.ts';
import { levelOf, type LevelInfo } from '../shared/rules/economy.ts';
import { isClassId, type ClassId, type LootItem } from '../shared/rules/loot.ts';
import { opKey, parseOp, planOp, runOp } from '../shared/rules/vaultOps.ts';
import { offlineRoll, offlineUpgradeRoll, runPayout } from '../shared/rules/payout.ts';
import { killsOf } from '../shared/rules/validate.ts';
import { farmFor, type Ruleset } from '../shared/sim/ruleset.ts';
import type { RunVariant } from '../shared/sim/variant.ts';
import type { Loadout } from '../shared/sim/loadout.ts';
import type { World } from '../shared/sim/world.ts';

export const OFFLINE_KEY = 'synes.offlineVault';
export const OFFLINE_VER = 1;
export const OFFLINE_LABEL = 'ทดลองออฟไลน์ · เก็บในเครื่องนี้ ไม่บันทึกที่ server';
/** answers kept for a resent operation id (the page resends a move whose answer it lost) */
export const OFFLINE_OPS_KEEP = 64;
const OPID = /^[A-Za-z0-9_-]{8,64}$/;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface OpenRun { runId: string; seed: number; ruleset: Ruleset; classId: ClassId; loadout: Loadout }
interface Saved { v: typeof OFFLINE_VER; vault: Vault; open: OpenRun | null; ops: [string, { op: string; result: unknown }][]; runs: number; last: { runId: string; result: OfflineResult } | null }
export interface OfflineResult {
  verified: true; loot: true; offline: true; runId: string; summary: ReturnType<World['summary']>; kills: string[];
  reward: { rank: string; gold: number; exp: number }; items: LootItem[]; bag: LootItemOut[]; mailed: LootItemOut[];
  cut?: { falls: number; weapons: number }; loadout: Loadout; level: { from: number; to: number }; repeat?: true;
}
export interface OfflineView { vault: Vault; openRun: string | null; store: 'offline'; level: LevelInfo; persistent: boolean }

/** the runs that give items, as on the server: stage 1 (both rulesets), a normal start, a class picked, no test monsters (?dense) */
export const offlineFarm = (ruleset: Ruleset, variant: RunVariant, dense: number): boolean =>
  farmFor(ruleset) && variant.start === 'normal' && isClassId(variant.combatClass) && dense === 0;

const isInt = (x: unknown, min = 0) => Number.isInteger(x) && (x as number) >= min;
/** the saved text read back as a whole valid save, or null */
function readSave(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Saved;
    if (!s || s.v !== OFFLINE_VER || !s.vault || !Array.isArray(s.ops) || !isInt(s.runs)) return null;
    const v = s.vault;
    if (!Array.isArray(v.bag) || v.bag.length !== BAG_SLOTS || !isInt(v.gold) || !isInt(v.exp) || !isInt(v.seq) || !Array.isArray(v.mail) || !Array.isArray(v.starters)
      || !v.weapons || typeof v.weapons !== 'object' || !v.equipped || typeof v.equipped !== 'object' || !vaultOk(v)) return null;
    if (s.open && (typeof s.open.runId !== 'string' || !isInt(s.open.seed) || !isClassId(s.open.classId))) return null;
    return s;
  } catch { return null; }
}

export class OfflineVault {
  readonly kind = 'offline' as const;
  private s: Saved;
  /** the saved trial vault could not be read back (damaged / another version): a fresh one was started instead */
  readonly resetFrom: 'damaged' | null = null;
  /** false when this browser does not keep the data (private mode, storage full): the trial vault then lasts until the page closes */
  persistent = true;
  /** the last start had to close a run left open (the page was closed mid-run): nothing came from it (the server's rule too) */
  closedStale = false;
  private store: Store | null;
  constructor(store: Store | null) {
    this.store = store;
    let raw: string | null = null;
    try { raw = store?.getItem(OFFLINE_KEY) ?? null; } catch { this.persistent = false; }
    const s = readSave(raw);
    if (raw && !s) this.resetFrom = 'damaged';
    this.s = s ?? OfflineVault.fresh();
    if (!store) this.persistent = false;
  }
  private static fresh(): Saved { return { v: OFFLINE_VER, vault: emptyVault(), open: null, ops: [], runs: 0, last: null }; }
  private save() {
    if (!this.store) return;
    try { this.store.setItem(OFFLINE_KEY, JSON.stringify(this.s)); this.persistent = true; } catch { this.persistent = false; }
  }

  view(): OfflineView { return { vault: cloneVault(this.s.vault), openRun: this.s.open?.runId ?? null, store: 'offline', level: levelOf(this.s.vault.exp), persistent: this.persistent }; }

  /** Opens the one trial run: the class's starter the first time, the worn weapon copied into the run (as the server does). */
  startRun(variant: RunVariant, ruleset: Ruleset, seed: number): { runId: string; seed: number; loadout: Loadout; pct: number; starter: boolean } {
    this.closedStale = !!this.s.open;
    this.s.open = null; // a run left open by a closed page gives nothing
    const classId = variant.combatClass as ClassId;
    const starter = ensureStarter(this.s.vault, classId), snap = weaponSnapshot(this.s.vault, classId);
    const loadout: Loadout = { weapon: snap ? { uid: snap.uid, classId: snap.classId, rarity: snap.rarity, plus: snap.plus } : null };
    const runId = `off-${++this.s.runs}-${(seed >>> 0).toString(36)}`;
    this.s.open = { runId, seed: seed >>> 0, ruleset, classId, loadout };
    this.save();
    return { runId, seed: seed >>> 0, loadout, pct: snap?.pct ?? 0, starter };
  }

  /** Closes the trial run with the world that played it (this page ran the sim itself): the same payout rule as the server, rolls
   *  from the run seed + each fall. Closing it again answers the same result. */
  finishRun(runId: string, w: World): OfflineResult | { error: string } {
    if (this.s.last?.runId === runId) return { ...this.s.last.result, repeat: true };
    const run = this.s.open;
    if (!run || run.runId !== runId) return { error: 'unknown-run' };
    const kills = killsOf(w, run.ruleset), summary = w.summary();
    const pay = runPayout(summary, kills, run.classId, run.ruleset, (r, t) => offlineRoll(run.seed, r, t));
    const from = levelOf(this.s.vault.exp).lv;
    const g = applyGrant(this.s.vault, pay.items, pay.reward.gold, pay.reward.exp, runId);
    const result: OfflineResult = { verified: true, loot: true, offline: true, runId, summary, kills, reward: pay.reward, items: pay.items, bag: g.bag, mailed: g.mailed,
      ...(pay.cut ? { cut: pay.cut } : {}), loadout: run.loadout, level: { from, to: levelOf(this.s.vault.exp).lv } };
    this.s.open = null; this.s.last = { runId, result };
    this.save();
    return result;
  }

  /** One vault move with the page's operation id, answered like the server's /api/vault/op (same refusals, same 409s). */
  op(opId: unknown, op: unknown): Record<string, unknown> {
    if (typeof opId !== 'string' || !OPID.test(opId)) return { error: 'bad-op-id', status: 422, ...this.view() };
    const o = parseOp(op), seen = this.s.ops.find(([id]) => id === opId)?.[1];
    if (seen) {
      if (!o || opKey(o) !== seen.op) return { error: 'op-id-reused', status: 409, ...this.view() };
      return { result: seen.result, repeat: true, ...this.view() };
    }
    if (!o) return { error: 'bad-op', status: 422, ...this.view() };
    if (this.s.open) return { error: 'run-open', status: 409, runId: this.s.open.runId, ...this.view() };
    const plan = planOp(this.s.vault, o, () => offlineUpgradeRoll(opId));
    if ('error' in plan) return { result: { ok: false, error: plan.error }, ...this.view() };
    const result = runOp(this.s.vault, o, plan.roll ?? 0, plan.fx, plan.ver);
    this.s.ops.push([opId, { op: opKey(o), result }]);
    if (this.s.ops.length > OFFLINE_OPS_KEEP) this.s.ops.splice(0, this.s.ops.length - OFFLINE_OPS_KEEP);
    this.save();
    return { result, ...this.view() };
  }

  /** "ล้างคลังทดลอง": everything in the trial vault goes, a fresh one starts (a run in play keeps going but gives nothing) */
  clear() {
    this.s = OfflineVault.fresh();
    try { this.store?.removeItem(OFFLINE_KEY); } catch { /* nothing kept anyway */ }
    this.onClear?.();
  }
  /** DES-050 §6: clearing the trial vault clears the trial hub record too (set by main.ts) */
  onClear: (() => void) | null = null;
}
