// Team A pre-merge review of DES-048 (2026-12-10) §3.6: one run's payout reaches the vault exactly once. In every way a run can end
// (boss win, lost the fight and left, left early, 46+ falls) the result's `items` = what went to the bag + what went to the mailbox,
// the vault gains exactly that, and a lost reply / a re-check / reopening the result / a reload adds nothing. The "?" pouches on screen
// have no say in it. Server runs go through the real HTTP server; the trial vault (ADR-027) uses the same rules.
import { describe, it, expect, afterEach } from 'vitest';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import { makeServer } from '../server/index.ts';
import { LootService, MemoryJournal } from '../server/loot/service.ts';
import { OfflineVault } from '../src/offlineVault.ts';
import { DropBook } from '../src/ui/dropCore.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { World } from '../shared/sim/world.ts';
import { InputLog } from '../shared/sim/input.ts';
import { NINJA_HUNT_RULESET, NINJA_RULESET, tuningHash } from '../shared/sim/ruleset.ts';
import { parseLoadout } from '../shared/sim/loadout.ts';
import { killsOf } from '../shared/rules/validate.ts';
import { offlineRoll, runPayout } from '../shared/rules/payout.ts';
import { LOOT_CAPS, type LootItem } from '../shared/rules/loot.ts';
import { vaultOk, type Vault } from '../shared/rules/vault.ts';
import { TICK } from '../shared/data/tuning.ts';
import { Bot } from './bot.ts';

type Got = { k: string; id?: string; classId?: string; rarity?: string; n?: number };
const key = (i: Got) => (i.k === 'wpn' ? `wpn:${i.classId}:${i.rarity}` : `${i.k}:${i.id}`);
const tally = (list: readonly Got[]) => { const t: Record<string, number> = {}; for (const i of list) t[key(i)] = (t[key(i)] ?? 0) + (i.k === 'wpn' ? 1 : i.n!); return t; };
/** everything the player holds: bag stacks + mailed stacks + every weapon (bag, mail or equipped) */
const holdings = (v: Vault) => tally([
  ...(v.bag.filter((s) => s && s.k !== 'wpn') as unknown as Got[]),
  ...(v.mail.map((m) => m.item).filter((i) => i.k !== 'wpn') as unknown as Got[]),
  ...Object.values(v.weapons).map((w) => ({ k: 'wpn', classId: w.classId, rarity: w.rarity })),
]);
const gained = (before: Vault, after: Vault) => {
  const a = holdings(before), b = holdings(after), out: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = (b[k] ?? 0) - (a[k] ?? 0); if (d) out[k] = d; }
  return out;
};
/** the rule team A asks for, on one result and the vault around it */
function paidOnce(res: { items: LootItem[]; bag: Got[]; mailed: Got[]; reward: { gold: number; exp: number } }, before: Vault, after: Vault) {
  expect(tally([...res.bag, ...res.mailed])).toEqual(tally(res.items as unknown as Got[]));
  expect(gained(before, after)).toEqual(tally(res.items as unknown as Got[]));
  expect(after.gold - before.gold).toBe(res.reward.gold);
  expect(after.exp - before.exp).toBe(res.reward.exp);
  expect(vaultOk(after)).toBe(true);
}

// ---------------------------------------------------------------- through the server
const SECRET = 'cd'.repeat(32);
class FixedJournal extends MemoryJournal { override secret() { return SECRET; } }
const TOKEN = 'tok_test_player_0007';
const variant = () => ({ dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' });
const rigs: { srv: http.Server; svc: LootService }[] = [];
afterEach(async () => { for (const r of rigs.splice(0)) { await new Promise((ok) => r.srv.close(ok)); r.svc.close(); } });
/** `full` = a player whose 24 bag slots are already taken, so a new payout goes to the mailbox */
async function rig(full = false) {
  const clock = { t: 1_700_000_000_000 };
  const journal = new FixedJournal();
  if (full) {
    const pid = 'p' + crypto.createHmac('sha256', SECRET).update('pid|' + TOKEN).digest('hex').slice(0, 32);
    journal.recs = [
      { t: 'open', pid, runId: 'fill', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
      { t: 'close', pid, runId: 'fill', at: 0, verified: true, reward: { rank: 'C', gold: 0, exp: 0 }, items: Array.from({ length: 24 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })) },
    ];
  }
  const svc = new LootService(journal, { now: () => clock.t, seed: () => 1, minFreeBytes: 0 });
  const srv = makeServer({ loot: svc, now: () => clock.t, rateMax: 100_000 });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  rigs.push({ srv, svc });
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  const call = async (p: string, b?: unknown) => {
    const res = await fetch(base + p, { method: b === undefined ? 'GET' : 'POST', body: b === undefined ? undefined : JSON.stringify(b), headers: { 'x-synes-token': TOKEN } });
    return { status: res.status, body: await res.json() as any };
  };
  const start = () => call('/api/run/start', { variant: variant(), rulesetVersion: NINJA_RULESET, tuningHash: tuningHash(NINJA_RULESET) });
  const finish = (runId: string, log: InputLog) => { clock.t += Math.ceil(log.ticks * TICK * 1000) + 5000; return call('/api/run/finish', { runId, log: log.data }); };
  const vault = async (): Promise<Vault> => (await call('/api/vault')).body.vault;
  return { start, finish, vault };
}
/** the client: the test bot plays the ticket's world; `leaveAt` = kills after which the player leaves; `lose` = stand still until down, then leave */
function play(ticket: { seed: number; loadout: unknown }, o: { leaveAt?: number; lose?: boolean } = {}) {
  const w = createWorld(ticket.seed, variant() as never, NINJA_RULESET, parseLoadout(ticket.loadout)) as NinjaWorld, bot = new Bot(1), log = new InputLog();
  let kills = 0, still = false, down = false;
  while (!w.finished && !down && w.tick < 30 * 60 * 12) {
    const i = still ? { mx: 0, mz: 0, b: 0 } : bot.think(w);
    log.push(i);
    for (const e of w.step(i)) { if (e.t === 'death') kills++; if (e.t === 'player-down') down = true; }
    if (o.lose && kills >= 3) still = true; // next to the pack: standing still, the monsters win
    if (o.leaveAt !== undefined && kills >= o.leaveAt) break;
    if (!o.lose) down = false; // a fall on the way to a win does not end the run
  }
  return { w, log, down };
}

describe('team A 2026-12-10 §3.6: a run pays exactly once (server)', () => {
  it('a full bag: everything goes to the mailbox, items = bag + mail, once', async () => {
    const r = await rig(true), s = await r.start();
    const { log } = play(s.body);
    const before = await r.vault();
    const first = await r.finish(s.body.runId, log), again = await r.finish(s.body.runId, log);
    expect(first.body.mailed.length).toBeGreaterThan(0);
    expect(again.body.repeat).toBe(true);
    paidOnce(again.body, before, await r.vault());
  }, 90_000);

  for (const [name, how] of [['boss win', {}], ['lost the fight, then left', { lose: true }], ['left early', { leaveAt: 3 }]] as const) {
    it(`${name}: items = bag + mail, once; a lost reply, 3 re-checks and reopening add nothing`, async () => {
      const r = await rig(), s = await r.start();
      expect(s.status).toBe(200);
      const { w, log, down } = play(s.body, how);
      if (name === 'boss win') expect(w.victory).toBe(true); else expect(w.victory).toBe(false);
      if (name === 'lost the fight, then left') expect(down).toBe(true);
      const before = await r.vault();
      await r.finish(s.body.runId, log); // the reply is lost: the client never reads it
      const again = await r.finish(s.body.runId, log); // "ตรวจอีกครั้ง" with the same run id
      expect(again.status).toBe(200);
      expect(again.body).toMatchObject({ verified: true, repeat: true });
      const after = await r.vault();
      paidOnce(again.body, before, after);
      expect(again.body.items.some((i: LootItem) => i.k === 'mat' && i.id === 'prism_horn_fragment')).toBe(name === 'boss win');
      for (let n = 0; n < 3; n++) {
        const more = await r.finish(s.body.runId, n === 2 ? new InputLog() : log); // re-checked, reopened, even with an empty log
        expect(more.body.items).toEqual(again.body.items);
        expect(await r.vault()).toEqual(after);
      }
    }, 90_000);
  }
});

// ---------------------------------------------------------------- the trial vault in the browser
class MapStore { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
function playTrial(seed: number, loadout: unknown, o: { leaveAt?: number; onDeath?: (w: World, id: number) => void; onTick?: (w: World) => void } = {}): World {
  const w = createWorld(seed, variant() as never, NINJA_HUNT_RULESET, loadout as never), bot = new Bot(1);
  while (!w.finished && w.tick < 30 * 60 * 8) {
    for (const e of w.step(bot.think(w))) if (e.t === 'death') o.onDeath?.(w, e.id);
    o.onTick?.(w);
    if (o.leaveAt !== undefined && w.kills >= o.leaveAt) break;
  }
  return w;
}

describe('team A 2026-12-10 §3.6: a run pays exactly once (trial vault)', () => {
  it('boss win: items = bag + mail, once; reopening and a page reload add nothing', () => {
    const store = new MapStore(), ov = new OfflineVault(store);
    const t = ov.startRun(variant() as never, NINJA_HUNT_RULESET, 7);
    const w = playTrial(7, t.loadout);
    expect(w.victory).toBe(true);
    const before = ov.view().vault;
    const res = ov.finishRun(t.runId, w) as any;
    const after = ov.view().vault;
    paidOnce(res, before, after);
    expect(ov.finishRun(t.runId, w)).toMatchObject({ repeat: true, items: res.items, bag: res.bag, mailed: res.mailed });
    expect(ov.view().vault).toEqual(after);
    const reloaded = new OfflineVault(store);
    expect(reloaded.finishRun(t.runId, w)).toMatchObject({ repeat: true, items: res.items });
    expect(reloaded.view().vault).toEqual(after);
  }, 90_000);

  it('the 46th fall and later give nothing more: 45 drop rights, and the total still lands once', () => {
    const ov = new OfflineVault(new MapStore());
    const t = ov.startRun(variant() as never, NINJA_HUNT_RULESET, 3);
    const w = playTrial(3, t.loadout, { leaveAt: 6 });
    // the hunt brings monsters back: add falls of the same spawns to the world's fall log until the run has 50
    const seen = [...w.killLog];
    expect(seen.length).toBeGreaterThanOrEqual(6);
    while (w.killLog.length < 50) w.killLog.push(seen[w.killLog.length % seen.length]);
    const kills = killsOf(w, NINJA_HUNT_RULESET);
    expect(kills.length).toBe(50);
    const before = ov.view().vault;
    const res = ov.finishRun(t.runId, w) as any;
    paidOnce(res, before, ov.view().vault);
    expect(res.items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: LOOT_CAPS.killsPerRun });
    expect(res.cut.falls).toBe(50 - LOOT_CAPS.killsPerRun);
    const roll = (r: Parameters<typeof offlineRoll>[1], table: Parameters<typeof offlineRoll>[2]) => offlineRoll(3, r, table);
    const with45 = runPayout(w.summary(), kills.slice(0, 45), 'knight', NINJA_HUNT_RULESET, roll);
    const with46 = runPayout(w.summary(), kills.slice(0, 46), 'knight', NINJA_HUNT_RULESET, roll);
    expect(with46.items).toEqual(with45.items);
    expect(res.items).toEqual(with45.items);
  }, 90_000);

  it('the "?" pouches have no say: drawn, hidden, expired or never made, the same run pays the same', () => {
    const run = (pouches: boolean) => {
      const ov = new OfflineVault(new MapStore());
      const t = ov.startRun(variant() as never, NINJA_HUNT_RULESET, 11);
      const book = new DropBook();
      let made = 0;
      const w = playTrial(11, t.loadout, pouches ? {
        onDeath: (world, id) => { const a = world.actors.find((x) => x.id === id)!; if (a.kind !== 'prismback' && book.fall(a.x, a.z, world.tick, `${id}#${book.falls}`)) made++; },
        onTick: (world) => book.prune((world.tick * 1000) / 30), // every pouch runs out 1.2 s after its fall
      } : {});
      return { made, res: ov.finishRun(t.runId, w) as any, vault: ov.view().vault };
    };
    const on = run(true), off = run(false);
    expect(on.made).toBeGreaterThan(0);
    expect(on.res.items).toEqual(off.res.items);
    expect(on.res.reward).toEqual(off.res.reward);
    expect(on.vault).toEqual(off.vault);
  }, 90_000);
});
