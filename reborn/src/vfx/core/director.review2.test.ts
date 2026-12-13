// Second independent review of the VFX Director core: findings 1, 2, 3, 5, 6, 8, 9, 11, 12 (and 7: ids / outputs unchanged by the allocation rewrite).
// Each case was run against the code before the fix and failed there (see the handoff).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { METEOR_CASES, buildMeteorEvents } from '../../view/dto/meteorFixture';
import { makeEvent, type VfxEvent } from '../../view/dto/vfxEvents';
import { VfxDirector } from './director';
import { parseEffectDef } from './effectDef';
import { applyGuard, itemCoverage } from './guard';
import { flightInto, flightOf, sparkInto, sparkOf } from './emitter';
import { TIERS, TIER_CAPS, type ComponentDef, type EffectDef, type Tier, type VfxDrawItem } from './types';

const here = dirname(fileURLToPath(import.meta.url));
const raw = (): any => JSON.parse(readFileSync(join(here, 'meteorStorm.def.json'), 'utf8'));
const def = (): EffectDef => parseEffectDef(raw());
const clone = (items: readonly VfxDrawItem[]): unknown => JSON.parse(JSON.stringify(items));
const base = (runId: string, actionId = 'meteor_storm', shape: VfxEvent['shape'] = { kind: 'circle', radius: 4.5 }, centre = { x: 6, z: 0 }) =>
  ({ runId, actionId, ruleset: 'fixture', shape, centre, facing: { x: 1, z: 0 } });
const comp = (id: string, extra: Partial<ComponentDef> = {}): ComponentDef => ({
  id, assetId: 'vfx_fire_shared_x_v01', layer: 4, space: 'upright', blend: 'normal', tint: 1, size: 1, cut: 'core', trigger: 'start', track: { start: 0, duration: 5 }, ...extra,
});
const basic = (actionId: string, endOffset: number, comps: ComponentDef[]): EffectDef =>
  ({ schemaVersion: 1, actionId, id: `${actionId}.v1`, class: 'basic', endOffset, components: comps });
const count = (items: readonly VfxDrawItem[], re: RegExp): number => items.filter((i) => re.test(i.id)).length;

describe('#1 finished records never take a maxRecords slot from a live ultimate', () => {
  it('meteor_storm at tick 0 + 32 short basics ending within 2 ticks: at tick 18 the ultimate still has its impact and rune', () => {
    const B = basic('B', 2, [comp('hit', { track: { start: 0, duration: 2 } })]);
    const d = new VfxDirector({ defs: [def(), B], tier: 'high' });
    d.ingest(buildMeteorEvents('aimedCircle', { runId: 'u', startTick: 0 }));
    for (let k = 0; k < 32; k++) d.ingest(makeEvent(base(`b${k}`, 'B'), 'start', 1 + (k >> 1)));
    const items = d.evaluate(18);
    expect(count(items, /\|impact\|w2m0/)).toBe(1);
    expect(count(items, /\|rune$/)).toBe(1);
    // and a live record is exactly what alone it would be
    const alone = new VfxDirector({ defs: [def()], tier: 'high' });
    alone.ingest(buildMeteorEvents('aimedCircle', { runId: 'u', startTick: 0 }));
    expect(clone(items.filter((i) => i.recordKey.startsWith('u|')))).toEqual(clone(alone.evaluate(18)));
  });
  it('recordsOver counts only live records over the limit', () => {
    const B = basic('B', 2, [comp('hit', { track: { start: 0, duration: 2 } })]);
    const d = new VfxDirector({ defs: [B], maxRecords: 3 });
    for (let k = 0; k < 10; k++) d.ingest(makeEvent(base(`b${k}`, 'B'), 'start', k));
    d.evaluate(20);
    expect(d.stats().recordsOver).toBe(0); // all ten are finished
    d.evaluate(9);
    expect(d.stats().recordsOver).toBe(0); // 8 and 9 are live (tick 7 ended at 9 exclusive), well under 3
  });
});

describe('#2 pruneBefore gives the picture of an unpruned director', () => {
  const pair = (defs: EffectDef[], events: VfxEvent[], maxRecords?: number) => {
    const a = new VfxDirector({ defs, maxRecords }), b = new VfxDirector({ defs, maxRecords });
    a.ingest(events); b.ingest(events);
    return { a, b };
  };
  it('a 200-tick component of a def whose endOffset is 10 survives a prune at tick 100', () => {
    const { a, b } = pair([basic('long', 10, [comp('aura', { track: { start: 0, duration: 200 } })])], [makeEvent(base('r', 'long'), 'start', 0)]);
    b.pruneBefore(100);
    expect(a.evaluate(100).length).toBe(1);
    expect(clone(b.evaluate(100))).toEqual(clone(a.evaluate(100)));
  });
  it('maxRecords 1: a long record A with a short later record B: tick 200 is the same pruned and unpruned', () => {
    const A = basic('A', 1000, [comp('rune', { track: { start: 0, duration: 'untilEnd' } })]);
    const B = basic('B', 5, [comp('hit', { track: { start: 0, duration: 5 } })]);
    const { a, b } = pair([A, B], [makeEvent(base('r', 'A'), 'start', 0), makeEvent(base('r', 'B'), 'start', 10)], 1);
    b.pruneBefore(200);
    expect(a.evaluate(200).length).toBe(1);
    expect(clone(b.evaluate(200))).toEqual(clone(a.evaluate(200)));
  });
  it('meteor storm with late pulses and a cancel: every tick from the floor on is identical, at every floor', () => {
    const b0 = base('x');
    const events = [makeEvent(b0, 'start', 0), makeEvent(b0, 'pulse', 8, 1), makeEvent(b0, 'pulse', 40, 2), makeEvent(b0, 'cancel', 45), ...buildMeteorEvents('noAimCone', { runId: 'y', startTick: 30 })];
    for (const floor of [5, 20, 38, 44, 60, 75]) {
      const { a, b } = pair([def()], events);
      b.pruneBefore(floor);
      for (let T = floor; T < floor + 60; T++) expect(clone(b.evaluate(T, 0.5)), `floor ${floor} tick ${T}`).toEqual(clone(a.evaluate(T, 0.5)));
    }
  });
});

describe('#3 a meteor head never comes back after a cancel', () => {
  it('early real pulse at tick 4, cancel at tick 5: no wave-0 head or trail at 4.5, 5, 6, 7.5', () => {
    const d = new VfxDirector({ defs: [def()], tier: 'high' });
    const b = base('g');
    d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 4, 1), makeEvent(b, 'cancel', 5)]);
    for (const [T, a] of [[4, 0.5], [5, 0], [5, 0.5], [6, 0], [7, 0.5]] as [number, number][]) {
      expect(count(d.evaluate(T, a), /\|(meteor|trail)\|w0m/), `tick ${T} + ${a}`).toBe(0);
    }
  });
  it('a cancel with no earlier pulse still fades the in-flight head as before', () => {
    const d = new VfxDirector({ defs: [def()], tier: 'high' });
    const b = base('h');
    d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'cancel', 4)]);
    expect(count(d.evaluate(4, 0.5), /\|meteor\|w0m0$/)).toBe(1);
  });
});

describe('#5 the pool never refuses a core item the plan allows, and reports it when it must', () => {
  it('33 records x 4 core items at low: all 132 core items are kept (the pool used to cap at 128)', () => {
    const quad = basic('quad', 10, [comp('c1'), comp('c2'), comp('c3'), comp('c4')]);
    const d = new VfxDirector({ defs: [quad], tier: 'low', maxRecords: 40 });
    for (let k = 0; k < 33; k++) d.ingest(makeEvent(base(`q${k}`, 'quad'), 'start', 0));
    const items = d.evaluate(1);
    expect(items.length).toBe(132);
    for (let k = 0; k < 33; k++) expect(count(items, new RegExp(`^q${k}\\|`)), `record q${k}`).toBe(4); // the newest records too
    expect(d.stats().poolCoreRefused).toBe(0);
    expect(d.stats().guard.coreOverBudget).toBe(true); // 132 sprites > 64: reported, never cut
  });
  it('past the plan (two records x 80 core pulses): the NEWER record keeps all of its items, the pool refusal is counted and shown as coreOverBudget', () => {
    const many = basic('many', 300, [comp('hit', { trigger: 'pulse', anchor: 'centre', track: { start: 0, duration: 200 } })]);
    const d = new VfxDirector({ defs: [many], tier: 'low', maxRecords: 2 });
    for (const [run, t0] of [['older', 0], ['newer', 1]] as [string, number][]) {
      const b = base(run, 'many');
      d.ingest([makeEvent(b, 'start', t0), ...Array.from({ length: 80 }, (_, i) => makeEvent(b, 'pulse', t0 + 1, i + 1))]);
    }
    const items = d.evaluate(5);
    expect(count(items, /^newer\|/)).toBe(80);
    expect(count(items, /^older\|/)).toBe(64);
    expect(d.stats().poolCoreRefused).toBe(16);
    expect(d.stats().guard.coreOverBudget).toBe(true);
  });
});

/** the guard exactly as it was before the incremental rewrite (the reference for #6) */
function referenceGuard(items: VfxDrawItem[], n: number, tier: Tier, viewArea: number) {
  const caps = TIER_CAPS[tier];
  const cov = new Array<number>(n), alive = new Array<boolean>(n).fill(true), ultOf = new Map<string, number>();
  let sprites = n, coverage = 0, additive = 0, trailsShortened = 0;
  const res = { kept: n, droppedDetail: 0, droppedField: 0, trailsShortened: 0, droppedMeteor: 0, coreOverBudget: false, sprites: n, coverage: 0, additive: 0, maxUltCoverage: 0 };
  for (let i = 0; i < n; i++) {
    cov[i] = itemCoverage(items[i], viewArea); coverage += cov[i];
    if (items[i].blend === 'additive') additive += cov[i];
    if (items[i].ult) ultOf.set(items[i].recordKey, (ultOf.get(items[i].recordKey) ?? 0) + cov[i]);
  }
  const eps = 1e-9;
  const violated = () => ({ count: sprites > caps.sprites, cov: coverage > caps.coverage + eps, add: additive > caps.additive + eps, ult: [...ultOf.entries()].filter(([, v]) => v > caps.ultCoverage + eps).map(([k]) => k) });
  const helps = (i: number, v: ReturnType<typeof violated>) => v.count || v.cov || (v.add && items[i].blend === 'additive') || (v.ult.length > 0 && items[i].ult && v.ult.includes(items[i].recordKey));
  const any = (v: ReturnType<typeof violated>) => v.count || v.cov || v.add || v.ult.length > 0;
  const drop = (i: number) => { alive[i] = false; sprites--; coverage -= cov[i]; if (items[i].blend === 'additive') additive -= cov[i]; if (items[i].ult) ultOf.set(items[i].recordKey, (ultOf.get(items[i].recordKey) ?? 0) - cov[i]); };
  for (const stage of ['detail', 'field', 'trail', 'meteor'] as const) {
    if (!any(violated())) break;
    if (stage === 'trail') {
      for (let i = 0; i < n; i++) {
        const it = items[i];
        if (!alive[i] || it.part !== 'trail' || it.cut !== 'meteor') continue;
        const before = cov[i]; it.stretch *= 0.5; cov[i] = itemCoverage(it, viewArea); coverage += cov[i] - before;
        if (it.blend === 'additive') additive += cov[i] - before;
        if (it.ult) ultOf.set(it.recordKey, (ultOf.get(it.recordKey) ?? 0) + cov[i] - before);
        trailsShortened++;
      }
      continue;
    }
    for (let i = n - 1; i >= 0; i--) {
      const v = violated(); if (!any(v)) break;
      const it = items[i];
      if (!alive[i] || !helps(i, v)) continue;
      if (!(stage === 'meteor' ? it.cut === 'meteor' && it.secondary : it.cut === stage)) continue;
      drop(i);
      if (stage === 'detail') res.droppedDetail++; else if (stage === 'field') res.droppedField++; else res.droppedMeteor++;
    }
  }
  res.coreOverBudget = any(violated());
  let w = 0;
  for (let i = 0; i < n; i++) { if (!alive[i]) continue; if (w !== i) { const t = items[w]; items[w] = items[i]; items[i] = t; } w++; }
  res.kept = w; res.trailsShortened = trailsShortened; res.sprites = sprites; res.coverage = Math.max(0, coverage); res.additive = Math.max(0, additive);
  res.maxUltCoverage = Math.max(0, ...ultOf.values(), 0);
  return { n: w, result: res };
}

describe('#6 the incremental guard equals the original guard on random input', () => {
  const rng = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  const make = (seed: number, n: number): VfxDrawItem[] => {
    const r = rng(seed), cuts = ['core', 'detail', 'field', 'meteor'] as const;
    return Array.from({ length: n }, (_, i) => {
      const cut = cuts[Math.floor(r() * 4)], part = r() < 0.3 ? 'trail' : r() < 0.3 ? 'head' : 'plain';
      return {
        id: `i${i}`, assetId: 'a', frame: 0, tint: 0, blend: r() < 0.3 ? 'additive' : 'normal', space: 'ground', layer: 1, sortKey: 0, tieOrder: 0, x: 0, y: 0, z: 0,
        scale: 0.3 + r() * 2, size: 0.5 + r() * 3, stretch: 0.5 + r() * 3, rotation: 0, opacity: 1, cut, ult: r() < 0.6, part, secondary: r() < 0.4, recordKey: `rec${Math.floor(r() * 5)}`,
      } as VfxDrawItem;
    });
  };
  for (const tier of TIERS) it(`${tier}: 150 random lists, identical kept items, order and result`, () => {
    for (let s = 1; s <= 150; s++) {
      const n = 5 + (s * 7) % 250, area = 80 + (s % 9) * 60;
      const a = make(s, n), b = make(s, n);
      const ra = referenceGuard(a, n, tier, area), rb = applyGuard(b, n, tier, area);
      expect(rb.n, `seed ${s}`).toBe(ra.n);
      expect(rb.result, `seed ${s}`).toEqual(ra.result);
      expect(JSON.stringify(b.slice(0, rb.n)), `seed ${s}`).toBe(JSON.stringify(a.slice(0, ra.n)));
    }
  });
});

describe('#7 reusable flight / spark helpers equal the allocating ones', () => {
  it('flightInto / sparkInto fill the same numbers', () => {
    const ev = buildMeteorEvents('aimedCircle')[0], m = def().meteor!;
    const f = { wave: 0, idx: 0, launch: 0, land: 0 }, s = { angle: 0, speed: 0 };
    for (let w = 0; w < 3; w++) for (let i = 0; i < 3; i++) {
      expect({ ...flightInto(f, ev, m, w, i) }).toEqual(flightOf(ev, m, w, i));
      for (let k = 0; k < 5; k++) expect({ ...sparkInto(s, ev.visualSeed, w, i, k) }).toEqual(sparkOf(ev.visualSeed, w, i, k));
    }
  });
});

describe('#8 broken definitions are refused with a clear message', () => {
  const bad: [string, (r: any) => void, RegExp][] = [
    ['empty waveScale', (r) => { r.components[3].waveScale = []; }, /waveScale must be a non-empty array of positive numbers/],
    ['waveScale with NaN-ish text', (r) => { r.components[3].waveScale = [1, 'x']; }, /waveScale/],
    ['negative ease', (r) => { r.meteor.ease = -1; }, /meteor\.ease must be > 0/],
    ['zero ease', (r) => { r.meteor.ease = 0; }, /meteor\.ease must be > 0/],
    ['non-integer frames count', (r) => { r.components[1].frames.count = 2.5; }, /integer count/],
    ['17 meteors in a wave', (r) => { r.meteor.counts.high = [17, 1, 1]; }, /at most 16 meteors per wave/],
    ['7 waves', (r) => { r.meteor.pulseOffsets = [3, 4, 5, 6, 7, 8, 9]; r.meteor.counts = { low: Array(7).fill(1), medium: Array(7).fill(1), high: Array(7).fill(1) }; }, /at most 6/],
    ['unsorted pulseOffsets', (r) => { r.meteor.pulseOffsets = [18, 12, 6]; }, /strictly ascending/],
    ['equal pulseOffsets', (r) => { r.meteor.pulseOffsets = [6, 6, 18]; }, /strictly ascending/],
    ['pulse offset under 2', (r) => { r.meteor.pulseOffsets = [1, 12, 18]; }, /must be >= 2/],
    ['pulse offset after endOffset', (r) => { r.meteor.pulseOffsets = [6, 12, 40]; }, /later than endOffset/],
    ['fractional burst count', (r) => { r.components[6].emitter.count.high = 2.5; }, /integer count >= 0/],
    ['negative burst count', (r) => { r.components[6].emitter.count.medium = -1; }, /integer count >= 0/],
    ['secondaryK 0', (r) => { r.meteor.secondaryK = 0; }, /secondaryK must be > 0/],
    ['secondaryK negative', (r) => { r.meteor.secondaryK = -1; }, /secondaryK must be > 0/],
    ['scatter.tries 0', (r) => { r.meteor.scatter.tries = 0; }, /scatter\.tries must be an integer >= 1/],
    ['scatter.tries 2.5', (r) => { r.meteor.scatter.tries = 2.5; }, /scatter\.tries/],
    ['footprint bigger than the rune radius', (r) => { r.meteor.footprint = [0.9, 1.2, 5]; }, /does not fit inside runeRadius/],
    ['footprint zero', (r) => { r.meteor.footprint = [0, 1, 1]; }, /footprint\[0\] must be > 0/],
  ];
  it('the shipped def is still valid', () => { expect(() => parseEffectDef(raw())).not.toThrow(); });
  for (const [name, edit, re] of bad) {
    it(name, () => {
      const r = raw(); edit(r);
      expect(() => parseEffectDef(r)).toThrow(re);
      expect(() => new VfxDirector({ defs: [r] })).toThrow(re);
    });
  }
});

describe('#9 draw-item ids are unique', () => {
  it('two pulses with the same ordinal (1 at tick 6 and 1 at tick 8): the first counts, no duplicate id at any tick', () => {
    const d = new VfxDirector({ defs: [def()], tier: 'high' });
    const b = base('dup');
    d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 6, 1), makeEvent(b, 'pulse', 8, 1), makeEvent(b, 'pulse', 12, 2), makeEvent(b, 'pulse', 18, 3)]);
    for (let T = 0; T < 40; T++) {
      const ids = d.evaluate(T, 0.5).map((i) => i.id);
      expect(ids.length - new Set(ids).size, `tick ${T}`).toBe(0);
    }
    expect(count(d.evaluate(8), /\|impact\|w0m0$/)).toBe(1);
    expect(d.evaluate(8).find((i) => /\|impact\|w0m0$/.test(i.id))!.opacity).toBeLessThan(1 + 1e-9);
    // the later duplicate draws nothing: nothing starts at tick 8
    expect(count(d.evaluate(14), /\|impact\|w0m0$/)).toBe(0);
  });
  it('every fixture, tier and tick (also all at once in one director) has unique ids', () => {
    for (const tier of TIERS) {
      const d = new VfxDirector({ defs: [def()], tier });
      METEOR_CASES.forEach((c, k) => d.ingest(buildMeteorEvents(c, { runId: `u${k}`, startTick: k * 3 })));
      for (let T = 0; T < 45; T++) for (const a of [0, 0.5]) {
        const ids = d.evaluate(T, a).map((i) => i.id);
        expect(ids.length - new Set(ids).size, `${tier} tick ${T}`).toBe(0);
      }
    }
  });
});

describe('#12 a non-finite alpha is treated as 0', () => {
  it('NaN, Infinity and -Infinity give finite items equal to alpha 0', () => {
    const d = new VfxDirector({ defs: [def()], tier: 'high' });
    d.ingest(buildMeteorEvents('aimedCircle'));
    for (const T of [3, 6, 10, 18]) {
      const zero = clone(d.evaluate(T, 0));
      for (const a of [NaN, Infinity, -Infinity]) {
        const got = d.evaluate(T, a);
        for (const i of got) for (const v of [i.x, i.y, i.z, i.scale, i.opacity, i.frame, i.rotation, i.stretch]) expect(Number.isFinite(v)).toBe(true);
        expect(clone(got)).toEqual(zero);
      }
    }
  });
  it('a non-finite tick draws nothing', () => { expect(new VfxDirector({ defs: [def()] }).evaluate(NaN).length).toBe(0); });
});

describe('#11 addDef keeps its own frozen copy', () => {
  it('changing the caller object after addDef (size, asset, a whole component) does not change the picture', () => {
    const d = def(), ref = new VfxDirector({ defs: [def()], tier: 'high' }), dir = new VfxDirector({ defs: [d], tier: 'high' });
    (d.components[3] as { size: number }).size = 100;
    (d.components[1] as { assetId: string }).assetId = 'changed';
    (d as { components: unknown }).components = [];
    dir.ingest(buildMeteorEvents('aimedCircle')); ref.ingest(buildMeteorEvents('aimedCircle'));
    for (let T = 0; T < 31; T++) expect(clone(dir.evaluate(T, 0.5))).toEqual(clone(ref.evaluate(T, 0.5)));
  });
  it('a def added later also gets its own copy', () => {
    const dir = new VfxDirector({ tier: 'high' }), ref = new VfxDirector({ defs: [def()], tier: 'high' }), d = def();
    dir.addDef(d);
    (d.meteor as { ease: number }).ease = 9;
    dir.ingest(buildMeteorEvents('aimedCircle')); ref.ingest(buildMeteorEvents('aimedCircle'));
    for (let T = 0; T < 31; T++) expect(clone(dir.evaluate(T, 0.5))).toEqual(clone(ref.evaluate(T, 0.5)));
  });
});

describe('pruneBefore contract: a late event for an already pruned record is ignored (tombstone)', () => {
  it('pulse after the start was pruned is dropped, not kept as an orphan; a new start of the same run revives it', () => {
    const S = basic('S', 5, [comp('hit', { track: { start: 0, duration: 5 } })]);
    const d = new VfxDirector({ defs: [S] });
    d.ingest(makeEvent(base('r', 'S'), 'start', 0));
    expect(d.pruneBefore(100)).toBe(1);
    const before = d.sizes(), ign = d.stats().ignoredEvents;
    expect(d.ingest(makeEvent(base('r', 'S'), 'pulse', 150, 1))).toBe(0);
    expect(d.ingest(makeEvent(base('r', 'S'), 'cancel', 151))).toBe(0);
    expect(d.stats().ignoredEvents).toBe(ign + 2);
    expect(d.sizes()).toEqual(before); // no orphan events, no key growth
    expect(d.evaluate(150)).toEqual([]);
    // a fresh start of the same run+action is a new record and draws again
    expect(d.ingest(makeEvent(base('r', 'S'), 'start', 160))).toBe(1);
    expect(d.evaluate(161).length).toBe(1);
    // reset forgets the tombstones too
    d.reset();
    expect(d.ingest(makeEvent(base('r', 'S'), 'pulse', 1, 1))).toBe(1);
  });
});
