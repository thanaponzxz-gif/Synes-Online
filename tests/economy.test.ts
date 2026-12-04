// DES-039 (team B for team A, economy meeting 2026-12-04): the pure rules of the economy (shared/, no server).
// Step A: the fall log of the sim, killsOf per ruleset, the 45-fall cap and the monster-weapon cap. Step B: junk and selling. Step C: the level. Step D: the shop.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NO_INPUT, InputLog } from '../shared/sim/input.ts';
import type { World, Actor } from '../shared/sim/world.ts';
import { killsOf, replayRun } from '../shared/rules/validate.ts';
import { NINJA_HUNT } from '../shared/data/tuning.ts';
import { JUNK, JUNK_IDS, JUNK_TABLE, KIND_JUNK, LOOT_CAPS, MATS, MOB_WEAPON_TABLE, dropRights, isJunk, lootFor, pickWeighted, tableTotal, type DropRight, type RarityId } from '../shared/rules/loot.ts';
import { BAG_SLOTS, allJunkLines, applyBuy, applyGrant, applySell, claimMail, emptyVault, junkCount, matCount, planBuy, planSell, sellTotal, vaultOk, type Vault } from '../shared/rules/vault.ts';
import { LEVEL_EXP, LOSS_EXP, MAX_LEVEL, PRICES, PRICE_LISTS, PRICE_VER, SHOP_IDS, levelOf, runExp } from '../shared/rules/economy.ts';
import { Bot } from './bot.ts';

const field = (w: World) => w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback');
const fell = (w: World, e: Actor) => (w as unknown as { kill(e: Actor): void }).kill(e);
const steps = (w: World, n: number) => { for (let i = 0; i < n; i++) w.step(NO_INPUT); };
/** killsOf as it was before DES-039 (the reference for every ruleset but the hunt) */
function oldKillsOf(w: World): string[] {
  const out: string[] = []; let i = 0;
  for (const a of w.actors) { if (a.kind === 'player') continue; if (a.kind === 'prismback') { if (!a.alive) out.push('boss'); continue; } if (!a.alive) out.push('s' + i); i++; }
  return out;
}

describe('DES-039 step A: the sim logs every fall', () => {
  it('a monster that falls, stands up and falls again is two entries, in fall order: s<i>#1, s<i>#2', () => {
    const w = createWorld(7, undefined, 'ninja-roam-2' as never) as World, es = field(w);
    const far = es.find((a) => a.group === 'clearing')!, other = es.find((a) => a.group === 'forest-meadowN')!;
    const iFar = es.indexOf(far), iOther = es.indexOf(other);
    fell(w, far); steps(w, NINJA_HUNT.respawnTicks + 2);
    expect(far.alive).toBe(true);
    fell(w, other); fell(w, far);
    expect(w.killLog).toEqual([far.id, other.id, far.id]);
    expect(w.killLog.length).toBe(w.kills);
    expect(killsOf(w, 'ninja-roam-2' as never)).toEqual([`s${iFar}#1`, `s${iOther}#1`, `s${iFar}#2`]);
  });

  it('on every other ruleset killsOf is the old list exactly (one per dead spawn, spawn order, "boss" where it was)', () => {
    for (const rs of ['ninja-roam-1', 'ninja-stage2-1', 'ninja-stage2-2', 'ninja-windleaf-1'] as const) {
      for (const seed of [1, 5]) {
        const w = createWorld(seed, undefined, rs as never) as World, bot = new Bot(1);
        for (let i = 0; i < 30 * 60 * 4 && !w.finished; i++) w.step(bot.think(w));
        expect(killsOf(w, rs as never)).toEqual(oldKillsOf(w));
        expect(killsOf(w)).toEqual(oldKillsOf(w)); // and the default (no ruleset given)
      }
    }
  }, 120_000);

  it('the replay of a hunt run lists each fall once; the same log twice gives the same list', () => {
    const w = createWorld(11, undefined, 'ninja-roam-2' as never) as World, bot = new Bot(1), log = new InputLog();
    let deaths = 0;
    while (!w.finished && w.tick < 30 * 60 * 6) { const i = bot.think(w); log.push(i); for (const e of w.step(i)) if (e.t === 'death' && e.id !== w.boss.id && e.id !== w.player.id) deaths++; }
    const a = replayRun(11, log.data, undefined, undefined, 'ninja-roam-2' as never), b = replayRun(11, log.data, undefined, undefined, 'ninja-roam-2' as never);
    expect(a.kills).toEqual(b.kills);
    expect(a.kills!.filter((k) => k !== 'boss').length).toBe(deaths);
    expect(a.kills!.at(-1)).toBe(w.victory ? 'boss' : a.kills!.at(-1));
  }, 60_000);
});

describe('DES-039 step A: what one run can give at most', () => {
  const fakeKills = (n: number) => Array.from({ length: n }, (_, i) => `s${i % 18}#${1 + Math.floor(i / 18)}`);

  it(`only the first ${LOOT_CAPS.killsPerRun} falls carry a right; the boss right comes on top on a win`, () => {
    const r = dropRights([...fakeKills(52), 'boss'], true);
    expect(r.filter((x) => x.table === 'mob').length).toBe(LOOT_CAPS.killsPerRun);
    expect(r.filter((x) => x.table === 'mob').map((x) => x.spawn)).toEqual(fakeKills(LOOT_CAPS.killsPerRun));
    expect(r.at(-1)).toEqual({ spawn: 'boss', table: 'boss' });
    expect(dropRights(fakeKills(10), false).length).toBe(10);
  });

  it(`monster weapons: the ${LOOT_CAPS.mobWeaponsPerRun} of the highest tier stay (earlier first on a tie), in drop order; the boss weapon is never cut`, () => {
    // rolls that give a weapon on every right: tiers by right index
    const tierRoll: Record<RarityId, number> = { common: 6000, uncommon: 8500, rare: 9500, epic: 9900, legendary: 9990, relic: 0 };
    const plan: RarityId[] = ['common', 'common', 'rare', 'uncommon', 'common', 'epic', 'common', 'uncommon', 'legendary', 'common', 'uncommon', 'rare'];
    const rights: DropRight[] = [...plan.map((_, i) => ({ spawn: `s${i}#1`, table: 'mob' as const })), { spawn: 'boss', table: 'boss' }];
    const items = lootFor(rights, 'knight', (r) => (r.table === 'boss' ? 0 : tierRoll[plan[+r.spawn.slice(1).split('#')[0]]]));
    expect(items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: 12 });
    const w = items.filter((i) => i.k === 'wpn').map((i) => (i as { rarity: RarityId }).rarity);
    // kept: rare(2) uncommon(3) epic(5) uncommon(7) legendary(8) rare(11) -> uncommon(10) loses the tie to the earlier ones
    expect(w).toEqual(['rare', 'uncommon', 'epic', 'uncommon', 'legendary', 'rare', 'rare']);
    expect(w.length).toBe(LOOT_CAPS.mobWeaponsPerRun + 1);
    const cut = { weapons: -1 };
    lootFor(rights, 'knight', (r) => (r.table === 'boss' ? 0 : tierRoll[plan[+r.spawn.slice(1).split('#')[0]]]), cut);
    expect(cut.weapons).toBe(12 - LOOT_CAPS.mobWeaponsPerRun);
  });

  it('the result card says so only when a cap cut something', async () => {
    const { capText, lootHtml } = await import('../src/rewardText.ts');
    expect(capText()).toBe('');
    expect(capText({ falls: 0, weapons: 0 })).toBe('');
    expect(capText({ falls: 2, weapons: 0 })).toContain('45 ตัวแรก');
    expect(capText({ falls: 0, weapons: 5 })).toContain('ไม่ได้อีก 5 ชิ้น');
    const base = { verified: true, loot: true, reward: { rank: 'B', gold: 164, exp: 360 }, items: [{ k: 'mat' as const, id: 'dewlight_shard' as const, n: 3 }], bag: [], mailed: [] };
    expect(lootHtml(base)).not.toContain('เพดาน');
    expect(lootHtml({ ...base, cut: { falls: 1, weapons: 0 } })).toContain('เพดานต่อรัน');
  });

  it('a 6-monster run (ninja-roam-1) can never reach either cap: its loot is what it was', () => {
    const rights = dropRights(['s0', 's1', 's2', 's3', 's4', 's5', 'boss'], true);
    const total = tableTotal(MOB_WEAPON_TABLE);
    for (let k = 0; k < 50; k++) {
      const roll = (r: DropRight) => (r.table === 'boss' ? (k * 97) % 10000 : (k * 131 + +r.spawn.slice(1) * 7919) % total);
      const items = lootFor(rights, 'mage', roll);
      expect(items.filter((i) => i.k === 'wpn').length).toBeLessThanOrEqual(7);
      expect(items[0]).toEqual({ k: 'mat', id: 'dewlight_shard', n: 6 });
    }
  });
});

// ---------------------------------------------------------------------------------------------------- step B: junk and selling

describe('DES-039 step B: junk is extra, sells only, stacks to 99', () => {
  it('three kinds of junk with names; a fall with a kind rolls once on none / its kind / the chipped bell; the shard is always given too', () => {
    expect(JUNK_IDS.length).toBe(3);
    for (const id of JUNK_IDS) { expect(JUNK[id].nameTh.length).toBeGreaterThan(2); expect(isJunk(id)).toBe(true); expect(Object.keys(MATS)).not.toContain(id); }
    expect(tableTotal(JUNK_TABLE)).toBe(10000);
    expect(KIND_JUNK).toEqual({ puffcap: 'faint_spore', thornling: 'dull_thorn' });
    const rights: DropRight[] = [{ spawn: 's0#1', table: 'mob', kind: 'puffcap' }, { spawn: 's5#1', table: 'mob', kind: 'thornling' }, { spawn: 's0#2', table: 'mob', kind: 'puffcap' }, { spawn: 's1#1', table: 'mob', kind: 'puffcap' }];
    const junkRoll: Record<string, number> = { 's0#1': 5000, 's5#1': 9000, 's0#2': 9800, 's1#1': 4999 }; // kind / kind / bell / none
    const items = lootFor(rights, 'knight', (r, t) => (t === 'junk' ? junkRoll[r.spawn] : 0));
    expect(items).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 4 }, { k: 'junk', id: 'faint_spore', n: 1 }, { k: 'junk', id: 'dull_thorn', n: 1 }, { k: 'junk', id: 'chipped_bell', n: 1 }]);
    expect(pickWeighted(JUNK_TABLE, 4999)).toBe(null); expect(pickWeighted(JUNK_TABLE, 5000)).toBe('kind'); expect(pickWeighted(JUNK_TABLE, 9800)).toBe('chipped_bell');
  });

  it('a right without a kind (the old callers) rolls no junk: the loot is exactly what it was', () => {
    const rights: DropRight[] = [{ spawn: 's0', table: 'mob' }, { spawn: 's1', table: 'mob' }];
    let junkCalls = 0;
    const items = lootFor(rights, 'knight', (_r, t) => { if (t === 'junk') junkCalls++; return 0; });
    expect(junkCalls).toBe(0);
    expect(items).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 2 }]);
  });

  it('junk fills its own stacks (99), a full bag mails the rest, a claim brings it back; the vault stays whole', () => {
    const v = emptyVault();
    applyGrant(v, Array.from({ length: BAG_SLOTS - 2 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })), 0, 0, 'r1');
    const g = applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 10 }, { k: 'junk', id: 'faint_spore', n: 150 }], 0, 0, 'r2');
    expect(g.bag).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 10 }, { k: 'junk', id: 'faint_spore', n: 99 }]);
    expect(g.mailed).toEqual([{ k: 'junk', id: 'faint_spore', n: 51 }]);
    expect(junkCount(v, 'faint_spore')).toBe(99); expect(matCount(v, 'dewlight_shard')).toBe(10);
    expect(vaultOk(v)).toBe(true);
    // sell the bag's spores, then the mailed ones fit
    const s = planSell(v, [{ id: 'faint_spore', n: 99 }], PRICES.sell);
    expect(s.ok && applySell(v, s.fx).ok).toBe(true);
    expect(claimMail(v, v.mail[0].mid)).toBe('ok');
    expect(junkCount(v, 'faint_spore')).toBe(51);
    expect(vaultOk(v)).toBe(true);
  });
});

describe('DES-039 step B: selling (shared rule, the server decides)', () => {
  const stocked = (): Vault => {
    const v = emptyVault();
    applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 20 }, { k: 'junk', id: 'faint_spore', n: 12 }, { k: 'junk', id: 'dull_thorn', n: 3 }, { k: 'junk', id: 'chipped_bell', n: 1 }, { k: 'wpn', classId: 'mage', rarity: 'rare' }], 50, 0, 'r1');
    return v;
  };
  it('prices are whole gold, versioned, and only junk has a sell price', () => {
    expect(PRICES).toBe(PRICE_LISTS[PRICE_VER]);
    for (const id of JUNK_IDS) { expect(Number.isInteger(PRICES.sell[id])).toBe(true); expect(PRICES.sell[id]).toBeGreaterThan(0); }
    expect(Object.keys(PRICES.sell).sort()).toEqual([...JUNK_IDS].sort());
  });
  it('sell all: every junk stack, gold = sum of price x count, junk gone, materials and weapons untouched', () => {
    const v = stocked(), lines = allJunkLines(v);
    expect(lines).toEqual([{ id: 'faint_spore', n: 12 }, { id: 'dull_thorn', n: 3 }, { id: 'chipped_bell', n: 1 }]);
    const want = 12 * PRICES.sell.faint_spore + 3 * PRICES.sell.dull_thorn + PRICES.sell.chipped_bell;
    expect(sellTotal(lines, PRICES.sell)).toBe(want);
    const p = planSell(v, lines, PRICES.sell);
    expect(p).toEqual({ ok: true, fx: { lines, gold: want } });
    if (!p.ok) throw new Error('plan failed');
    const r = applySell(v, p.fx);
    expect(r).toEqual({ ok: true, lines, gold: want });
    expect(v.gold).toBe(50 + want);
    expect(allJunkLines(v)).toEqual([]);
    expect(matCount(v, 'dewlight_shard')).toBe(20);
    expect(Object.keys(v.weapons).length).toBe(1);
    expect(vaultOk(v)).toBe(true);
  });
  it('refuses with nothing changed: a material / weapon / unknown id (not for sale), more than held, a repeated id, zero or a fraction', () => {
    const v = stocked(), before = JSON.stringify(v);
    expect(planSell(v, [{ id: 'dewlight_shard' as never, n: 1 }], PRICES.sell)).toEqual({ ok: false, error: 'not-for-sale' });
    expect(planSell(v, [{ id: 'w1' as never, n: 1 }], PRICES.sell)).toEqual({ ok: false, error: 'not-for-sale' });
    expect(planSell(v, [{ id: 'faint_spore', n: 13 }], PRICES.sell)).toEqual({ ok: false, error: 'not-enough' });
    expect(planSell(v, [{ id: 'faint_spore', n: 1 }, { id: 'faint_spore', n: 1 }], PRICES.sell)).toEqual({ ok: false, error: 'bad-op' });
    expect(planSell(v, [{ id: 'faint_spore', n: 0 }], PRICES.sell)).toEqual({ ok: false, error: 'bad-op' });
    expect(planSell(v, [{ id: 'faint_spore', n: 1.5 }], PRICES.sell)).toEqual({ ok: false, error: 'bad-op' });
    expect(planSell(v, [], PRICES.sell)).toEqual({ ok: false, error: 'bad-op' });
    expect(applySell(v, { lines: [{ id: 'chipped_bell', n: 2 }], gold: 60 })).toEqual({ ok: false, error: 'not-enough' });
    expect(JSON.stringify(v)).toBe(before);
  });
  it('junk in the mailbox does not count: claim it first', () => {
    const v = emptyVault();
    v.mail.push({ mid: 1, item: { k: 'junk', id: 'chipped_bell', n: 2 }, src: 'r1' }); v.seq = 1;
    expect(planSell(v, [{ id: 'chipped_bell', n: 1 }], PRICES.sell)).toEqual({ ok: false, error: 'not-enough' });
  });
  it('the sell-all button text: total and confirm from the same prices', async () => {
    const { sellAllText } = await import('../src/ui/vault.ts');
    const v = stocked(), g = sellTotal(allJunkLines(v), PRICES.sell);
    expect(sellAllText(v, false)).toBe(`ขายขยะทั้งหมด · +${g} ทอง`);
    expect(sellAllText(v, true)).toBe(`ยืนยันขาย 16 ชิ้น · +${g} ทอง?`);
  });
});

describe('DES-039 step B: junk never uses the warning colours', () => {
  it('the junk mark CSS has no #FF7A1A / #FF3355', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync('src/style.css', 'utf8'), block = css.slice(css.indexOf('DES-039 step B'), css.indexOf('DES-039 step B') + 900);
    expect(block).toContain('.junk');
    expect(block.toUpperCase()).not.toMatch(/FF7A1A|FF3355/);
  });
});

// ---------------------------------------------------------------------------------------------------- step C: the level

describe('DES-039 step C: the level from the EXP the vault keeps', () => {
  it('Lv1..Lv5 at 0 / 300 / 900 / 1800 / 3000 EXP; into / need for the bar; the top is Lv5', () => {
    expect(LEVEL_EXP).toEqual([0, 300, 900, 1800, 3000]); expect(MAX_LEVEL).toBe(5);
    expect(levelOf(0)).toEqual({ lv: 1, exp: 0, into: 0, need: 300, max: false });
    expect(levelOf(299)).toMatchObject({ lv: 1, into: 299, need: 300 });
    expect(levelOf(300)).toEqual({ lv: 2, exp: 300, into: 0, need: 600, max: false });
    expect(levelOf(810)).toMatchObject({ lv: 2, into: 510, need: 600 });
    expect(levelOf(1799)).toMatchObject({ lv: 3 });
    expect(levelOf(3000)).toEqual({ lv: 5, exp: 3000, into: 0, need: 0, max: true });
    expect(levelOf(1e9)).toMatchObject({ lv: 5, max: true });
    for (const bad of [-5, NaN, Infinity, -Infinity]) expect(levelOf(bad).lv).toBe(1);
    for (let e = 0; e < 4000; e += 37) { const a = levelOf(e), b = levelOf(e + 1); expect(b.lv).toBeGreaterThanOrEqual(a.lv); } // never goes down
  });
  it('wins keep their EXP; a run that felled nothing gives 0; otherwise 4 per fall up to the old 40', () => {
    expect(runExp(true, 0, 360)).toBe(360); expect(runExp(true, 40, 450)).toBe(450);
    expect(runExp(false, 0, 40)).toBe(0);
    expect(runExp(false, 1, 40)).toBe(LOSS_EXP.perFall);
    expect(runExp(false, 9, 40)).toBe(36);
    expect(runExp(false, 10, 40)).toBe(40); expect(runExp(false, 45, 40)).toBe(40);
    expect(runExp(false, -3, 40)).toBe(0); expect(runExp(false, 2.5, 40)).toBe(0);
  });
  it('the level gives no power: nothing the sim reads has a level in it', async () => {
    const fs = await import('node:fs');
    for (const f of ['shared/sim/world.ts', 'shared/sim/ninjaWorld.ts', 'shared/sim/loadout.ts', 'shared/sim/createWorld.ts', 'shared/sim/variant.ts'])
      expect(fs.readFileSync(f, 'utf8')).not.toMatch(/levelOf|LEVEL_EXP|economy\.ts/);
  });
  it('the bar and the result card say it in words', async () => {
    const { expBarText } = await import('../src/ui/vault.ts');
    const { levelText, lootHtml } = await import('../src/rewardText.ts');
    expect(expBarText(levelOf(810))).toBe('Lv 2 · EXP 510/600 ถึง Lv 3');
    expect(expBarText(levelOf(5000))).toBe('Lv 5 · สูงสุดของรอบนี้ · EXP 5000');
    expect(levelText({ from: 2, to: 2 })).toBe('');
    expect(levelText({ from: 1, to: 2 })).toContain('Lv 1 → Lv 2');
    const base = { verified: true, loot: true, reward: { rank: 'B', gold: 164, exp: 360 }, items: [], bag: [], mailed: [] };
    expect(lootHtml({ ...base, level: { from: 1, to: 2 } })).toContain('เลเวลอัป');
    expect(lootHtml({ ...base, level: { from: 2, to: 2 } })).not.toContain('เลเวลอัป');
  });
});

// ---------------------------------------------------------------------------------------------------- step D: the shop
describe('DES-039 step D: the shop sells enhancement materials only, priced in whole gold', () => {
  it('the shelf: materials only (no potion, no weapon, no junk); every price a whole number; Lv1 can buy something', () => {
    for (const ver of Object.keys(PRICE_LISTS)) {
      const L = PRICE_LISTS[+ver];
      for (const [id, row] of Object.entries(L.buy)) {
        expect(Object.keys(MATS)).toContain(id);
        expect(Number.isInteger(row!.gold) && row!.gold > 0).toBe(true);
        expect(Number.isInteger(row!.lv) && row!.lv >= 1 && row!.lv <= MAX_LEVEL).toBe(true);
      }
      for (const id of JUNK_IDS) expect(L.buy).not.toHaveProperty(id);
      for (const p of Object.values(L.sell)) expect(Number.isInteger(p)).toBe(true);
    }
    expect(SHOP_IDS).toEqual(['dewlight_shard', 'prism_horn_fragment']);
    expect(SHOP_IDS.some((id) => PRICES.buy[id]!.lv === 1)).toBe(true);
  });
  it('a sell price is never above the buy price of the same thing (in every price list version)', () => {
    for (const ver of Object.keys(PRICE_LISTS)) {
      const L = PRICE_LISTS[+ver] as { sell: Record<string, number>; buy: Record<string, { gold: number } | undefined> };
      for (const id of Object.keys(L.sell)) if (L.buy[id]) expect(L.sell[id]).toBeLessThanOrEqual(L.buy[id]!.gold);
    }
  });
  it('buying: gold out, materials into the bag; refused with nothing changed when locked / poor / full / not sold / a bad count', () => {
    const v = emptyVault(); v.gold = 200;
    const dew = PRICES.buy.dewlight_shard!, horn = PRICES.buy.prism_horn_fragment!;
    const ok = planBuy(v, 'dewlight_shard', 10, dew, 1);
    expect(ok).toEqual({ ok: true, fx: { id: 'dewlight_shard', n: 10, gold: 10 * dew.gold } });
    if (!ok.ok) throw new Error('plan');
    expect(applyBuy(v, ok.fx)).toEqual({ ok: true, id: 'dewlight_shard', n: 10, gold: 10 * dew.gold });
    expect(v.gold).toBe(200 - 10 * dew.gold); expect(matCount(v, 'dewlight_shard')).toBe(10);
    const before = JSON.stringify(v);
    expect(planBuy(v, 'prism_horn_fragment', 1, horn, horn.lv - 1)).toEqual({ ok: false, error: 'locked' });
    expect(planBuy(v, 'prism_horn_fragment', 3, horn, horn.lv)).toEqual({ ok: false, error: 'not-enough' });
    for (const n of [0, -1, 1.5, 100]) expect(planBuy(v, 'dewlight_shard', n, dew, 1)).toEqual({ ok: false, error: 'bad-op' });
    for (const id of ['faint_spore', 'w1', 'toString', '__proto__', 'potion']) expect(planBuy(v, id, 1, undefined, 5)).toEqual({ ok: false, error: 'not-for-sale' });
    expect(planBuy(v, 'faint_spore', 1, { gold: 1, lv: 1 }, 5)).toEqual({ ok: false, error: 'not-for-sale' }); // even with a row: junk is not a material
    expect(JSON.stringify(v)).toBe(before);
    const full = emptyVault(); full.gold = 10_000;
    applyGrant(full, Array.from({ length: BAG_SLOTS }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })), 0, 0, 'r');
    expect(planBuy(full, 'dewlight_shard', 1, dew, 1)).toEqual({ ok: false, error: 'no-room' }); // a purchase never goes to the mailbox
  });
  it('the shop panel preview agrees with the rule and says why it cannot', async () => {
    const { shopState, shopUnlockText } = await import('../src/ui/vault.ts');
    const v = emptyVault(); v.gold = 100;
    expect(shopState(v, levelOf(0), 'dewlight_shard', 5)).toMatchObject({ ok: true, n: 5, gold: 5 * PRICES.buy.dewlight_shard!.gold, max: Math.floor(100 / PRICES.buy.dewlight_shard!.gold) });
    expect(shopState(v, levelOf(0), 'prism_horn_fragment', 1)).toMatchObject({ ok: false, why: `ปลดที่ Lv ${PRICES.buy.prism_horn_fragment!.lv}` });
    expect(shopState(v, levelOf(900), 'prism_horn_fragment', 2)).toMatchObject({ ok: false, why: 'ทองไม่พอ' });
    expect(shopState(v, levelOf(900), 'prism_horn_fragment', 1)).toMatchObject({ ok: true, gold: PRICES.buy.prism_horn_fragment!.gold });
    expect(shopUnlockText()).toContain('Lv 1: เศษน้ำค้างแสง');
    expect(shopUnlockText()).toContain('Lv 3: เศษเขาปริซึม');
  });
});
