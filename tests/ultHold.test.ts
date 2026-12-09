// Owner 2026-12-07 ("อันติหลอดเต็มแล้วกดใช้ไม่ได้ บัคไหม"): with the meter full, a tap on the ult did nothing.
// Root cause (shared/sim/ninjaWorld.ts accept): `if (ns.action) return;` — while any action runs (a combo step, a skill, Auto's
// attacks) only a dodge or a buffered attack gets past, so the one-tick ULT edge of a tap was dropped. With Auto on there is at most
// one tick between two of its actions, so the ult almost never went off.
// Fix (client only, the sim is unchanged): src/seyrin/ultHold.ts holds the tap and sends the ULT edge on the first tick the sim will
// take it, for at most ULT_HOLD_TICKS (0.8 s). The edge is in the input log, so the server's replay starts the same ult.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { BTN, InputLog, NO_INPUT, type TickInput } from '../shared/sim/input.ts';
import { NINJA, TICK } from '../shared/data/tuning.ts';
import { classNumbers } from '../shared/sim/ninjaClass.ts';
import { COMBAT_CLASS_VALUES } from '../shared/sim/variant.ts';
import { NINJA_HUNT_RULESET, NINJA_STAGE2_FROST_RULESET, type Ruleset } from '../shared/sim/ruleset.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { UltHold, ultGate, ULT_HOLD_TICKS } from '../src/seyrin/ultHold.ts';
import { Bot } from './bot.ts';
import { AUTO_ON } from './autoBossRun.ts';

const N = NINJA;
const ultStarts = (ev: SimEvent[]) => ev.filter((e) => e.t === 'action-start' && (e as { kind?: string }).kind === 'lumen_loom').length;
/** a world at the pre-boss checkpoint, walked into the arena by the test bot (the boss is there to hit) */
function arena(r: Ruleset = NINJA_HUNT_RULESET, seed = 3): NinjaWorld {
  const w = createWorld(seed, { dodgeCdTicks: 17, start: 'boss' }, r) as NinjaWorld, bot = new Bot(1);
  for (let i = 0; i < 3000 && !w.bossStarted; i++) w.step(bot.think(w));
  expect(w.bossStarted).toBe(true);
  return w;
}
/** the client's per-tick input: the hold adds its ULT edge to `base` exactly like src/input.ts does (`last` = the bits sent last tick) */
function sampled(h: UltHold, w: NinjaWorld, base: TickInput, last: number): TickInput { return { ...base, b: base.b | h.take(w, base.b, last) }; }

describe('the bug (sim unchanged): one ULT tick during an action is dropped', () => {
  it('a full meter and one ULT edge in the middle of a combo step starts nothing', () => {
    const w = arena();
    w.ns.meter = N.meter.max;
    w.step({ ...NO_INPUT, b: BTN.ATTACK }); // the first combo step starts
    expect(w.ns.action?.kind).toBe('attack');
    w.step({ ...NO_INPUT }); // release
    const ev = w.step({ ...NO_INPUT, b: BTN.ULT }); // the tap, while the step still runs
    expect(ultStarts(ev)).toBe(0);
    expect(w.ns.meter).toBe(N.meter.max); // nothing spent: the press was silently dropped
    let later = 0;
    for (let i = 0; i < 60; i++) later += ultStarts(w.step({ ...NO_INPUT }));
    expect(later).toBe(0); // and it never comes back
  });
  it('with Auto on: Auto fills every gap with its next attack, so a tap during its action is dropped too', () => {
    const w = autoBusy();
    const ev = w.step({ ...NO_INPUT, b: BTN.ULT });
    expect(ultStarts(ev)).toBe(0);
    expect(w.ns.meter).toBe(N.meter.max);
  });
});
/** Auto on in the boss arena, the meter full, stepped until Auto's own action runs */
function autoBusy(): NinjaWorld {
  const w = arena();
  w.step({ ...NO_INPUT, auto: AUTO_ON });
  w.ns.meter = N.meter.max;
  for (let i = 0; i < 300 && !(w.ns.action && w.ns.action.kind !== 'dodge' && w.tick < w.ns.action.start + w.ns.action.end - 2); i++) w.step({ ...NO_INPUT });
  expect(w.ns.action, 'Auto is attacking').not.toBeNull();
  expect(w.auto.s.enabled).toBe(true);
  return w;
}

describe('ultGate: mirrors the sim\'s own gate (read only)', () => {
  it('open when idle with a full meter, busy during an action, empty below the cost', () => {
    const w = arena();
    w.ns.meter = N.loom.meterCost - 1;
    expect(ultGate(w)).toBe('empty');
    w.ns.meter = N.loom.meterCost;
    expect(ultGate(w)).toBe('open');
    w.step({ ...NO_INPUT, b: BTN.ATTACK });
    expect(ultGate(w)).toBe('busy');
  });
  it('"open" is exact: for every tick of a combo, the ULT edge starts the ult if and only if the gate said open', () => {
    for (let k = 0; k < 40; k++) {
      const w = arena();
      w.ns.meter = N.meter.max;
      let last = 0;
      for (let i = 0; i < k; i++) { const b = i % 3 === 0 ? BTN.ATTACK : 0; w.step({ ...NO_INPUT, b }); last = b; }
      if (last & BTN.ULT) continue;
      const g = ultGate(w), ev = w.step({ ...NO_INPUT, b: BTN.ULT });
      expect(ultStarts(ev) === 1, `tick ${k}: gate ${g}`).toBe(g === 'open');
    }
  });
});

describe('UltHold: the tap is held until the sim takes it', () => {
  it('the hold lasts at least as long as the longest action any class can be in when the tap lands (else such a tap is lost)', () => {
    let longest = Math.max(N.dodge.end, N.potion.end, N.spin.end);
    for (const c of COMBAT_CLASS_VALUES) { const C = classNumbers(c); longest = Math.max(longest, C.knot.end, C.storm.end, ...C.combo.map((s) => s.end)); }
    expect(ULT_HOLD_TICKS).toBeGreaterThanOrEqual(longest);
    expect(ULT_HOLD_TICKS * TICK).toBeLessThanOrEqual(1); // and never a stale tap that goes off seconds later
  });

  it('a tap mid-combo starts the ult right after the combo step ends (one ult, the meter spent once)', () => {
    const w = arena(), h = new UltHold();
    w.ns.meter = N.meter.max;
    w.step({ ...NO_INPUT, b: BTN.ATTACK });
    w.step({ ...NO_INPUT });
    expect(h.press(w)).toBe(true);
    expect(h.waiting).toBe(true);
    let n = 0, at = -1, last = 0;
    for (let i = 0; i < 60; i++) {
      const inp = sampled(h, w, NO_INPUT, last); last = inp.b;
      const ev = w.step(inp);
      if (ultStarts(ev)) { n += ultStarts(ev); if (at < 0) at = i; }
    }
    expect(n).toBe(1);
    expect(at).toBeLessThan(ULT_HOLD_TICKS);
    expect(h.waiting).toBe(false);
    expect(w.ns.meter).toBeLessThan(N.loom.meterCost); // spent once (whatever the ult's own hits earned back)
    expect(w.run.ults).toBe(1);
  });

  it('a tap while the player keeps the combo going: the ult cuts in at the end of the running step (it wins over the buffered attack)', () => {
    const w = arena(), h = new UltHold();
    w.ns.meter = N.meter.max;
    let last = 0, n = 0;
    for (let i = 0; i < 90; i++) {
      if (i === 4) h.press(w);
      const base = { ...NO_INPUT, b: i % 2 === 0 ? BTN.ATTACK : 0 }; // mashing attack
      const inp = sampled(h, w, base, last); last = inp.b;
      n += ultStarts(w.step(inp));
    }
    expect(n).toBe(1);
  });

  it('with Auto on (it attacks every tick it can), the tap starts the ult', () => {
    const w = autoBusy(), h = new UltHold();
    h.press(w);
    let n = 0, last = 0;
    for (let i = 0; i < ULT_HOLD_TICKS + 1; i++) { const inp = sampled(h, w, NO_INPUT, last); last = inp.b; n += ultStarts(w.step(inp)); }
    expect(n).toBe(1);
    expect(w.run.ults).toBe(1);
    expect(w.auto.s.enabled).toBe(true); // Auto stays on (it only pauses for the press)
  });

  it('no double ult: two quick taps, then taps during the ult, give one ult', () => {
    const w = arena(), h = new UltHold();
    w.ns.meter = N.meter.max;
    w.step({ ...NO_INPUT, b: BTN.ATTACK });
    let n = 0, last = 0;
    for (let i = 0; i < 90; i++) {
      if (i === 1 || i === 2 || (i > 6 && i < 30 && i % 4 === 0)) h.press(w);
      const inp = sampled(h, w, NO_INPUT, last); last = inp.b;
      n += ultStarts(w.step(inp));
    }
    expect(n).toBe(1);
  });

  it('a tap with the meter below the cost is not held (nothing to wait for), and a held tap gives up after ULT_HOLD_TICKS', () => {
    const w = arena(), h = new UltHold();
    w.ns.meter = N.loom.meterCost - 1;
    expect(h.press(w)).toBe(false);
    expect(h.waiting).toBe(false);
    const busy = { tick: 10, finished: false, ns: { action: { start: 0, end: 999 }, down: false, meter: N.meter.max } }; // a long action
    expect(h.press(busy)).toBe(true);
    for (let i = 0; i < ULT_HOLD_TICKS - 1; i++) expect(h.take(busy, 0, 0)).toBe(0);
    expect(h.waiting).toBe(true);
    expect(h.take(busy, 0, 0)).toBe(0);
    expect(h.waiting).toBe(false); // the sim stayed busy the whole 0.5 s: the hold let go
    expect(h.take({ ...busy, ns: { ...busy.ns, action: null } }, 0, 0)).toBe(0); // and a later free tick sends nothing
  });

  it('never sends the ULT bit on the tick a dodge or a potion goes out (they win in the sim; the ult waits)', () => {
    const w = arena(), h = new UltHold();
    w.ns.meter = N.meter.max;
    h.press(w);
    expect(h.take(w, BTN.DODGE, 0)).toBe(0);
    expect(h.take(w, BTN.POTION, 0)).toBe(0);
    expect(h.waiting).toBe(true);
    expect(h.take(w, 0, BTN.ULT)).toBe(0); // the bit was down last tick: no edge possible, wait a tick
    expect(h.take(w, 0, 0)).toBe(BTN.ULT);
  });

  it('the waiting flag reports changes (for the button picture)', () => {
    const w = arena(), seen: boolean[] = [];
    const h = new UltHold((on) => seen.push(on));
    w.ns.meter = N.meter.max;
    w.step({ ...NO_INPUT, b: BTN.ATTACK });
    h.press(w);
    let last = 0;
    for (let i = 0; i < 30; i++) { const inp = sampled(h, w, NO_INPUT, last); last = inp.b; w.step(inp); }
    expect(seen).toEqual([true, false]);
  });
});

describe('replay: the held ult is in the input log, so the server path gives the same result', () => {
  it.each([NINJA_HUNT_RULESET, NINJA_STAGE2_FROST_RULESET] as Ruleset[])('%s: Auto fights the boss, the meter fills by fighting, the tap goes in mid-action', (r) => {
    const seed = 4, w = createWorld(seed, { dodgeCdTicks: 17, start: 'boss' }, r) as NinjaWorld, log = new InputLog(), bot = new Bot(1), h = new UltHold();
    let on = false, pressed = -1, last = 0, n = 0;
    for (let i = 0; i < 30 * 120 && !w.finished && !w.ns.down; i++) {
      let base: TickInput = w.bossStarted ? { ...NO_INPUT } : bot.think(w);
      if (w.bossStarted && !on) { base = { ...base, auto: AUTO_ON }; on = true; }
      if (on && pressed < 0 && w.ns.meter >= N.loom.meterCost && w.ns.action) { expect(h.press(w)).toBe(true); pressed = i; }
      const inp = sampled(h, w, base, last); last = inp.b;
      log.push(inp); n += ultStarts(w.step(inp));
      if (n && i > pressed + 60) break;
    }
    expect(pressed).toBeGreaterThanOrEqual(0); // the meter did fill
    expect(n).toBe(1);
    const v = replayRun(seed, log.data, undefined, { dodgeCdTicks: 17, start: 'boss' }, r);
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(w.summary());
  });
});
