// DES-035 par.C / D4: the damage meter's counting rules
import { describe, it, expect } from 'vitest';
import { DpsCore, effective } from '../src/ui/dpsCore.ts';

describe('DES-035 damage meter', () => {
  it('counts only HP really lost: HP 10 hit for 64 = 10; a dead target or 0 damage = 0', () => {
    expect([effective(64, 10), effective(5, 10), effective(5, 0), effective(0, 10)]).toEqual([10, 5, 0, 0]);
  });
  it('120 at tick 0 reads DPS 24 at tick 0 and at tick 149, and 0 at tick 150', () => {
    const c = new DpsCore(); c.tick(0); c.add(0, 'lumen_loom', 120);
    expect(c.dps5(0)).toBe(24); c.tick(149); expect(c.dps5(149)).toBe(24); c.tick(150); expect(c.dps5(150)).toBe(0);
  });
  it('two targets on one pulse both count; the top skill is the largest round total, ties in the order attack, 1, 2, 3, ult', () => {
    const c = new DpsCore(); c.tick(5); c.add(5, 'spin_slash', 14); c.add(5, 'spin_slash', 14); c.add(5, 'attack', 28);
    expect(c.sum).toBe(56); expect(c.top()!.kind).toBe('attack');
    c.add(5, 'spin_slash', 1); expect(c.top()!.kind).toBe('spin_slash');
    expect(c.rows().find((r) => r.kind === 'spin_slash')).toMatchObject({ total: 29, hits: 3 });
    expect(new DpsCore().top()).toBeNull();
  });
  it('the round counts time through silence, freezes after 300 silent ticks, and a new hit opens a new round', () => {
    const c = new DpsCore(); c.tick(10); c.add(10, 'attack', 30);
    c.tick(39); expect(c.dpsRound(39)).toBe(30); // 30 x 30 / 30 ticks
    c.tick(310); expect(c.end).toBe(310); c.tick(900); expect(c.dpsRound(900)).toBeCloseTo((30 * 30) / 301, 9); expect(c.sum).toBe(30);
    c.add(900, 'resonant_knot', 32); expect([c.sum, c.start, c.end]).toEqual([32, 900, -1]);
    c.reset(); expect([c.sum, c.dps5(900)]).toEqual([0, 0]);
  });
});
