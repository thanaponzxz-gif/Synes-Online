// DES-040 §5 (team meeting 2026-12-04, owner "Use team picks"): the ult reads stronger than skill 3 through its timing, not its size:
// the camera pushes in 4 % over 150 ms, the picture holds 70 ms when the heavy blow lands, then the camera eases back over 250 ms.
// Picture only (the sim runs 30 Hz throughout); none of it on Low or with reduced motion.
import { describe, it, expect } from 'vitest';
import { UltFeel, ULT_FEEL } from '../src/seyrin/ultFeel.ts';
import type { SimEvent } from '../shared/sim/world.ts';

const TK = 1000 / 30;
const start = (t: number): SimEvent => ({ t: 'action-start', id: 7, kind: 'lumen_loom', step: 0, startTick: t, x: 0, z: 0, fx: 0, fz: -1 });
const pulse = (t: number, i: number): SimEvent => ({ t: 'attack-pulse', actionId: 7, kind: 'lumen_loom', pulseIndex: i, tick: t, x: 0, z: 0, fx: 0, fz: -1 });

describe('the ult feel', () => {
  it('pushes the camera in 4 % over 150 ms from the ult start and holds it', () => {
    const f = new UltFeel(); f.observe([start(100)]);
    expect(f.push(99, true)).toBe(0);
    expect(f.push(100, true)).toBe(0);
    expect(f.push(100 + ULT_FEEL.inMs / TK, true)).toBeCloseTo(ULT_FEEL.push, 9);
    expect(f.push(112, true)).toBeCloseTo(ULT_FEEL.push, 9);
    expect(ULT_FEEL.push).toBe(0.04);
  });
  it('the heavy blow asks once for a 70 ms picture hold, then the camera eases back over 250 ms', () => {
    const f = new UltFeel(); f.observe([start(100), pulse(106, 0)]);
    expect(f.takeHold()).toBe(null); // the first blows do not hold
    f.observe([pulse(112, 1), pulse(118, 2)]);
    expect(f.takeHold()).toEqual({ ms: ULT_FEEL.holdMs, afterMs: ULT_FEEL.holdDelayMs });
    expect(f.takeHold()).toBe(null); // once
    const rel = 118 + (ULT_FEEL.holdDelayMs + ULT_FEEL.holdMs) / TK;
    expect(f.push(rel, true)).toBeCloseTo(ULT_FEEL.push, 9);
    expect(f.push(rel + ULT_FEEL.outMs / TK / 2, true)).toBeGreaterThan(0);
    expect(f.push(rel + ULT_FEEL.outMs / TK / 2, true)).toBeLessThan(ULT_FEEL.push);
    expect(f.push(rel + ULT_FEEL.outMs / TK + 0.01, true)).toBe(0);
  });
  it('a cancelled ult eases back from the cancel, with no hold', () => {
    const f = new UltFeel(); f.observe([start(100), pulse(106, 0), { t: 'action-cancel', id: 7, kind: 'lumen_loom', tick: 108 } as SimEvent]);
    expect(f.takeHold()).toBe(null);
    expect(f.push(108 + ULT_FEEL.outMs / TK + 0.01, true)).toBe(0);
  });
  it('off on Low / reduced motion: no push, no hold', () => {
    const f = new UltFeel(); f.observe([start(100), pulse(118, 2)]);
    expect(f.push(110, false)).toBe(0);
    expect(f.takeHold(false)).toBe(null);
  });
  it('other actions do nothing; a fall or a respawn ends it', () => {
    const f = new UltFeel(); f.observe([{ ...start(100), kind: 'chime_storm' } as SimEvent]);
    expect(f.push(110, true)).toBe(0);
    f.observe([start(200), { t: 'player-down' } as SimEvent]);
    expect(f.push(210, true)).toBe(0);
  });
});
