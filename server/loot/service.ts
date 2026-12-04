// DES-037 slice 1 §B/§C/§E: the server side of loot, the vault and enhancement. One service, one journal:
//  - every change is one journal record (run opened / run closed with its items / one vault move with its roll), written and flushed
//    BEFORE the state changes and before the reply (§C "flush before success"); the state is the replay of the records, so a restart
//    rebuilds exactly the same vaults, open runs and operation results;
//  - rolls come only from here: HMAC(secret, player | run | spawn | table) for drops, HMAC(secret, player | operationId) for an
//    enhancement; the client never sends one; a resent operation / finish gets the result it already had (no new roll);
//  - one open run per player; a run's weapon is fixed when it opens (the loadout snapshot) and replayed with it.
// The journal is an interface: MemoryJournal (lost when the process ends: the owner's private trial build) and FileJournal (append-only
// JSON lines + fsync, single writer, recovers a torn last line). The persistent one stays off until the owner answers DES-037 I1.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { replayRun } from '../../shared/rules/validate.ts';
import { rewardFor, type Rank } from '../../shared/rules/reward.ts';
import { dropRights, lootFor, tableTotal, LOOT_CAPS, LOOT_TABLES, UPGRADE_ROLL_TOTAL, UPGRADE_TABLES, UPGRADE_VER, isClassId, type ClassId, type DropRight, type LootItem, type RollTable } from '../../shared/rules/loot.ts';
import { applyBuy, applyGrant, applySell, applyUpgrade, claimFitting, claimMail, cloneVault, emptyVault, ensureStarter, equip, planBuy, planSell, planUpgrade, unequip, weaponSnapshot, type BuyFx, type LootItemOut, type SellFx, type SellLine, type UpgradeFx, type Vault } from '../../shared/rules/vault.ts';
import { BUY_MAX, PRICE_LISTS, PRICE_VER, levelOf, runExp, type LevelInfo, type PriceList } from '../../shared/rules/economy.ts';
import { levelFor } from '../../shared/sim/ruleset.ts';
import { loadoutHash, type Loadout } from '../../shared/sim/loadout.ts';
import type { RunVariant } from '../../shared/sim/variant.ts';
import type { Ruleset } from '../../shared/sim/ruleset.ts';

/** `ver` on upgrade (DES-039 step A): the table version the player was shown; absent = an older client (the current table is used). */
export type VaultOp = { kind: 'claim'; mid: number } | { kind: 'claimFitting' } | { kind: 'equip'; uid: string } | { kind: 'unequip'; classId: ClassId } | { kind: 'upgrade'; uid: string; plus: number; ver?: number }
  /** DES-039 step B: sell junk from the bag; the client sends only ids, counts and the price version it showed (never a price) */
  | { kind: 'sell'; lines: SellLine[]; priceVer: number }
  /** DES-039 step D: buy n of a shop material; again only {id, n} and the price version (never a price, never gold) */
  | { kind: 'buy'; id: string; n: number; priceVer: number };
/** DES-039 step A: what a priced move did, worked out once when it was taken and written into its journal record. A replay applies
 *  this, never the tables of the day, so changing a price or a table later cannot change any vault that already exists. */
export type OpFx = ({ k: 'upgrade' } & UpgradeFx) | ({ k: 'sell' } & SellFx) | ({ k: 'buy' } & BuyFx);
export interface CloseInput {
  verified: boolean; reason?: string; summary?: unknown; kills?: string[]; runDmg?: Record<string, number>;
  reward: { rank: Rank; gold: number; exp: number }; items: LootItem[];
  /** DES-039 step A: what the per-run caps left out (present only when something was): falls past the 45th, monster weapons past 6 */
  cut?: { falls: number; weapons: number };
}
export type Rec =
  | { t: 'open'; pid: string; runId: string; seed: number; variant: RunVariant; ruleset: Ruleset; tuning: string; classId: ClassId; loadout: Loadout; starter: boolean; at: number }
  | ({ t: 'close'; pid: string; runId: string; at: number } & CloseInput)
  | { t: 'op'; pid: string; opId: string; op: VaultOp; roll?: number; /** DES-039: the worked-out move (records before it have none) */ fx?: OpFx; /** the table version it was worked out with */ ver?: number; at: number };

export interface Journal {
  readonly kind: 'memory' | 'file';
  /** the HMAC key: kept with the data (a move to another host takes both, §C) */
  secret(): string;
  load(): Rec[];
  /** write + flush one record; throws when it could not */
  append(rec: Rec): void;
  /** bytes still free where the records are written (Infinity for memory) */
  freeBytes(): number;
  close(): void;
}

/** Records in this process only: gone when the server stops. */
export class MemoryJournal implements Journal {
  readonly kind = 'memory' as const;
  recs: Rec[] = [];
  private key = crypto.randomBytes(32).toString('hex');
  secret() { return this.key; }
  load() { return this.recs.slice(); }
  append(rec: Rec) { this.recs.push(JSON.parse(JSON.stringify(rec)) as Rec); }
  freeBytes() { return Infinity; }
  close() { /* nothing */ }
}

/** Append-only JSON lines in `dir` (journal.jsonl + secret.key + journal.lock). One writer: a second process on the same folder is
 *  refused while the first one lives. A torn last line (power cut mid-write) is cut off on load; a bad line in the middle stops the load. */
export class FileJournal implements Journal {
  readonly kind = 'file' as const;
  readonly dir: string;
  private fd: number | null = null;
  private lock: string;
  private key: string;
  constructor(dir: string) {
    this.dir = path.resolve(dir);
    fs.mkdirSync(this.dir, { recursive: true });
    this.lock = path.join(this.dir, 'journal.lock');
    this.takeLock();
    const kf = path.join(this.dir, 'secret.key');
    if (!fs.existsSync(kf)) fs.writeFileSync(kf, crypto.randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
    this.key = fs.readFileSync(kf, 'utf8').trim();
    if (!/^[0-9a-f]{64}$/.test(this.key)) { this.releaseLock(); throw new Error('journal-bad-secret'); }
  }
  /** the lock holds "<pid> <ms written>". It is stale when its process is gone, or when it was written before this computer last
   *  started (a power cut leaves the lock behind and Windows may give the same pid to another program after the restart). */
  private takeLock() {
    for (let i = 0; i < 2; i++) {
      try { const fd = fs.openSync(this.lock, 'wx'); fs.writeSync(fd, `${process.pid} ${Date.now()}`); fs.closeSync(fd); return; }
      catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
        const [pid, at] = lockOf(this.lock);
        if (pid === process.pid) throw new Error('journal-locked'); // a second writer in this very process
        const beforeBoot = at > 0 && at < Date.now() - os.uptime() * 1000 - 60_000;
        if (pid > 0 && !beforeBoot && alive(pid)) throw new Error('journal-locked');
        fs.rmSync(this.lock, { force: true }); // a stale lock: its process is gone or it is older than this boot
      }
    }
    throw new Error('journal-locked');
  }
  private releaseLock() { try { if (lockOf(this.lock)[0] === process.pid) fs.rmSync(this.lock, { force: true }); } catch { /* already gone */ } }
  get file() { return path.join(this.dir, 'journal.jsonl'); }
  secret() { return this.key; }
  load(): Rec[] {
    if (!fs.existsSync(this.file)) return [];
    const buf = fs.readFileSync(this.file, 'utf8');
    const end = buf.lastIndexOf('\n') + 1;
    if (end < buf.length) fs.truncateSync(this.file, Buffer.byteLength(buf.slice(0, end), 'utf8')); // a torn last line: never acknowledged
    const out: Rec[] = [];
    for (const line of buf.slice(0, end).split('\n')) { if (!line) continue; try { out.push(JSON.parse(line) as Rec); } catch { throw new Error('journal-corrupt'); } }
    return out;
  }
  append(rec: Rec) {
    if (this.fd === null) this.fd = fs.openSync(this.file, 'a');
    fs.writeSync(this.fd, JSON.stringify(rec) + '\n');
    fs.fsyncSync(this.fd);
  }
  freeBytes() { try { const s = fs.statfsSync(this.dir); return s.bavail * s.bsize; } catch { return 0; } }
  close() { if (this.fd !== null) { fs.closeSync(this.fd); this.fd = null; } this.releaseLock(); }
}
/** [pid, ms written] of a lock file ("<pid> <ms>", or the older "<pid>" = [pid, NaN]) */
function lockOf(file: string): number[] { return fs.readFileSync(file, 'utf8').trim().split(/\s+/).map(Number); }
function alive(pid: number): boolean { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } }

export class LootError extends Error {
  status: number; extra: Record<string, unknown>;
  constructor(status: number, code: string, extra: Record<string, unknown> = {}) { super(code); this.status = status; this.extra = extra; }
}

interface RunRec { pid: string; runId: string; seed: number; variant: RunVariant; ruleset: Ruleset; tuning: string; classId: ClassId; loadout: Loadout; at: number; done: boolean; result: RunResult | null }
export interface RunResult extends CloseInput { loot: true; runId: string; bag: LootItemOut[]; mailed: LootItemOut[]; loadout: Loadout; loadoutHash: string; rulesetVersion: Ruleset; tuningHash: string;
  /** DES-039 step C: the level before and after this run's EXP (worked out by the server from the vault) */
  level: { from: number; to: number } }
/** ops: operation id -> the move it was (canonical JSON) and its answer. The same id with a different move is refused (DES-039 step A). */
interface PState { vault: Vault; openRun: string | null; ops: Map<string, { op: string; result: unknown }> }

export interface LootOptions {
  now?: () => number;
  /** below this many free bytes no run opens and no move is taken (§C): nothing given so far is touched */
  minFreeBytes?: number;
  /** an open run older than this is closed with nothing (the 20-minute run cap + 5 minutes) */
  staleMs?: number;
  /** tests only: the run seed (default: random from the OS) */
  seed?: () => number;
  /** tests / QA tools only: the run id (default: a random UUID); it is part of every drop roll's HMAC key */
  runId?: () => string;
}
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/, OPID = /^[A-Za-z0-9_-]{8,64}$/;

export class LootService {
  readonly journal: Journal;
  private players = new Map<string, PState>();
  private runs = new Map<string, RunRec>();
  private now: () => number;
  private minFree: number; private staleMs: number; private seedFn: () => number; private runIdFn: () => string;
  /** set when a write failed: from then on nothing new is accepted (what was given stays) */
  broken: string | null = null;

  constructor(journal: Journal, o: LootOptions = {}) {
    this.journal = journal; this.now = o.now ?? Date.now; this.minFree = o.minFreeBytes ?? 64 * 1024 * 1024; this.staleMs = o.staleMs ?? 25 * 60_000;
    this.seedFn = o.seed ?? (() => crypto.randomBytes(4).readUInt32BE(0));
    this.runIdFn = o.runId ?? (() => crypto.randomUUID());
    for (const r of journal.load()) this.apply(r);
  }

  /** the player id of an anonymous browser token (the token never leaves the server's memory) */
  pid(token: unknown): string | null {
    return typeof token === 'string' && TOKEN.test(token) ? 'p' + crypto.createHmac('sha256', this.journal.secret()).update('pid|' + token).digest('hex').slice(0, 32) : null;
  }
  has(runId: string) { return this.runs.has(runId); }

  private player(pid: string): PState {
    let p = this.players.get(pid);
    if (!p) { p = { vault: emptyVault(), openRun: null, ops: new Map() }; this.players.set(pid, p); }
    return p;
  }
  /** the rolls (§B): an integer in [0, table total) per right, from the secret only */
  roll(pid: string, runId: string, r: DropRight, table: RollTable = r.table): number { return this.hmacInt(`loot|${pid}|${runId}|${r.spawn}|${table}`) % tableTotal(LOOT_TABLES[table]); }
  private hmacInt(msg: string): number { return crypto.createHmac('sha256', this.journal.secret()).update(msg).digest().readUIntBE(0, 6); }

  // ------------------------------------------------------------ records
  private apply(r: Rec): unknown {
    const p = this.player(r.pid);
    if (r.t === 'open') {
      if (r.starter) ensureStarter(p.vault, r.classId);
      p.openRun = r.runId;
      this.runs.set(r.runId, { pid: r.pid, runId: r.runId, seed: r.seed, variant: r.variant, ruleset: r.ruleset, tuning: r.tuning, classId: r.classId, loadout: r.loadout, at: r.at, done: false, result: null });
      return null;
    }
    if (r.t === 'close') {
      const run = this.runs.get(r.runId);
      if (!run || run.done) return run?.result ?? null; // a record can never apply twice
      const from = levelOf(p.vault.exp).lv;
      const g = r.verified ? applyGrant(p.vault, r.items, r.reward.gold, r.reward.exp, r.runId) : { bag: [], mailed: [] };
      const { t: _t, pid: _p, at: _a, ...input } = r;
      run.done = true;
      run.result = { ...input, loot: true, bag: g.bag, mailed: g.mailed, loadout: run.loadout, loadoutHash: loadoutHash(run.loadout), rulesetVersion: run.ruleset, tuningHash: run.tuning, level: { from, to: levelOf(p.vault.exp).lv } };
      if (p.openRun === r.runId) p.openRun = null;
      return run.result;
    }
    const res = runOp(p.vault, r.op, r.roll ?? 0, r.fx, r.ver);
    p.ops.set(r.opId, { op: opKey(r.op), result: res });
    return res;
  }
  private commit(r: Rec): unknown {
    if (this.broken) throw new LootError(503, 'storage-broken');
    if (this.journal.freeBytes() < this.minFree) throw new LootError(507, 'storage-low');
    try { this.journal.append(r); } catch (e) { this.broken = (e as Error).message; throw new LootError(503, 'storage-error'); }
    return this.apply(r);
  }

  // ------------------------------------------------------------ runs
  /** Opens the player's one run. The class's starter is given the first time (§D) and the worn weapon is copied into the run. */
  startRun(pid: string, o: { variant: RunVariant; ruleset: Ruleset; tuning: string }) {
    const classId = o.variant.combatClass;
    if (!isClassId(classId)) throw new LootError(422, 'no-class');
    const p = this.player(pid);
    if (p.openRun) {
      const old = this.runs.get(p.openRun)!;
      if (this.now() - old.at <= this.staleMs) throw new LootError(409, 'run-open', { runId: old.runId });
      this.commit({ t: 'close', pid, runId: old.runId, at: this.now(), verified: false, reason: 'expired', reward: { rank: 'C', gold: 0, exp: 0 }, items: [] });
    }
    const v = cloneVault(p.vault), starter = ensureStarter(v, classId), snap = weaponSnapshot(v, classId);
    const loadout: Loadout = { weapon: snap ? { uid: snap.uid, classId: snap.classId, rarity: snap.rarity, plus: snap.plus } : null };
    const runId = this.runIdFn(), seed = this.seedFn() >>> 0;
    this.commit({ t: 'open', pid, runId, seed, variant: o.variant, ruleset: o.ruleset, tuning: o.tuning, classId, loadout, starter, at: this.now() });
    return { runId, seed, loadout, loadoutHash: loadoutHash(loadout), starter, pct: snap?.pct ?? 0 };
  }

  /** Closes the run with the replay of its log: items only for monsters that really died, the boss on a win only. A run that is
   *  already closed answers with the result it had (finish twice, two tabs, a lost reply). A log that fails the check closes the run
   *  with nothing (§B "a failed check gives nothing"), so the player can start the next one. */
  finishRun(pid: string, runId: string, log: unknown): RunResult {
    const run = this.runs.get(runId);
    if (!run || run.pid !== pid) throw new LootError(404, 'unknown-run');
    if (run.done) return { ...run.result!, repeat: true } as RunResult;
    const v = replayRun(run.seed, log, this.now() - run.at, run.variant, run.ruleset, run.loadout);
    if (!v.ok) return this.commit({ t: 'close', pid, runId, at: this.now(), verified: false, reason: v.reason, reward: { rank: 'C', gold: 0, exp: 0 }, items: [] }) as RunResult;
    const s = v.summary!;
    const r = rewardFor({ victory: s.victory, seconds: s.seconds, damageTaken: s.damageTaken, deaths: s.deaths, perfect: s.perfect }, 0); // gold / EXP / rank: the old formula (its old drop is not used here)
    const kills = v.kills ?? [], cutW = { weapons: 0 }, spawns = levelFor(run.ruleset).spawns;
    // DES-039 step B: each monster right knows its kind ('s<i>' / 's<i>#<n>' -> level spawn i), so it also rolls the junk of that kind
    const rights = dropRights(kills, s.victory).map((x) => (x.table === 'mob' ? { ...x, kind: spawns[Number(/^s(\d+)/.exec(x.spawn)?.[1])]?.kind ?? '' } : x));
    const items = lootFor(rights, run.classId, (x, t) => this.roll(pid, runId, x, t), cutW);
    const mobFalls = kills.filter((k) => k !== 'boss').length, falls = Math.max(0, mobFalls - LOOT_CAPS.killsPerRun);
    const exp = runExp(s.victory, mobFalls, r.exp); // DES-039 step C: a run that felled nothing gives no EXP
    return this.commit({ t: 'close', pid, runId, at: this.now(), verified: true, summary: s, kills, runDmg: v.runDmg, reward: { rank: r.rank, gold: r.gold, exp }, items,
      ...(falls || cutW.weapons ? { cut: { falls, weapons: cutW.weapons } } : {}) }) as RunResult;
  }

  // ------------------------------------------------------------ vault moves
  /** One move with the player's own operation id. The same id again = the same answer, nothing done twice. A move that cannot be done
   *  (not enough materials, stale plus, no room) changes nothing and is not recorded. No move while a run is open. */
  vaultOp(pid: string, opId: unknown, op: unknown): { result: unknown; repeat?: true } {
    if (typeof opId !== 'string' || !OPID.test(opId)) throw new LootError(422, 'bad-op-id');
    const p = this.player(pid);
    const o = parseOp(op), seen = p.ops.get(opId);
    if (seen) { // DES-039 step A: the same id answers the same move only; another move under a used id is refused, nothing done
      if (!o || opKey(o) !== seen.op) throw new LootError(409, 'op-id-reused');
      return { result: seen.result, repeat: true };
    }
    if (!o) throw new LootError(422, 'bad-op');
    if (p.openRun) throw new LootError(409, 'run-open', { runId: p.openRun });
    const plan = this.plan(pid, opId, p.vault, o);
    if ('error' in plan) return { result: { ok: false, error: plan.error } };
    return { result: this.commit({ t: 'op', pid, opId, op: o, ...plan, at: this.now() }) };
  }
  /** the roll, the table version and the worked-out effect of a move, before anything is written; an error = the move cannot be done
   *  now (nothing recorded, the id stays unused) */
  private plan(pid: string, opId: string, v: Vault, o: VaultOp): { roll?: number; fx?: OpFx; ver?: number } | { error: string } {
    if (o.kind === 'upgrade') {
      if (o.ver !== undefined && o.ver !== UPGRADE_VER) return { error: 'stale-price' };
      const roll = this.hmacInt(`upgrade|${pid}|${opId}`) % UPGRADE_ROLL_TOTAL;
      const r = planUpgrade(v, o.uid, o.plus, roll, UPGRADE_TABLES[UPGRADE_VER]);
      return r.ok ? { roll, fx: { k: 'upgrade', ...r.fx }, ver: UPGRADE_VER } : { error: r.error };
    }
    if (o.kind === 'sell') {
      if (o.priceVer !== PRICE_VER) return { error: 'stale-price' };
      const r = planSell(v, o.lines, PRICE_LISTS[PRICE_VER].sell);
      return r.ok ? { fx: { k: 'sell', ...r.fx }, ver: PRICE_VER } : { error: r.error };
    }
    if (o.kind === 'buy') { // the level is the server's own, from the vault's EXP
      if (o.priceVer !== PRICE_VER) return { error: 'stale-price' };
      const r = planBuy(v, o.id, o.n, shopRow(PRICE_LISTS[PRICE_VER].buy, o.id), levelOf(v.exp).lv, BUY_MAX);
      return r.ok ? { fx: { k: 'buy', ...r.fx }, ver: PRICE_VER } : { error: r.error };
    }
    const dry = runOp(cloneVault(v), o, 0) as { ok?: boolean; error?: string };
    return dry.ok === false ? { error: dry.error ?? 'bad-op' } : {};
  }

  /** the player's vault + the level the server works out from its EXP (DES-039 step C: a client never sends a level) */
  view(pid: string): { vault: Vault; openRun: string | null; store: Journal['kind']; level: LevelInfo } {
    const p = this.player(pid);
    return { vault: p.vault, openRun: p.openRun, store: this.journal.kind, level: levelOf(p.vault.exp) };
  }
  close() { this.journal.close(); }
}

function parseOp(x: unknown): VaultOp | null {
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
const shopRow = (buy: PriceList['buy'], id: string) => (Object.hasOwn(buy, id) ? buy[id as keyof PriceList['buy']] : undefined);
/** a move as a fixed string (parseOp builds every field in one order), to tell "the same move again" from "another move, same id" */
const opKey = (o: VaultOp): string => JSON.stringify(o);
/** The pure move; the answer always has `ok`. `fx` = the effect recorded in the journal (DES-039): applied as it is. A record from
 *  before DES-039 has none: its upgrade is worked out again with the table of its version (`ver`, absent = 1, the only one then). */
function runOp(v: Vault, op: VaultOp, roll: number, fx?: OpFx, ver?: number): unknown {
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

/** The service the server runs with, from the environment:
 *  SYNES_LOOT unset/off = no loot (the old review answer); memory = records in memory only (the private trial build);
 *  file = the persistent journal in SYNES_LOOT_DIR, which also needs SYNES_LOOT_PERSIST_OK=1 (a deliberate switch: the owner answered
 *  DES-037 I1 on 2026-12-03 "ใช้เครื่องผมก่อน" = his PC, ADR-021) and must be outside the game's folder (player data never goes into the
 *  public repo). With either store the server answers 127.0.0.1 only: other machines / people need the owner's separate approval. */
export function lootFromEnv(env: NodeJS.ProcessEnv = process.env, repoRoot = process.cwd()): LootService | null {
  const mode = env.SYNES_LOOT ?? 'off';
  if (mode === 'off' || mode === '') return null;
  if (mode === 'memory') return new LootService(new MemoryJournal());
  if (mode === 'file') {
    if (env.SYNES_LOOT_PERSIST_OK !== '1') throw new Error('SYNES_LOOT=file needs SYNES_LOOT_PERSIST_OK=1 (owner DES-037 I1 / ADR-021: his PC only)');
    const dir = env.SYNES_LOOT_DIR;
    if (!dir) throw new Error('SYNES_LOOT=file needs SYNES_LOOT_DIR');
    const abs = path.resolve(dir), root = path.resolve(repoRoot);
    if (abs === root || abs.startsWith(root + path.sep)) throw new Error('SYNES_LOOT_DIR must be outside the game folder (the repo is public)');
    return new LootService(new FileJournal(abs));
  }
  throw new Error(`SYNES_LOOT=${mode}? (off | memory | file)`);
}
