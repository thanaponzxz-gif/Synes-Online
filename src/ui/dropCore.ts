// DES-048 §5 "the honest version" (team A, owner approved 2026-12-07): the rules of the closed "?" pouch at a monster's fall, pure.
// It means only "checked after the run": no tier, no beam, no sound, no count. The client never makes a drop or a tier (ADR-002):
// the pouch says nothing the server / offline vault has not decided; per-kill results do not exist yet (see docs/HANDOFF.md for what
// the server would need), so the rarity beams of §5 stay off.
// - one pouch per fall of a common monster in a run with a vault; never the boss (its loot comes on the result card after the win);
// - only for the falls that can still carry a drop right (LOOT_CAPS.killsPerRun = the first 45 falls of a run): past that it would be
//   a pouch for nothing;
// - life 1.2 s on the picture clock (the last 0.2 s fades), so a pause or a frozen QA sim holds it;
// - at most 4 at once: a 5th removes the oldest (fall tick, then spawn key); no queue, nothing shown again later.
import { LOOT_CAPS } from '../../shared/rules/loot.ts';
import { POUCH_LOOK } from './rarityLook.ts';

export interface Drop { born: number; tick: number; key: string; x: number; z: number }
export type Rect = { l: number; t: number; r: number; b: number };

export class DropBook {
  list: Drop[] = [];
  falls = 0;
  readonly cap: number; readonly killCap: number;
  constructor(cap: number = POUCH_LOOK.cap, killCap: number = LOOT_CAPS.killsPerRun) { this.cap = cap; this.killCap = killCap; }
  /** a common monster fell at (x, z) on sim tick `tick`: its pouch, or null once the run's drop rights are used up */
  fall(x: number, z: number, tick: number, key: string): Drop | null {
    if (++this.falls > this.killCap) return null;
    const d: Drop = { born: (tick * 1000) / 30, tick, key, x, z };
    this.list.push(d);
    if (this.list.length > this.cap) {
      let old = 0;
      for (let i = 1; i < this.list.length; i++) if (this.list[i].tick < this.list[old].tick || (this.list[i].tick === this.list[old].tick && this.list[i].key < this.list[old].key)) old = i;
      this.list.splice(old, 1);
    }
    return d;
  }
  /** drop the pouches whose life is over at picture clock `ms` */
  prune(ms: number) { this.list = this.list.filter((d) => ms - d.born < POUCH_LOOK.lifeMs); }
  reset() { this.list = []; this.falls = 0; }
}

/** the pouch's opacity at `ageMs` after its fall: 1, then a linear fade over the last 0.2 s, 0 after 1.2 s */
export function pouchOpacity(ageMs: number): number {
  const { lifeMs, fadeMs } = POUCH_LOOK;
  if (ageMs >= lifeMs) return 0;
  if (ageMs <= lifeMs - fadeMs) return 1;
  return (lifeMs - ageMs) / fadeMs;
}

/** the pouch's screen box: 24 px, its bottom centre on the projected point 0.25 m above the ground */
export function pouchRect(x: number, y: number, px: number = POUCH_LOOK.px): Rect { return { l: x - px / 2, r: x + px / 2, t: y - px, b: y }; }
export const grow = (r: Rect, d: number): Rect => ({ l: r.l - d, t: r.t - d, r: r.r + d, b: r.b + d });
export const overlaps = (a: Rect, b: Rect): boolean => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
/** DES-048 §5 + team A review 2026-12-08 item 7: hidden for the whole frame when its box + 8 px touches anything that must stay clear
 *  (each warning's whole box with its edge, living bodies, the player, HP bars, damage numbers, the HUD): the same 8 px for every kind,
 *  measured from the areas themselves; it never slides away to make room */
export const PAD = 8;
export function blocked(box: Rect, clear: readonly Rect[]): boolean { return blocker(box, clear) !== null; }
/** the first area the box + 8 px touches (null = none) */
export function blocker<T extends Rect>(box: Rect, clear: readonly T[]): T | null {
  const g = grow(box, PAD);
  for (const c of clear) if (overlaps(g, c)) return c;
  return null;
}
/** the clear space between two boxes (px: the larger of the horizontal / vertical gaps; < 0 = they overlap). A drawn pouch keeps >= PAD. */
export function gap(a: Rect, b: Rect): number { return Math.max(b.l - a.r, a.l - b.r, b.t - a.b, a.t - b.b); }
