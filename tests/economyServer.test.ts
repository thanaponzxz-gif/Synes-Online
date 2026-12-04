// DES-039 (team B for team A, economy meeting 2026-12-04): the server side of the economy, through the real HTTP server.
// Step A (bug of DES-037 on the DES-038 hunt stage): one drop right per monster FALL (a monster that stands up again and falls again
// gives again), the 45-fall cap and the monster-weapon cap per run, an operation id that comes back with another move is refused, and
// the journal keeps what each priced move did so a replay rebuilds the same vault whatever the tables say later.
// Step B: junk by the kind of each fall, and selling junk (only junk) as a server move. Step C: the level (no power, server-side). Step D: the shop (buy materials only, level-gated by the server).
import { describe, it, expect, afterEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import { makeServer } from '../server/index.ts';
import { FileJournal, LootService, MemoryJournal, type Rec } from '../server/loot/service.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { NINJA_HUNT_RULESET, NINJA_RULESET, levelFor, tuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { parseLoadout } from '../shared/sim/loadout.ts';
import { JUNK_TABLE, KIND_JUNK, LOOT_CAPS, MOB_WEAPON_TABLE, pickWeighted, type LootItem } from '../shared/rules/loot.ts';
import { allJunkLines, junkCount, matCount, vaultOk, type Vault } from '../shared/rules/vault.ts';
import { LEVEL_EXP, PRICES, PRICE_VER, levelOf } from '../shared/rules/economy.ts';
import { TICK } from '../shared/data/tuning.ts';
import { Bot } from './bot.ts';

const SECRET = 'cd'.repeat(32);
class FixedJournal extends MemoryJournal { override secret() { return SECRET; } }
const TOKEN = 'tok_economy_player_01';
const pidOf = (t: string) => 'p' + crypto.createHmac('sha256', SECRET).update('pid|' + t).digest('hex').slice(0, 32);
const hmac = (m: string) => crypto.createHmac('sha256', SECRET).update(m).digest().readUIntBE(0, 6);
const variant = (cls = 'knight') => ({ dodgeCdTicks: 17, start: 'normal', combatClass: cls });

interface Rig { base: string; clock: { t: number }; svc: LootService; srv: http.Server }
const rigs: Rig[] = [];
afterEach(async () => { for (const r of rigs.splice(0)) { await new Promise((ok) => r.srv.close(ok)); r.svc.close(); } });
async function rig(journal: MemoryJournal | FileJournal = new FixedJournal()): Promise<Rig> {
  const clock = { t: 1_700_000_000_000 };
  const svc = new LootService(journal, { now: () => clock.t, seed: () => 3, minFreeBytes: 0 });
  const srv = makeServer({ loot: svc, now: () => clock.t, rateMax: 100_000 });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const r = { base: `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, clock, svc, srv };
  rigs.push(r);
  return r;
}
async function drop(r: Rig) { await new Promise((ok) => r.srv.close(ok)); r.svc.close(); rigs.splice(rigs.indexOf(r), 1); }
const call = async (r: Rig, p: string, b?: unknown, token: string | null = TOKEN) => {
  const res = await fetch(r.base + p, { method: b === undefined ? 'GET' : 'POST', body: b === undefined ? undefined : JSON.stringify(b), headers: token ? { 'x-synes-token': token } : {} });
  return { status: res.status, body: await res.json() as any };
};
const start = (r: Rig, ruleset: Ruleset = NINJA_HUNT_RULESET, cls = 'knight') => call(r, '/api/run/start', { variant: variant(cls), rulesetVersion: ruleset, tuningHash: tuningHash(ruleset) });
const finish = (r: Rig, runId: string, log: InputLog) => { r.clock.t += Math.ceil(log.ticks * TICK * 1000) + 5000; return call(r, '/api/run/finish', { runId, log: log.data }); };
const vaultOf = async (r: Rig): Promise<Vault> => (await call(r, '/api/vault')).body.vault;
const opId = (n: number | string) => 'op_' + String(n).padStart(8, '0');

/** the client: the bot plays the ticket's world to the end (or stops), counting the field-enemy falls it saw */
function play(ticket: { seed: number; loadout: unknown }, ruleset: Ruleset = NINJA_HUNT_RULESET, o: { stopAfterKills?: number } = {}) {
  const w = createWorld(ticket.seed, variant() as never, ruleset, parseLoadout(ticket.loadout)) as NinjaWorld, bot = new Bot(1), log = new InputLog();
  const falls: number[] = [];
  while (!w.finished && w.tick < 30 * 60 * 8) {
    const i = bot.think(w); log.push(i);
    for (const e of w.step(i)) if (e.t === 'death' && e.id !== w.boss.id && e.id !== w.player.id) falls.push(e.id);
    if (o.stopAfterKills !== undefined && falls.length >= o.stopAfterKills) break;
  }
  return { w, log, falls };
}

describe('DES-039 step A: one drop right per fall on the hunt stage (ninja-roam-2)', () => {
  it('a whole hunt run: every fall is its own right (s<i>#<n>), keyed per fall in the HMAC, with the caps applied', async () => {
    const r = await rig();
    const s = await start(r);
    expect(s.status).toBe(200);
    expect(s.body.loot).toBe(true);
    const { w, log, falls } = play(s.body);
    expect(w.victory).toBe(true);
    expect(falls.length).toBeGreaterThanOrEqual(30); // the gate needs 30
    const f = await finish(r, s.body.runId, log);
    expect(f.status).toBe(200);
    const kills: string[] = f.body.kills;
    expect(kills.at(-1)).toBe('boss');
    expect(kills.length - 1).toBe(falls.length); // every fall, not "dead at the end"
    expect(new Set(kills).size).toBe(kills.length); // each fall its own key
    expect(kills.some((k) => /#[2-9]$/.test(k))).toBe(true); // some monster fell twice or more: before DES-039 that gave nothing
    for (const k of kills.slice(0, -1)) expect(k).toMatch(/^s\d+#\d+$/);
    // the rights: the first 45 falls + the boss; the rolls are HMAC(player | run | s<i>#<n> | table)
    const pid = pidOf(TOKEN), mobKeys = kills.slice(0, -1).slice(0, LOOT_CAPS.killsPerRun);
    const items = f.body.items as LootItem[];
    expect(items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: mobKeys.length });
    const rolled = mobKeys.map((k) => pickWeighted(MOB_WEAPON_TABLE, hmac(`loot|${pid}|${s.body.runId}|${k}|mob`) % 10000)).filter((x) => x);
    const mobWeapons = items.filter((i) => i.k === 'wpn').slice(0, -1);
    expect(mobWeapons.length).toBe(Math.min(rolled.length, LOOT_CAPS.mobWeaponsPerRun));
    const cutW = Math.max(0, rolled.length - LOOT_CAPS.mobWeaponsPerRun), cutF = Math.max(0, falls.length - LOOT_CAPS.killsPerRun);
    if (cutW || cutF) expect(f.body.cut).toEqual({ falls: cutF, weapons: cutW }); else expect(f.body.cut).toBeUndefined();
    const v = await vaultOf(r);
    expect(matCount(v, 'dewlight_shard')).toBe(mobKeys.length);
    expect(vaultOk(v)).toBe(true);
  }, 120_000);

  it('a monster felled twice gives twice (two keys, two rolls); leaving early pays only the falls that happened', async () => {
    const r = await rig();
    const s = await start(r);
    const { log, falls } = play(s.body, NINJA_HUNT_RULESET, { stopAfterKills: 24 }); // well past the first respawns
    const f = await finish(r, s.body.runId, log);
    expect(f.status).toBe(200);
    expect(f.body.summary.victory).toBe(false);
    expect(f.body.kills.length).toBe(falls.length);
    const twice = (f.body.kills as string[]).filter((k) => k.endsWith('#2'));
    expect(twice.length).toBeGreaterThan(0);
    const base = twice[0].split('#')[0];
    expect(f.body.kills).toContain(base + '#1');
    expect(f.body.items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: falls.length });
  }, 120_000);

  it('ninja-roam-1 keeps its old answer exactly: one entry per dead spawn, spawn order, the old keys', async () => {
    const r = await rig();
    const s = await start(r, NINJA_RULESET);
    const { log } = play(s.body, NINJA_RULESET);
    const f = await finish(r, s.body.runId, log);
    expect(f.body.kills).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'boss']);
    const pid = pidOf(TOKEN);
    const rolled = ['s0', 's1', 's2', 's3', 's4', 's5'].map((k) => pickWeighted(MOB_WEAPON_TABLE, hmac(`loot|${pid}|${s.body.runId}|${k}|mob`) % 10000)).filter((x) => x);
    expect((f.body.items as LootItem[]).filter((i) => i.k === 'wpn').length).toBe(rolled.length + 1);
  }, 120_000);
});

describe('DES-039 step A: an operation id belongs to one move', () => {
  it('the same id with another move is refused (409) and does nothing; the same move again is the old answer; a restart keeps both', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'synes-econ-'));
    try {
      const pid = pidOf(TOKEN);
      fs.writeFileSync(path.join(dir, 'secret.key'), SECRET);
      fs.writeFileSync(path.join(dir, 'journal.jsonl'), [
        { t: 'open', pid, runId: 'seed-run', seed: 1, variant: variant(), ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
        { t: 'close', pid, runId: 'seed-run', at: 0, verified: true, reward: { rank: 'S', gold: 1000, exp: 0 }, items: [{ k: 'mat', id: 'dewlight_shard', n: 200 }, { k: 'mat', id: 'prism_horn_fragment', n: 40 }] },
      ].map((x) => JSON.stringify(x)).join('\n') + '\n');
      let r = await rig(new FileJournal(dir));
      const uid = (await vaultOf(r)).equipped.knight!;
      const a = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid, plus: 0 } });
      expect(a.body.result).toMatchObject({ ok: true, plus: 1 });
      const before = await vaultOf(r);
      const other = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'unequip', classId: 'knight' } });
      expect(other.status).toBe(409);
      expect(other.body.error).toBe('op-id-reused');
      const changed = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid, plus: 1 } }); // same kind, another payload
      expect(changed.status).toBe(409);
      expect(await vaultOf(r)).toEqual(before);
      const same = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid, plus: 0 } });
      expect(same.body).toMatchObject({ repeat: true, result: a.body.result });
      await drop(r);
      r = await rig(new FileJournal(dir)); // restart: the ids and their moves come back from the journal
      expect((await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'unequip', classId: 'knight' } })).status).toBe(409);
      expect((await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid, plus: 0 } })).body.repeat).toBe(true);
      expect(await vaultOf(r)).toEqual(before);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);
});

describe('DES-039 step A: the journal keeps what a priced move did', () => {
  const pid = pidOf(TOKEN);
  const seedRecs = (gold = 1000): Rec[] => [
    { t: 'open', pid, runId: 'seed-run', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
    { t: 'close', pid, runId: 'seed-run', at: 0, verified: true, reward: { rank: 'S', gold, exp: 0 }, items: [{ k: 'mat', id: 'dewlight_shard', n: 200 }, { k: 'mat', id: 'prism_horn_fragment', n: 40 }] },
  ];

  it('a new upgrade record holds the roll, the table version and the cost it paid', async () => {
    const j = new FixedJournal(); j.recs = seedRecs();
    const r = await rig(j);
    const uid = (await vaultOf(r)).equipped.knight!;
    const up = await call(r, '/api/vault/op', { opId: opId(7), op: { kind: 'upgrade', uid, plus: 0, ver: 1 } });
    expect(up.body.result).toMatchObject({ ok: true, cost: { dew: 3, horn: 0, gold: 20 } });
    const rec = j.recs.at(-1) as Extract<Rec, { t: 'op' }>;
    expect(rec).toMatchObject({ t: 'op', opId: opId(7), ver: 1, roll: hmac(`upgrade|${pid}|${opId(7)}`) % 100, fx: { k: 'upgrade', uid, from: 0, cost: { dew: 3, horn: 0, gold: 20 } } });
  });

  it('a replay applies the recorded cost, not today\'s table (a later table change rewrites nothing)', async () => {
    const j = new FixedJournal();
    // as if an older table had made +1 cost 5 shards / 25 gold and that try was recorded
    j.recs = [...seedRecs(), { t: 'op', pid, opId: opId(1), op: { kind: 'upgrade', uid: 'w1', plus: 0 }, roll: 0, ver: 99, fx: { k: 'upgrade', uid: 'w1', from: 0, success: true, cost: { dew: 5, horn: 0, gold: 25 } }, at: 0 }];
    const r = await rig(j);
    const v = await vaultOf(r);
    expect(v.weapons.w1.plus).toBe(1);
    expect(matCount(v, 'dewlight_shard')).toBe(195); // not 197 (today's +1 = 3 shards)
    expect(v.gold).toBe(975); // not 980
  });

  it('a record from before DES-039 (no fx) replays with table version 1, exactly as it did', async () => {
    const j = new FixedJournal();
    j.recs = [...seedRecs(), { t: 'op', pid, opId: opId(1), op: { kind: 'upgrade', uid: 'w1', plus: 0 }, roll: 50, at: 0 }];
    const r = await rig(j);
    const v = await vaultOf(r);
    expect(v.weapons.w1.plus).toBe(1);
    expect(matCount(v, 'dewlight_shard')).toBe(197);
    expect(v.gold).toBe(980);
  });

  it('a client showing another table version is refused with nothing taken and the id left unused', async () => {
    const j = new FixedJournal(); j.recs = seedRecs();
    const r = await rig(j);
    const uid = (await vaultOf(r)).equipped.knight!, before = await vaultOf(r);
    const stale = await call(r, '/api/vault/op', { opId: opId(2), op: { kind: 'upgrade', uid, plus: 0, ver: 2 } });
    expect(stale.body.result).toEqual({ ok: false, error: 'stale-price' });
    expect(await vaultOf(r)).toEqual(before);
    expect(j.recs.length).toBe(2);
    const ok = await call(r, '/api/vault/op', { opId: opId(2), op: { kind: 'upgrade', uid, plus: 0, ver: 1 } }); // the id was not used
    expect(ok.body.result.ok).toBe(true);
  });

  it('a full replay of a busy journal gives the very same vault (memory -> new service)', async () => {
    const j = new FixedJournal(); j.recs = seedRecs(5000);
    const r = await rig(j);
    const uid = (await vaultOf(r)).equipped.knight!;
    for (let i = 0, plus = 0; i < 12 && plus < 6; i++) {
      const res = (await call(r, '/api/vault/op', { opId: opId(100 + i), op: { kind: 'upgrade', uid, plus, ver: 1 } })).body.result;
      if (res.ok) plus = res.plus;
    }
    await call(r, '/api/vault/op', { opId: opId(200), op: { kind: 'unequip', classId: 'knight' } });
    const live = await vaultOf(r);
    const again = new LootService(Object.assign(new FixedJournal(), { recs: j.recs.slice() }));
    expect(again.view(pid).vault).toEqual(live);
    again.close();
  });
});

describe('DES-039 step B: junk from the hunt and selling through the server', () => {
  const pid = pidOf(TOKEN);
  const stockRecs = (): Rec[] => [
    { t: 'open', pid, runId: 'seed-run', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
    { t: 'close', pid, runId: 'seed-run', at: 0, verified: true, reward: { rank: 'B', gold: 10, exp: 0 }, items: [{ k: 'mat', id: 'dewlight_shard', n: 5 }, { k: 'junk', id: 'faint_spore', n: 20 }, { k: 'junk', id: 'dull_thorn', n: 4 }, { k: 'junk', id: 'chipped_bell', n: 2 }] },
  ];
  const sell = (r: Rig, id: string | number, lines: unknown, priceVer: unknown = PRICE_VER, extra: Record<string, unknown> = {}) => call(r, '/api/vault/op', { opId: opId(id), op: { kind: 'sell', lines, priceVer, ...extra } });

  it('a hunt run gives junk by the kind of each fall, rolled per fall with its own key; the dewlight shard is still one per fall', async () => {
    const r = await rig();
    const s = await start(r);
    const { log, falls } = play(s.body);
    const f = await finish(r, s.body.runId, log);
    const items = f.body.items as LootItem[], kills = (f.body.kills as string[]).filter((k) => k !== 'boss').slice(0, LOOT_CAPS.killsPerRun);
    expect(items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: Math.min(falls.length, LOOT_CAPS.killsPerRun) });
    const spawns = levelFor(NINJA_HUNT_RULESET).spawns, want = new Map<string, number>();
    for (const k of kills) {
      const j = pickWeighted(JUNK_TABLE, hmac(`loot|${pid}|${s.body.runId}|${k}|junk`) % 10000);
      const id = j === 'kind' ? KIND_JUNK[spawns[Number(/^s(\d+)/.exec(k)![1])].kind] : j;
      if (id) want.set(id, (want.get(id) ?? 0) + 1);
    }
    const got = new Map(items.filter((i) => i.k === 'junk').map((i) => [(i as { id: string }).id, (i as { n: number }).n]));
    expect(got).toEqual(want);
    expect([...got.values()].reduce((a, b) => a + b, 0)).toBeGreaterThan(5); // ~half of the falls give junk
  }, 120_000);

  it('sell: the server works the gold out from its own price list; the junk leaves the bag; the record keeps lines, gold and version', async () => {
    const j = new FixedJournal(); j.recs = stockRecs();
    const r = await rig(j);
    const lines = [{ id: 'faint_spore', n: 20 }, { id: 'dull_thorn', n: 4 }, { id: 'chipped_bell', n: 2 }];
    const want = 20 * PRICES.sell.faint_spore + 4 * PRICES.sell.dull_thorn + 2 * PRICES.sell.chipped_bell;
    const res = await sell(r, 1, lines, PRICE_VER, { gold: 99999, price: 1000 }); // a price / gold from the client is ignored
    expect(res.status).toBe(200);
    expect(res.body.result).toEqual({ ok: true, kind: 'sell', lines, gold: want });
    expect(res.body.vault.gold).toBe(10 + want);
    expect(allJunkLines(res.body.vault)).toEqual([]);
    expect(matCount(res.body.vault, 'dewlight_shard')).toBe(5);
    expect(j.recs.at(-1)).toMatchObject({ t: 'op', op: { kind: 'sell', lines, priceVer: PRICE_VER }, ver: PRICE_VER, fx: { k: 'sell', lines, gold: want } });
    const again = await sell(r, 1, lines);
    expect(again.body).toMatchObject({ repeat: true, result: res.body.result });
    expect(again.body.vault.gold).toBe(10 + want); // not paid twice
  });

  it('refused, nothing changed: a material or a weapon (slice 1 sells junk only), more than held, a stale price version, a bad shape', async () => {
    const j = new FixedJournal(); j.recs = stockRecs();
    const r = await rig(j);
    const v0 = await vaultOf(r), wuid = v0.equipped.knight!;
    expect((await sell(r, 2, [{ id: 'dewlight_shard', n: 1 }])).body.result).toEqual({ ok: false, error: 'not-for-sale' });
    expect((await sell(r, 3, [{ id: wuid, n: 1 }])).body.result).toEqual({ ok: false, error: 'not-for-sale' });
    expect((await sell(r, 4, [{ id: 'faint_spore', n: 21 }])).body.result).toEqual({ ok: false, error: 'not-enough' });
    expect((await sell(r, 5, [{ id: 'faint_spore', n: 1 }], PRICE_VER + 1)).body.result).toEqual({ ok: false, error: 'stale-price' });
    expect((await sell(r, 6, [{ id: 'faint_spore', n: -3 }])).status).toBe(422);
    expect((await sell(r, 7, [{ id: 'faint_spore', n: 1 }], '1')).status).toBe(422);
    expect((await sell(r, 8, 'all')).status).toBe(422);
    expect(await vaultOf(r)).toEqual(v0);
    expect(j.recs.length).toBe(2);
  });

  it('no selling while a run is open (409); after the run closes it works', async () => {
    const j = new FixedJournal(); j.recs = stockRecs();
    const r = await rig(j);
    const s = await start(r);
    const blocked = await sell(r, 9, [{ id: 'chipped_bell', n: 1 }]);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toBe('run-open');
    await finish(r, s.body.runId, new InputLog());
    expect((await sell(r, 9, [{ id: 'chipped_bell', n: 1 }])).body.result).toMatchObject({ ok: true, gold: PRICES.sell.chipped_bell });
  });

  it('a replay pays what the record says, not today\'s price list', async () => {
    const j = new FixedJournal();
    j.recs = [...stockRecs(), { t: 'op', pid, opId: opId(1), op: { kind: 'sell', lines: [{ id: 'faint_spore', n: 10 }], priceVer: 77 }, ver: 77, fx: { k: 'sell', lines: [{ id: 'faint_spore', n: 10 }], gold: 3 }, at: 0 }];
    const r = await rig(j);
    const v = await vaultOf(r);
    expect(v.gold).toBe(13);
    expect(junkCount(v, 'faint_spore')).toBe(10);
  });
});

describe('DES-039 step C: the level, worked out by the server', () => {
  it('an empty run (opened and closed, nothing felled) gives 0 EXP and 0 gold; the vault EXP does not move', async () => {
    const r = await rig();
    for (let i = 0; i < 3; i++) {
      const s = await start(r);
      const f = await finish(r, s.body.runId, new InputLog());
      expect(f.status).toBe(200);
      expect(f.body.reward).toEqual({ rank: 'C', gold: 0, exp: 0 });
      expect(f.body.level).toEqual({ from: 1, to: 1 });
    }
    expect((await vaultOf(r)).exp).toBe(0);
  });

  it('a won run: the vault EXP grows by the run EXP, the view carries the server level, the result says the level-up', async () => {
    const r = await rig();
    const s = await start(r, NINJA_RULESET);
    const { log, w } = play(s.body, NINJA_RULESET);
    expect(w.victory).toBe(true);
    const f = await finish(r, s.body.runId, log);
    expect(f.body.reward.exp).toBeGreaterThanOrEqual(300);
    expect(f.body.level).toEqual({ from: 1, to: 2 });
    const view = (await call(r, '/api/vault')).body;
    expect(view.vault.exp).toBe(f.body.reward.exp);
    expect(view.level).toEqual(levelOf(f.body.reward.exp));
    const again = await finish(r, s.body.runId, log); // the repeat answer keeps the same level line
    expect(again.body.level).toEqual({ from: 1, to: 2 });
  }, 120_000);

  it('a level sent by the client counts for nothing (start / finish / vault op)', async () => {
    const r = await rig();
    const s = await call(r, '/api/run/start', { variant: variant(), rulesetVersion: NINJA_HUNT_RULESET, tuningHash: tuningHash(NINJA_HUNT_RULESET), level: 5, exp: 99999 });
    expect(s.status).toBe(200);
    const f = await call(r, '/api/run/finish', { runId: s.body.runId, log: [], level: 5, exp: 99999, reward: { exp: 99999 } });
    expect(f.body.reward.exp).toBe(0);
    const v = (await call(r, '/api/vault')).body;
    expect(v.vault.exp).toBe(0); expect(v.level.lv).toBe(1);
  });

  it('the level gives no power: two players, different levels, the same run replays to the same damage and the same loadout', async () => {
    const pidA = pidOf(TOKEN), tokB = 'tok_economy_player_02', pidB = pidOf(tokB);
    const j = new FixedJournal();
    j.recs = [ // A is Lv5 (5000 EXP), B is Lv1; neither has a weapon worn but the starter
      { t: 'open', pid: pidA, runId: 'a0', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
      { t: 'close', pid: pidA, runId: 'a0', at: 0, verified: true, reward: { rank: 'S', gold: 0, exp: 5000 }, items: [] },
    ];
    const r = await rig(j);
    const sa = await start(r, NINJA_RULESET);
    const sb = await call(r, '/api/run/start', { variant: variant(), rulesetVersion: NINJA_RULESET, tuningHash: tuningHash(NINJA_RULESET) }, tokB);
    expect((await call(r, '/api/vault')).body.level.lv).toBe(5);
    expect((await call(r, '/api/vault', undefined, tokB)).body.level.lv).toBe(1);
    expect({ ...sa.body.loadout.weapon, uid: '' }).toEqual({ ...sb.body.loadout.weapon, uid: '' }); // same starter, no level in the loadout
    expect(sa.body.pct).toBe(sb.body.pct);
    const { log } = play({ seed: sa.body.seed, loadout: sa.body.loadout }, NINJA_RULESET);
    const fa = await finish(r, sa.body.runId, log);
    const fb = await call(r, '/api/run/finish', { runId: sb.body.runId, log: log.data }, tokB); // B plays A's very inputs on the same seed
    expect(fa.body.runDmg).toEqual(fb.body.runDmg);
    expect(fa.body.summary).toEqual(fb.body.summary);
    void pidB;
  }, 120_000);
});

describe('DES-039 step D: buying in the shop through the server', () => {
  const pid = pidOf(TOKEN);
  const recs = (gold: number, exp: number): Rec[] => [
    { t: 'open', pid, runId: 'seed-run', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
    { t: 'close', pid, runId: 'seed-run', at: 0, verified: true, reward: { rank: 'B', gold, exp }, items: [{ k: 'junk', id: 'faint_spore', n: 4 }] },
  ];
  const buy = (r: Rig, id: string | number, what: string, n: unknown, priceVer: unknown = PRICE_VER, extra: Record<string, unknown> = {}) => call(r, '/api/vault/op', { opId: opId(id), op: { kind: 'buy', id: what, n, priceVer, ...extra } });

  it('the server takes its own price (a price / gold / level from the client counts for nothing); the record keeps it', async () => {
    const j = new FixedJournal(); j.recs = recs(100, 0);
    const r = await rig(j);
    const res = await buy(r, 1, 'dewlight_shard', 5, PRICE_VER, { gold: 0, price: 0, level: 5, total: 1 });
    const cost = 5 * PRICES.buy.dewlight_shard!.gold;
    expect(res.body.result).toEqual({ ok: true, kind: 'buy', id: 'dewlight_shard', n: 5, gold: cost });
    expect(res.body.vault.gold).toBe(100 - cost);
    expect(matCount(res.body.vault, 'dewlight_shard')).toBe(5);
    expect(j.recs.at(-1)).toMatchObject({ t: 'op', op: { kind: 'buy', id: 'dewlight_shard', n: 5, priceVer: PRICE_VER }, ver: PRICE_VER, fx: { k: 'buy', id: 'dewlight_shard', n: 5, gold: cost } });
    expect((await buy(r, 1, 'dewlight_shard', 5)).body).toMatchObject({ repeat: true, vault: { gold: 100 - cost } }); // not twice
    expect((await buy(r, 1, 'dewlight_shard', 6)).status).toBe(409); // same id, another count
  });

  it('the level that opens an item is the server\'s, from the vault EXP: Lv1 cannot buy the horn fragment, Lv3 can', async () => {
    const lv = PRICES.buy.prism_horn_fragment!.lv;
    const r1 = await rig(Object.assign(new FixedJournal(), { recs: recs(500, LEVEL_EXP[lv - 1] - 1) }));
    expect((await buy(r1, 2, 'prism_horn_fragment', 1)).body.result).toEqual({ ok: false, error: 'locked' });
    expect((await vaultOf(r1)).gold).toBe(500);
    await drop(r1);
    const r3 = await rig(Object.assign(new FixedJournal(), { recs: recs(500, LEVEL_EXP[lv - 1]) }));
    expect((await buy(r3, 2, 'prism_horn_fragment', 1)).body.result).toMatchObject({ ok: true, gold: PRICES.buy.prism_horn_fragment!.gold });
  });

  it('refused, nothing changed: junk / weapons / potions / prototype names are not sold, too little gold, a full bag, a stale price list, bad counts', async () => {
    const j = new FixedJournal(); j.recs = recs(20, 0);
    const r = await rig(j);
    const v0 = await vaultOf(r);
    for (const what of ['faint_spore', v0.equipped.knight!, 'potion', 'toString', '__proto__', 'constructor']) expect((await buy(r, 'x' + what.length + what.slice(0, 3), what, 1)).body.result).toEqual({ ok: false, error: 'not-for-sale' });
    expect((await buy(r, 3, 'dewlight_shard', 3)).body.result).toEqual({ ok: false, error: 'not-enough' }); // 24 > 20
    expect((await buy(r, 4, 'dewlight_shard', 1, PRICE_VER + 1)).body.result).toEqual({ ok: false, error: 'stale-price' });
    for (const n of [0, 100, 1.5, '3', null]) expect((await buy(r, 'n' + String(n).replace('.', '_'), 'dewlight_shard', n)).status).toBe(422);
    expect(await vaultOf(r)).toEqual(v0);
    expect(j.recs.length).toBe(2);
    const full = new FixedJournal(); full.recs = [recs(1000, 0)[0], { ...recs(1000, 0)[1], items: Array.from({ length: 24 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })) } as Rec];
    const rf = await rig(full);
    expect((await buy(rf, 5, 'dewlight_shard', 1)).body.result).toEqual({ ok: false, error: 'no-room' });
  });

  it('no buying while a run is open (409)', async () => {
    const r = await rig(Object.assign(new FixedJournal(), { recs: recs(100, 0) }));
    await start(r);
    const b = await buy(r, 6, 'dewlight_shard', 1);
    expect(b.status).toBe(409);
    expect(b.body.error).toBe('run-open');
  });

  it('a replay pays what the record says (a later price change rewrites no vault)', async () => {
    const j = new FixedJournal();
    j.recs = [...recs(100, 0), { t: 'op', pid, opId: opId(1), op: { kind: 'buy', id: 'dewlight_shard', n: 4, priceVer: 9 }, ver: 9, fx: { k: 'buy', id: 'dewlight_shard', n: 4, gold: 2 }, at: 0 }];
    const v = await vaultOf(await rig(j));
    expect(v.gold).toBe(98); expect(matCount(v, 'dewlight_shard')).toBe(4);
  });
});
