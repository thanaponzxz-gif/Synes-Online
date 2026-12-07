// Owner 2026-12-07 ("เอาไปไว้หลังบอสตาย ให้มีวาปขึ้นมาเพื่อไปด่าน2", then "เข้าวาปแล้วมีให้เลือกไปต่อหรือกลับเมือง"): after the stage 1 boss
// falls, a warp gate rises; stepping into it offers a choice: on to the next stage (stage 1 -> stage 2, the frost lake) with the same
// class, or back (to the camp until a town exists). The owner's order is the design (ADR-016); team B chose the details below and
// team A reviews them afterwards (docs/design/TEAMB-2026-12-07-owner-fixes.md).
// Flow: the result card gets a third choice "ไปที่วาร์ป ›" → the card closes and the gate rises where the boss stood → the player walks
// into it with the stick → the warp card: "ไปด่านต่อไป ›" (a lumen flash, then the next stage's page, which starts at once) or
// "กลับแคมป์" (as the result card's own: the title card at the camp). ✕ closes the card; the gate takes the hero again after it stepped out.
// The destination is data (WARP_TO below, per stage), so a later town / hub (DES-050, with team A) is a new entry, not new code. It is
// kept here, client side, and not as a `warpTo` field in the shared level data: the ninja rulesets' tuning hash covers their whole
// level (shared/sim/ruleset.ts tuningHash), so a new field there would change every recorded hash for a presentation-only choice.
// Client only: the run was closed when the boss fell (the server already has the whole log); the walk to the gate moves the finished
// world's hero picture and is never logged or sent. Pure helpers here (no DOM, no three.js), tested in tests/stageWarp.test.ts.
import type { Ruleset } from '../shared/sim/ruleset.ts';

/** where a warp leads. `stage`: another stage's page (`query` = the address settings that open it, `ruleset` = the stage it opens);
 *  `camp`: the title card at the camp (= the result card's "กลับแคมป์" today; a town / hub later: DES-050) */
export type WarpDest =
  | { kind: 'stage'; ruleset: Ruleset; query: Readonly<Record<string, string>>; label: string; sub: string }
  | { kind: 'camp'; label: string };
export interface WarpDef { next: WarpDest; back: WarpDest }
const TO_FROST: WarpDest = { kind: 'stage', ruleset: 'ninja-stage2-2', query: { stage: '2' }, label: 'ไปด่านต่อไป ›', sub: 'ด่าน 2 · ทะเลสาบผลึกเยือกแข็ง' };
const TO_CAMP: WarpDest = { kind: 'camp', label: 'กลับแคมป์' };
/** per stage: where its boss's warp leads. Stage 1 (the hunt = the /seyrin/ default, and ?hunt=0) -> stage 2. Stage 2's own end has no
 *  warp yet (the owner has not numbered stage 3; the wind-leaf forest is ?stage=windleaf); the graybox stages 3-5 have none. */
export const WARP_TO: Readonly<Partial<Record<Ruleset, WarpDef>>> = {
  'ninja-roam-2': { next: TO_FROST, back: TO_CAMP },
  'ninja-roam-1': { next: TO_FROST, back: TO_CAMP },
};
export interface WarpTarget extends WarpDef { button: string; walkHint: string; title: string; ask: string }
export function warpFor(r: Ruleset): WarpTarget | null {
  const d = WARP_TO[r];
  return d ? { ...d, button: 'ไปที่วาร์ป ›', walkHint: 'เดินเข้าวาร์ปแสง', title: 'วาร์ปแสง', ask: 'จะไปต่อ หรือกลับ?' } : null;
}

/** where the gate stands: the boss's own start spot (open ground at the back of the arena, clear of the pillars) */
export function warpSpot(level: { boss: { x: number; z: number } }): { x: number; z: number } { return { x: level.boss.x, z: level.boss.z }; }
/** the hero is in the gate when its centre is this close to the gate's centre (the gate's ground ring is 1.45 m) */
export const WARP_ENTER_R = 1.2;
/** the gate takes nobody until it has risen (seconds) */
export const WARP_RISE_S = 0.8;
export function insideWarp(px: number, pz: number, spot: { x: number; z: number }): boolean {
  const dx = px - spot.x, dz = pz - spot.z;
  return dx * dx + dz * dz <= WARP_ENTER_R * WARP_ENTER_R;
}
/** the gate opens its card when the hero is in it and was out of it since the card last closed (a ✕ does not reopen it at once) */
export class WarpTrigger {
  private armed: boolean;
  constructor(startInside: boolean) { this.armed = !startInside; }
  /** once per tick: true = open the card now */
  step(inside: boolean, ready: boolean, cardOpen: boolean): boolean {
    if (!inside) { this.armed = true; return false; }
    if (!ready || cardOpen || !this.armed) return false;
    this.armed = false; return true;
  }
}

/** the next stage's address: the same page and settings, the destination's query, the class picked, `warp=1`; a stage 1 test start
 *  (start=boss) and the stage 1 hunt switch are dropped. `playerId` = the picked KayKit class (absent = the page's own pick). */
export function warpUrl(href: string, playerId: string | undefined, dest: WarpDest = TO_FROST): string {
  const u = new URL(href);
  for (const k of ['stage', 'hunt', 'start', 'warp', 'autostart']) u.searchParams.delete(k);
  if (dest.kind === 'stage') for (const [k, v] of Object.entries(dest.query)) u.searchParams.set(k, v);
  if (playerId) u.searchParams.set('player', playerId);
  u.searchParams.set('warp', '1');
  return u.toString();
}
/** this page was opened by the warp (start at once) */
export const arrivedByWarp = (q: URLSearchParams) => q.get('warp') === '1';
/** the address without `warp`: a reload after arriving shows the title card again, like any page */
export function withoutWarp(href: string): string { const u = new URL(href); u.searchParams.delete('warp'); return u.toString(); }
