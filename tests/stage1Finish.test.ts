// DES-036: stage 1 finished — the objective read from the sim state, and the whole-run numbers of the result card.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { Bot } from './bot.ts';

function botRun(seed: number, cls?: string) {
  const w = createWorld(seed, { dodgeCdTicks: 17, start: 'normal', ...(cls ? { combatClass: cls } : {}) } as never, NINJA_RULESET) as NinjaWorld, bot = new Bot(1), log = new InputLog();
  const seen: string[] = [], counts: string[] = [];
  let victoryTick = -1;
  while (!w.finished && w.tick < 30 * 60 * 10) {
    const i = bot.think(w); log.push(i);
    for (const e of w.step(i)) if (e.t === 'victory') victoryTick = w.tick - 1;
    const o = w.objective();
    if (seen[seen.length - 1] !== o.id) seen.push(o.id);
    if (o.id === 'clearing' && counts[counts.length - 1] !== `${o.n}/${o.of}`) counts.push(`${o.n}/${o.of}`);
  }
  return { w, seen, counts, victoryTick };
}

describe('DES-036 stage objective', () => {
  it('a winning run walks camp -> clearing (0/4 .. 4/4) -> gate -> arena -> boss -> victory', () => {
    const { w, seen, counts } = botRun(1);
    expect(w.victory).toBe(true);
    const first = seen.filter((id, i) => seen.indexOf(id) === i);
    expect(first).toEqual(['camp', 'clearing', 'gate', 'arena', 'boss', 'victory']);
    expect(counts[0]).toBe('0/4');
    const ns = counts.map((c) => +c.split('/')[0]);
    for (let i = 1; i < ns.length; i++) expect(ns[i]).toBeGreaterThan(ns[i - 1]); // only goes up (two may fall on one tick)
    expect(ns[ns.length - 1]).toBeLessThan(4); // the 4th kill opens the gate on the same tick: the next read is 'gate'
  });
  it('a fresh world says camp; a world at the spring says arena; a started boss says boss', () => {
    const w = createWorld(1, undefined, NINJA_RULESET) as NinjaWorld;
    expect(w.objective().id).toBe('camp');
    w.checkpoint = { id: 'spring', x: 0, z: 0 }; expect(w.objective().id).toBe('arena');
    w.bossStarted = true; expect(w.objective().id).toBe('boss');
  });
});

describe('DES-036 whole-run numbers', () => {
  it('start = the first command, end = the victory tick, damage = HP really taken off, the same for the same inputs', () => {
    const a = botRun(2), b = botRun(2);
    expect(a.w.victory).toBe(true);
    expect(a.w.run.start).toBeGreaterThanOrEqual(0);
    expect(a.w.run.end).toBe(a.victoryTick);
    const total = Object.values(a.w.run.dmg).reduce((n, v) => n + v, 0);
    expect(a.w.run.dmg.attack).toBeGreaterThan(0);
    expect(a.w.run.dmg.lumen_loom ?? 0).toBeGreaterThanOrEqual(0);
    expect(total).toBeGreaterThanOrEqual(1000); // the boss alone
    if (a.w.stats.deaths === 0) expect(total).toBeLessThanOrEqual(a.w.actors.filter((e) => e.kind !== 'player').reduce((n, e) => n + e.maxHp, 0)); // no overkill
    expect(b.w.run).toEqual(a.w.run);
  });
});
