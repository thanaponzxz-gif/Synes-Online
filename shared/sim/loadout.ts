// DES-037 §D: what a run fights with, fixed when the server opens the run (never read from the vault during a run). It travels in the
// run record next to the variant and the ruleset, is replayed by the server and hashed. Absent / null = no weapon = +0 % (the DES-036
// baseline). No engine/DOM imports.
import { isClassId, isRarity, weaponBonusPct, MAX_PLUS, type ClassId, type RarityId } from '../rules/loot.ts';
import { fingerprint } from './ruleset.ts';

export interface Loadout { weapon: { uid: string; classId: ClassId; rarity: RarityId; plus: number } | null }
export const NO_LOADOUT: Readonly<Loadout> = Object.freeze({ weapon: null });

/** The weapon's damage % for the sim (0 when there is none or it does not parse). */
export function loadoutPct(l?: Loadout | null): number {
  const w = l?.weapon;
  if (!w || !isRarity(w.rarity) || !isClassId(w.classId) || !Number.isInteger(w.plus) || w.plus < 0 || w.plus > MAX_PLUS) return 0;
  return weaponBonusPct(w.rarity, w.plus);
}
/** Strict parse of a loadout a server handed out (the client gets it back from /api/run/start); anything off -> null. */
export function parseLoadout(x: unknown): Loadout | null {
  if (x === undefined || x === null) return { weapon: null };
  if (typeof x !== 'object' || Array.isArray(x)) return null;
  const w = (x as { weapon?: unknown }).weapon;
  if (w === null || w === undefined) return { weapon: null };
  if (typeof w !== 'object') return null;
  const o = w as Record<string, unknown>;
  if (typeof o.uid !== 'string' || !isClassId(o.classId) || !isRarity(o.rarity) || !Number.isInteger(o.plus) || (o.plus as number) < 0 || (o.plus as number) > MAX_PLUS) return null;
  return { weapon: { uid: o.uid, classId: o.classId, rarity: o.rarity, plus: o.plus as number } };
}
/** 16-hex fingerprint of the loadout (the run record carries it; not a signature) */
export const loadoutHash = (l?: Loadout | null): string => fingerprint({ weapon: l?.weapon ? { uid: l.weapon.uid, classId: l.weapon.classId, rarity: l.weapon.rarity, plus: l.weapon.plus } : null });
