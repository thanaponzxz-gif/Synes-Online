// DES-050 (team A, owner approved 2026-12-07 "Approve DES-050"): the town and its warps. Pure data + helpers (no DOM, no three.js),
// tested in tests/hub.test.ts.
// - "The town" is a swappable scene config (PM 2026-12-08: the owner's real city, DES-051 "Ancient Root Reborn", will most likely replace
//   or extend the camp later). Everything that says "where the town is" lives in one TownDef: the level it draws, its walk area, spawn,
//   warps and supply point. "กลับเมือง" travels to the destination 'hub' = the town named by TOWN_ID, never to camp coordinates.
// - The MVP town is the stage 1 camp "แคมป์ลูเมน" (temporary name): centre (0,0), radius 8 m, walk only (no combat sim, no input log, §7).
// - Its only exits are three warps, all open for the trial (§4). The stage keys are fixed (§6): progress never infers a stage from a
//   file or ruleset number.
// - The order meadow -> frost -> windleaf is the demo route (§3); the post-boss warp's own `warpTo` (lane/owner-fixes-1207) is the
//   real source once it lands: `nextStage` below is the stand-in with the same answers.
import { NINJA_HUNT_RULESET, NINJA_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_WINDLEAF_RULESET, type Ruleset } from '../../shared/sim/ruleset.ts';

export type StageKey = 'meadow' | 'frost' | 'windleaf';
/** where a trip goes: a stage, or 'hub' = the town (whichever TownDef TOWN_ID names) */
export type Dest = StageKey | 'hub';
export const HUB_ID = 'hub' as const;

export interface StageRoute {
  key: StageKey;
  /** the run's ruleset (DES-050 §4 table) */
  ruleset: Ruleset;
  /** the stage's name (the level's own nameTh) */
  th: string;
  /** the number shown with it; '' = no number (the wind-leaf forest: its number waits for the owner) */
  no: string;
  /** the warp's colour: palette lumen / violet / gold only (never the warning #FF7A1A / #FF3355) */
  colour: number;
  css: string;
  /** the warp's own shape (colour is never the only cue): grass blade / snowflake / leaf */
  glyph: 'grass' | 'snow' | 'leaf';
  /** a dark solid edge round the frame and its sign, or null (team A review 2026-12-09 A2: the gold, where it met the trunks behind
   *  it, blended into the reserved orange band; a #20263D edge keeps it clear. All three warps carry it: the violet sign too nudged a
   *  trunk pixel that sits just under the mask's limit over it) */
  edge: number | null;
}

export const STAGES: readonly StageRoute[] = [
  { key: 'meadow', ruleset: NINJA_HUNT_RULESET, th: 'ทุ่งน้ำค้างแสง', no: 'ด่าน 1', colour: 0x5cf2e6, css: '#5CF2E6', glyph: 'grass', edge: 0x20263d },
  { key: 'frost', ruleset: NINJA_STAGE2_FROST_RULESET, th: 'ทะเลสาบผลึกเยือกแข็ง', no: 'ด่าน 2', colour: 0xa78bfa, css: '#A78BFA', glyph: 'snow', edge: 0x20263d },
  { key: 'windleaf', ruleset: NINJA_WINDLEAF_RULESET, th: 'ป่าใบลมผลึก', no: '', colour: 0xffc857, css: '#FFC857', glyph: 'leaf', edge: 0x20263d },
];
export const STAGE_KEYS: readonly StageKey[] = STAGES.map((s) => s.key);

export interface Point { x: number; z: number }
/** one warp in a town: where its frame stands (m, x / z) and which stage it opens */
export interface TownWarp extends Point { key: StageKey }
/** A town scene. A new town (the DES-051 city) is a new TownDef + TOWN_ID pointing at it; the hub code reads nothing else. */
export interface TownDef {
  id: string;
  /** its name (the loading screen's second line) */
  name: string;
  /** the loading screen's two lines (never the stage 1 fallback "ด่าน 1") */
  label: { no: string; name: string };
  /** the level drawn as the town (its props and collision circles are reused; no monster or boss is drawn) */
  ruleset: Ruleset;
  /** the walkable area: a disc; walking stops at its edge (the walk never leaves the town except by a warp) */
  area: Point & { r: number };
  /** team A review 2026-12-09 A1: the level's scenery is built only this far from the area's centre (m): the camp and its edge
   *  woods, never the field past it */
  keep: number;
  /** where the hero appears on arriving / coming back */
  spawn: Point;
  /** walk speed, m/s */
  speed: number;
  /** stepping this close to a warp's centre opens its card; after "ยกเลิก" the hero must go past `rearmR` before it opens again */
  enterR: number; rearmR: number;
  /** the warp frame (an open standing arch), m */
  gateW: number; gateH: number;
  warps: readonly TownWarp[];
  /** the supply point (the vault page: bag, mail, trade, enhancement, level), or null */
  shop: (Point & { r: number }) | null;
}

/** DES-050: the MVP town = the stage 1 camp (§2 size, §4 warp spots, §5 the old signpost as the supply point) */
export const CAMP_LUMEN: TownDef = {
  id: 'camp-lumen',
  name: 'แคมป์ลูเมน', // temporary (DES-050 §9 Q1)
  label: { no: 'เมือง', name: 'แคมป์ลูเมน' },
  ruleset: NINJA_HUNT_RULESET,
  area: { x: 0, z: 0, r: 8 },
  keep: 14,
  spawn: { x: 0, z: 1.5 },
  speed: 4,
  enterR: 1.0, rearmR: 1.5,
  gateW: 1.4, gateH: 2.2,
  warps: [{ key: 'meadow', x: -4, z: -4 }, { key: 'frost', x: 0, z: -5.5 }, { key: 'windleaf', x: 4.5, z: -3.5 }],
  shop: { x: 2.6, z: -4.2, r: 1.5 },
};
export const TOWNS: Readonly<Record<string, TownDef>> = { [CAMP_LUMEN.id]: CAMP_LUMEN };
/** the town "เข้าเมือง" / "กลับเมือง" go to (one id: a city scene takes over by naming its own TownDef here) */
export const TOWN_ID: string = CAMP_LUMEN.id;
export const townOf = (id: string = TOWN_ID): TownDef => TOWNS[id] ?? CAMP_LUMEN;

/** the route entry of a stage key, or null */
export function stage(key: string | null | undefined): StageRoute | null { return STAGES.find((s) => s.key === key) ?? null; }
/** the stage key a run's ruleset belongs to (the old stage 1 ruleset `?hunt=0` counts as the meadow), or null = not a town stage */
export function stageKeyOf(ruleset: string): StageKey | null {
  if (ruleset === NINJA_RULESET) return 'meadow';
  return STAGES.find((s) => s.ruleset === ruleset)?.key ?? null;
}
/** the loading screen's lines for a trip */
export function destLabel(to: Dest, town: TownDef = townOf()): { no: string; name: string } {
  if (to === 'hub') return { ...town.label };
  const s = stage(to)!; return { no: s.no, name: s.th };
}
/** the demo route after a stage (DES-050 §3: meadow -> frost -> windleaf; after windleaf: none, the end of the demo route).
 *  Stand-in for lane/owner-fixes-1207's `warpTo` until it lands (same answers). */
export function nextStage(key: StageKey): StageKey | null {
  const i = STAGE_KEYS.indexOf(key);
  return i >= 0 && i + 1 < STAGE_KEYS.length ? STAGE_KEYS[i + 1] : null;
}
/** a trip request from anywhere (the post-boss card, the QA hook): only the known destinations pass */
export function parseDest(v: unknown): Dest | null { return v === 'hub' || STAGE_KEYS.includes(v as StageKey) ? (v as Dest) : null; }
