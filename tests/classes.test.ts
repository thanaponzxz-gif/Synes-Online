// DES-035 par.B: each class plays the base numbers with its own overrides (NINJA.classes); a missing class = the base.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { parseVariant, DEFAULT_VARIANT, type CombatClass } from '../shared/sim/variant.ts';
import { classNumbers } from '../shared/sim/ninjaClass.ts';
import { NINJA } from '../shared/data/tuning.ts';

/** one sturdy, resting common monster `d` m in front; the others gone; the player never dies */
function lab(cls: CombatClass | undefined, d = 1.4) {
  const w = createWorld(3, cls ? { ...DEFAULT_VARIANT, combatClass: cls } : DEFAULT_VARIANT, NINJA_RULESET) as NinjaWorld, p = w.player;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling'), e = mobs[0];
  mobs.slice(1).forEach((a) => { a.alive = false; });
  e.x = p.x + p.fx * d; e.z = p.z + p.fz * d; e.active = true; e.state = 'recover'; e.st = 99; e.hp = e.maxHp = 9999;
  return { w, e };
}
function press(w: NinjaWorld, b: number, ticks: number) {
  const ev: (SimEvent & { at: number })[] = []; const t0 = w.tick;
  for (let i = 0; i < ticks; i++) { const q = quantize(0, 0, 0); q.b = i === 0 ? b : 0; for (const e of w.step(q)) ev.push({ ...e, at: w.tick - 1 - t0 } as SimEvent & { at: number }); w.player.hp = w.player.maxHp; }
  return ev.filter((e) => e.t === 'hit' && e.byPlayer) as unknown as { at: number; amount: number; sourceActionKind: string }[];
}

describe('DES-035 classes', () => {
  it('the variant accepts every class; the base is the melee numbers', () => {
    for (const c of ['barbarian', 'ranger', 'rogue', 'rogue_hooded'] as const) expect(parseVariant({ combatClass: c })).toEqual({ ...DEFAULT_VARIANT, combatClass: c });
    const b = classNumbers(undefined);
    expect([b.ranged, b.combo.map((s) => [s.end, s.hit, s.dmg]), b.spin, b.knot.hit, b.storm.dmg]).toEqual([false, NINJA.combo.steps.map((s) => [s.end, s.hit, s.dmg]), { dmg: NINJA.spin.dmg, cdTicks: NINJA.spin.cdTicks }, NINJA.knot.hit, NINJA.storm.dmg]);
    expect(classNumbers('knight')).toEqual(b); expect(classNumbers('melee')).toEqual(b);
  });
  it('barbarian: the first swing lands on tick 6 for 12; slot 1 hits 18 twice and waits 150 ticks', () => {
    const { w } = lab('barbarian'); expect(press(w, BTN.ATTACK, 14).map((h) => [h.at, h.amount])).toEqual([[6, 12]]);
    const s = lab('barbarian'); expect(press(s.w, BTN.SKILL, 20).map((h) => h.amount)).toEqual([18, 18]); expect(s.w.skillCooldown(1).total).toBeCloseTo(150 / 30, 9);
  });
  it('ranger: shoots a bolt (no melee pulse) released on tick 4 that deals 6', () => {
    const { w } = lab('ranger', 3); const h = press(w, BTN.ATTACK, 30);
    expect(h.length).toBe(1); expect(h[0].amount).toBe(6); expect(h[0].at).toBeGreaterThanOrEqual(4);
    expect(lab('ranger').w.ranged).toBe(true); expect(lab('rogue').w.ranged).toBe(false);
  });
  it('rogue: swings land on tick 4 for 8; the knot lands on tick 10 for 28 and waits 180', () => {
    const { w } = lab('rogue'); expect(press(w, BTN.ATTACK, 10).map((h) => [h.at, h.amount])).toEqual([[4, 8]]);
    const k = lab('rogue', 2); expect(press(k.w, BTN.SKILL2, 22).map((h) => [h.at, h.amount])).toEqual([[10, 28]]); expect(k.w.skillCooldown(2).total).toBeCloseTo(6, 9);
  });
  it('hooded rogue: the circle appears on tick 6 and pulses for 5; the knot deals 36; mage circle pulses for 8', () => {
    const hr = lab('rogue_hooded', 2); const ev: SimEvent[] = []; const q = quantize(0, 0, 0); q.b = BTN.SKILL3; ev.push(...hr.w.step(q));
    for (let i = 1; i < 8; i++) ev.push(...hr.w.step(quantize(0, 0, 0)));
    expect(ev.find((e) => e.t === 'field-spawn')).toMatchObject({ tick: 6 });
    expect(press(hr.w, 0, 40).map((h) => h.amount)[0]).toBe(5);
    expect(press(lab('rogue_hooded', 2).w, BTN.SKILL2, 26).map((h) => h.amount)).toEqual([36]);
    expect(press(lab('mage', 2).w, BTN.SKILL3, 60).map((h) => h.amount)[0]).toBe(8);
  });
});
