// DES-035 par.B / D3: the knight's slot 1 pulls common monsters in its front cone toward where the spin began (position only).
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { parseVariant, DEFAULT_VARIANT } from '../shared/sim/variant.ts';
import { NINJA } from '../shared/data/tuning.ts';

const K = NINJA.knightPull;
/** one resting common monster `d` m in front (the player faces -Z at the start), the others gone */
function setup(cls: 'knight' | undefined, d: number, state = 'recover') {
  const w = createWorld(3, cls ? { ...DEFAULT_VARIANT, combatClass: cls } : DEFAULT_VARIANT, NINJA_RULESET) as NinjaWorld, p = w.player;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling'), e = mobs[0];
  mobs.slice(1).forEach((a) => { a.alive = false; });
  e.x = p.x + p.fx * d; e.z = p.z + p.fz * d; e.active = true; e.state = state; e.st = 5; e.hp = e.maxHp = 9999;
  return { w, e, p };
}
const gap = (w: NinjaWorld, e: { x: number; z: number }) => Math.hypot(e.x - w.player.x, e.z - w.player.z);
function spin(w: NinjaWorld, ticks = 8) { const q = quantize(0, 0, 0); q.b = BTN.SKILL; const ev = [...w.step(q)]; for (let i = 1; i < ticks; i++) ev.push(...w.step(quantize(0, 0, 0))); return ev; }

describe('DES-035 knight pull', () => {
  it('the variant accepts knight', () => { expect(parseVariant({ combatClass: 'knight' })).toEqual({ ...DEFAULT_VARIANT, combatClass: 'knight' }); });
  it('a resting monster 3 m in front ends 1.6 m away, at most 0.25 m per tick over ticks 1-6; the pull itself deals nothing', () => {
    const { w, e } = setup('knight', 3); let last = gap(w, e); const q = quantize(0, 0, 0); q.b = BTN.SKILL;
    const ev = [...w.step(q)]; expect(gap(w, e)).toBeCloseTo(3, 9); // tick 0: picked, not moved
    for (let i = 1; i <= 5; i++) { ev.push(...w.step(quantize(0, 0, 0))); const g = gap(w, e); expect(last - g).toBeLessThanOrEqual(K.stepM + 1e-9); last = g; }
    expect(ev.some((x) => x.t === 'pull')).toBe(true);
    expect(ev.filter((x) => x.t === 'hit').length).toBe(0); // the first spin pulse is on tick 6
    w.step(quantize(0, 0, 0)); w.step(quantize(0, 0, 0));
    expect(gap(w, e)).toBeCloseTo(K.stopM, 6);
  });
  it('never more than 1.5 m in all; a melee run does not pull', () => {
    const far = setup('knight', 3.9); spin(far.w, 12); expect(gap(far.w, far.e)).toBeCloseTo(3.9 - K.maxM, 6);
    const melee = setup(undefined, 3); const ev = spin(melee.w, 12); expect(gap(melee.w, melee.e)).toBeCloseTo(3, 9); expect(ev.some((x) => x.t === 'pull')).toBe(false);
  });
  it('not a monster that is warning, not one behind, not one out of range, not the boss', () => {
    const tell = setup('knight', 3, 'windup'); tell.e.atk = tell.e.kind === 'puffcap' ? 'hop' : 'rush'; spin(tell.w, 5); expect(gap(tell.w, tell.e)).toBeCloseTo(3, 9);
    const behind = setup('knight', -3); spin(behind.w, 8); expect(gap(behind.w, behind.e)).toBeCloseTo(3, 9);
    const out = setup('knight', 4.2); spin(out.w, 8); expect(gap(out.w, out.e)).toBeCloseTo(4.2, 9);
    const b = setup('knight', 3); const boss = b.w.actors.find((a) => a.kind === 'prismback')!; boss.x = b.p.x + b.p.fx * 3.5; boss.z = b.p.z + b.p.fz * 3.5; boss.active = true;
    b.e.alive = false; expect(spin(b.w, 3).some((x) => x.t === 'pull')).toBe(false); // the boss is never picked
  });
});
