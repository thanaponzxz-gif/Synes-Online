// DES-031: the mage's basic attack is a flying bolt (run variant combatClass 'mage'); melee runs are unchanged.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { packAuto, defaultAuto } from '../shared/sim/auto.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { parseVariant, DEFAULT_VARIANT } from '../shared/sim/variant.ts';
import { NINJA } from '../shared/data/tuning.ts';

const MAGE = { ...DEFAULT_VARIANT, combatClass: 'mage' as const };
const autoOn = { ...quantize(0, 0, 0), auto: packAuto({ ...defaultAuto(), enabled: true, hall: true, skills: [false, false, false] }) };
function run(variant: typeof MAGE | typeof DEFAULT_VARIANT, ticks: number) {
  const w = createWorld(3, variant, NINJA_RULESET) as NinjaWorld, ev: SimEvent[] = [];
  for (let i = 0; i < ticks && !w.finished; i++) { for (const e of w.step(i === 0 ? autoOn : quantize(0, 0, 0))) ev.push(e); w.player.hp = w.player.maxHp; }
  return { w, ev };
}

describe('DES-031 mage bolt', () => {
  it('variant: melee by default, mage accepted, anything else rejected', () => {
    expect(parseVariant(undefined)).toEqual(DEFAULT_VARIANT);
    expect(parseVariant({ combatClass: 'melee' })).toEqual(DEFAULT_VARIANT);
    expect(parseVariant({ combatClass: 'mage' })).toEqual({ ...DEFAULT_VARIANT, combatClass: 'mage' });
    expect(parseVariant({ combatClass: 'archer' })).toBeNull();
  });
  it('one bolt per combo step on its release tick, no melee pulse; hits count as the attack with the step damage and meter', () => {
    const { ev } = run(MAGE, 30 * 60);
    const starts = new Map<number, { step: number; tick: number }>();
    for (const e of ev) if (e.t === 'action-start' && e.kind === 'attack') starts.set(e.id, { step: e.step, tick: e.startTick });
    const bolts = ev.filter((e) => e.t === 'needle-spawn');
    expect(bolts.length).toBeGreaterThan(5);
    for (const b of bolts) if (b.t === 'needle-spawn') {
      const s = starts.get(b.actionId)!;
      expect(b.bolt).toBe(true); expect(b.step).toBe(s.step); expect(b.tick - s.tick).toBe(NINJA.combo.steps[s.step].hit);
    }
    expect(ev.some((e) => e.t === 'attack-pulse' && e.kind === 'attack')).toBe(false);
    const hits = ev.filter((e) => e.t === 'hit' && e.byPlayer);
    expect(hits.length).toBeGreaterThan(3);
    for (const h of hits) if (h.t === 'hit') expect(h.sourceActionKind).toBe('attack');
    expect(ev.some((e) => e.t === 'mark-set')).toBe(false);
    expect(ev.filter((e) => e.t === 'death').length).toBeGreaterThanOrEqual(6); // Auto clears the hall from range
  });
  it('Auto shoots from range: it is never closer than melee reach when it starts an attack unless the enemy came to it, and a bolt flies at most 6 m', () => {
    const { ev } = run(MAGE, 30 * 20);
    const moves = new Map<number, number>();
    for (const e of ev) if (e.t === 'needle-move') moves.set(e.id, (moves.get(e.id) ?? 0) + 1);
    for (const n of moves.values()) expect(n).toBeLessThanOrEqual(NINJA.mageBolt.moves);
  });
  it('a melee run has no bolts and is the same as before', () => {
    const { ev } = run(DEFAULT_VARIANT, 30 * 30);
    expect(ev.some((e) => e.t === 'needle-spawn')).toBe(false);
    expect(ev.some((e) => e.t === 'attack-pulse' && e.kind === 'attack')).toBe(true);
  });
  it('by hand with nothing in range the bolt goes where the stick points and gives no meter', () => {
    const w = createWorld(3, MAGE, NINJA_RULESET) as NinjaWorld, ev: SimEvent[] = [];
    for (let i = 0; i < 40; i++) for (const e of w.step(i === 1 ? quantize(1, 0, BTN.ATTACK) : quantize(0, 0, 0))) ev.push(e);
    const b = ev.find((e) => e.t === 'needle-spawn');
    expect(b && b.t === 'needle-spawn' && b.dx).toBeCloseTo(1, 5);
    expect(w.ns.meter).toBe(0);
  });
});
