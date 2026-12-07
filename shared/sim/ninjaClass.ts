// DES-035 par.B (team A; owner 2026-12-03 "เพิ่มเพลย์สไตล์แต่ละอาชีพ"): the numbers one class plays with = the base NINJA numbers with the
// class's overrides from NINJA.classes. Pure and deterministic. Absent class or 'melee' = the base (Seyrin).
import { NINJA, NINJA_CLASS_ID } from '../data/tuning.ts';

const N = NINJA;
export interface ClassNums {
  /** the basic attack is a flying bolt (mage, ranger) */
  ranged: boolean;
  boltDmg: readonly number[];
  combo: readonly { end: number; hit: number; dmg: number; range: number }[];
  spin: { dmg: number; cdTicks: number };
  knot: { hit: number; end: number; dmg: number; stunnedBonus: number; cdTicks: number };
  storm: { spawnTick: number; end: number; dmg: number; cdTicks: number };
}
type Over = { ranged?: boolean; boltDmg?: readonly number[]; combo?: readonly (readonly number[])[]; spin?: Partial<ClassNums['spin']>; knot?: Partial<ClassNums['knot']>; storm?: Partial<ClassNums['storm']> };

/** DES-049 slot 3 as the sim runs it: a field that pulses on its own ticks */
export interface ClassField { radius: number; life: number; pulses: readonly number[]; dmg: number; slowPct: number }
export type ClassIdKit = 'knight' | 'ranger';
/** DES-049: the class has its own kit on a class-identity ruleset (round 1: knight, ranger) */
export const classIdKit = (cls?: string): ClassIdKit | null => (cls === 'knight' || cls === 'ranger' ? cls : null);
/** DES-049: the numbers of a class-identity kit in the shape the sim already reads (slot 1 = spin, 2 = knot, 3 = storm). The knight's
 *  slot 1 and both basic attacks are today's; slot 2 has no bonus on a stunned target in this kit. */
export function classIdNumbers(kit: ClassIdKit): ClassNums {
  const b = classNumbers(kit), K = NINJA_CLASS_ID.knight, R = NINJA_CLASS_ID.ranger;
  return kit === 'knight'
    ? { ...b, knot: { hit: K.seal.hit, end: K.seal.end, dmg: K.seal.dmg, stunnedBonus: 0, cdTicks: K.seal.cdTicks }, storm: { spawnTick: K.ground.spawnTick, end: K.ground.end, dmg: K.ground.dmg, cdTicks: K.ground.cdTicks } }
    : { ...b, spin: { dmg: R.seal.dmg, cdTicks: R.seal.cdTicks }, knot: { hit: R.opening.release, end: R.opening.end, dmg: R.opening.dmg, stunnedBonus: 0, cdTicks: R.opening.cdTicks }, storm: { spawnTick: R.volley.spawnTick, end: R.volley.end, dmg: R.volley.dmg, cdTicks: R.volley.cdTicks } };
}
export const classIdField = (kit: ClassIdKit): ClassField => (kit === 'knight' ? NINJA_CLASS_ID.knight.ground : NINJA_CLASS_ID.ranger.volley);

export function classNumbers(cls?: string): ClassNums {
  const o: Over = (cls && (N.classes as Record<string, Over>)[cls]) || {};
  return {
    ranged: !!o.ranged,
    boltDmg: o.boltDmg ?? N.mageBolt.dmg,
    combo: N.combo.steps.map((s, i) => ({ end: o.combo?.[i]?.[0] ?? s.end, hit: o.combo?.[i]?.[1] ?? s.hit, dmg: o.combo?.[i]?.[2] ?? s.dmg, range: s.range })),
    spin: { dmg: N.spin.dmg, cdTicks: N.spin.cdTicks, ...o.spin },
    knot: { hit: N.knot.hit, end: N.knot.end, dmg: N.knot.dmg, stunnedBonus: N.knot.stunnedBonus, cdTicks: N.knot.cdTicks, ...o.knot },
    storm: { spawnTick: N.storm.spawnTick, end: N.storm.end, dmg: N.storm.dmg, cdTicks: N.storm.cdTicks, ...o.storm },
  };
}
