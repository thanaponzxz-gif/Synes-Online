// DES-035 par.B (team A; owner 2026-12-03 "เพิ่มเพลย์สไตล์แต่ละอาชีพ"): the numbers one class plays with = the base NINJA numbers with the
// class's overrides from NINJA.classes. Pure and deterministic. Absent class or 'melee' = the base (Seyrin).
import { NINJA } from '../data/tuning.ts';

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
