import { describe, it, expect } from 'vitest';
import { TEST_CONFIG, createLoadout, learnSkill, putSkill, setAuto, setLevel, type LoadoutConfig, type Result } from './loadout';
import { serialize, validateSave, parseSave, SAVE_VERSION, MAX_SAVE_CHARS } from './save';

const ids12 = Array.from({ length: 12 }, (_, i) => `sk${i + 1}`);
const cfg: LoadoutConfig = { ...TEST_CONFIG, knownSkills: ids12 };
const must = <T,>(r: Result<T>): T => { if (!r.ok) throw new Error(r.error.code); return r.value; };
function sample() {
  let s = must(createLoadout(cfg));
  for (const id of ids12) s = must(learnSkill(cfg, s, id));
  s = must(setLevel(cfg, s, 'sk2', 7));
  s = must(putSkill(s, 0, 'sk2'));
  s = must(putSkill(s, 2, 'sk9'));
  s = must(setAuto(s, 'sk2', true));
  s = must(setAuto(s, 'sk12', true));
  return s;
}
const good = () => JSON.parse(JSON.stringify(serialize(sample())));
const code = (x: unknown) => { const r = validateSave(x, cfg); return r.ok ? 'OK' : r.error.code; };

describe('ADR-039 s3 line 123 (technical consequence): learned skills separate from slots, auto per skill', () => {
  it('round-trips state through versioned save (12 learned)', () => {
    const s = sample();
    const save = serialize(s);
    expect(save.version).toBe(SAVE_VERSION);
    const r = validateSave(JSON.parse(JSON.stringify(save)), cfg);
    expect(r.ok && r.value).toEqual(s);
    const t = parseSave(JSON.stringify(save), cfg);
    expect(t.ok && t.value).toEqual(s);
  });
  it('shorter slot list is padded to configured slot count', () => {
    const g = good(); g.slots = ['sk2'];
    const r = validateSave(g, cfg);
    expect(r.ok && r.value.slots).toEqual(['sk2', null, null, null]);
  });
});

describe('ADR-039 s3 line 112 + 114: strict validation of untrusted saves (slots)', () => {
  it('duplicate skill in slots', () => { const g = good(); g.slots = ['sk2', 'sk2']; expect(code(g)).toBe('duplicate-slot'); });
  it('slot out of range (more entries than configured slots)', () => { const g = good(); g.slots = ['sk1', null, null, null, 'sk3']; expect(code(g)).toBe('too-large'); });
  it('slotted skill not learned', () => { const g = good(); g.learned = [{ id: 'sk1', level: 1 }]; g.slots = ['sk2']; g.autoOn = []; expect(code(g)).toBe('not-learned'); });
  it('unknown skill id in slots / learned / autoOn', () => {
    let g = good(); g.slots = ['zzz']; expect(code(g)).toBe('unknown-skill');
    g = good(); g.learned.push({ id: 'zzz', level: 1 }); expect(code(g)).toBe('unknown-skill');
    g = good(); g.autoOn = ['zzz']; expect(code(g)).toBe('unknown-skill');
  });
  it('slot entry of wrong type', () => { const g = good(); g.slots = [5]; expect(code(g)).toBe('bad-type'); });
});

describe('ADR-039 s3 line 110: levels validated', () => {
  it.each([[0], [11], [1.5], [-1]])('level %s out of range', (lv) => { const g = good(); g.learned[0].level = lv; expect(code(g)).toBe('level-out-of-range'); });
  it.each([[NaN], [Infinity], [-Infinity]])('level %s not finite', (lv) => { const g = good(); g.learned[0].level = lv; expect(code(g)).toBe('bad-number'); });
  it('level wrong type', () => { const g = good(); g.learned[0].level = '3'; expect(code(g)).toBe('bad-type'); });
  it('duplicate learned skill', () => { const g = good(); g.learned.push({ id: 'sk1', level: 1 }); expect(code(g)).toBe('duplicate-learned'); });
});

describe('ADR-039 s3 line 113: auto switch per skill validated', () => {
  it('duplicate auto entry', () => { const g = good(); g.autoOn = ['sk2', 'sk2']; expect(code(g)).toBe('duplicate-auto'); });
  it('auto for unlearned skill', () => { const g = good(); g.learned = [{ id: 'sk2', level: 1 }]; g.slots = []; g.autoOn = ['sk12']; expect(code(g)).toBe('not-learned'); });
  it('autoOn not an array', () => { const g = good(); g.autoOn = 'sk1'; expect(code(g)).toBe('bad-type'); });
});

describe('ADR-039 s3 line 111: any number of skills, but untrusted size is capped', () => {
  it('huge learned array rejected', () => { const g = good(); g.learned = Array.from({ length: 100000 }, () => ({ id: 'sk1', level: 1 })); expect(code(g)).toBe('too-large'); });
  it('huge slots / autoOn arrays rejected', () => {
    let g = good(); g.slots = new Array(1e6).fill(null); expect(code(g)).toBe('too-large');
    g = good(); g.autoOn = new Array(1e6).fill('sk1'); expect(code(g)).toBe('too-large');
  });
  it('oversized text rejected before parsing', () => {
    const r = parseSave('['.repeat(MAX_SAVE_CHARS + 1), cfg);
    expect(r).toMatchObject({ ok: false, error: { code: 'too-large' } });
  });
  it('sparse array rejected', () => { const g = good(); g.slots = new Array(3); expect(code(g)).toBe('bad-type'); });
});

describe('save format: version, shape and hostile keys (never throws)', () => {
  it.each([[null], [undefined], [5], ['x'], [[]], [true]])('non-object %j', (x) => { expect(code(x)).toBe('not-object'); });
  it('unknown / missing / non-numeric version', () => {
    let g = good(); g.version = 2; expect(code(g)).toBe('unknown-version');
    g = good(); g.version = 0; expect(code(g)).toBe('unknown-version');
    g = good(); delete g.version; expect(code(g)).toBe('bad-number');
    g = good(); g.version = '1'; expect(code(g)).toBe('bad-number');
    g = good(); g.version = NaN; expect(code(g)).toBe('bad-number');
  });
  it('missing arrays', () => { const g = good(); delete g.learned; expect(code(g)).toBe('bad-type'); });
  it('unknown top-level key', () => { const g = good(); g.priority = []; expect(code(g)).toBe('unknown-key'); });
  it('__proto__ / constructor keys via JSON.parse', () => {
    expect(code(JSON.parse('{"version":1,"learned":[],"slots":[],"autoOn":[],"__proto__":{"x":1}}'))).toBe('forbidden-key');
    expect(code(JSON.parse('{"version":1,"learned":[],"slots":[],"autoOn":[],"constructor":{}}'))).toBe('forbidden-key');
    expect(code(JSON.parse('{"version":1,"learned":[{"id":"sk1","level":1,"__proto__":{}}],"slots":[],"autoOn":[]}'))).toBe('forbidden-key');
    expect(({} as Record<string, unknown>).x).toBeUndefined(); // no pollution
  });
  it('__proto__ / constructor as skill ids', () => {
    for (const bad of ['__proto__', 'constructor', 'prototype']) {
      const g = good(); g.learned = [{ id: bad, level: 1 }]; g.slots = []; g.autoOn = []; expect(code(g)).toBe('unknown-skill');
      const h = good(); h.slots = [bad]; expect(code(h)).toBe('unknown-skill');
    }
  });
  it('non-plain objects and getters do not throw', () => {
    expect(code(new Map())).toBe('not-object');
    expect(code(Object.create({ version: 1 }))).toBe('not-object');
    const evil = { version: 1, get learned(): unknown { throw new Error('boom'); }, slots: [], autoOn: [] };
    expect(() => validateSave(evil, cfg)).not.toThrow();
    expect(code(evil)).toBe('bad-type');
  });
  it('invalid JSON text and non-string text', () => {
    expect(parseSave('{nope', cfg)).toMatchObject({ ok: false, error: { code: 'bad-json' } });
    expect(parseSave(42, cfg)).toMatchObject({ ok: false, error: { code: 'bad-type' } });
    expect(parseSave('{"version":1,"learned":[],"slots":[],"autoOn":[]}', cfg)).toMatchObject({ ok: true });
  });
  it('bad config is a typed error', () => {
    expect(validateSave(good(), { ...cfg, slotCount: NaN })).toMatchObject({ ok: false, error: { code: 'bad-config' } });
  });
  it('valid result does not alias input (later mutation of input is harmless)', () => {
    const g = good(); const r = validateSave(g, cfg); g.learned[0].level = 9;
    expect(r.ok && r.value.learned[0].level).toBe(1);
  });
});

describe('package 17 review: in-memory input cannot change between check and use', () => {
  it('getter that returns a short array first and a long one later is rejected', () => {
    let n = 0; const g = good();
    Object.defineProperty(g, 'slots', { enumerable: true, get: () => (n++ === 0 ? ['sk2'] : ['sk2', 'sk9', null, null, null, null, null]) });
    expect(code(g)).toBe('bad-type');
  });
  it('accessor on a learned item or array element is rejected', () => {
    const g = good(); Object.defineProperty(g.learned[0], 'level', { enumerable: true, get: () => 1 });
    expect(code(g)).toBe('bad-type');
    const h = good(); h.slots = ['sk2']; Object.defineProperty(h.slots, 0, { enumerable: true, get: () => 'sk2' });
    expect(code(h)).toBe('bad-type');
  });
  it('array subclass is rejected', () => {
    class A extends Array {}
    const g = good(); g.slots = A.from(['sk2']); expect(code(g)).toBe('bad-type');
  });
  it('a hole is still sparse even when Array.prototype has that index', () => {
    const P = Array.prototype as unknown as Record<number, unknown>;
    P[0] = 'sk2';
    try { const g = good(); g.slots = [, null]; expect(code(g)).toBe('bad-type'); } finally { delete P[0]; }
  });
  it('throwing getter returns an error, never throws', () => {
    const g = good(); Object.defineProperty(g, 'version', { enumerable: true, get: () => { throw new Error('x'); } });
    expect(code(g)).toBe('bad-type');
  });
  it('unknown key detail is capped at 40 chars', () => {
    const r = validateSave({ ...good(), ['k'.repeat(5000)]: 1 }, cfg);
    expect(!r.ok && r.error.detail.length).toBe(40);
  });
});
