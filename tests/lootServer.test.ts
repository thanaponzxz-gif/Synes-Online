// DES-037 slice 1 gate (§G "เกณฑ์slice1"), through the real HTTP server with a loot service:
// items once per monster / boss, finish twice / two tabs / retry add nothing, a full bag goes to the mailbox, a restart loses nothing,
// enhancement pity, the replay uses the run's weapon snapshot, the client can send no roll; plus the storage guards.
import { describe, it, expect, afterEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import { makeServer } from '../server/index.ts';
import { FileJournal, LootService, MemoryJournal, lootFromEnv, type Rec } from '../server/loot/service.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { NINJA_RULESET, tuningHash } from '../shared/sim/ruleset.ts';
import { parseLoadout } from '../shared/sim/loadout.ts';
import { pickWeighted, MOB_WEAPON_TABLE, type LootItem } from '../shared/rules/loot.ts';
import { matCount, vaultOk, type Vault } from '../shared/rules/vault.ts';
import { TICK } from '../shared/data/tuning.ts';
import { Bot } from './bot.ts';

const SECRET = 'ab'.repeat(32);
class FixedJournal extends MemoryJournal { override secret() { return SECRET; } }
const TOKEN = 'tok_test_player_0001', TOKEN2 = 'tok_test_player_0002';
const pidOf = (t: string) => 'p' + crypto.createHmac('sha256', SECRET).update('pid|' + t).digest('hex').slice(0, 32);
const hmac = (m: string) => crypto.createHmac('sha256', SECRET).update(m).digest().readUIntBE(0, 6);
const variant = (cls = 'knight') => ({ dodgeCdTicks: 17, start: 'normal', combatClass: cls });

interface Rig { base: string; clock: { t: number }; svc: LootService; srv: http.Server }
const rigs: Rig[] = [];
afterEach(async () => { for (const r of rigs.splice(0)) { await new Promise((ok) => r.srv.close(ok)); r.svc.close(); } });
async function rig(journal = new FixedJournal() as MemoryJournal | FileJournal, o: { minFreeBytes?: number; seed?: number } = {}): Promise<Rig> {
  const clock = { t: 1_700_000_000_000 };
  const svc = new LootService(journal, { now: () => clock.t, seed: () => o.seed ?? 1, minFreeBytes: o.minFreeBytes ?? 0 });
  const srv = makeServer({ loot: svc, now: () => clock.t, rateMax: 100_000 });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const r = { base: `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, clock, svc, srv };
  rigs.push(r);
  return r;
}
const call = async (r: Rig, p: string, b?: unknown, token: string | null = TOKEN) => {
  const res = await fetch(r.base + p, { method: b === undefined ? 'GET' : 'POST', body: b === undefined ? undefined : JSON.stringify(b), headers: token ? { 'x-synes-token': token } : {} });
  return { status: res.status, body: await res.json() as any };
};
const start = (r: Rig, cls = 'knight', token: string | null = TOKEN) => call(r, '/api/run/start', { variant: variant(cls), rulesetVersion: NINJA_RULESET, tuningHash: tuningHash(NINJA_RULESET) }, token);

/** the client: the world from the ticket (seed + the server's loadout), the test bot as the player */
function play(ticket: { seed: number; loadout: unknown }, cls = 'knight', o: { stopAfterKills?: number; dieAfterKills?: number } = {}) {
  const w = createWorld(ticket.seed, variant(cls) as never, NINJA_RULESET, parseLoadout(ticket.loadout)) as NinjaWorld, bot = new Bot(1), log = new InputLog();
  let kills = 0, idleFrom = -1, downs = 0;
  const hits: { amount: number; kind?: string }[] = [];
  while (!w.finished && w.tick < 30 * 60 * 12) {
    const i = idleFrom >= 0 ? { mx: 0, mz: 0, b: 0 } : bot.think(w);
    log.push(i);
    for (const e of w.step(i)) { if (e.t === 'death') kills++; if (e.t === 'player-down') { downs++; idleFrom = -1; } if (e.t === 'hit' && e.byPlayer) hits.push({ amount: e.amount, kind: e.sourceActionKind }); }
    if (o.dieAfterKills !== undefined && downs === 0 && idleFrom < 0 && kills >= o.dieAfterKills) idleFrom = w.tick; // stand still: the monsters win once
    if (o.stopAfterKills !== undefined && kills >= o.stopAfterKills) break;
  }
  return { w, log, hits };
}
const finish = (r: Rig, runId: string, log: InputLog, token: string | null = TOKEN) => { r.clock.t += Math.ceil(log.ticks * TICK * 1000) + 5000; return call(r, '/api/run/finish', { runId, log: log.data }, token); };
const vaultOf = async (r: Rig, token = TOKEN): Promise<Vault> => (await call(r, '/api/vault', undefined, token)).body.vault;
const opId = (n: number | string) => 'op_' + String(n).padStart(8, '0');

describe('DES-037 slice 1 through the server', () => {
  it('the first loop: 6 monsters -> 6 shards, boss win -> gold >= 120 + 3 fragments + a weapon; common +1 for 3 shards + 20 gold; the next run hits x1.02', async () => {
    const r = await rig();
    expect((await call(r, '/api/health')).body.loot).toBe('memory');
    const s1 = await start(r);
    expect(s1.status).toBe(200);
    expect(s1.body).toMatchObject({ loot: true, starter: true, pct: 0, loadout: { weapon: { classId: 'knight', rarity: 'common', plus: 0 } } });
    const { w, log } = play(s1.body);
    expect(w.victory).toBe(true);
    const f = await finish(r, s1.body.runId, log);
    expect(f.status).toBe(200);
    expect(f.body.verified).toBe(true);
    expect(f.body.kills).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'boss']);
    expect(f.body.items.slice(0, 2)).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 6 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 }]);
    const weapons = (f.body.items as LootItem[]).filter((i) => i.k === 'wpn');
    expect(weapons.at(-1)).toMatchObject({ classId: 'knight' }); // the boss always gives one
    expect(['rare', 'epic', 'legendary', 'relic']).toContain((weapons.at(-1) as { rarity: string }).rarity);
    // the rolls are the server's: HMAC of player | run | spawn | table, nothing from the client
    const pid = pidOf(TOKEN);
    const mobW = ['s0', 's1', 's2', 's3', 's4', 's5'].map((s) => pickWeighted(MOB_WEAPON_TABLE, hmac(`loot|${pid}|${s1.body.runId}|${s}|mob`) % 10000)).filter((x) => x);
    expect(weapons.length).toBe(mobW.length + 1);
    expect(f.body.reward.gold).toBeGreaterThanOrEqual(120); // the old formula, unchanged
    expect(f.body.runDmg).toEqual(w.run.dmg); // the server's whole-run numbers = the client's
    let v = await vaultOf(r);
    expect(matCount(v, 'dewlight_shard')).toBe(6); expect(matCount(v, 'prism_horn_fragment')).toBe(3);
    expect(v.gold).toBe(f.body.reward.gold); expect(v.exp).toBe(f.body.reward.exp);
    const starter = v.equipped.knight!;
    const up = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid: starter, plus: 0 } });
    expect(up.body.result).toMatchObject({ ok: true, success: true, plus: 1, cost: { dew: 3, horn: 0, gold: 20 } });
    v = up.body.vault;
    expect(matCount(v, 'dewlight_shard')).toBe(3); expect(v.gold).toBe(f.body.reward.gold - 20);
    const s2 = await start(r);
    expect(s2.body).toMatchObject({ starter: false, pct: 2, loadout: { weapon: { uid: starter, plus: 1 } } });
    const two = play(s2.body, 'knight', { stopAfterKills: 1 });
    expect(two.w.weaponPct).toBe(2);
    const wh = two.hits.filter((h) => h.kind !== 'echo_needle');
    expect(wh.length).toBeGreaterThan(2);
    for (const h of wh) expect(Math.abs((h.amount * 100) / 102 - Math.round((h.amount * 100) / 102))).toBeLessThan(1e-9); // every hit = a whole baseline number x 1.02
    expect(wh.some((h) => Math.abs(h.amount - 10.2) < 1e-9)).toBe(true); // the knight's first combo hit 10 -> 10.2
    expect(vaultOk(v)).toBe(true);
  }, 60_000);

  it('finish twice, a lost reply, a second tab: the same answer and no second payout', async () => {
    const r = await rig();
    const s = await start(r);
    const again = await start(r); // a second tab: one open run per player
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: 'run-open', runId: s.body.runId });
    const { log } = play(s.body);
    const a = await finish(r, s.body.runId, log);
    const before = await vaultOf(r);
    const b = await finish(r, s.body.runId, log); // the client resends (lost reply) or the other tab sends the same run
    expect(b.status).toBe(200);
    const { repeat, ...rest } = b.body;
    expect(repeat).toBe(true);
    expect(rest).toEqual(a.body);
    const c = await finish(r, s.body.runId, new InputLog()); // even with another log: the run is closed
    expect(c.body.items).toEqual(a.body.items);
    expect(await vaultOf(r)).toEqual(before);
    expect((await call(r, '/api/run/finish', { runId: s.body.runId, log: [] }, TOKEN2)).status).toBe(404); // not this player's run
  }, 60_000);

  it('a death and a retry give no second right: each monster once, the boss on the win', async () => {
    const r = await rig();
    const s = await start(r);
    const { w, log } = play(s.body, 'knight', { dieAfterKills: 3 });
    expect(w.stats.deaths).toBeGreaterThanOrEqual(1);
    expect(w.victory).toBe(true);
    const f = await finish(r, s.body.runId, log);
    expect(f.body.kills).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'boss']);
    expect(f.body.items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: 6 });
  }, 60_000);

  it('leaving early: only the monsters that really died, no boss items, the defeat gold; EXP per fall (DES-039 step C)', async () => {
    const r = await rig();
    const s = await start(r);
    const { log } = play(s.body, 'knight', { stopAfterKills: 2 });
    const f = await finish(r, s.body.runId, log);
    expect(f.body.verified).toBe(true);
    expect(f.body.kills.length).toBe(2);
    expect(f.body.items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: 2 });
    expect(f.body.items.some((i: LootItem) => i.k === 'mat' && i.id === 'prism_horn_fragment')).toBe(false);
    expect(f.body.reward).toEqual({ rank: 'C', gold: 0, exp: 8 }); // DES-039 step C: 4 EXP per fall up to the old 40 (was a flat 40, even for an empty run)
  }, 60_000);

  it('the client cannot choose: a loadout / roll in the request is refused or ignored; client-claimed items count for nothing', async () => {
    const r = await rig();
    const bad = await call(r, '/api/run/start', { variant: { ...variant(), weapon: { rarity: 'relic', plus: 6 } }, rulesetVersion: NINJA_RULESET });
    expect(bad.status).toBe(422);
    const s = await start(r);
    const f = await call(r, '/api/run/finish', { runId: s.body.runId, log: [30, 0, 0, 0], items: [{ k: 'wpn', classId: 'knight', rarity: 'relic' }], kills: ['boss'], victory: true });
    r.clock.t += 60_000;
    expect(f.body.items).toEqual([]);
    expect(f.body.kills).toEqual([]);
    const noTok = await start(r, 'knight', null);
    expect(noTok.status).toBe(401);
  });

  it('no vault move while a run is open; the same operation id twice does it once', async () => {
    const r = await rig();
    const s = await start(r);
    const v0 = await vaultOf(r);
    expect((await call(r, '/api/vault/op', { opId: opId(5), op: { kind: 'unequip', classId: 'knight' } })).status).toBe(409);
    const { log } = play(s.body, 'knight', { stopAfterKills: 1 });
    await finish(r, s.body.runId, log);
    const off = await call(r, '/api/vault/op', { opId: opId(6), op: { kind: 'unequip', classId: 'knight' } });
    expect(off.body.result).toMatchObject({ ok: true, kind: 'unequip' });
    const off2 = await call(r, '/api/vault/op', { opId: opId(6), op: { kind: 'unequip', classId: 'knight' } });
    expect(off2.body.repeat).toBe(true);
    expect(off2.body.vault).toEqual(off.body.vault);
    expect(v0.equipped.knight).toBeDefined();
    expect(off.body.vault.equipped.knight).toBeUndefined();
  }, 60_000);

  it('enhancement through the server: the roll is HMAC(operation id), 2 failures make the 3rd sure; a retry of the same id gives the same result', async () => {
    const r0 = await rig();
    const pid = pidOf(TOKEN);
    // a vault with plenty: a closed run that gave materials + gold (as the journal would hold it)
    const recs: Rec[] = [
      { t: 'open', pid, runId: 'seed-run', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
      { t: 'close', pid, runId: 'seed-run', at: 0, verified: true, reward: { rank: 'S', gold: 5000, exp: 0 }, items: [{ k: 'mat', id: 'dewlight_shard', n: 300 }, { k: 'mat', id: 'prism_horn_fragment', n: 40 }] },
    ];
    await new Promise((ok) => r0.srv.close(ok)); r0.svc.close(); rigs.splice(rigs.indexOf(r0), 1);
    const j = new FixedJournal(); j.recs = recs;
    const r = await rig(j);
    const uid = (await vaultOf(r)).equipped.knight!;
    let n = 0;
    const up = async (plus: number, wantFail: boolean | null) => {
      let id = '';
      for (;;) { id = opId(++n); const roll = hmac(`upgrade|${pid}|${id}`) % 100; if (wantFail === null || (roll >= 90) === wantFail) break; }
      return (await call(r, '/api/vault/op', { opId: id, op: { kind: 'upgrade', uid, plus, roll: 0 } })).body; // `roll` from the client is ignored
    };
    expect((await up(0, null)).result).toMatchObject({ success: true, plus: 1 });
    expect((await up(1, null)).result).toMatchObject({ success: true, plus: 2 });
    const f1 = await up(2, true), f2 = await up(2, true), third = await up(2, true); // +3 = 90 %: three ids whose roll would fail
    expect(f1.result).toMatchObject({ success: false, plus: 2, fails: 1 });
    expect(f2.result).toMatchObject({ success: false, plus: 2, fails: 2 });
    expect(third.result).toMatchObject({ success: true, plus: 3, fails: 0 });
    const again = await call(r, '/api/vault/op', { opId: opId(n), op: { kind: 'upgrade', uid, plus: 2 } });
    expect(again.body.repeat).toBe(true);
    expect(again.body.result).toEqual(third.result);
    expect(again.body.vault.weapons[uid].plus).toBe(3);
    const poor = await call(r, '/api/vault/op', { opId: opId('stale1'), op: { kind: 'upgrade', uid, plus: 1 } });
    expect(poor.body.result).toEqual({ ok: false, error: 'stale' });
  }, 60_000);

  it('a full bag sends the run items to the mailbox; claim / claim-what-fits; nothing is doubled', async () => {
    const pid = pidOf(TOKEN);
    const j = new FixedJournal();
    j.recs = [
      { t: 'open', pid, runId: 'fill', seed: 1, variant: variant() as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 },
      { t: 'close', pid, runId: 'fill', at: 0, verified: true, reward: { rank: 'C', gold: 0, exp: 0 }, items: Array.from({ length: 24 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })) },
    ];
    const r = await rig(j);
    const s = await start(r);
    const { log } = play(s.body);
    const f = await finish(r, s.body.runId, log);
    expect(f.body.bag).toEqual([]);
    expect(f.body.mailed.length).toBe(f.body.items.length);
    const v = await vaultOf(r);
    expect(v.mail.length).toBe(f.body.items.length);
    expect((await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'claim', mid: v.mail[0].mid } })).body.result).toEqual({ ok: false, error: 'no-room' });
    const all = await call(r, '/api/vault/op', { opId: opId(2), op: { kind: 'claimFitting' } });
    expect(all.body.result.claimed).toEqual([]);
    expect(vaultOk(all.body.vault)).toBe(true);
  }, 60_000);

  it('a restart loses nothing: the journal on disk rebuilds the vault, the closed runs and the answers', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'synes-loot-'));
    try {
      let r = await rig(new FileJournal(dir));
      const s = await start(r);
      const { log } = play(s.body);
      const f = await finish(r, s.body.runId, log);
      const uid = (await vaultOf(r)).equipped.knight!;
      const up = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid, plus: 0 } });
      const before = await vaultOf(r);
      expect(() => new FileJournal(dir)).toThrow('journal-locked'); // one writer
      await new Promise((ok) => r.srv.close(ok)); r.svc.close(); rigs.splice(rigs.indexOf(r), 1);
      fs.appendFileSync(path.join(dir, 'journal.jsonl'), '{"t":"op","pid":"x","opI'); // power cut in the middle of a line
      r = await rig(new FileJournal(dir));
      expect(await vaultOf(r)).toEqual(before);
      expect(fs.readFileSync(path.join(dir, 'journal.jsonl'), 'utf8').endsWith('\n')).toBe(true); // the torn line is cut off
      const f2 = await finish(r, s.body.runId, log);
      expect(f2.body.items).toEqual(f.body.items);
      const up2 = await call(r, '/api/vault/op', { opId: opId(1), op: { kind: 'upgrade', uid, plus: 0 } });
      expect(up2.body.repeat).toBe(true);
      expect(up2.body.result).toEqual(up.body.result);
      expect(up2.body.vault).toEqual(before);
      const s2 = await start(r); // the next run opens with the +1
      expect(s2.body.loadout.weapon).toMatchObject({ uid, plus: 1 });
    } finally { for (const r of rigs.splice(0)) { await new Promise((ok) => r.srv.close(ok)); r.svc.close(); } fs.rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);

  it('low disk: no run opens and nothing given before is touched; a failed write stops new moves', async () => {
    class Tiny extends FixedJournal { override freeBytes() { return 1000; } }
    const r = await rig(new Tiny(), { minFreeBytes: 64 * 1024 * 1024 });
    expect((await start(r)).status).toBe(507);
    expect((await call(r, '/api/vault')).body.openRun).toBeNull();
    class Broken extends FixedJournal { override append(): void { throw new Error('EIO'); } }
    const b = await rig(new Broken());
    expect((await start(b)).status).toBe(503);
    expect((await start(b)).body.error).toBe('storage-broken');
  });

  it('an open run left behind closes with nothing after 25 minutes; a new one opens', async () => {
    const r = await rig();
    const s = await start(r);
    r.clock.t += 26 * 60_000;
    const s2 = await start(r);
    expect(s2.status).toBe(200);
    expect(s2.body.runId).not.toBe(s.body.runId);
    const late = await call(r, '/api/run/finish', { runId: s.body.runId, log: [30, 0, 0, 0] });
    expect(late.status).toBe(422);
    expect(late.body).toMatchObject({ verified: false, reason: 'expired', items: [] });
  });
});

describe('DES-037 loot service from the environment (ADR-021: the persistent store is a deliberate switch, the owner PC only)', () => {
  it('a lock left by a power cut is taken over; a live lock of this boot still stops a second writer', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'synes-lock-'));
    try {
      const lock = path.join(dir, 'journal.lock');
      fs.writeFileSync(lock, `${process.ppid} ${Date.now()}`); // a living process, written in this boot
      expect(() => new FileJournal(dir)).toThrow('journal-locked');
      fs.writeFileSync(lock, `${process.ppid} 1000`); // the same living pid, but written long before this computer started (pid reused)
      const j = new FileJournal(dir);
      expect(fs.readFileSync(lock, 'utf8').split(' ')[0]).toBe(String(process.pid));
      j.close();
      expect(fs.existsSync(lock)).toBe(false);
      fs.writeFileSync(lock, '999999'); // the old one-number format of a process that is gone
      new FileJournal(dir).close();
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('off by default; memory on request; the file journal needs the owner flag and a folder outside the game', () => {
    expect(lootFromEnv({})).toBeNull();
    const m = lootFromEnv({ SYNES_LOOT: 'memory' })!; expect(m.journal.kind).toBe('memory'); m.close();
    expect(() => lootFromEnv({ SYNES_LOOT: 'file', SYNES_LOOT_DIR: os.tmpdir() })).toThrow(/I1/);
    expect(() => lootFromEnv({ SYNES_LOOT: 'file', SYNES_LOOT_PERSIST_OK: '1', SYNES_LOOT_DIR: path.join(process.cwd(), 'data') }, process.cwd())).toThrow(/outside/);
    expect(() => lootFromEnv({ SYNES_LOOT: 'cloud' })).toThrow();
  });
  it('without a loot service a ninja run is still a review run with no reward', async () => {
    const srv = makeServer();
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    try {
      const h = await fetch(base + '/api/health').then((x) => x.json());
      expect(h.loot).toBeNull();
      const s = await fetch(base + '/api/run/start', { method: 'POST', body: JSON.stringify({ variant: variant(), rulesetVersion: NINJA_RULESET }) });
      expect(s.status).toBe(422);
      expect((await fetch(base + '/api/vault').then((x) => x.json())).error).toBe('no-loot');
    } finally { await new Promise((ok) => srv.close(ok)); }
  });
});
