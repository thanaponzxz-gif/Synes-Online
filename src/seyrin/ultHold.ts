// Owner 2026-12-07 ("อันติหลอดเต็มแล้วกดใช้ไม่ได้ บัคไหม"): with the meter full, a tap on the ult did nothing.
// The sim takes a ULT press only on a tick when no action runs (shared/sim/ninjaWorld.ts accept: `if (ns.action) return;`), so the
// one-tick edge of a tap during a combo step, a skill or Auto's attacks was dropped (with Auto on there is at most one free tick
// between two of its actions). The sim stays as it is (the goldens hold it tick for tick): the client holds the tap and sends the
// ULT edge on the first tick the sim will take it, for at most ULT_HOLD_TICKS. The edge rides in the input log like any press, so
// the server's replay (ADR-002) starts the same ult on the same tick. Loaded with the ninja code only (src/seyrin/ninjaQa.ts).
import { BTN } from '../../shared/sim/input.ts';
import { NINJA } from '../../shared/data/tuning.ts';

/** how long a tap waits for the running action to end: 0.8 s = the longest action a tap can land in (skill 2, 24 ticks; a combo step
 *  is at most 16, skills 1 and 3 18, a potion 19). Shorter (the PM's first idea, 0.5 s) dropped every tap made in the first third of a
 *  skill, and Auto chains its skills back to back. tests/ultHold.test.ts keeps it at least as long as every class's longest action. */
export const ULT_HOLD_TICKS = 24;

/** what the gate reads (NinjaWorld has all of it; a plain object does for tests) */
export interface UltWorld { readonly tick: number; readonly finished: boolean; readonly ns: { readonly action: { readonly start: number; readonly end: number } | null; readonly down: boolean; readonly meter: number } }

/** READ ONLY, the sim's own gate for a ULT edge on the next tick (step(): expire() ends an action when now >= start + end, then
 *  accept() needs no action and meter >= loom.meterCost; a dodge or a potion pressed on the same tick wins over it):
 *  'empty' = it can never start now (meter below the cost, down, run over), 'busy' = an action still runs then, 'open' = it starts. */
export function ultGate(w: UltWorld): 'open' | 'busy' | 'empty' {
  const ns = w.ns, a = ns.action;
  if (w.finished || ns.down || ns.meter < NINJA.loom.meterCost) return 'empty';
  return a && w.tick < a.start + a.end ? 'busy' : 'open';
}

export class UltHold {
  /** ticks the held tap may still wait; 0 = nothing held */
  private left = 0;
  /** `onWait(true)` when a tap starts waiting, `onWait(false)` when it went out or let go (the button's "waiting" picture) */
  private onWait?: (on: boolean) => void;
  constructor(onWait?: (on: boolean) => void) { this.onWait = onWait; }
  get waiting(): boolean { return this.left > 0; }
  /** a tap on the ult. Held only when the meter is full (else there is nothing to wait for: the sim would drop it too). */
  press(w: UltWorld): boolean {
    if (ultGate(w) === 'empty') return false;
    if (!this.left) this.onWait?.(true);
    this.left = ULT_HOLD_TICKS;
    return true;
  }
  clear() { if (this.left) { this.left = 0; this.onWait?.(false); } }
  /** once per sampled tick, before the world steps: BTN.ULT when the held tap goes out on this tick, else 0.
   *  `bits` = the other buttons going out this tick, `last` = the bits sent last tick (the ULT bit must be up then to make an edge). */
  take(w: UltWorld, bits: number, last: number): number {
    if (!this.left) return 0;
    const g = ultGate(w);
    if (g === 'empty') { this.clear(); return 0; } // the meter was spent elsewhere, or the hero fell
    if (g === 'open' && !(bits & (BTN.DODGE | BTN.POTION)) && !(last & BTN.ULT)) { this.left = 0; this.onWait?.(false); return BTN.ULT; }
    if (--this.left === 0) this.onWait?.(false);
    return 0;
  }
}
