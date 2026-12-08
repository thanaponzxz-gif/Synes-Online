// DES-042 (owner 2026-12-05 "อยากเพิ่มระบบโจมตีอัตโนมัติที่บอสได้" + "เพิ่มเลือดของผู้เล่นหน่อย"): on `ninja-roam-2`, `ninja-stage2-2` and
// `ninja-windleaf-1` Auto keeps running into the boss fight and fights the boss (combo + skills 1-3, never the ult, a dodge or a potion; it
// never walks into a warning, never walks out of one), and the player has NINJA_DES042.maxHp HP. Every older ninja ruleset keeps 120 HP
// and Auto switching itself off in the boss area (the golden five are also held tick by tick by tests/ninjaGolden.test.ts).
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent, Telegraph } from '../shared/sim/world.ts';
import { AXIS, BTN, NO_INPUT, quantize, type TickInput } from '../shared/sim/input.ts';
import { autoShown } from '../shared/sim/auto.ts';
import { NINJA, NINJA_DES042, TICK } from '../shared/data/tuning.ts';
import { AUTO_BOSS_RULESETS, NINJA_RULESETS, autoBossFor, type Ruleset } from '../shared/sim/ruleset.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { InputLog } from '../shared/sim/input.ts';
import type { CombatClass } from '../shared/sim/variant.ts';
import { NINJA_GOLDEN_RULESETS } from './ninjaDigest.ts';
import { Bot } from './bot.ts';
import { AUTO_ON, runBoss, threatened } from './autoBossRun.ts';
import { NINJA_ENEMIES } from '../shared/data/ninjaStage.ts';

const NEW = AUTO_BOSS_RULESETS as readonly Ruleset[];
const bossStart = (r: Ruleset, seed = 1, cls?: CombatClass) => createWorld(seed, { dodgeCdTicks: 17, start: 'boss', ...(cls ? { combatClass: cls } : {}) }, r) as NinjaWorld;
/** the test bot walks from the pre-boss checkpoint into the arena; returns every event on the way */
function walkIn(w: NinjaWorld, first?: TickInput): SimEvent[] {
  const bot = new Bot(1), ev: SimEvent[] = [];
  if (first) ev.push(...w.step(first));
  for (let i = 0; i < 3000 && !w.bossStarted; i++) ev.push(...w.step(bot.think(w)));
  expect(w.bossStarted).toBe(true);
  return ev;
}
/** what Auto saw when it chose this tick's input: the player's spot, the boss's state, every warning up and whether it was clear of her */
interface Pre { x: number; z: number; boss: string; tele: { t: Telegraph; clear: boolean }[] }
/** run with no input (Auto drives) until the player falls, the boss falls or `n` ticks; `each` gets Auto's own input of the tick */
function autoAlone(w: NinjaWorld, n: number, each?: (q: TickInput, ev: SimEvent[], pre: Pre) => void): SimEvent[] {
  const all: SimEvent[] = [], res = w.auto.resolve.bind(w.auto), p = w.player;
  let q: TickInput = NO_INPUT, pre: Pre = { x: 0, z: 0, boss: '', tele: [] };
  w.auto.resolve = (ww, inp) => {
    pre = { x: p.x, z: p.z, boss: w.boss.state, tele: w.tele.map((t) => ({ t, clear: !w.insideTele(t, p.x, p.z, p.r * 0.5) })) };
    return (q = res(ww, inp));
  };
  for (let i = 0; i < n && !w.finished && !w.ns.down; i++) { q = NO_INPUT; const ev = w.step({ ...NO_INPUT }); all.push(...ev); each?.(q, ev, pre); }
  w.auto.resolve = res;
  return all;
}
const started = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: 'action-start' }> => e.t === 'action-start');

describe('DES-042: which rulesets', () => {
  it('the stage 1 hunt, the frost lake and the wind-leaf forest; never the golden five or any other ninja ruleset', () => {
    expect([...AUTO_BOSS_RULESETS].sort()).toEqual(['ninja-roam-2', 'ninja-roam-3', 'ninja-stage2-2', 'ninja-stage2-3', 'ninja-windleaf-1', 'ninja-windleaf-2']); // DES-043: the pack-leader versions too
    for (const r of NINJA_GOLDEN_RULESETS) expect(autoBossFor(r), r).toBe(false);
    for (const r of NINJA_RULESETS) expect((createWorld(1, undefined, r) as NinjaWorld).auto.bossFight, r).toBe(autoBossFor(r));
  });
});

describe('DES-042: player HP', () => {
  it(`is ${NINJA_DES042.maxHp} on the three rulesets and ${NINJA.maxHp} on every other ninja ruleset`, () => {
    expect(NINJA_DES042.maxHp).toBeGreaterThan(NINJA.maxHp);
    expect(NINJA_DES042.maxHp).toBeLessThanOrEqual(Math.round(NINJA.maxHp * 1.3)); // "หน่อย": a little, at most +30%
    for (const r of NINJA_RULESETS) {
      const p = createWorld(1, undefined, r).player, hp = autoBossFor(r) ? NINJA_DES042.maxHp : NINJA.maxHp;
      expect([p.maxHp, p.hp], r).toEqual([hp, hp]);
    }
  });
  it.each(NEW)('%s: a retry after a defeat fills it to the new HP again, and the potion stops at it', (r) => {
    const w = bossStart(r);
    w.player.hp = NINJA_DES042.maxHp - 10;
    for (let i = 0; i < NINJA.potion.end + 1; i++) w.step(quantize(0, 0, i === 0 ? BTN.POTION : 0));
    expect(w.player.hp).toBe(NINJA_DES042.maxHp);
    (w as unknown as { fall(now: number): void }).fall(w.tick);
    for (let i = 0; i < NINJA.retryTicks + 4 && w.ns.down; i++) w.step(quantize(0, 0, i % 2 ? BTN.RETRY : 0));
    expect(w.ns.down).toBe(false);
    expect([w.player.hp, w.player.maxHp]).toEqual([NINJA_DES042.maxHp, NINJA_DES042.maxHp]);
  });
});

describe('DES-042: Auto in the boss fight', () => {
  it.each(NEW)('%s: switched on at the checkpoint it stays on through the walk in and the boss start, and fights the boss', (r) => {
    const w = bossStart(r);
    const ev = walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
    expect(ev.some((e) => e.t === 'auto-off')).toBe(false);
    expect(w.auto.s.enabled).toBe(true);
    expect(autoShown(w)).toBe(true); // the HUD keeps the Auto controls in the arena
    const hp0 = w.boss.hp, fight = autoAlone(w, 30 * 12);
    expect(w.auto.target === w.boss.id || w.ns.down).toBe(true);
    expect(w.boss.hp).toBeLessThan(hp0 * 0.85); // 12 s of Auto takes a real bite out of it
    const mine = started(fight).filter((e) => e.kind !== 'dodge');
    expect(mine.length).toBeGreaterThan(5);
    expect(fight.some((e) => e.t === 'hit' && e.byPlayer && e.target === w.boss.id)).toBe(true);
  });

  it('it uses skills 1, 2 and 3 on the boss, and never the ult, a dodge or a potion (meter kept full, potions in the bag)', () => {
    for (const r of NEW) {
      const w = bossStart(r, 2);
      walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
      w.ns.meter = NINJA.meter.max; w.player.hp = NINJA_DES042.maxHp; // full meter all along; potions in the bag
      const ev = autoAlone(w, 30 * 25, () => { w.ns.meter = NINJA.meter.max; });
      const kinds = new Set(started(ev).map((e) => e.kind));
      for (const k of ['spin_slash', 'resonant_knot', 'chime_storm', 'attack']) expect(kinds.has(k as never), `${r} ${k}`).toBe(true);
      for (const k of ['lumen_loom', 'dodge', 'potion']) expect(kinds.has(k as never), `${r} ${k}`).toBe(false);
    }
  });

  it('the knot goes in only on an opening: the boss stunned, or resting after a move', () => {
    let knots = 0;
    for (const r of NEW) for (const seed of [1, 3]) {
      const w = bossStart(r, seed);
      walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
      autoAlone(w, 30 * 40, (_q, ev, pre) => {
        for (const e of started(ev)) if (e.kind === 'resonant_knot') { knots++; expect(['stunned', 'recover'], `${r} ${seed}`).toContain(pre.boss); }
      });
    }
    expect(knots).toBeGreaterThan(4);
  });

  it('it never walks into a warning: no step of its own goes from outside a warning that is up into it', () => {
    for (const r of NEW) for (const seed of [1, 2]) {
      const w = bossStart(r, seed);
      walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
      let walked = 0;
      autoAlone(w, 30 * 40, (q, _ev, pre) => {
        if (!q.mx && !q.mz) return;
        walked++;
        const k = (NINJA.speed * TICK) / AXIS, x = pre.x + q.mx * k, z = pre.z + q.mz * k; // where her own walk takes her this tick
        for (const b of pre.tele) if (b.clear) expect(w.insideTele(b.t, x, z, w.player.r * 0.5), `${r} seed ${seed} tick ${w.tick}`).toBe(false);
      });
      expect(walked, `${r} ${seed}`).toBeGreaterThan(10);
    }
  });

  it("a charging boss's line counts as a warning for Auto: standing in it ahead of the boss she stops walking and the charge is hers to dodge", () => {
    const w = bossStart('ninja-roam-2');
    walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
    const b = w.boss, C = { x: -2, z: -76 };
    Object.assign(b, { x: C.x - 7, z: C.z - 2.5, state: 'charge', atk: 'charge', dx: 1, dz: 0, travel: 0, hitDone: false });
    Object.assign(w.player, { x: C.x + 4, z: C.z - 2.5 }); // on the line, 11 m ahead (the charge's own warning is already gone)
    w.tele = [];
    let walked = 0, inside = 0, hurt = 0;
    autoAlone(w, 30, (q, ev, pre) => {
      if (pre.boss !== 'charge') return;
      if (q.mx || q.mz) walked++;
      if (w.auto.hold === 'inside') inside++;
      for (const e of ev) if (e.t === 'hit' && !e.byPlayer) hurt += e.amount;
    });
    expect(walked).toBe(0);
    expect(inside).toBeGreaterThan(5);
    expect(hurt).toBe(NINJA_ENEMIES.prismback.attacks.charge.dmg);
  });

  it("while the boss charges, no step of Auto's goes from beside its line into the rest of it (fights where the player dodges)", () => {
    let checked = 0;
    for (const r of ['ninja-roam-2', 'ninja-windleaf-1'] as Ruleset[]) for (const seed of [1, 2, 3, 4, 5]) {
      const w = bossStart(r, seed), bot = new Bot(1);
      walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
      const res = w.auto.resolve.bind(w.auto), p = w.player;
      let q: TickInput = NO_INPUT, line: Telegraph | null = null, x0 = 0, z0 = 0;
      w.auto.resolve = (ww, inp) => {
        const B = w.boss;
        line = B.state === 'charge' ? { shape: 'line', x: B.x, z: B.z, dx: B.dx, dz: B.dz, r: NINJA_ENEMIES.prismback.attacks.charge.r - B.travel + B.r, w: 2 * (B.r + p.r) } as Telegraph : null;
        x0 = p.x; z0 = p.z;
        return (q = res(ww, inp));
      };
      for (let i = 0; i < 30 * 120 && !w.finished && !w.ns.down; i++) {
        const think = bot.think(w);
        q = NO_INPUT; line = null;
        w.step(threatened(w) || (think.b & BTN.POTION) ? think : { ...NO_INPUT });
        const L = line as Telegraph | null;
        if (!L || w.auto.paused || (!q.mx && !q.mz) || w.insideTele(L, x0, z0, p.r * 0.5)) continue;
        checked++;
        const k = (NINJA.speed * TICK) / AXIS;
        expect(w.insideTele(L, x0 + q.mx * k, z0 + q.mz * k, p.r * 0.5), `${r} ${seed} tick ${w.tick}`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('manual input still wins: a dodge goes through at once, and Auto takes over again after it', () => {
    const w = bossStart('ninja-roam-2');
    walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
    autoAlone(w, 45);
    const ev: SimEvent[] = [];
    ev.push(...w.step(quantize(1, 0, BTN.DODGE)));
    expect(w.ns.action?.kind).toBe('dodge');
    expect(w.ns.action?.auto).toBe(false);
    expect(w.auto.paused).toBe(true);
    const after = autoAlone(w, 60);
    expect(started(after).some((e) => e.kind !== 'dodge')).toBe(true);
  });

  it('the same input log replays to the same result through the server path', () => {
    const w = bossStart('ninja-roam-2', 4), log = new InputLog(), bot = new Bot(1);
    let on = false;
    for (let i = 0; i < 30 * 70 && !w.finished && !w.ns.down; i++) {
      let inp: TickInput = w.bossStarted ? { ...NO_INPUT } : bot.think(w);
      if (w.bossStarted && !on) { inp = { ...inp, auto: AUTO_ON }; on = true; }
      log.push(inp); w.step(inp);
    }
    const v = replayRun(4, log.data, undefined, { dodgeCdTicks: 17, start: 'boss' }, 'ninja-roam-2');
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(w.summary());
  });
});

describe('DES-042: older rulesets keep the old rule', () => {
  it('ninja-roam-1: Auto switches itself off on the way to the boss, and the HUD hides it there', () => {
    const w = bossStart('ninja-roam-1');
    const ev = walkIn(w, { ...NO_INPUT, auto: AUTO_ON });
    expect(ev.filter((e) => e.t === 'auto-off')).toEqual([{ t: 'auto-off', reason: 'boss' }]);
    expect(w.auto.s.enabled).toBe(false);
    expect(autoShown(w)).toBe(false);
  });
});

describe('DES-042: Auto alone does not beat the boss; with a player who dodges it does (bot table: docs/qa/auto-boss/bots.md)', () => {
  const seeds = [1, 2, 3, 4, 5];
  it.each(['ninja-roam-2', 'ninja-windleaf-1'] as Ruleset[])('%s (Prismback): Auto with no input loses on every seed', (r) => {
    for (const s of seeds) expect(runBoss(r, s, 'auto').win1, `seed ${s}`).toBe(false);
  });
  it('ninja-stage2-2 (Hymar): Auto with no input loses on at least 4 of 5 seeds', () => {
    expect(seeds.filter((s) => runBoss('ninja-stage2-2', s, 'auto').win1).length).toBeLessThanOrEqual(1);
  });
  it('every class: Auto with no input loses the stage 1 boss (seeds 1-3)', () => {
    for (const c of ['melee', 'knight', 'mage', 'barbarian', 'ranger', 'rogue', 'rogue_hooded'] as CombatClass[]) for (const s of [1, 2, 3]) expect(runBoss('ninja-roam-2', s, 'auto', c).win1, `${c} ${s}`).toBe(false);
  });
  it('Auto + a player who only dodges beats the stage 1 boss on every seed; so does the test bot alone', () => {
    for (const s of seeds) {
      expect(runBoss('ninja-roam-2', s, 'auto+dodge').win1, `auto+dodge ${s}`).toBe(true);
      expect(runBoss('ninja-roam-2', s, 'manual').win1, `manual ${s}`).toBe(true);
    }
  });
});
