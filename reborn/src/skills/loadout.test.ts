import { describe, it, expect } from 'vitest';
import {
  TEST_CONFIG, createLoadout, learnSkill, upgradeSkill, setLevel, putSkill, swapSlots, clearSlot, setAuto,
  resizeSlots, pressSlot, autoFireOrder, levelOf, isLearned, isAuto, type LoadoutConfig, type LoadoutState, type Result,
} from './loadout';

const ids12 = Array.from({ length: 12 }, (_, i) => `sk${i + 1}`);
const cfg = (over: Partial<LoadoutConfig> = {}): LoadoutConfig => ({ ...TEST_CONFIG, knownSkills: ids12, ...over });
const must = <T,>(r: Result<T>): T => { if (!r.ok) throw new Error(r.error.code); return r.value; };
function withLearned(n: number, c = cfg()): LoadoutState {
  let s = must(createLoadout(c));
  for (let i = 1; i <= n; i++) s = must(learnSkill(c, s, `sk${i}`));
  return s;
}

describe('ADR-039 s3 line 110: "learn new skills and upgrade them continuously"', () => {
  it('learns then upgrades, level kept per skill', () => {
    const c = cfg();
    let s = withLearned(2);
    s = must(upgradeSkill(c, s, 'sk1'));
    s = must(setLevel(c, s, 'sk2', 5));
    expect(levelOf(s, 'sk1')).toBe(2);
    expect(levelOf(s, 'sk2')).toBe(5);
  });
  it('rejects unknown, double learn, upgrade of unlearned, level past max', () => {
    const c = cfg({ maxLevel: 3 });
    const s = withLearned(1, c);
    expect(learnSkill(c, s, 'nope')).toMatchObject({ ok: false, error: { code: 'unknown-skill' } });
    expect(learnSkill(c, s, 'sk1')).toMatchObject({ ok: false, error: { code: 'already-learned' } });
    expect(upgradeSkill(c, s, 'sk2')).toMatchObject({ ok: false, error: { code: 'not-learned' } });
    const s3 = must(setLevel(c, s, 'sk1', 3));
    expect(upgradeSkill(c, s3, 'sk1')).toMatchObject({ ok: false, error: { code: 'level-out-of-range' } });
    expect(learnSkill(c, withLearned(0, c), 'sk2', NaN)).toMatchObject({ ok: false, error: { code: 'level-out-of-range' } });
  });
});

describe('ADR-039 s3 line 111: "1-3 skills + Ultimate is a starting set, not a maximum; support 7-8 skills or more"', () => {
  it.each([8, 12])('%i learned skills with a 4-slot loadout', (n) => {
    const s = withLearned(n);
    expect(s.learned.length).toBe(n);
    expect(s.slots.length).toBe(4);
    for (let i = 1; i <= n; i++) expect(isLearned(s, `sk${i}`)).toBe(true);
  });
  it('learned count is independent of slot count (0 slots still learns 12)', () => {
    const c = cfg({ slotCount: 0 });
    expect(withLearned(12, c).learned.length).toBe(12);
  });
});

describe('ADR-039 s3 line 112: "player picks learned skills to put in usable slots"', () => {
  it('put, replace, swap, clear', () => {
    let s = withLearned(8);
    s = must(putSkill(s, 0, 'sk3'));
    s = must(putSkill(s, 1, 'sk5'));
    expect(s.slots).toEqual(['sk3', 'sk5', null, null]);
    s = must(putSkill(s, 0, 'sk7')); // replace occupied
    expect(s.slots[0]).toBe('sk7');
    s = must(swapSlots(s, 0, 1));
    expect(s.slots).toEqual(['sk5', 'sk7', null, null]);
    s = must(swapSlots(s, 1, 3)); // swap with empty
    expect(s.slots).toEqual(['sk5', null, null, 'sk7']);
    s = must(clearSlot(s, 0));
    expect(s.slots).toEqual([null, null, null, 'sk7']);
    expect(isLearned(s, 'sk5')).toBe(true); // clear does not unlearn
  });
  it('unlearned skill cannot be put; slot out of range; skill only in one slot', () => {
    const s = must(putSkill(withLearned(3), 0, 'sk1'));
    expect(putSkill(s, 1, 'sk9')).toMatchObject({ ok: false, error: { code: 'not-learned' } });
    expect(putSkill(s, 4, 'sk1')).toMatchObject({ ok: false, error: { code: 'slot-out-of-range' } });
    expect(putSkill(s, -1, 'sk1')).toMatchObject({ ok: false, error: { code: 'slot-out-of-range' } });
    expect(putSkill(s, 1.5, 'sk1')).toMatchObject({ ok: false, error: { code: 'slot-out-of-range' } });
    expect(putSkill(s, 1, 'sk1')).toMatchObject({ ok: false, error: { code: 'already-slotted' } });
    expect(swapSlots(s, 0, 9)).toMatchObject({ ok: false, error: { code: 'slot-out-of-range' } });
    expect(clearSlot(s, 7)).toMatchObject({ ok: false, error: { code: 'slot-out-of-range' } });
  });
  it('levels live in learned, not in slots: moving a skill keeps its level', () => {
    const c = cfg();
    let s = must(setLevel(c, withLearned(2), 'sk1', 6));
    s = must(putSkill(s, 0, 'sk1'));
    s = must(swapSlots(s, 0, 2));
    expect(levelOf(s, 'sk1')).toBe(6);
  });
});

describe('ADR-039 s3 line 113: "each skill toggles auto separately, incl. Ultimate; auto-off skill can still be pressed"', () => {
  it('per-skill switch, independent', () => {
    let s = withLearned(3);
    s = must(setAuto(s, 'sk1', true));
    s = must(setAuto(s, 'sk3', true));
    expect([isAuto(s, 'sk1'), isAuto(s, 'sk2'), isAuto(s, 'sk3')]).toEqual([true, false, true]);
    s = must(setAuto(s, 'sk1', false));
    expect(isAuto(s, 'sk1')).toBe(false);
    expect(isAuto(s, 'sk3')).toBe(true);
    expect(setAuto(s, 'sk9', true)).toMatchObject({ ok: false, error: { code: 'not-learned' } });
  });
  it('auto only fires auto-on ready slotted skills', () => {
    let s = withLearned(4);
    for (const [i, id] of ['sk1', 'sk2', 'sk3', 'sk4'].entries()) s = must(putSkill(s, i, id));
    s = must(setAuto(s, 'sk1', true));
    s = must(setAuto(s, 'sk4', true)); // sk4 plays the ultimate
    expect(autoFireOrder(s, () => true)).toEqual(['sk1', 'sk4']);
    expect(autoFireOrder(s, (id) => id !== 'sk1')).toEqual(['sk4']);
  });
  it('auto flag on an unslotted skill never fires', () => {
    let s = must(setAuto(withLearned(2), 'sk1', true));
    s = must(putSkill(s, 0, 'sk2'));
    expect(autoFireOrder(s, () => true)).toEqual([]);
  });
  it('auto-off skill can still be pressed manually; empty slot or not ready returns null', () => {
    let s = must(putSkill(withLearned(2), 2, 'sk2'));
    expect(isAuto(s, 'sk2')).toBe(false);
    expect(pressSlot(s, 2, () => true)).toBe('sk2');
    expect(pressSlot(s, 2, () => false)).toBeNull();
    expect(pressSlot(s, 0, () => true)).toBeNull();
    expect(pressSlot(s, 99, () => true)).toBeNull();
    s = must(setAuto(s, 'sk2', true)); // auto-on skill also pressable
    expect(pressSlot(s, 2, () => true)).toBe('sk2');
  });
});

describe('ADR-039 s3 line 114: "slot count NOT locked"', () => {
  it.each([0, 1, 3, 5, 8])('slot count %i is configuration', (n) => {
    const c = cfg({ slotCount: n });
    const s = withLearned(8, c);
    expect(s.slots.length).toBe(n);
    if (n > 0) expect(must(putSkill(s, n - 1, 'sk1')).slots[n - 1]).toBe('sk1');
    expect(putSkill(s, n, 'sk1')).toMatchObject({ ok: false, error: { code: 'slot-out-of-range' } });
  });
  it('resize keeps learned skills and auto switches; shrink drops trailing slots', () => {
    let s = must(putSkill(must(putSkill(withLearned(3), 0, 'sk1')), 3, 'sk2'));
    s = must(setAuto(s, 'sk2', true));
    const small = must(resizeSlots(s, 2));
    expect(small.slots).toEqual(['sk1', null]);
    expect(isLearned(small, 'sk2') && isAuto(small, 'sk2')).toBe(true);
    expect(must(resizeSlots(small, 6)).slots.length).toBe(6);
    expect(resizeSlots(s, -1)).toMatchObject({ ok: false });
    expect(createLoadout(cfg({ slotCount: 1.5 }))).toMatchObject({ ok: false, error: { code: 'bad-config' } });
  });
});

describe('ADR-039 s3 line 115: "no conditions or priority settings this round"', () => {
  it('state has only learned/slots/autoOn: no priority or condition fields', () => {
    expect(Object.keys(withLearned(1)).sort()).toEqual(['autoOn', 'learned', 'slots']);
  });
  it('two auto skills ready on the same tick: fixed SLOT order (open question for team A)', () => {
    let s = withLearned(3);
    s = must(putSkill(s, 0, 'sk3'));
    s = must(putSkill(s, 1, 'sk1'));
    s = must(putSkill(s, 2, 'sk2'));
    for (const id of ['sk1', 'sk2', 'sk3']) s = must(setAuto(s, id, true));
    expect(autoFireOrder(s, () => true)).toEqual(['sk3', 'sk1', 'sk2']); // not learn order, not id order
    const swapped = must(swapSlots(s, 0, 2));
    expect(autoFireOrder(swapped, () => true)).toEqual(['sk2', 'sk1', 'sk3']);
    // deterministic: same input, same output, repeated
    expect(autoFireOrder(s, () => true)).toEqual(autoFireOrder(s, () => true));
  });
  it('operations do not mutate their input state', () => {
    const s = withLearned(2);
    const snap = JSON.stringify(s);
    putSkill(s, 0, 'sk1'); setAuto(s, 'sk1', true); swapSlots(s, 0, 1); clearSlot(s, 0);
    expect(JSON.stringify(s)).toBe(snap);
  });
});
