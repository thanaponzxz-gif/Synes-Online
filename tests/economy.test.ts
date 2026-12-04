// DES-039 (team B for team A, economy meeting 2026-12-04): the pure rules of the economy (shared/, no server).
// Step A: the fall log of the sim, killsOf per ruleset, the 45-fall cap and the monster-weapon cap.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NO_INPUT, InputLog } from '../shared/sim/input.ts';
import type { World, Actor } from '../shared/sim/world.ts';
import { killsOf, replayRun } from '../shared/rules/validate.ts';
import { NINJA_HUNT } from '../shared/data/tuning.ts';
import { LOOT_CAPS, MOB_WEAPON_TABLE, dropRights, lootFor, tableTotal, type DropRight, type RarityId } from '../shared/rules/loot.ts';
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
