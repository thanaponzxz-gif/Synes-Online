// Owner 2026-12-07 ("เอาไปไว้หลังบอสตาย ให้มีวาปขึ้นมาเพื่อไปด่าน2"): after the stage 1 boss falls, a warp gate takes the player to
// stage 2 (the frost lake, ?stage=2 = ninja-stage2-2) with the same class. The owner's order is the design (ADR-016); team B chose the
// details below and team A reviews them afterwards (docs/design/TEAMB-2026-12-07-owner-fixes.md).
// Flow: the result card gets a third choice "ไปด่าน 2 ›" → the card closes and the gate rises where the boss stood → the player walks
// into it with the stick → a lumen flash → the page opens stage 2 with the class picked (?stage=2&player=<class>&warp=1), which starts
// at once (the first touch there brings back the sound and the full screen, which a new page cannot keep by itself).
// Client only: the run was closed when the boss fell (the server already has the whole log); the walk to the gate moves the finished
// world's hero picture and is never logged or sent. Pure helpers here (no DOM, no three.js), tested in tests/stageWarp.test.ts.
import type { Ruleset } from '../shared/sim/ruleset.ts';

/** the rulesets whose boss opens the warp: stage 1 (the hunt, the default on /seyrin/, and ?hunt=0). Stage 2's own end has no warp yet
 *  (stage 3 has no number from the owner: the wind-leaf forest is ?stage=windleaf), and the graybox stages 3-5 have none. */
export const WARP_FROM: readonly Ruleset[] = ['ninja-roam-2', 'ninja-roam-1'];
export interface WarpTarget { stage: string; button: string; walkHint: string }
export function warpFor(r: Ruleset): WarpTarget | null {
  return WARP_FROM.includes(r) ? { stage: '2', button: 'ไปด่าน 2 ›', walkHint: 'เดินเข้าวาร์ปแสงเพื่อไปด่าน 2' } : null;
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

/** the stage 2 address: the same page and settings, stage 2, the class picked, `warp=1`; a stage 1 test start (start=boss) and the
 *  stage 1 hunt switch are dropped. `playerId` = the picked KayKit class (absent = the page's own pick from localStorage). */
export function warpUrl(href: string, playerId: string | undefined, to = '2'): string {
  const u = new URL(href);
  for (const k of ['stage', 'hunt', 'start', 'warp', 'autostart']) u.searchParams.delete(k);
  u.searchParams.set('stage', to);
  if (playerId) u.searchParams.set('player', playerId);
  u.searchParams.set('warp', '1');
  return u.toString();
}
/** this page was opened by the warp (start at once) */
export const arrivedByWarp = (q: URLSearchParams) => q.get('warp') === '1';
/** the address without `warp`: a reload after arriving shows the title card again, like any page */
export function withoutWarp(href: string): string { const u = new URL(href); u.searchParams.delete('warp'); return u.toString(); }
