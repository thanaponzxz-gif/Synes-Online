// DES-030: the screen shake table, the wave, and the one-controller rules (pure; the camera part is checked in the browser).
import { describe, it, expect } from 'vitest';
import { ScreenShake, shakeOf, shakeWave, SHAKE } from '../src/seyrin/screenShake.ts';
import type { SimEvent } from '../shared/sim/world.ts';

const ctx = (step = 0) => ({ playerId: 1, bossId: 9, stepOf: () => step });
// DES-032 stage 1: a skill shakes when its pulse really takes HP (a `hit`), no longer on the pulse itself
const pulse = (kind: string, pulseIndex: number, actionId = 5, more: object = {}) => ({ t: 'hit', target: 3, amount: 5, x: 0, z: 0, crit: false, byPlayer: true, sourceActionKind: kind, sourceActionId: actionId, pulseIndex, ...more }) as SimEvent;
const o = { x: 0, y: 0 };
const peak = (s: ScreenShake, start: number, ticks: number, k = 1) => { s.offset(start + 0.12 * ticks, k, o); return Math.hypot(o.x, o.y); };

describe('DES-030 screen shake', () => {
  it('wave keys 0 / 1 / -.8 / .5 / -.25 / 0 at 0 / .12 / .30 / .50 / .72 / 1, straight lines between, 0 outside', () => {
    expect(shakeWave(0.12)).toBeCloseTo(1, 6); expect(shakeWave(0.3)).toBeCloseTo(-0.8, 6); expect(shakeWave(0.5)).toBeCloseTo(0.5, 6);
    expect(shakeWave(0.72)).toBeCloseTo(-0.25, 6); expect(shakeWave(0.06)).toBeCloseTo(0.5, 6);
    expect(shakeWave(0)).toBe(0); expect(shakeWave(1)).toBe(0); expect(shakeWave(-1)).toBe(0); expect(shakeWave(2)).toBe(0);
  });
  it('the table: skills ask when a pulse really hits; the pulse alone (a miss) and a 0-damage hit ask nothing', () => {
    expect(shakeOf({ t: 'attack-pulse', actionId: 5, kind: 'resonant_knot', pulseIndex: 0, tick: 10, x: 0, z: 0, fx: 0, fz: 1 } as SimEvent, ctx())).toBeNull();
    expect(shakeOf(pulse('resonant_knot', 0, 5, { amount: 0 }), ctx())).toBeNull();
    expect(shakeOf(pulse('attack', 0), ctx(0))).toBeNull(); expect(shakeOf(pulse('attack', 0), ctx(1))).toBeNull();
    expect(shakeOf(pulse('attack', 0), ctx(2))).toMatchObject({ a: 4, ticks: 4, dir: 'D' });
    expect(shakeOf(pulse('spin_slash', 0), ctx())).toMatchObject({ a: 5, ticks: 5, dir: 'D' });
    expect(shakeOf(pulse('spin_slash', 1), ctx())).toMatchObject({ a: 6, ticks: 5, dir: '-D' });
    expect(shakeOf(pulse('resonant_knot', 0), ctx())).toMatchObject({ a: 7, ticks: 6, dir: 'D' });
    expect(shakeOf(pulse('chime_storm', 0), ctx())).toMatchObject({ a: 6, ticks: 5, dir: 'V' });
    expect(shakeOf(pulse('chime_storm', 3), ctx())).toMatchObject({ a: 2.5, ticks: 3, dir: 'V' });
    expect(shakeOf(pulse('chime_storm', 6), ctx())).toMatchObject({ a: 9, ticks: 8, dir: 'V' });
    expect([0, 1, 2].map((i) => shakeOf(pulse('lumen_loom', i), ctx())!.a)).toEqual([6, 8, 12]);
    // DES-040 §5 (team meeting 2026-12-04): the heavy blow shakes longer (300 ms) and vertical, the first two stay short along the blow
    expect(shakeOf(pulse('lumen_loom', 2), ctx())).toMatchObject({ ticks: 9, dir: 'V' });
    expect(shakeOf(pulse('lumen_loom', 0), ctx())).toMatchObject({ ticks: 3, dir: 'D' });
    expect(shakeOf(pulse('dodge', 0), ctx())).toBeNull();
  });
  it('hits: a crit of the basic attack, and the player being hit; boss events; nothing for the rest', () => {
    const hit = (more: object) => ({ t: 'hit', target: 3, amount: 5, x: 0, z: 0, crit: false, byPlayer: true, ...more }) as SimEvent;
    expect(shakeOf(hit({ sourceActionKind: 'attack', sourceActionId: 4 }), ctx())).toBeNull();
    expect(shakeOf(hit({ crit: true, sourceActionKind: 'attack', sourceActionId: 4 }), ctx())).toMatchObject({ a: 5, ticks: 5, dir: 'D' });
    expect(shakeOf(hit({ crit: true, sourceActionKind: 'resonant_knot', sourceActionId: 4 }), ctx())).toMatchObject({ a: 7, ticks: 6 }); // a skill keeps its own row
    expect(shakeOf(hit({}), ctx())).toBeNull(); // no source action (a field, a mark)
    expect(shakeOf(hit({ byPlayer: false, target: 1 }), ctx())).toMatchObject({ a: 8, ticks: 7, dir: 'V', urgent: true });
    expect(shakeOf(hit({ byPlayer: false, target: 2 }), ctx())).toBeNull();
    expect(shakeOf({ t: 'perfect', x: 0, z: 0 }, ctx())).toMatchObject({ a: 4, ticks: 4, dir: 'H' });
    expect(shakeOf({ t: 'pillar-break', i: 0 }, ctx())).toMatchObject({ a: 10, ticks: 9, urgent: true });
    expect(shakeOf({ t: 'stun', id: 9, long: false }, ctx())).toMatchObject({ a: 6, ticks: 6 });
    expect(shakeOf({ t: 'stun', id: 3, long: false }, ctx())).toBeNull();
    expect(shakeOf({ t: 'boss-phase' }, ctx())).toMatchObject({ a: 9, ticks: 9 });
    expect(shakeOf({ t: 'boss-roar' }, ctx())).toMatchObject({ a: 5, ticks: 8 });
    expect(shakeOf({ t: 'death', id: 9 }, ctx())).toMatchObject({ a: 12, ticks: 12, urgent: true });
    expect(shakeOf({ t: 'death', id: 3 }, ctx())).toBeNull();
    for (const t of ['dodge', 'potion', 'heal', 'field-spawn', 'action-start', 'skill-hit']) expect(shakeOf({ t } as unknown as SimEvent, ctx()), t).toBeNull();
  });
  it('one tick: the largest A wins, then the longest; a pulse counts once; several targets hit = one shake', () => {
    const s = new ScreenShake();
    s.tick(100, [shakeOf(pulse('resonant_knot', 0), ctx()), shakeOf({ t: 'perfect', x: 0, z: 0 }, ctx()), shakeOf(pulse('resonant_knot', 0, 5, { target: 4 }), ctx())]);
    expect(peak(s, 100, 6)).toBeCloseTo(7, 6);
    const again = new ScreenShake(); again.tick(100, [shakeOf(pulse('resonant_knot', 0), ctx())]); again.tick(110, [shakeOf(pulse('resonant_knot', 0), ctx())]);
    expect(peak(again, 110, 6)).toBe(0); // the same (actionId, pulseIndex) never shakes twice
  });
  it('a running shake yields only to a stronger one; 3 ticks between starts unless urgent; never summed, never above 12 px', () => {
    const s = new ScreenShake();
    s.tick(100, [{ a: 7, dir: 'V', ticks: 6 }]); s.tick(102, [{ a: 5, dir: 'V', ticks: 5 }]);
    expect(peak(s, 100, 6)).toBeCloseTo(7, 6);                                   // weaker: dropped
    s.tick(102, [{ a: 9, dir: 'V', ticks: 8 }]); expect(peak(s, 100, 6)).toBeCloseTo(7, 6); // stronger but inside the gap: dropped
    s.tick(102, [{ a: 8, dir: 'V', ticks: 7, urgent: true }]); expect(peak(s, 102, 7)).toBeCloseTo(8, 6); // urgent passes the gap
    s.tick(105, [{ a: 40, dir: 'V', ticks: 9 }]); expect(peak(s, 105, 9)).toBeCloseTo(SHAKE.capPx, 6);
    s.offset(105 + 9, 1, o); expect(Math.hypot(o.x, o.y)).toBe(0);               // back to zero at the end
  });
  it('direction: D from the action (normalised), -D reversed, fallback (1,0); V and H fixed', () => {
    const s = new ScreenShake(), dir = () => [3, 4] as const;
    s.tick(10, [{ a: 5, dir: 'D', ticks: 5, actionId: 1 }], dir); s.offset(10 + 0.6, 1, o);
    expect(o.x).toBeCloseTo(3, 6); expect(o.y).toBeCloseTo(4, 6);
    s.tick(20, [{ a: 5, dir: '-D', ticks: 5, actionId: 1 }], dir); s.offset(20 + 0.6, 1, o); expect(o.x).toBeCloseTo(-3, 6);
    s.tick(30, [{ a: 5, dir: 'D', ticks: 5 }], () => [0, 0]); s.offset(30 + 0.6, 1, o); expect(o.x).toBeCloseTo(5, 6); expect(o.y).toBeCloseTo(0, 6);
    s.tick(40, [{ a: 5, dir: 'V', ticks: 5 }]); s.offset(40 + 0.6, 1, o); expect(o.x).toBeCloseTo(0, 6); expect(o.y).toBeCloseTo(5, 6);
  });
  it('strength: off 0, light 0.4, full 1; reset stops it at once', () => {
    const s = new ScreenShake(); s.tick(10, [{ a: 10, dir: 'H', ticks: 5 }]);
    expect(peak(s, 10, 5, SHAKE.strength.off)).toBe(0); expect(peak(s, 10, 5, SHAKE.strength.light)).toBeCloseTo(4, 6); expect(peak(s, 10, 5, SHAKE.strength.full)).toBeCloseTo(10, 6);
    s.reset(); expect(peak(s, 10, 5)).toBe(0);
  });
});
