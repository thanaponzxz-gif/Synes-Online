// Versioned save format for the skill loadout. Input is untrusted: never throws, returns typed errors.
import { isValidConfig, type LoadoutConfig, type LoadoutState } from './loadout';

export const SAVE_VERSION = 1;
export const MAX_SAVE_CHARS = 100_000; // TEST VALUE

export type SaveErrorCode =
  | 'not-object' | 'unknown-version' | 'unknown-key' | 'forbidden-key' | 'bad-type'
  | 'too-large' | 'unknown-skill' | 'duplicate-learned' | 'duplicate-slot' | 'duplicate-auto'
  | 'slot-out-of-range' | 'level-out-of-range' | 'not-learned' | 'bad-number' | 'bad-json' | 'bad-config';

export interface SaveError { readonly code: SaveErrorCode; readonly detail: string }
export type SaveResult = { readonly ok: true; readonly value: LoadoutState } | { readonly ok: false; readonly error: SaveError };

export interface SaveV1 {
  readonly version: 1;
  readonly learned: readonly { readonly id: string; readonly level: number }[];
  readonly slots: readonly (string | null)[];
  readonly autoOn: readonly string[];
}

const fail = (code: SaveErrorCode, detail: string): SaveResult => ({ ok: false, error: { code, detail } });
const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];

export function serialize(s: LoadoutState): SaveV1 {
  return {
    version: 1,
    learned: s.learned.map((l) => ({ id: l.id, level: l.level })),
    slots: s.slots.slice(),
    autoOn: s.autoOn.slice(),
  };
}

const cut = (s: string): string => s.slice(0, 40);
type Snap = { readonly vals: Record<string, unknown> } | { readonly error: SaveError };

/**
 * Plain-object check + own-key whitelist; rejects __proto__/constructor/prototype keys anywhere checked.
 * Every value is read ONCE from an own data descriptor (getters/accessors rejected), so a getter or
 * proxy cannot hand the validator one value and the caller another (time-of-check/time-of-use).
 */
function snapObject(o: unknown, allowed: readonly string[]): Snap {
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return { error: { code: 'not-object', detail: 'object expected' } };
  const proto = Object.getPrototypeOf(o);
  if (proto !== Object.prototype && proto !== null) return { error: { code: 'not-object', detail: 'plain object expected' } };
  if (Object.getOwnPropertySymbols(o).length > 0) return { error: { code: 'unknown-key', detail: 'symbol key' } };
  const vals: Record<string, unknown> = Object.create(null);
  for (const k of Object.getOwnPropertyNames(o)) {
    if (FORBIDDEN.includes(k)) return { error: { code: 'forbidden-key', detail: k } };
    if (!allowed.includes(k)) return { error: { code: 'unknown-key', detail: cut(k) } };
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (!d || !('value' in d)) return { error: { code: 'bad-type', detail: `${k} must be a data property` } };
    vals[k] = d.value;
  }
  return { vals };
}

/** Copies a real, dense, plain array once (own data elements only); length checked before any copy. */
function snapArray(a: unknown, max: number, what: string): { readonly items: unknown[] } | { readonly error: SaveError } {
  if (!Array.isArray(a) || Object.getPrototypeOf(a) !== Array.prototype) return { error: { code: 'bad-type', detail: `${what} must be an array` } };
  const len: unknown = a.length;
  if (typeof len !== 'number' || len > max) return { error: { code: 'too-large', detail: `${what} length ${String(len)} > ${max}` } };
  const items: unknown[] = [];
  for (let i = 0; i < len; i++) {
    const d = Object.getOwnPropertyDescriptor(a, i);
    if (!d) return { error: { code: 'bad-type', detail: `${what} sparse` } };
    if (!('value' in d)) return { error: { code: 'bad-type', detail: `${what} accessor element` } };
    items.push(d.value);
  }
  return { items };
}

export function validateSave(input: unknown, config: LoadoutConfig): SaveResult {
  try {
    if (!isValidConfig(config)) return fail('bad-config', 'invalid config');
    const top = snapObject(input, ['version', 'learned', 'slots', 'autoOn']);
    if ('error' in top) return { ok: false, error: top.error };
    const o = top.vals;
    if (typeof o.version !== 'number' || !Number.isFinite(o.version)) return fail('bad-number', 'version');
    if (o.version !== SAVE_VERSION) return fail('unknown-version', String(o.version));

    const la = snapArray(o.learned, config.maxLearned, 'learned');
    if ('error' in la) return { ok: false, error: la.error };
    const sa = snapArray(o.slots, config.slotCount, 'slots');
    if ('error' in sa) return { ok: false, error: sa.error };
    const aa = snapArray(o.autoOn, config.maxLearned, 'autoOn');
    if ('error' in aa) return { ok: false, error: aa.error };

    const known = new Set(config.knownSkills);
    const learned: { id: string; level: number }[] = [];
    const seen = new Set<string>();
    for (const item of la.items) {
      const it = snapObject(item, ['id', 'level']);
      if ('error' in it) return { ok: false, error: it.error };
      const r = it.vals;
      if (typeof r.id !== 'string') return fail('bad-type', 'learned.id');
      if (typeof r.level !== 'number') return fail('bad-type', 'learned.level');
      if (!Number.isFinite(r.level)) return fail('bad-number', 'learned.level');
      if (FORBIDDEN.includes(r.id) || !known.has(r.id)) return fail('unknown-skill', r.id.slice(0, 40));
      if (seen.has(r.id)) return fail('duplicate-learned', r.id);
      if (!Number.isInteger(r.level) || r.level < 1 || r.level > config.maxLevel) return fail('level-out-of-range', String(r.level));
      seen.add(r.id);
      learned.push({ id: r.id, level: r.level });
    }

    const slots: (string | null)[] = [];
    const inSlot = new Set<string>();
    for (const v of sa.items) {
      if (v === null) { slots.push(null); continue; }
      if (typeof v !== 'string') return fail('bad-type', 'slot entry');
      if (FORBIDDEN.includes(v) || !known.has(v)) return fail('unknown-skill', v.slice(0, 40));
      if (!seen.has(v)) return fail('not-learned', v);
      if (inSlot.has(v)) return fail('duplicate-slot', v);
      inSlot.add(v);
      slots.push(v);
    }
    while (slots.length < config.slotCount) slots.push(null);

    const autoOn: string[] = [];
    const inAuto = new Set<string>();
    for (const v of aa.items) {
      if (typeof v !== 'string') return fail('bad-type', 'autoOn entry');
      if (FORBIDDEN.includes(v) || !known.has(v)) return fail('unknown-skill', v.slice(0, 40));
      if (!seen.has(v)) return fail('not-learned', v);
      if (inAuto.has(v)) return fail('duplicate-auto', v);
      inAuto.add(v);
      autoOn.push(v);
    }
    return { ok: true, value: { learned, slots, autoOn } };
  } catch {
    return fail('bad-type', 'unreadable input');
  }
}

/** Parse JSON text (size-capped) then validate. Never throws. */
export function parseSave(text: unknown, config: LoadoutConfig): SaveResult {
  if (typeof text !== 'string') return fail('bad-type', 'text expected');
  if (text.length > MAX_SAVE_CHARS) return fail('too-large', 'save text too long');
  let data: unknown;
  try { data = JSON.parse(text); } catch { return fail('bad-json', 'invalid JSON'); }
  return validateSave(data, config);
}
