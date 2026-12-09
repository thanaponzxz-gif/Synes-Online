// DES-045 §5 (owner approved 2026-12-07): the light hit-stop on Low. Picture only: it holds the clock of the player's OWN pose,
// swing lines and hit sparks for 1-2 ticks when the player's hit lands; the sim, input, the dodge, monsters, the boss, warnings and
// the boss's burst never stop, and fields / fire keep their real deadlines (they do not read this clock). After the hold the
// picture jumps back to the real time (nothing is shifted later). Pure: no engine, no DOM.
//   basic hit 1 tick, a skill's hit and the ult's last wave 2 ticks; at most 2 held ticks in any 12 (a multi-hit action or many
//   monsters at once do not add up). Off with reduced motion and with the shake menu at "off" (the caller passes `on`).
import type { SimEvent } from '../../shared/sim/world.ts';
import { NINJA } from '../../shared/data/tuning.ts';
import { FEEL_LOW } from './fx45.ts';
import { ultBlow } from '../render/ultBeat.ts';

const HEAVY = NINJA.loom.hits.length - 1;

/** how long a hit holds the picture (ticks): 0 = no hold */
export function holdOf(e: SimEvent): number {
  if (e.t !== 'hit' || !e.byPlayer || !(e.amount > 0)) return 0;
  const k = e.sourceActionKind, H = FEEL_LOW.hold;
  if (k === 'attack') return H.basic;
  if (k === 'spin_slash' || k === 'resonant_knot' || k === 'chime_storm') return H.skill;
  if (k === 'lumen_loom') return ultBlow(e.pulseIndex ?? 0, e.beats) >= HEAVY ? H.ultLast : 0; // the long rain (DES-041 §8): its last beat only
  return 0;
}

export class HitStop {
  private holds: { from: number; len: number }[] = [];
  private seen = new Set<string>();
  /** the events of the step that ended at sim tick `tick`; `on` = Low, no reduced motion, shake not off */
  observe(tick: number, events: readonly SimEvent[], on: boolean) {
    if (!on) return;
    let want = 0, key = '';
    for (const e of events) {
      const h = holdOf(e);
      if (h <= want || e.t !== 'hit') continue;
      const k = `${e.sourceActionId}:${e.pulseIndex}`;
      if (this.seen.has(k)) continue; // one hold per (action, pulse), however many targets
      want = h; key = k;
    }
    if (!want) return;
    this.seen.add(key); if (this.seen.size > 32) this.seen.delete(this.seen.values().next().value!);
    const W = FEEL_LOW.hold, used = this.holds.filter((h) => h.from > tick - W.window).reduce((s, h) => s + h.len, 0), len = Math.min(want, W.budget - used);
    if (len <= 0) return;
    this.holds.push({ from: tick, len });
    while (this.holds.length > 8) this.holds.shift();
  }
  /** the player's picture time at render time t: the hit's tick while a hold runs, else t */
  at(t: number): number {
    for (const h of this.holds) if (t >= h.from && t < h.from + h.len) return h.from;
    return t;
  }
  /** a hold is running at t (QA) */
  holding(t: number): boolean { return this.at(t) !== t; }
  reset() { this.holds.length = 0; this.seen.clear(); }
}

/** the player body's picture clock (src/exp/kaykit.ts reads it); ninjaFx.ts points it at its HitStop */
export const heroClock: { at: (t: number) => number } = { at: (t) => t };
