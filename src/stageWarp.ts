// The post-boss warp (owner 2026-12-07: "เอาไปไว้หลังบอสตาย ให้มีวาปขึ้นมาเพื่อไปด่าน2", "เข้าวาปแล้วมีให้เลือกไปต่อหรือกลับเมือง"),
// built to DES-050 §3-§4 (team A, owner-approved 2026-12-07). Details DES-050 leaves open are team B's (ADR-016), listed in
// docs/design/TEAMB-2026-12-07-owner-fixes.md for team A's review.
// Flow (DES-050 §3): the boss falls → the result card over the arena, the gate already standing behind it (no walking while the card is
// up) → "ไปที่วาป" (in place of "เริ่มใหม่") closes the card → the hero walks in the finished arena (picture only, no combat tick, no log)
// → within 1.0 m of the gate the route card opens: "ไปต่อ · <next stage>" / "กลับเมือง", closable; after closing, the hero has to be
// 1.5 m away before it opens again → "ไปต่อ" = a new run of the next stage with the same class; at the end of the demo route
// (wind-leaf forest) it is off with "ครบเส้นทางเดโมแล้ว". "ผลรัน" reopens the result card.
// The route is data (warpTo, DES-050 §3/§7: flow layer, outside the sim: not in shared/, not in a level, no tuning hash touched).
// Travel: with the hub (lane/camp-hub sets window.__synesHub) the page asks it to travel in-page through the window event
// 'synes-travel' { to: 'meadow' | 'frost' | 'windleaf' | 'hub' } (it keeps the sound and the full screen); without it the next stage
// opens as a new page (?stage=…&player=…&warp=1, which starts at once) and "back" is the camp (the result card's own "กลับแคมป์").
// Pure helpers here (no DOM, no three.js), tested in tests/stageWarp.test.ts.
import type { Ruleset } from '../shared/sim/ruleset.ts';

/** DES-050 §6 stage keys (the hub lane's src/hub/route.ts uses the same ones) */
export type StageKey = 'meadow' | 'frost' | 'windleaf';
/** each stage: the ruleset it plays, the page query that opens it, its name (= its level's nameTh) and its warp colour (DES-050 §4) */
export const STAGE: Readonly<Record<StageKey, { ruleset: Ruleset; query: Readonly<Record<string, string>>; nameTh: string; colour: 'lumen' | 'violet' | 'gold' }>> = {
  meadow: { ruleset: 'ninja-roam-2', query: {}, nameTh: 'ทุ่งน้ำค้างแสง', colour: 'lumen' },
  frost: { ruleset: 'ninja-stage2-2', query: { stage: '2' }, nameTh: 'ทะเลสาบผลึกเยือกแข็ง', colour: 'violet' },
  windleaf: { ruleset: 'ninja-windleaf-1', query: { stage: 'windleaf' }, nameTh: 'ป่าใบลมผลึก', colour: 'gold' }, // no stage number (the owner has not given one)
};
/** the stages whose boss leaves a warp, and where "ไปต่อ" leads (DES-050: meadow -> frost -> wind-leaf -> end of the demo route).
 *  ninja-roam-1 (?hunt=0, the older stage 1) leads on like stage 1. The graybox stages 3-5 have no warp. */
export const WARP_TO: Readonly<Partial<Record<Ruleset, StageKey | null>>> = {
  'ninja-roam-2': 'frost', 'ninja-roam-1': 'frost', 'ninja-stage2-2': 'windleaf', 'ninja-windleaf-1': null,
};
/** the hub lane's adapter (DES-050 §3 "ไปต่อ ใช้ warpTo"): the next stage after this one's boss, null = none (or no warp at all) */
export function warpTo(r: Ruleset): StageKey | null { return WARP_TO[r] ?? null; }
/** this stage's boss leaves a warp (even at the end of the route: the card then offers only the way back) */
export const hasWarp = (r: Ruleset) => r in WARP_TO;

/** `next` = the whole words ("ไปต่อ · <stage>", the button's name for screen readers); the plate shows `nextShort` with `nextSub` under it.
 *  `mark` = the destination's sign next to the gate's name (team A 2026-12-08 §2: not colour alone): snowflake = the frost lake, leaf =
 *  the wind-leaf forest, camp = the end of the demo route (the way back) */
export interface WarpCardText { button: string; walkHint: string; title: string; next: string; nextShort: string; nextSub: string; nextOff: string | null; back: string; results: string; plate: string; colour: 'lumen' | 'violet' | 'gold'; mark: 'snow' | 'leaf' | 'camp' }
export const STAGE_MARK: Readonly<Record<StageKey, 'snow' | 'leaf' | 'camp'>> = { frost: 'snow', windleaf: 'leaf', meadow: 'camp' };
/** the words (DES-050 §3 + team A review 2026-12-08 §2; "กลับแคมป์" until the hub exists, as the result card's own button) */
export function warpText(r: Ruleset, hub: boolean): WarpCardText {
  const k = warpTo(r), back = hub ? 'กลับเมือง' : 'กลับแคมป์';
  return {
    button: 'ไปที่วาป', walkHint: `เดินเข้าประตูวาป แล้วเลือกไปต่อหรือ${back}`, title: 'เลือกเส้นทาง', results: 'ผลรัน',
    next: k ? `ไปต่อ · ${STAGE[k].nameTh}` : 'ไปต่อ', nextShort: 'ไปต่อ ›', nextSub: k ? STAGE[k].nameTh : 'ครบเส้นทางเดโมแล้ว', nextOff: k ? null : 'ครบเส้นทางเดโมแล้ว',
    back,
    // the gate: the colour, the sign and the name of where it leads; at the end of the route it is the way back
    plate: `วาป · ${k ? STAGE[k].nameTh : back}`, colour: k ? STAGE[k].colour : 'lumen', mark: k ? STAGE_MARK[k] : 'camp',
  };
}

/** where the gate stands: the boss's own start spot (open ground at the back of the arena, clear of the pillars) */
export function warpSpot(level: { boss: { x: number; z: number } }): { x: number; z: number } { return { x: level.boss.x, z: level.boss.z }; }
/** DES-050 §4: the card opens within 1.0 m of the gate; after it closed, the hero must be over 1.5 m away before it opens again */
export const WARP_ENTER_R = 1.0, WARP_REARM_R = 1.5;
/** the gate takes nobody until it has risen (seconds) */
export const WARP_RISE_S = 0.8;
const d2 = (px: number, pz: number, s: { x: number; z: number }) => (px - s.x) ** 2 + (pz - s.z) ** 2;
export const insideWarp = (px: number, pz: number, spot: { x: number; z: number }) => d2(px, pz, spot) <= WARP_ENTER_R * WARP_ENTER_R;
/** once per walk tick: true = open the route card now */
export class WarpTrigger {
  private armed: boolean; private spot: { x: number; z: number };
  constructor(px: number, pz: number, spot: { x: number; z: number }) { this.spot = spot; this.armed = d2(px, pz, spot) > WARP_REARM_R * WARP_REARM_R; }
  step(px: number, pz: number, ready: boolean, cardOpen: boolean): boolean {
    const q = d2(px, pz, this.spot);
    if (q > WARP_REARM_R * WARP_REARM_R) { this.armed = true; return false; }
    if (!ready || cardOpen || !this.armed || q > WARP_ENTER_R * WARP_ENTER_R) return false;
    this.armed = false; return true;
  }
}

/** the next stage's page (no hub): the same page and settings, the stage's query, the class picked, `warp=1` (start at once); a
 *  stage 1 test start (start=boss) and the stage 1 hunt switch are dropped. `playerId` = the picked KayKit class. */
export function warpUrl(href: string, playerId: string | undefined, to: StageKey): string {
  const u = new URL(href);
  for (const k of ['stage', 'hunt', 'start', 'warp', 'autostart']) u.searchParams.delete(k);
  for (const [k, v] of Object.entries(STAGE[to].query)) u.searchParams.set(k, v);
  if (playerId) u.searchParams.set('player', playerId);
  u.searchParams.set('warp', '1');
  return u.toString();
}
/** this page was opened by the warp (start at once) */
export const arrivedByWarp = (q: URLSearchParams) => q.get('warp') === '1';
/** the address without `warp`: a reload after arriving shows the title card again, like any page */
export function withoutWarp(href: string): string { const u = new URL(href); u.searchParams.delete('warp'); return u.toString(); }
