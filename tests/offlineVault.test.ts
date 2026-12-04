// ADR-027 (owner 2026-12-05 "Do both"): the offline trial vault for links with no server (`/seyrin/`, `?offline`).
// The same rules as the server (shared/rules/vaultOps.ts + payout.ts), kept in this browser's localStorage, clearly a trial, never sent
// to a server, never opened by a page that reached a server.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { OfflineVault, OFFLINE_KEY, OFFLINE_LABEL, OFFLINE_OPS_KEEP, offlineFarm } from '../src/offlineVault.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NINJA_HUNT_RULESET, NINJA_RULESET, NINJA_STAGE2_FROST_RULESET } from '../shared/sim/ruleset.ts';
import { killsOf } from '../shared/rules/validate.ts';
import { offlineRoll, runPayout, hash32 } from '../shared/rules/payout.ts';
import { allJunkLines, matCount, vaultOk } from '../shared/rules/vault.ts';
import { PRICES, PRICE_VER, levelOf } from '../shared/rules/economy.ts';
import type { World } from '../shared/sim/world.ts';
import { Bot } from './bot.ts';

class MapStore { m = new Map<string, string>(); reads = 0; writes = 0; failWrite = false;
  getItem(k: string) { this.reads++; return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.failWrite) throw new Error('QuotaExceededError'); this.writes++; this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); } }
const variant = (cls = 'knight') => ({ dodgeCdTicks: 17, start: 'normal', combatClass: cls }) as never;
/** the page: the bot plays the world of the trial run to the end */
function play(seed: number, loadout: unknown, ruleset = NINJA_HUNT_RULESET as never, stopAfter?: number): World {
  const w = createWorld(seed, variant(), ruleset, loadout as never), bot = new Bot(1);
  while (!w.finished && w.tick < 30 * 60 * 8) { w.step(bot.think(w)); if (stopAfter !== undefined && w.kills >= stopAfter) break; }
  return w;
}
const id = (n: number | string) => 'off_op_' + String(n).padStart(6, '0');

describe('ADR-027: the offline trial vault plays the whole loop with the server rules', () => {
  it('a won hunt run gives items -> sell all junk -> buy in the shop -> the level went up; all in this browser', () => {
    const store = new MapStore(), ov = new OfflineVault(store);
    const t = ov.startRun(variant(), NINJA_HUNT_RULESET, 7);
    expect(t.starter).toBe(true);
    expect(t.loadout.weapon).toMatchObject({ classId: 'knight', rarity: 'common', plus: 0 });
    const w = play(7, t.loadout);
    expect(w.victory).toBe(true);
    const res = ov.finishRun(t.runId, w);
    if ('error' in res) throw new Error(res.error);
    expect(res).toMatchObject({ verified: true, loot: true, offline: true, level: { from: 1, to: 2 } });
    expect(res.reward.exp).toBeGreaterThanOrEqual(300);
    const falls = killsOf(w, NINJA_HUNT_RULESET).filter((k) => k !== 'boss');
    expect(res.items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: Math.min(falls.length, 45) });
    expect(res.items.some((i) => i.k === 'junk')).toBe(true);
    expect(res.items.filter((i) => i.k === 'wpn').length).toBeGreaterThanOrEqual(1); // the boss weapon at least
    let v = ov.view();
    expect(v.level.lv).toBe(2); expect(v.store).toBe('offline');
    const gold0 = v.vault.gold, lines = allJunkLines(v.vault);
    const sold = ov.op(id(1), { kind: 'sell', lines, priceVer: PRICE_VER }) as any;
    expect(sold.result).toMatchObject({ ok: true, kind: 'sell' });
    expect(sold.vault.gold).toBe(gold0 + lines.reduce((g, l) => g + PRICES.sell[l.id] * l.n, 0));
    const bought = ov.op(id(2), { kind: 'buy', id: 'dewlight_shard', n: 2, priceVer: PRICE_VER }) as any;
    expect(bought.result).toEqual({ ok: true, kind: 'buy', id: 'dewlight_shard', n: 2, gold: 2 * PRICES.buy.dewlight_shard!.gold });
    v = ov.view();
    expect(matCount(v.vault, 'dewlight_shard')).toBe(res.items[0].k === 'mat' ? (res.items[0] as { n: number }).n + 2 : -1);
    expect(vaultOk(v.vault)).toBe(true);
    expect(store.m.has(OFFLINE_KEY)).toBe(true);
  }, 60_000);

  it('the payout is the server rule with offline rolls: the same run gives the same items; each fall has its own roll', () => {
    const a = new OfflineVault(new MapStore()), b = new OfflineVault(new MapStore());
    const ta = a.startRun(variant(), NINJA_HUNT_RULESET, 11), tb = b.startRun(variant(), NINJA_HUNT_RULESET, 11);
    const wa = play(11, ta.loadout), wb = play(11, tb.loadout);
    const ra = a.finishRun(ta.runId, wa), rb = b.finishRun(tb.runId, wb);
    if ('error' in ra || 'error' in rb) throw new Error('finish');
    expect(ra.items).toEqual(rb.items);
    const kills = killsOf(wa, NINJA_HUNT_RULESET);
    const pay = runPayout(wa.summary(), kills, 'knight', NINJA_HUNT_RULESET, (r, t) => offlineRoll(11, r, t));
    expect(ra.items).toEqual(pay.items); expect(ra.reward).toEqual(pay.reward);
    const twice = kills.find((k) => k.endsWith('#2'))!, first = twice.replace('#2', '#1');
    expect(offlineRoll(11, { spawn: first, table: 'mob' }, 'mob')).not.toBe(offlineRoll(11, { spawn: twice, table: 'mob' }, 'mob'));
    expect(offlineRoll(12, { spawn: first, table: 'mob' }, 'mob')).not.toBe(offlineRoll(11, { spawn: first, table: 'mob' }, 'mob'));
    expect(hash32('abc')).toBe(hash32('abc')); expect(Number.isInteger(hash32('x')) && hash32('x') >= 0).toBe(true);
  }, 60_000);

  it('leaving early pays the falls so far; a run that felled nothing gives 0 EXP; closing twice answers the same', () => {
    const ov = new OfflineVault(new MapStore());
    const t = ov.startRun(variant(), NINJA_HUNT_RULESET, 3);
    const w = play(3, t.loadout, NINJA_HUNT_RULESET as never, 3);
    const r = ov.finishRun(t.runId, w) as any;
    expect(r.reward).toMatchObject({ rank: 'C', gold: 0, exp: 4 * w.kills });
    expect(ov.finishRun(t.runId, w)).toMatchObject({ repeat: true, reward: r.reward });
    const t2 = ov.startRun(variant(), NINJA_HUNT_RULESET, 4);
    const empty = ov.finishRun(t2.runId, createWorld(4, variant(), NINJA_HUNT_RULESET, t2.loadout)) as any;
    expect(empty.reward).toEqual({ rank: 'C', gold: 0, exp: 0 });
    expect(empty.items).toEqual([]);
  }, 60_000);
});

describe('ADR-027: kept in this browser, safely', () => {
  it('closing and opening the page keeps everything (the vault, the answers to resent moves, the used ids)', () => {
    const store = new MapStore();
    let ov = new OfflineVault(store);
    const t = ov.startRun(variant(), NINJA_RULESET, 5);
    ov.finishRun(t.runId, play(5, t.loadout, NINJA_RULESET as never));
    const first = ov.op(id(9), { kind: 'buy', id: 'dewlight_shard', n: 1, priceVer: PRICE_VER }) as any;
    const before = ov.view();
    ov = new OfflineVault(store); // the page is opened again
    expect(ov.resetFrom).toBeNull();
    expect(ov.view()).toEqual(before);
    expect(ov.op(id(9), { kind: 'buy', id: 'dewlight_shard', n: 1, priceVer: PRICE_VER })).toMatchObject({ repeat: true, result: first.result });
    expect(ov.op(id(9), { kind: 'buy', id: 'dewlight_shard', n: 2, priceVer: PRICE_VER })).toMatchObject({ error: 'op-id-reused', status: 409 });
    expect(ov.view().vault).toEqual(before.vault); // nothing paid twice
  }, 60_000);

  it('damaged or other-version data starts a fresh vault (never half a vault); the bad text is not used', () => {
    for (const bad of ['{nope', JSON.stringify({ v: 2, vault: {} }), JSON.stringify({ v: 1, vault: { gold: -5 }, ops: [], runs: 0 }), JSON.stringify({ v: 1, vault: null, ops: [], runs: 0 })]) {
      const store = new MapStore(); store.m.set(OFFLINE_KEY, bad);
      const ov = new OfflineVault(store);
      expect(ov.resetFrom).toBe('damaged');
      expect(ov.view().vault.gold).toBe(0); expect(ov.view().level.lv).toBe(1);
      expect(vaultOk(ov.view().vault)).toBe(true);
    }
    // a copied weapon (one uid in two places) is a damaged vault too
    const ok = new OfflineVault(new MapStore()); ok.startRun(variant(), NINJA_RULESET, 1);
    const s = JSON.parse(JSON.stringify((ok as unknown as { s: unknown }).s));
    s.vault.bag[0] = { k: 'wpn', uid: s.vault.equipped.knight };
    const store = new MapStore(); store.m.set(OFFLINE_KEY, JSON.stringify(s));
    expect(new OfflineVault(store).resetFrom).toBe('damaged');
  });

  it('no storage (private mode) or a full storage: it still works for this page and says it is not kept', () => {
    const none = new OfflineVault(null);
    expect(none.persistent).toBe(false);
    const t = none.startRun(variant(), NINJA_RULESET, 2);
    expect(none.finishRun(t.runId, createWorld(2, variant(), NINJA_RULESET, t.loadout))).toMatchObject({ verified: true });
    const full = new MapStore(); full.failWrite = true;
    const ov = new OfflineVault(full); ov.startRun(variant(), NINJA_RULESET, 2);
    expect(ov.persistent).toBe(false); expect(ov.view().persistent).toBe(false);
  });

  it('no move while a trial run is open; a page closed mid-run gives nothing from that run and the next start says so', () => {
    const store = new MapStore();
    let ov = new OfflineVault(store);
    ov.startRun(variant(), NINJA_RULESET, 8);
    expect(ov.op(id(1), { kind: 'claimFitting' })).toMatchObject({ error: 'run-open', status: 409 });
    ov = new OfflineVault(store); // closed mid-run, opened again
    const t = ov.startRun(variant(), NINJA_RULESET, 9);
    expect(ov.closedStale).toBe(true);
    expect(ov.view().vault.exp).toBe(0);
    expect(ov.finishRun('off-1-8', createWorld(8, variant(), NINJA_RULESET, null))).toEqual({ error: 'unknown-run' });
    expect(t.starter).toBe(false); // the starter came with the first start already
  });

  it('the same refusals as the server: bad id, bad move, stale price, not for sale; only the last answers are kept', () => {
    const ov = new OfflineVault(new MapStore());
    expect(ov.op('x', { kind: 'claimFitting' })).toMatchObject({ error: 'bad-op-id', status: 422 });
    expect(ov.op(id(1), { kind: 'steal' })).toMatchObject({ error: 'bad-op', status: 422 });
    expect((ov.op(id(2), { kind: 'buy', id: 'dewlight_shard', n: 1, priceVer: PRICE_VER + 1 }) as any).result).toEqual({ ok: false, error: 'stale-price' });
    expect((ov.op(id(3), { kind: 'sell', lines: [{ id: 'dewlight_shard', n: 1 }], priceVer: PRICE_VER }) as any).result).toEqual({ ok: false, error: 'not-for-sale' });
    for (let i = 0; i < OFFLINE_OPS_KEEP + 10; i++) ov.op(id(100 + i), { kind: 'claimFitting' });
    expect((ov as unknown as { s: { ops: unknown[] } }).s.ops.length).toBe(OFFLINE_OPS_KEEP);
  });

  it('"ล้างคลังทดลอง" empties the trial vault and the stored copy', () => {
    const store = new MapStore(), ov = new OfflineVault(store);
    const t = ov.startRun(variant(), NINJA_RULESET, 6); ov.finishRun(t.runId, play(6, t.loadout, NINJA_RULESET as never));
    expect(ov.view().vault.exp).toBeGreaterThan(0);
    ov.clear();
    expect(store.m.has(OFFLINE_KEY)).toBe(false);
    expect(ov.view().vault).toEqual(new OfflineVault(new MapStore()).view().vault);
  }, 60_000);

  it('only stage 1 farming runs (a class, a normal start, no test monsters) give trial items', () => {
    expect(offlineFarm(NINJA_HUNT_RULESET, variant(), 0)).toBe(true);
    expect(offlineFarm(NINJA_RULESET, variant('mage'), 0)).toBe(true);
    expect(offlineFarm(NINJA_HUNT_RULESET, variant(), 2)).toBe(false);
    expect(offlineFarm(NINJA_STAGE2_FROST_RULESET, variant(), 0)).toBe(false);
    expect(offlineFarm(NINJA_HUNT_RULESET, { dodgeCdTicks: 17, start: 'boss', combatClass: 'knight' } as never, 0)).toBe(false);
    expect(offlineFarm(NINJA_HUNT_RULESET, { dodgeCdTicks: 17, start: 'normal' } as never, 0)).toBe(false);
  });
});

describe('ADR-027: never mixed with a server', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const stubPage = (search: string, health: unknown | 'down') => {
    const store = new MapStore();
    vi.stubGlobal('location', { search });
    vi.stubGlobal('localStorage', store);
    const fetchFn = vi.fn(async () => { if (health === 'down') throw new Error('no server'); return { ok: true, json: async () => health } as Response; });
    vi.stubGlobal('fetch', fetchFn);
    return { store, fetchFn };
  };
  it('a page that reached a server with a vault uses the server vault only: the trial store is never read or written', async () => {
    const { store } = stubPage('', { game: 'synes-online', loot: 'file' });
    const { Net } = await import('../src/net.ts');
    const net = new Net(); await net.detect();
    expect(net.mode).toBe('online'); expect(net.loot).toBe('file'); expect(net.offline).toBeNull();
    expect(store.reads + store.writes).toBe(0);
  });
  it('a server without a vault: no vault at all (as before), still no trial store', async () => {
    const { store } = stubPage('', { game: 'synes-online', loot: null });
    const { Net } = await import('../src/net.ts');
    const net = new Net(); await net.detect();
    expect(net.loot).toBeNull(); expect(net.offline).toBeNull(); expect(store.reads).toBe(0);
  });
  it('no server (static link) or ?offline: the trial vault; its moves never call the network', async () => {
    for (const [search, health] of [['', 'down'], ['?offline', { game: 'synes-online', loot: 'file' }]] as const) {
      const { fetchFn } = stubPage(search, health);
      const { Net } = await import('../src/net.ts');
      const net = new Net(); await net.detect();
      expect(net.mode).toBe('offline'); expect(net.loot).toBe('offline'); expect(net.offline).not.toBeNull();
      const calls = fetchFn.mock.calls.length;
      expect(await net.vault()).toMatchObject({ store: 'offline' });
      expect(await net.op(id(1), { kind: 'claimFitting' })).toMatchObject({ result: { ok: true } });
      expect(fetchFn.mock.calls.length).toBe(calls); // nothing sent anywhere
      expect(await net.start(variant(), NINJA_HUNT_RULESET)).toBeNull(); // no server ticket offline
    }
  });
  it('?offlinevault=0 turns the trial vault off (the old offline page)', async () => {
    stubPage('?offline&offlinevault=0', 'down');
    const { Net } = await import('../src/net.ts');
    const net = new Net(); await net.detect();
    expect(net.offline).toBeNull(); expect(net.loot).toBeNull();
  });
});

describe('ADR-027: it always says it is a trial', () => {
  it('the result card: the trial label first, never "บันทึกผลแล้ว"; and that it cannot move to the server', async () => {
    const { rewardHtml } = await import('../src/rewardText.ts');
    const res = { verified: true, loot: true, offline: true, reward: { rank: 'B', gold: 144, exp: 360 }, items: [{ k: 'mat' as const, id: 'dewlight_shard' as const, n: 30 }], bag: [], mailed: [], level: { from: 1, to: 2 } };
    const h = rewardHtml(res, 'offline');
    expect(h).toContain(OFFLINE_LABEL);
    expect(h).not.toContain('บันทึกผลแล้ว');
    expect(h).toContain('ย้ายเข้าคลังจริงของ server ไม่ได้');
    expect(OFFLINE_LABEL).toBe('ทดลองออฟไลน์ · เก็บในเครื่องนี้ ไม่บันทึกที่ server');
    expect(levelOf(360).lv).toBe(2);
  });
});
