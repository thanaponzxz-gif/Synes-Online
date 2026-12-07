// DES-048 §6 (team A, owner approved 2026-12-07): the "got it" sound of confirmed loot, from the Kenney Interface click (CC0, the
// `ui_tap` real sound, already registered in docs/ASSETS.md) only; no Ovani, no impact bell (that is the counter-hit cue).
// One sound per confirmed result (the run's result = the receipt of its weapons today), the highest tier of the set, at most one per
// 250 ms and one voice; never again when a result is shown again (repeat / vault sync); the pending "?" pouch is silent.
// It goes through the lane bus's `real` input, so every warning ducks it like the other real sounds (laneEngine), and its level sits
// well under the warning (gain below). Pure plan first; LootChime keeps the once-only / 250 ms rules.

/** one note: start (s after the first), playback rate (pitch), length (s, cut with a short fade) */
export interface ChimeNote { at: number; rate: number; dur: number }
/** tier 1..6 (junk = 1); 0 = nothing */
export function chimePlan(tier: number): ChimeNote[] {
  switch (tier) {
    case 1: return [{ at: 0, rate: 1, dur: 0.08 }];
    case 2: return [{ at: 0, rate: 1.1, dur: 0.1 }];
    case 3: return [{ at: 0, rate: 1, dur: 0.08 }, { at: 0.08, rate: 1.2, dur: 0.1 }];
    case 4: return [{ at: 0, rate: 1, dur: 0.08 }, { at: 0.08, rate: 1.2, dur: 0.14 }];
    case 5: return [{ at: 0, rate: 1, dur: 0.08 }, { at: 0.08, rate: 1.2, dur: 0.08 }, { at: 0.16, rate: 1.4, dur: 0.1 }];
    case 6: return [{ at: 0, rate: 1, dur: 0.08 }, { at: 0.08, rate: 1.2, dur: 0.08 }, { at: 0.16, rate: 1.4, dur: 0.16 }];
    default: return [];
  }
}
/** total length of a plan (s): 80 / 100 / 180 / 220 / 260 / 320 ms for tiers 1..6 */
export const planLength = (p: readonly ChimeNote[]): number => p.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
/** the cue gain on top of the click's own level (REAL_LEVEL.ui_tap 0.5): the same level as the approved UI tap, whose offline render
 *  peaks at −41.6 dBFS (docs/qa/sfx-real/metrics.json) = far under the −12 dBFS ceiling of DES-048 §6; it plays on the result card,
 *  where no warning is live, and the lane bus ducks it under any warning like every real sound */
export const CHIME_GAIN = 1;
export const CHIME_GAP_MS = 250;

/** once per result id, at most one per 250 ms */
export class LootChime {
  private heard = new Set<string>();
  private last = -Infinity;
  /** whether the sound for result `id` (tier) may play now (ms = a monotonic clock); remembers it either way */
  admit(id: string, tier: number, ms: number): boolean {
    if (!tier || this.heard.has(id)) return false;
    this.heard.add(id); if (this.heard.size > 32) this.heard.delete(this.heard.values().next().value!);
    if (ms - this.last < CHIME_GAP_MS) return false;
    this.last = ms;
    return true;
  }
}
