// REBORN skill loadout (package 15). Pure, deterministic, no DOM/engine/Date/Math.random.
// Rules: ADR-039 section 3 (DECISION_LOG.md lines 109-116). All numbers are TEST VALUES.

export type SkillId = string;

/** TEST VALUES: real limits come from team A / UI work (ADR-039 line 114: slot count not locked). */
export interface LoadoutConfig {
  readonly slotCount: number; // CONFIGURATION, not fixed. TEST VALUE
  readonly maxLevel: number; // TEST VALUE
  readonly maxLearned: number; // sanity cap only, not a design limit. TEST VALUE
  readonly knownSkills: readonly SkillId[]; // catalog of valid ids
}

export const TEST_CONFIG: LoadoutConfig = {
  slotCount: 4, // TEST VALUE
  maxLevel: 10, // TEST VALUE
  maxLearned: 64, // TEST VALUE
  knownSkills: [],
};

export interface LearnedSkill {
  readonly id: SkillId;
  readonly level: number;
}

/** Learned skills (with levels) are stored apart from slots (ADR-039 line 123). */
export interface LoadoutState {
  readonly learned: readonly LearnedSkill[]; // in learn order
  readonly slots: readonly (SkillId | null)[]; // length === config.slotCount
  readonly autoOn: readonly SkillId[]; // per-skill auto switch, including the ultimate
}

export type LoadoutErrorCode =
  | 'unknown-skill'
  | 'not-learned'
  | 'already-learned'
  | 'already-slotted'
  | 'slot-out-of-range'
  | 'level-out-of-range'
  | 'too-many-learned'
  | 'bad-config';

export interface LoadoutError {
  readonly code: LoadoutErrorCode;
  readonly detail: string;
}
export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: LoadoutError };

const err = (code: LoadoutErrorCode, detail: string): Result<never> => ({ ok: false, error: { code, detail } });
const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export function isValidConfig(c: LoadoutConfig): boolean {
  return (
    Number.isInteger(c.slotCount) && c.slotCount >= 0 && c.slotCount <= 32 &&
    Number.isInteger(c.maxLevel) && c.maxLevel >= 1 &&
    Number.isInteger(c.maxLearned) && c.maxLearned >= 1 &&
    Array.isArray(c.knownSkills)
  );
}

export function createLoadout(config: LoadoutConfig): Result<LoadoutState> {
  if (!isValidConfig(config)) return err('bad-config', 'invalid loadout config');
  return ok({ learned: [], slots: new Array<SkillId | null>(config.slotCount).fill(null), autoOn: [] });
}

export const levelOf = (s: LoadoutState, id: SkillId): number | null => {
  for (const l of s.learned) if (l.id === id) return l.level;
  return null;
};
export const isLearned = (s: LoadoutState, id: SkillId): boolean => levelOf(s, id) !== null;
export const isAuto = (s: LoadoutState, id: SkillId): boolean => s.autoOn.includes(id);
export const slotOf = (s: LoadoutState, id: SkillId): number => s.slots.indexOf(id);

/** Learn a skill (independent of slots). Any number of skills may be learned (up to the sanity cap). */
export function learnSkill(config: LoadoutConfig, s: LoadoutState, id: SkillId, level = 1): Result<LoadoutState> {
  if (!config.knownSkills.includes(id)) return err('unknown-skill', id);
  if (isLearned(s, id)) return err('already-learned', id);
  if (!Number.isInteger(level) || level < 1 || level > config.maxLevel) return err('level-out-of-range', String(level));
  if (s.learned.length >= config.maxLearned) return err('too-many-learned', String(s.learned.length));
  return ok({ ...s, learned: [...s.learned, { id, level }] });
}

export function setLevel(config: LoadoutConfig, s: LoadoutState, id: SkillId, level: number): Result<LoadoutState> {
  if (!isLearned(s, id)) return err('not-learned', id);
  if (!Number.isInteger(level) || level < 1 || level > config.maxLevel) return err('level-out-of-range', String(level));
  return ok({ ...s, learned: s.learned.map((l) => (l.id === id ? { id, level } : l)) });
}

export function upgradeSkill(config: LoadoutConfig, s: LoadoutState, id: SkillId): Result<LoadoutState> {
  const lv = levelOf(s, id);
  if (lv === null) return err('not-learned', id);
  return setLevel(config, s, id, lv + 1);
}

const slotOk = (s: LoadoutState, i: number): boolean => Number.isInteger(i) && i >= 0 && i < s.slots.length;

/** Put a learned skill into a slot. An occupied slot is replaced. A skill may sit in one slot only. */
export function putSkill(s: LoadoutState, slot: number, id: SkillId): Result<LoadoutState> {
  if (!slotOk(s, slot)) return err('slot-out-of-range', String(slot));
  if (!isLearned(s, id)) return err('not-learned', id);
  const at = slotOf(s, id);
  if (at !== -1 && at !== slot) return err('already-slotted', `${id}@${at}`);
  const slots = s.slots.slice();
  slots[slot] = id;
  return ok({ ...s, slots });
}

export function swapSlots(s: LoadoutState, a: number, b: number): Result<LoadoutState> {
  if (!slotOk(s, a)) return err('slot-out-of-range', String(a));
  if (!slotOk(s, b)) return err('slot-out-of-range', String(b));
  const slots = s.slots.slice();
  slots[a] = s.slots[b];
  slots[b] = s.slots[a];
  return ok({ ...s, slots });
}

/** Clear a slot. The skill stays learned and keeps its level and auto switch. */
export function clearSlot(s: LoadoutState, slot: number): Result<LoadoutState> {
  if (!slotOk(s, slot)) return err('slot-out-of-range', String(slot));
  const slots = s.slots.slice();
  slots[slot] = null;
  return ok({ ...s, slots });
}

/** Per-skill auto switch; the ultimate is an ordinary skill here. */
export function setAuto(s: LoadoutState, id: SkillId, on: boolean): Result<LoadoutState> {
  if (!isLearned(s, id)) return err('not-learned', id);
  const has = isAuto(s, id);
  if (on === has) return ok(s);
  return ok({ ...s, autoOn: on ? [...s.autoOn, id] : s.autoOn.filter((x) => x !== id) });
}

/** Change slot count (configuration). Shrinking drops trailing slots; skills stay learned. */
export function resizeSlots(s: LoadoutState, slotCount: number): Result<LoadoutState> {
  if (!Number.isInteger(slotCount) || slotCount < 0 || slotCount > 32) return err('bad-config', String(slotCount));
  const slots = s.slots.slice(0, slotCount);
  while (slots.length < slotCount) slots.push(null);
  return ok({ ...s, slots });
}

/** Manual press: works for any slotted skill, whatever its auto switch (ADR-039 line 113). */
export function pressSlot(s: LoadoutState, slot: number, ready: (id: SkillId) => boolean): SkillId | null {
  if (!slotOk(s, slot)) return null;
  const id = s.slots[slot];
  return id !== null && ready(id) ? id : null;
}

/**
 * Auto skills to fire this tick: slotted + auto on + ready, in SLOT ORDER (fixed for replays;
 * open question for team A, see OPEN_QUESTIONS.md). No conditions or priorities (line 115).
 */
export function autoFireOrder(s: LoadoutState, ready: (id: SkillId) => boolean): SkillId[] {
  const out: SkillId[] = [];
  for (const id of s.slots) if (id !== null && isAuto(s, id) && ready(id)) out.push(id);
  return out;
}
