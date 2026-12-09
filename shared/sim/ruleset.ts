// Ruleset versions (DES-006 §1). Separate from the input-log format version (v1/v2, shared/sim/input.ts): the log says HOW inputs
// are encoded, the ruleset says WHICH combat numbers the sim uses. It travels in the run envelope (start request / run record), never
// in the 8-bit input tuple. No engine/DOM imports.
import { PLAYER, COMBO_TICKS, ENEMIES, SKILLS, ULT, CONE_INNER_R, TICK, NINJA, HYMAR, NINJA_SKILL_AIM, NINJA_DES042, NINJA_LEADER, NINJA_CLASS_ID, type EnemyTable } from '../data/tuning.ts';
import { LEVEL, type LevelDef } from '../data/level.ts';
import { ROAM_LEVEL } from '../data/roam.ts';
import { NINJA_LEVEL, NINJA_HUNT_LEVEL, NINJA_HUNT_PACK_LEVEL, NINJA_ENEMIES } from '../data/ninjaStage.ts';
import { NINJA_STAGE2_LEVEL, NINJA_STAGE2_FROST_LEVEL, NINJA_STAGE2_FROST_PACK_LEVEL } from '../data/ninjaStage2.ts';
import { NINJA_STAGE3_LEVEL } from '../data/ninjaStage3.ts';
import { NINJA_STAGE4_LEVEL } from '../data/ninjaStage4.ts';
import { NINJA_STAGE5_LEVEL } from '../data/ninjaStage5.ts';
import { NINJA_WINDLEAF_LEVEL, NINJA_WINDLEAF_PACK_LEVEL } from '../data/ninjaWindleaf.ts';

/** The Wayfarer rulesets. `roam-1` (owner 2026-11-27): free roam in the open meadow (shared/data/roam.ts) with the combat-2
 *  (= combo A) numbers. */
export const RULESETS = ['combat-1', 'combo-A', 'combo-B', 'combo-C', 'combat-2', 'roam-1'] as const;
/** `ninja-roam-1` (DES-007 rev 4, ADR-014): Seyrin on a snapshot of the roam-1 meadow, with her own sim (shared/sim/ninjaWorld.ts,
 *  made by createWorld). In review: no client default picks it and the server only takes it in review mode. */
export const NINJA_RULESET = 'ninja-roam-1' as const;
/** `ninja-stage2-1` (DES-017, ADR-016): stage 2 graybox, same NinjaWorld sim and enemy numbers on its own level. In review like ninja-roam-1. */
export const NINJA_STAGE2_RULESET = 'ninja-stage2-1' as const;
/** `ninja-stage3-1` (DES-018, ADR-016): stage 3 graybox "หุบผาลมกระดิ่ง", same sim and enemy numbers on its own level. In review. */
export const NINJA_STAGE3_RULESET = 'ninja-stage3-1' as const;
/** `ninja-stage4-1` (DES-019, ADR-016): stage 4 graybox "ชานเมืองระฆังทอง", same sim and enemy numbers on its own level. In review. */
export const NINJA_STAGE4_RULESET = 'ninja-stage4-1' as const;
/** `ninja-stage5-1` (DES-020, ADR-016): stage 5 graybox "ป่าตะวันระฆังดอก", same sim and enemy numbers on its own level. In review. */
export const NINJA_STAGE5_RULESET = 'ninja-stage5-1' as const;
/** `ninja-stage2-2` (DES-023, owner 2026-12-03 "สั่งให้ทำด่าน2"): stage 2 re-themed as the frost lake on the same graybox layout. A new
 *  version instead of editing `ninja-stage2-1`, so the old graybox and its logs replay exactly as before. In review like the others. */
export const NINJA_STAGE2_FROST_RULESET = 'ninja-stage2-2' as const;
/** `ninja-windleaf-1` (ADR-022, owner 2026-12-04 "ร่างผังใหม่"): "ป่าใบลมผลึก", the owner's stage 3, on its own layout (the frost lake took
 *  the DES-017 graybox layout). Same NinjaWorld sim and enemy numbers; a new version, so `ninja-stage2-1` replays exactly as before. In review. */
export const NINJA_WINDLEAF_RULESET = 'ninja-windleaf-1' as const;
/** `ninja-roam-2` (DES-038, owner 2026-12-04 "เคลียมอนที่เกิดเรื่อยๆ เช่น 30ตัว เพื่อไปตีบอสได้"): stage 1 with forest groups, fallen enemies
 *  coming back and 30 kills to open the way to the boss. A new version, so `ninja-roam-1` and its logs replay exactly as before. */
export const NINJA_HUNT_RULESET = 'ninja-roam-2' as const;
/** DES-043 pack leaders (team A, owner "Approve DES-043" 2026-12-07): the same three stages with every monster in a pack of 1 leader +
 *  2 (shared/data/packs.ts, NINJA_LEADER). New versions, so `ninja-roam-2`, `ninja-stage2-2` and `ninja-windleaf-1` and their logs replay
 *  exactly as before (tests/packBaseGolden.test.ts). Stage 1 hunt / stage 2 frost lake (Hymar) / the wind-leaf forest. */
export const NINJA_HUNT_PACK_RULESET = 'ninja-roam-3' as const;
export const NINJA_FROST_PACK_RULESET = 'ninja-stage2-3' as const;
export const NINJA_WINDLEAF_PACK_RULESET = 'ninja-windleaf-2' as const;
/** DES-049 §7 (team A; owner approved 2026-12-07): class identity, trial version `ci1`. Each is its stage ruleset (same level, enemies,
 *  boss, DES-040 skill aim, DES-042 HP / Auto) plus the knight's and the ranger's own kit (NINJA_CLASS_ID); the other classes play
 *  today's kit there. New ids, so `ninja-roam-2`, `ninja-stage2-2`, `ninja-windleaf-1` and their logs replay exactly as before.
 *  A value changed after trial replays exist = a new `ci2` id, never an edit of `ci1`. In review: the client asks for them with ?classid=1. */
export const NINJA_HUNT_CI_RULESET = 'ninja-roam-3-ci1' as const;
export const NINJA_STAGE2_FROST_CI_RULESET = 'ninja-stage2-3-ci1' as const;
export const NINJA_WINDLEAF_CI_RULESET = 'ninja-windleaf-2-ci1' as const;
/** DES-049 trial version `ci2` (team A review 2026-12-08, row 2): the same kits and numbers as `ci1` with one rule changed: a ranger's
 *  basic arrow that really hits another enemy clears the mark at once (classIdRule). ?classid=1 asks for these now; `ci1` and its
 *  replays stay bit-for-bit (tests/classIdCiGolden.test.ts). */
export const NINJA_HUNT_CI2_RULESET = 'ninja-roam-3-ci2' as const;
export const NINJA_STAGE2_FROST_CI2_RULESET = 'ninja-stage2-3-ci2' as const;
export const NINJA_WINDLEAF_CI2_RULESET = 'ninja-windleaf-2-ci2' as const;
export const NINJA_RULESETS = [NINJA_RULESET, NINJA_STAGE2_RULESET, NINJA_STAGE3_RULESET, NINJA_STAGE4_RULESET, NINJA_STAGE5_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_WINDLEAF_RULESET, NINJA_HUNT_RULESET,
  NINJA_HUNT_PACK_RULESET, NINJA_FROST_PACK_RULESET, NINJA_WINDLEAF_PACK_RULESET,
  NINJA_HUNT_CI_RULESET, NINJA_STAGE2_FROST_CI_RULESET, NINJA_WINDLEAF_CI_RULESET,
  NINJA_HUNT_CI2_RULESET, NINJA_STAGE2_FROST_CI2_RULESET, NINJA_WINDLEAF_CI2_RULESET] as const;
export type NinjaRuleset = (typeof NINJA_RULESETS)[number];
export const ALL_RULESETS = [...RULESETS, ...NINJA_RULESETS] as const;
export type Ruleset = (typeof ALL_RULESETS)[number];
export const isNinja = (r: Ruleset): r is NinjaRuleset => (NINJA_RULESETS as readonly string[]).includes(r);
/** DES-049: class-identity ruleset -> the stage ruleset it is built on */
const CLASS_ID_BASE: Readonly<Record<string, NinjaRuleset>> = { [NINJA_HUNT_CI_RULESET]: NINJA_HUNT_RULESET, [NINJA_STAGE2_FROST_CI_RULESET]: NINJA_STAGE2_FROST_RULESET, [NINJA_WINDLEAF_CI_RULESET]: NINJA_WINDLEAF_RULESET,
  [NINJA_HUNT_CI2_RULESET]: NINJA_HUNT_RULESET, [NINJA_STAGE2_FROST_CI2_RULESET]: NINJA_STAGE2_FROST_RULESET, [NINJA_WINDLEAF_CI2_RULESET]: NINJA_WINDLEAF_RULESET };
export const CLASS_ID_RULESETS: readonly NinjaRuleset[] = [NINJA_HUNT_CI_RULESET, NINJA_STAGE2_FROST_CI_RULESET, NINJA_WINDLEAF_CI_RULESET, NINJA_HUNT_CI2_RULESET, NINJA_STAGE2_FROST_CI2_RULESET, NINJA_WINDLEAF_CI2_RULESET];
/** the class-identity versions ?classid=1 asks for (the newest trial version of each stage) */
export const CLASS_ID_ENTRY_RULESETS: readonly NinjaRuleset[] = [NINJA_HUNT_CI2_RULESET, NINJA_STAGE2_FROST_CI2_RULESET, NINJA_WINDLEAF_CI2_RULESET];
/** the rule version of a class-identity ruleset: 0 = not one, 1 = `ci1`, 2 = `ci2` (a basic arrow that hits another enemy clears the ranger's mark) */
export const classIdRule = (r: Ruleset): 0 | 1 | 2 => (!Object.hasOwn(CLASS_ID_BASE, r) ? 0 : (CLASS_ID_ENTRY_RULESETS as readonly string[]).includes(r) ? 2 : 1);
export const classIdFor = (r: Ruleset): boolean => Object.hasOwn(CLASS_ID_BASE, r);
/** the ruleset that decides the stage (level, boss, pictures, sounds, drops): itself, or for a class-identity ruleset the one it is built on */
export const stageRuleset = (r: Ruleset): Ruleset => (Object.hasOwn(CLASS_ID_BASE, r) ? CLASS_ID_BASE[r] : r);
/** the class-identity version of a stage ruleset (?classid=1), or the ruleset itself when it has none */
export function classIdRuleset(r: Ruleset): Ruleset { for (const k of CLASS_ID_ENTRY_RULESETS) if (CLASS_ID_BASE[k] === r) return k; return r; }
/** DES-040 §3 (owner 2026-12-04): the rulesets whose skills 1-3 and ult go to the locked enemy (NINJA_SKILL_AIM). The rulesets made
 *  before (the golden five: tests/ninjaGolden.test.ts) keep the old rule: skills go where the stick / the facing points. */
export const SKILL_AIM_RULESETS: readonly NinjaRuleset[] = [NINJA_HUNT_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_WINDLEAF_RULESET, NINJA_HUNT_PACK_RULESET, NINJA_FROST_PACK_RULESET, NINJA_WINDLEAF_PACK_RULESET];
export const skillAimFor = (r: Ruleset): boolean => (SKILL_AIM_RULESETS as readonly string[]).includes(stageRuleset(r));
/** DES-042 (owner 2026-12-05): the rulesets where Auto also fights the boss and the player has NINJA_DES042.maxHp HP. The golden five
 *  (tests/ninjaGolden.test.ts) keep NINJA.maxHp and Auto switching itself off in the boss area. */
export const AUTO_BOSS_RULESETS: readonly NinjaRuleset[] = [NINJA_HUNT_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_WINDLEAF_RULESET, NINJA_HUNT_PACK_RULESET, NINJA_FROST_PACK_RULESET, NINJA_WINDLEAF_PACK_RULESET];
export const autoBossFor = (r: Ruleset): boolean => (AUTO_BOSS_RULESETS as readonly string[]).includes(stageRuleset(r));
/** DES-043: the pack leader rulesets, each the leader version of one stage ruleset (pictures, sounds, tone and route are that stage's) */
export const PACK_RULESETS: readonly NinjaRuleset[] = [NINJA_HUNT_PACK_RULESET, NINJA_FROST_PACK_RULESET, NINJA_WINDLEAF_PACK_RULESET];
export const packFor = (r: Ruleset): boolean => (PACK_RULESETS as readonly string[]).includes(r);
const PACK_OF: Record<string, NinjaRuleset> = { [NINJA_HUNT_RULESET]: NINJA_HUNT_PACK_RULESET, [NINJA_STAGE2_FROST_RULESET]: NINJA_FROST_PACK_RULESET, [NINJA_WINDLEAF_RULESET]: NINJA_WINDLEAF_PACK_RULESET };
/** the leader version of a stage ruleset (the same ruleset when it has none) */
export const packRulesetOf = (r: Ruleset): Ruleset => PACK_OF[r] ?? r;
/** the stage ruleset a leader ruleset is the DES-043 version of (any other ruleset: itself). The client draws, sounds and tones a stage by this. */
export const stageRulesetOf = (r: Ruleset): Ruleset => { const s = stageRuleset(r); return (Object.keys(PACK_OF) as Ruleset[]).find((k) => PACK_OF[k] === s) ?? s; }; // DES-049: a class-identity ruleset is drawn as the stage it is built on
/** DES-038 / DES-039: the hunt stages (30 kills open the way; the server's drop rights are per fall) */
export const HUNT_RULESETS: readonly NinjaRuleset[] = [NINJA_HUNT_RULESET, NINJA_HUNT_PACK_RULESET];
/** DES-037 par.B: the farming rulesets (a vault run with drops; class picked, normal start) */
export const FARM_RULESETS: readonly NinjaRuleset[] = [NINJA_RULESET, NINJA_HUNT_RULESET, NINJA_HUNT_PACK_RULESET];
export const farmFor = (r: Ruleset): boolean => (FARM_RULESETS as readonly string[]).includes(stageRuleset(r));
export const DEFAULT_RULESET: Ruleset = 'combat-1';
/** Logs / run records without the field are `combat-1` with all old combo values. */
/** Owner picked combo A (2026-11-21): its permanent name is `combat-2` (same numbers as combo-A, DES-006 §1). New clients use it
 *  when no ?combo= is given; the server still reads a missing field as `combat-1` so old logs replay under the old rules. */
export const CLIENT_DEFAULT_RULESET: Ruleset = 'combat-2';
export const isRuleset = (x: unknown): x is Ruleset => typeof x === 'string' && (ALL_RULESETS as readonly string[]).includes(x);
/** undefined/null -> combat-1 (old clients); unknown -> null (server rejects). */
export function parseRuleset(x: unknown): Ruleset | null { return x === undefined || x === null ? DEFAULT_RULESET : isRuleset(x) ? x : null; }
/** lane/free-roam playtest build: free roam is what the owner asked to try, so it is the client default on this branch;
 *  ?roam=0 = the path-only level (combat-2, the `main` default). Merging this default into `main` needs the owner's OK. */
export const CLIENT_DEFAULT_ROAM: Ruleset = 'roam-1';
/** Lenient URL parse for the client: ?combo=A|B|C (case-insensitive) or ?combo=1 (= old `combat-1`) pick a path-only ruleset;
 *  ?roam=0 = combat-2 (path-only); otherwise free roam (roam-1). Never `ninja-roam-1`. */
export function rulesetFromQuery(q: URLSearchParams): Ruleset {
  const v = (q.get('combo') ?? '').toUpperCase();
  if (v === '1') return 'combat-1';
  if (v === 'A' || v === 'B' || v === 'C') return `combo-${v}` as Ruleset;
  return q.get('roam') === '0' ? CLIENT_DEFAULT_RULESET : CLIENT_DEFAULT_ROAM;
}
/** The level a ruleset plays on. */
const levelOf = (r: Ruleset): LevelDef => (r === 'roam-1' ? ROAM_LEVEL : r === NINJA_HUNT_PACK_RULESET ? NINJA_HUNT_PACK_LEVEL : r === NINJA_FROST_PACK_RULESET ? NINJA_STAGE2_FROST_PACK_LEVEL : r === NINJA_WINDLEAF_PACK_RULESET ? NINJA_WINDLEAF_PACK_LEVEL : r === NINJA_STAGE2_RULESET ? NINJA_STAGE2_LEVEL : r === NINJA_STAGE2_FROST_RULESET ? NINJA_STAGE2_FROST_LEVEL : r === NINJA_WINDLEAF_RULESET ? NINJA_WINDLEAF_LEVEL : r === NINJA_STAGE3_RULESET ? NINJA_STAGE3_LEVEL : r === NINJA_STAGE4_RULESET ? NINJA_STAGE4_LEVEL : r === NINJA_STAGE5_RULESET ? NINJA_STAGE5_LEVEL : r === NINJA_HUNT_RULESET ? NINJA_HUNT_LEVEL : isNinja(r) ? NINJA_LEVEL : LEVEL);
export const levelFor = (r: Ruleset): LevelDef => levelOf(stageRuleset(r)); // DES-049: a class-identity ruleset plays its stage ruleset's level
/** The enemy numbers a ruleset plays with. */
export const enemiesFor = (r: Ruleset): EnemyTable => (isNinja(r) ? NINJA_ENEMIES : ENEMIES);

export interface TickCombo { bufferTicks: number; resetTicks: number; dur: readonly number[]; hit: readonly number[]; }
/** Integer-tick combo for a Wayfarer ruleset, or null for `combat-1` (legacy seconds-based combo in PLAYER) and for `ninja-roam-1`
 *  (its own combo in NINJA, run by NinjaWorld). */
export function comboFor(r: Ruleset): TickCombo | null {
  if (r === 'combat-1' || isNinja(r)) return null;
  const s = COMBO_TICKS.sets[r === 'combat-2' || r === 'roam-1' ? 'A' : (r.slice(-1) as 'A' | 'B' | 'C')];
  return { bufferTicks: COMBO_TICKS.bufferTicks, resetTicks: COMBO_TICKS.resetTicks, dur: s.dur, hit: s.hit };
}

function canon(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon((v as Record<string, unknown>)[k])).join(',') + '}';
  return JSON.stringify(v);
}
function fnv(s: string, h: number): number { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
/** the same 16-hex fingerprint as tuningHash, of any plain JSON value (keys sorted). Detects drift; NOT a signature. */
export function fingerprint(o: unknown): string { const s = canon(o); return fnv(s, 0x811c9dc5).toString(16).padStart(8, '0') + fnv(s, 0x9e3779b1).toString(16).padStart(8, '0'); }
/** 16-hex-char fingerprint (two FNV-1a passes; NOT cryptographic: it detects client/server tuning drift, it is not a signature) of
 *  every number the sim reads from tuning.ts plus the ruleset's own combo values. */
export function tuningHash(r: Ruleset): string {
  // ninja-roam-1 reads none of the Wayfarer tables: its hash covers its own numbers (incl. the dodge facing policy), stage and enemies
  const o: Record<string, unknown> = isNinja(r)
    ? { r, TICK, CONE_INNER_R, NINJA, level: levelFor(r), enemies: NINJA_ENEMIES }
    : { r, TICK, PLAYER, ENEMIES, SKILLS, ULT, CONE_INNER_R, combo: comboFor(r) };
  if (r === 'roam-1') o.level = ROAM_LEVEL; // the field layout decides outcomes too; older rulesets keep their old hash
  if (stageRuleset(r) === NINJA_STAGE2_FROST_RULESET || r === NINJA_FROST_PACK_RULESET) o.boss = HYMAR; // DES-023: this ruleset's boss runs Hymar's numbers
  if (skillAimFor(r)) o.skillAim = NINJA_SKILL_AIM; // DES-040 §3: skills go to the locked enemy (a new rule: these hashes change)
  if (autoBossFor(r)) o.des042 = NINJA_DES042; // DES-042: player HP and Auto in the boss fight (a new rule: these hashes change)
  if (packFor(r)) o.leader = NINJA_LEADER; // DES-043: the pack leaders (new rulesets only; the packs and the hunt are in the level)
  if (classIdFor(r)) o.classId = NINJA_CLASS_ID; // DES-049: the knight's and the ranger's own kit (new ids: no older hash changes)
  if (classIdRule(r) > 1) o.classIdRule = classIdRule(r); // the trial versions after `ci1` name their rule version (ci1's hash stays what it was)
  const s = canon(o);
  return fnv(s, 0x811c9dc5).toString(16).padStart(8, '0') + fnv(s, 0x9e3779b1).toString(16).padStart(8, '0');
}
