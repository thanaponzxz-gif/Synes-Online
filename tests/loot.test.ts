// DES-037 slice 1: the pure rules (tables, bag + mailbox, enhancement) and the weapon % in the ninja sim + its server replay.
import { describe, it, expect } from 'vitest';
import {
  MOB_WEAPON_TABLE, BOSS_WEAPON_TABLE, RARITY, RARITY_IDS, UPGRADE_TABLE, pickWeighted, tableTotal, weaponBonusPct, upgradeSucceeds, upgradeChance,
  dropRights, lootFor, type RarityId,
} from '../shared/rules/loot.ts';
import { BAG_SLOTS, STACK_MAX, applyGrant, claimFitting, claimMail, emptyVault, ensureStarter, equip, matCount, unequip, upgrade, vaultOk, weaponPlace, weaponSnapshot, type Vault } from '../shared/rules/vault.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog, type TickInput } from '../shared/sim/input.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { loadoutHash, loadoutPct, parseLoadout, type Loadout } from '../shared/sim/loadout.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { classNumbers } from '../shared/sim/ninjaClass.ts';
import { Bot } from './bot.ts';

const knightVariant = { dodgeCdTicks: 17 as const, start: 'normal' as const, combatClass: 'knight' as const };
const wpn = (rarity: RarityId, plus: number, classId: 'knight' | 'mage' = 'knight'): Loadout => ({ weapon: { uid: 'w1', classId, rarity, plus } });

describe('DES-037 §A/§B tables', () => {
  it('both weapon tables total 10000 and every roll in [0, 10000) picks exactly the written weights', () => {
    for (const t of [MOB_WEAPON_TABLE, BOSS_WEAPON_TABLE] as const) {
      expect(tableTotal(t)).toBe(10000);
      const n = new Map<unknown, number>();
      for (let r = 0; r < 10000; r++) { const v = pickWeighted<unknown>(t, r); n.set(v, (n.get(v) ?? 0) + 1); }
      for (const row of t) expect(n.get(row.v) ?? 0).toBe(row.w);
    }
    expect(MOB_WEAPON_TABLE.map((r) => r.w)).toEqual([6000, 2500, 1000, 400, 90, 10, 0]); // none / common .. relic
    expect(BOSS_WEAPON_TABLE.map((r) => r.w)).toEqual([0, 0, 7000, 2500, 480, 20]); // common .. relic
  });
  it('a roll outside [0, total) or not an integer never becomes a drop', () => {
    for (const r of [-1, 10000, 0.5, NaN, Infinity]) expect(() => pickWeighted(MOB_WEAPON_TABLE, r)).toThrow();
  });
  it('six tiers each with a name, a number, a shape; no reserved warning colour', () => {
    expect(RARITY_IDS.map((r) => RARITY[r].tier)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(RARITY_IDS.map((r) => RARITY[r].shape)).size).toBe(6);
    for (const r of RARITY_IDS) expect(['#FF7A1A', '#FF3355']).not.toContain(RARITY[r].color.toUpperCase());
  });
  it('rights: every common kill gives one; the boss only on a win', () => {
    expect(dropRights(['s0', 's3', 'boss'], false)).toEqual([{ spawn: 's0', table: 'mob' }, { spawn: 's3', table: 'mob' }]);
    expect(dropRights(['s0', 'boss'], true)).toEqual([{ spawn: 's0', table: 'mob' }, { spawn: 'boss', table: 'boss' }]);
  });
  it('items: 1 shard per monster, 3 fragments for the boss, weapons of the run class from the rolls', () => {
    const rights = dropRights(['s0', 's1', 's2', 's3', 's4', 's5', 'boss'], true);
    const rolls = [0, 6000, 8500, 9500, 9900, 9990, 9999]; // none, common, uncommon, rare, epic, legendary (mob) ; relic (boss)
    const items = lootFor(rights, 'mage', (r) => rolls[rights.indexOf(r)]);
    expect(items).toEqual([
      { k: 'mat', id: 'dewlight_shard', n: 6 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 },
      { k: 'wpn', classId: 'mage', rarity: 'common' }, { k: 'wpn', classId: 'mage', rarity: 'uncommon' }, { k: 'wpn', classId: 'mage', rarity: 'rare' },
      { k: 'wpn', classId: 'mage', rarity: 'epic' }, { k: 'wpn', classId: 'mage', rarity: 'legendary' }, { k: 'wpn', classId: 'mage', rarity: 'relic' },
    ]);
  });
});

describe('DES-037 §C bag of 24 + mailbox', () => {
  it('materials fill their open stacks first, then empty slots left to right; 99 a slot', () => {
    const v = emptyVault();
    applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 150 }], 0, 0, 'r1');
    expect(v.bag.slice(0, 3)).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 99 }, { k: 'mat', id: 'dewlight_shard', n: 51 }, null]);
    applyGrant(v, [{ k: 'mat', id: 'prism_horn_fragment', n: 3 }, { k: 'mat', id: 'dewlight_shard', n: 60 }], 0, 0, 'r2');
    expect(v.bag.slice(0, 4)).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 99 }, { k: 'mat', id: 'dewlight_shard', n: 99 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 }, { k: 'mat', id: 'dewlight_shard', n: 12 }]);
    expect(vaultOk(v)).toBe(true);
  });
  it('a full bag sends the rest to the mailbox at once (99 a mail entry, one per weapon), nothing lost, nothing doubled', () => {
    const v = emptyVault();
    applyGrant(v, Array.from({ length: BAG_SLOTS - 1 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })), 0, 0, 'r1');
    const g = applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 250 }, { k: 'wpn', classId: 'knight', rarity: 'rare' }], 120, 300, 'r2');
    expect(g.bag).toEqual([{ k: 'mat', id: 'dewlight_shard', n: 99 }]);
    expect(g.mailed.map((m) => (m.k === 'wpn' ? m.rarity : m.n))).toEqual([151, 'rare']);
    expect(v.mail.map((m) => (m.item.k === 'mat' ? m.item.n : 'wpn'))).toEqual([99, 52, 'wpn']);
    expect(v.gold).toBe(120); expect(v.exp).toBe(300);
    expect(vaultOk(v)).toBe(true);
  });
  it('claim moves a whole entry only when it fits; claim-what-fits goes oldest first and skips the rest', () => {
    const v = emptyVault();
    applyGrant(v, Array.from({ length: BAG_SLOTS - 1 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })), 0, 0, 'r1');
    applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 99 }, { k: 'mat', id: 'dewlight_shard', n: 40 }, { k: 'wpn', classId: 'knight', rarity: 'epic' }], 0, 0, 'r2');
    // bag: 23 weapons + 99 shards; mail: 40 shards, 1 epic
    expect(v.mail.length).toBe(2);
    const [m40, mEpic] = v.mail.map((m) => m.mid);
    expect(claimMail(v, m40)).toBe('no-room');
    expect(claimMail(v, mEpic)).toBe('no-room');
    // free one slot: the oldest weapon goes away from the bag by wearing it
    expect(equip(v, (v.bag[0] as { uid: string }).uid)).toBe('ok');
    const r = claimFitting(v);
    expect(r.claimed).toEqual([m40]); // 40 shards fit into the free slot; then the bag is full again: the epic stays
    expect(r.skipped).toEqual([mEpic]);
    expect(claimMail(v, m40)).toBe('missing'); // claimed once: a second claim adds nothing
    expect(matCount(v, 'dewlight_shard')).toBe(139);
    expect(vaultOk(v)).toBe(true);
  });
  it('wearing swaps with the worn one; taking off goes to the bag, or the mailbox when the bag is full', () => {
    const v = emptyVault();
    expect(ensureStarter(v, 'knight')).toBe(true);
    expect(ensureStarter(v, 'knight')).toBe(false); // once per class, ever
    const starter = v.equipped.knight!;
    applyGrant(v, [{ k: 'wpn', classId: 'knight', rarity: 'rare' }], 0, 0, 'r1');
    const rare = (v.bag[0] as { uid: string }).uid;
    expect(equip(v, rare)).toBe('ok');
    expect(v.equipped.knight).toBe(rare);
    expect(v.bag[0]).toEqual({ k: 'wpn', uid: starter });
    expect(weaponSnapshot(v, 'knight')).toMatchObject({ rarity: 'rare', plus: 0, pct: 2 });
    applyGrant(v, Array.from({ length: BAG_SLOTS - 1 }, () => ({ k: 'mat' as const, id: 'dewlight_shard' as const, n: STACK_MAX })), 0, 0, 'r2');
    expect(unequip(v, 'knight')).toBe('mailed');
    expect(weaponPlace(v, rare)).toBe('mail');
    expect(weaponSnapshot(v, 'knight')).toBeNull();
    expect(vaultOk(v)).toBe(true);
  });
});

describe('DES-037 §E enhancement', () => {
  const rich = (): { v: Vault; uid: string } => {
    const v = emptyVault(); ensureStarter(v, 'knight');
    applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 200 }, { k: 'mat', id: 'prism_horn_fragment', n: 20 }], 2000, 0, 'r');
    return { v, uid: v.equipped.knight! };
  };
  it('the table: costs, chances, 2 x plus %', () => {
    expect(UPGRADE_TABLE.map((r) => [r.to, r.dew, r.horn, r.gold, r.okW])).toEqual([[1, 3, 0, 20, 100], [2, 6, 0, 30, 100], [3, 9, 1, 40, 90], [4, 12, 2, 60, 80], [5, 15, 3, 80, 70], [6, 18, 4, 100, 60]]);
    expect(weaponBonusPct('common', 0)).toBe(0); expect(weaponBonusPct('common', 1)).toBe(2); expect(weaponBonusPct('relic', 6)).toBe(17);
  });
  it('success raises the plus and takes the cost; not enough takes nothing and counts no failure; +6 is the top', () => {
    const v = emptyVault(); ensureStarter(v, 'knight'); const uid = v.equipped.knight!;
    applyGrant(v, [{ k: 'mat', id: 'dewlight_shard', n: 2 }], 20, 0, 'r');
    expect(upgrade(v, uid, 0, 0)).toEqual({ ok: false, error: 'not-enough' });
    expect(v.weapons[uid]).toMatchObject({ plus: 0, fails: 0 }); expect(v.gold).toBe(20); expect(matCount(v, 'dewlight_shard')).toBe(2);
    const { v: r, uid: u } = rich();
    for (let p = 0; p < 6; p++) expect(upgrade(r, u, p, 0)).toMatchObject({ ok: true, success: true, plus: p + 1 });
    expect(upgrade(r, u, 6, 0)).toEqual({ ok: false, error: 'max' });
    expect(matCount(r, 'dewlight_shard')).toBe(200 - (3 + 6 + 9 + 12 + 15 + 18));
    expect(matCount(r, 'prism_horn_fragment')).toBe(20 - (1 + 2 + 3 + 4));
    expect(r.gold).toBe(2000 - (20 + 30 + 40 + 60 + 80 + 100));
  });
  it('a failure keeps the plus and the weapon; 2 failures in a row on one target make the 3rd sure; a stale plus changes nothing', () => {
    const { v, uid } = rich();
    upgrade(v, uid, 0, 0); upgrade(v, uid, 1, 0); // +2 (both 100 %)
    expect(upgrade(v, uid, 1, 0)).toEqual({ ok: false, error: 'stale' });
    const fail = upgrade(v, uid, 2, 95); // +3 is 90 %: roll 95 fails
    expect(fail).toMatchObject({ ok: true, success: false, plus: 2, fails: 1 });
    expect(upgrade(v, uid, 2, 99)).toMatchObject({ ok: true, success: false, plus: 2, fails: 2 });
    expect(upgradeChance(2, 2)).toBe(100);
    expect(upgradeSucceeds(2, 2, 99)).toBe(true);
    expect(upgrade(v, uid, 2, 99)).toMatchObject({ ok: true, success: true, plus: 3, fails: 0 }); // the 3rd: sure, whatever the roll
    expect(v.weapons[uid]).toMatchObject({ plus: 3, fails: 0 });
    expect(weaponPlace(v, uid)).toBe('equipped');
  });
});

/** run a bot on a world and return the world + the log */
function botRun(seed: number, loadout: Loadout | null, maxTicks = 30 * 60 * 10, inputs?: TickInput[]) {
  const w = createWorld(seed, knightVariant, NINJA_RULESET, loadout) as NinjaWorld, bot = new Bot(1), log = new InputLog(), used: TickInput[] = [];
  while (!w.finished && w.tick < maxTicks) { const i = inputs ? inputs[w.tick] ?? { mx: 0, mz: 0, b: 0 } : bot.think(w); used.push(i); log.push(i); w.step(i); }
  return { w, log, used };
}

describe('DES-037 §D/§E the weapon in the sim', () => {
  it('common +1 on each class base hit = x1.02 (knight 10 -> 10.2, barbarian 12 -> 12.24, mage 7 -> 7.14, ranger 6 -> 6.12, rogue 8 -> 8.16, hooded 10 -> 10.2)', () => {
    const want: Record<string, number> = { knight: 10.2, barbarian: 12.24, mage: 7.14, ranger: 6.12, rogue: 8.16, rogue_hooded: 10.2 };
    for (const [cls, v] of Object.entries(want)) { const C = classNumbers(cls), first = C.ranged ? C.boltDmg[0] : C.combo[0].dmg; expect((first * (100 + loadoutPct(wpn('common', 1)))) / 100).toBeCloseTo(v, 10); } // mage / ranger: the bolt
  });
  it('no weapon and common +0 are the DES-036 baseline exactly (same hits, same whole-run numbers)', () => {
    const a = botRun(3, null), b = botRun(3, wpn('common', 0));
    expect(a.w.victory).toBe(true);
    expect(b.w.summary()).toEqual(a.w.summary());
    expect(b.w.run).toEqual(a.w.run);
    expect(b.log.data).toEqual(a.log.data);
  });
  it('every weapon hit = the baseline hit x (100 + %) / 100, the echo needle and the rest untouched (same inputs, up to the first kill)', () => {
    const base = botRun(4, null, 30 * 60 * 3);
    const A = createWorld(4, knightVariant, NINJA_RULESET, null) as NinjaWorld, B = createWorld(4, knightVariant, NINJA_RULESET, wpn('epic', 2)) as NinjaWorld; // 3 + 4 = 7 %
    expect(B.weaponPct).toBe(7);
    let compared = 0;
    for (const i of base.used) {
      const ea = A.step(i), eb = B.step(i);
      const ha = ea.filter((e) => e.t === 'hit' && e.byPlayer) as { amount: number; sourceActionKind?: string }[], hb = eb.filter((e) => e.t === 'hit' && e.byPlayer) as { amount: number }[];
      expect(hb.length).toBe(ha.length);
      ha.forEach((h, k) => { expect(hb[k].amount).toBeCloseTo(h.sourceActionKind === 'echo_needle' ? h.amount : (h.amount * 107) / 100, 10); compared++; });
      if (ea.some((e) => e.t === 'death') || eb.some((e) => e.t === 'death')) break;
    }
    expect(compared).toBeGreaterThan(3);
  });
  it('the server replay with the run loadout gives the same run as the client; another loadout does not', () => {
    const L = wpn('legendary', 6); // 4 + 12 = 16 %
    const c = botRun(5, L);
    expect(c.w.victory).toBe(true);
    const ok = replayRun(5, c.log.data, undefined, knightVariant, NINJA_RULESET, L);
    expect(ok.ok).toBe(true);
    expect(ok.summary).toEqual(c.w.summary());
    expect(ok.runDmg).toEqual(c.w.run.dmg);
    expect(ok.kills).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'boss']);
    const other = replayRun(5, c.log.data, undefined, knightVariant, NINJA_RULESET, null);
    expect(other.runDmg).not.toEqual(c.w.run.dmg);
    expect(loadoutHash(L)).not.toBe(loadoutHash(null));
    expect(loadoutHash(parseLoadout(JSON.parse(JSON.stringify(L))))).toBe(loadoutHash(L));
  });
  it('the whole-run effective damage equals the HP really taken off (weapon % with decimals)', () => {
    const { w } = botRun(6, wpn('relic', 6)); // 17 %
    expect(w.victory).toBe(true);
    const dealt = Object.values(w.run.dmg).reduce((n, v) => n + v, 0);
    const taken = w.actors.filter((e) => e.kind !== 'player').reduce((n, e) => n + (e.maxHp - Math.max(0, e.hp)), 0);
    if (w.stats.deaths === 0) expect(dealt).toBeCloseTo(taken, 6);
    else expect(dealt).toBeGreaterThanOrEqual(taken - 1e-6); // a retry heals the living ones; what was dealt stays counted
    for (const e of w.actors) if (e.kind !== 'player' && !e.alive) expect(e.hp).toBe(0);
  });
  it('a bad loadout reads as none (the sim never trusts a malformed one)', () => {
    expect(parseLoadout({ weapon: { uid: 'w', classId: 'knight', rarity: 'mythic', plus: 0 } })).toBeNull();
    expect(parseLoadout({ weapon: { uid: 'w', classId: 'knight', rarity: 'rare', plus: 7 } })).toBeNull();
    expect(loadoutPct({ weapon: { uid: 'w', classId: 'knight', rarity: 'rare', plus: 9 } } as Loadout)).toBe(0);
  });
});
