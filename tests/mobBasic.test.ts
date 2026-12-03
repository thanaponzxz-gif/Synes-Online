// DES-034: common monsters use a ring-less basic attack; the ringed skill is a chance per round, capped at 2 rings, starts 18 ticks apart.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { NINJA } from '../shared/data/tuning.ts';

const M = NINJA.mob;
type Open = { rng: { int(n: number): number }; mobNext: number };
/** every common monster stands `gap` m from the player, awake; the player never dies */
function crowd(seed: number, roll: number | null, gap = 1.2) {
  const w = createWorld(seed, undefined, NINJA_RULESET) as NinjaWorld, p = w.player;
  if (roll !== null) (w as unknown as Open).rng.int = () => roll;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling');
  mobs.forEach((a, i) => { const s = i % 2 ? 1 : -1; a.x = p.x + s * gap; a.z = p.z + (Math.floor(i / 2) - 1) * 0.3; a.active = true; a.state = 'approach'; });
  return { w, mobs };
}
function play(w: NinjaWorld, ticks: number, input: (i: number) => number = () => 0) {
  const ev: any[] = [], rings: number[] = [];
  for (let i = 0; i < ticks; i++) {
    const q = quantize(0, 0, 0); q.b = input(i);
    for (const e of w.step(q)) ev.push({ ...e, at: w.tick - 1 } as SimEvent & { at: number });
    w.player.hp = w.player.maxHp;
    rings.push(w.actors.filter((a) => (a.atk === 'hop' || a.atk === 'rush') && ['windup', 'hop', 'rush'].includes(a.state)).length);
  }
  return { ev, rings };
}

describe('DES-034 common monsters', () => {
  it('a roll at or above the chance is the basic attack: no telegraph, the hit lands exactly 21 / 24 ticks after the tell', () => {
    const { w, mobs } = crowd(3, 99), { ev } = play(w, 300);
    expect(ev.some((e) => e.t === 'telegraph')).toBe(false);
    const tells = ev.filter((e) => e.t === 'mob-tell'), strikes = ev.filter((e) => e.t === 'mob-strike');
    expect(tells.length).toBeGreaterThan(4);
    for (const t of tells) {
      if (t.t !== 'mob-tell') continue;
      const kind = mobs.find((a) => a.id === t.id)!.kind as 'puffcap' | 'thornling';
      expect(t.hit).toBe(M[kind].basic.hit);
      const s = strikes.find((x) => x.t === 'mob-strike' && x.id === t.id && x.at >= t.at);
      if (s) expect(s.at - t.at).toBe(t.hit);
    }
    const dmg = new Set(ev.filter((e) => e.t === 'hit' && !e.byPlayer).map((e) => (e as { amount: number }).amount));
    expect([...dmg].every((d) => d === 6 || d === 8)).toBe(true); expect(dmg.size).toBeGreaterThan(0);
  });
  it('starts are at least 18 ticks apart, whatever the crowd', () => {
    for (const roll of [0, 99, null]) {
      const { w } = crowd(5, roll), { ev } = play(w, 400);
      const starts = ev.filter((e) => e.t === 'mob-tell' || e.t === 'telegraph').map((e) => e.at);
      expect(starts.length).toBeGreaterThan(3);
      for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(M.gapTicks);
    }
  });
  it('every roll a skill: never more than 2 common rings at once, the rest fall back to the basic attack', () => {
    const { w } = crowd(7, 0), { ev, rings } = play(w, 600);
    expect(Math.max(...rings)).toBeLessThanOrEqual(M.ringCap);
    expect(ev.some((e) => e.t === 'telegraph')).toBe(true);
  });
  it('chance edges: 19 is a hop and 20 is not; 24 is a rush and 25 is not', () => {
    const first = (roll: number, kind: string) => {
      const { w, mobs } = crowd(3, roll); for (const a of mobs) if (a.kind !== kind) { a.alive = false; }
      const { ev } = play(w, 60); return ev.find((e) => e.t === 'mob-tell' || e.t === 'telegraph')!.t;
    };
    expect(first(19, 'puffcap')).toBe('telegraph'); expect(first(20, 'puffcap')).toBe('mob-tell');
    expect(first(24, 'thornling')).toBe('telegraph'); expect(first(25, 'thornling')).toBe('mob-tell');
  });
  it('walking out of the locked cone before the hit tick = no damage; standing = damage', () => {
    const one = (move: boolean) => {
      const { w, mobs } = crowd(3, 99); mobs.forEach((a, i) => { if (i) a.alive = false; });
      let hurt = 0;
      for (let i = 0; i < 40; i++) { for (const e of w.step(quantize(0, move && i > 2 ? 1 : 0, 0))) if (e.t === 'hit' && !e.byPlayer) hurt++; }
      return hurt;
    };
    expect(one(false)).toBe(1); expect(one(true)).toBe(0);
  });
  it('a dodge on the hit tick is a perfect, and the basic attack then deals nothing', () => {
    const { w, mobs } = crowd(3, 99); mobs.forEach((a, i) => { if (i) a.alive = false; });
    const hit = M[mobs[0].kind as 'puffcap' | 'thornling'].basic.hit;
    const { ev } = play(w, 40, (i) => (i === hit ? BTN.DODGE : 0));
    expect(ev.some((e) => e.t === 'perfect')).toBe(true);
    expect(ev.some((e) => e.t === 'hit' && !e.byPlayer)).toBe(false);
  });
  it('same seed, same inputs = the same events (the roll comes from the run rng)', () => {
    const a = play(crowd(11, null).w, 500).ev, b = play(crowd(11, null).w, 500).ev;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.some((e) => e.t === 'mob-tell')).toBe(true);
  });
});
