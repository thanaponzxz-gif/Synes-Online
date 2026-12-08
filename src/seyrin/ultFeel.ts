// DES-040 §5 (team meeting 2026-12-04, owner "Use team picks"): the ult reads stronger than skill 3 through its timing, not its size.
// Picture only (ADR-002): the sim runs 30 Hz throughout; this reads the sim's events after each step and never writes the sim.
//   push-in  the camera comes 4 % closer over 150 ms from the ult's start and stays there
//   hold     when the heavy blow becomes visible the picture's clock stops 70 ms: main.ts still draws every frame but passes dt 0, so
//            bodies, mixers and particles freeze (not drawing at all let the browser show an empty WebGL buffer); the sim keeps stepping
//   release  then the camera eases back over 250 ms (a cancelled ult eases back from the cancel, with no hold)
//   shake    the heavy blow's shake is 12 px over 9 ticks, vertical (screenShake.ts SHAKE.loom)
// None of it on Low or with prefers-reduced-motion. The push yields to the warning pull-back (view.ts): a warning always fits on screen.
import type { SimEvent, World } from '../../shared/sim/world.ts';
import { NINJA } from '../../shared/data/tuning.ts';
import type { SeyrinHero } from './ninjaHero.ts';

/** push = share of the eye's distance; times in ms (the picture's ticks are 1000 / 30 ms); holdDelayMs: the heavy blow shows ~1 tick
 *  after its sim tick (the picture runs one tick behind the sim), so the hold starts then */
export const ULT_FEEL = { push: 0.04, inMs: 150, outMs: 250, holdMs: 70, holdDelayMs: 33 } as const;
const TK = 1000 / 30, HEAVY = NINJA.loom.hits.length - 1;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** the ult's feel from the sim's events, in picture ticks (pure, tested) */
export class UltFeel {
  private id = -1; private start = -1; private release = Infinity; private hold: { ms: number; afterMs: number } | null = null;
  observe(events: readonly SimEvent[]) {
    for (const e of events) {
      if (e.t === 'action-start' && e.kind === 'lumen_loom') { this.id = e.id; this.start = e.startTick; this.release = e.beats ? e.startTick + NINJA.loom.end : Infinity; this.hold = null; } // DES-041 §8 the long rain: the push lasts the cast only, and no held frame (the player is free to move and dodge while it falls)
      else if (e.t === 'attack-pulse' && e.kind === 'lumen_loom' && e.actionId === this.id && e.beats === undefined && e.pulseIndex === HEAVY) {
        this.hold = { ms: ULT_FEEL.holdMs, afterMs: ULT_FEEL.holdDelayMs };
        this.release = e.tick + (ULT_FEEL.holdDelayMs + ULT_FEEL.holdMs) / TK;
      } else if (e.t === 'action-cancel' && e.id === this.id && this.release === Infinity) this.release = e.tick;
      else if (e.t === 'respawn' || e.t === 'player-down') { this.id = -1; this.start = -1; this.release = Infinity; this.hold = null; }
    }
  }
  /** the camera's push-in at picture time t (ticks): 0 .. ULT_FEEL.push; `on` = not Low and no reduced motion */
  push(t: number, on: boolean): number {
    if (!on || this.start < 0 || t <= this.start) return 0;
    const inK = ease(((t - this.start) * TK) / ULT_FEEL.inMs), outK = t <= this.release ? 0 : ease(((t - this.release) * TK) / ULT_FEEL.outMs);
    if (outK >= 1) { this.start = -1; return 0; }
    return ULT_FEEL.push * inK * (1 - outK);
  }
  /** a picture hold the heavy blow asked for, once (null = none); `on` as above */
  takeHold(on = true): { ms: number; afterMs: number } | null { const h = this.hold; this.hold = null; return on ? h : null; }
}

/** main.ts reads this every frame: the picture's dt is 0 while from <= now < until (performance.now() ms) */
export const ultHold = { from: 0, until: 0 };
export function holding(now: number): boolean { return now >= ultHold.from && now < ultHold.until; }

/** the hero wrapper: feeds the core, sets the view's push-in and starts the hold. `view` needs `camPush` and `q.tier`. */
export function withUltFeel(view: { camPush: number; q: { tier: string } }, inner: SeyrinHero): SeyrinHero {
  const f = new UltFeel(), reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const on = () => view.q.tier !== 'low' && !reduced?.matches;
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { inner.onRun(w); f.observe([{ t: 'respawn' } as SimEvent]); view.camPush = 0; ultHold.from = ultHold.until = 0; },
    afterStep(w: World, events: readonly SimEvent[]) {
      inner.afterStep(w, events); f.observe(events);
      const h = f.takeHold(on());
      if (h) { const now = performance.now(); ultHold.from = now + h.afterMs; ultHold.until = ultHold.from + h.ms; }
    },
    beforeRender(w: World, alpha: number, dt: number) { inner.beforeRender(w, alpha, dt); view.camPush = f.push(w.tick - 2 + alpha, on()); },
  };
}
