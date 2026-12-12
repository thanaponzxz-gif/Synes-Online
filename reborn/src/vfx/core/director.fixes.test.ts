// Review fixes M2, S1, S4, S7, S8, S9, S10 for the VFX Director core.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NINJA } from '../../../../shared/data/tuning';
import { ASSET_ID_PATTERN, BLENDS } from '../../../tools/manifest/schema';
import { buildMeteorEvents } from '../../view/dto/meteorFixture';
import { makeEvent, type VfxEvent } from '../../view/dto/vfxEvents';
import { discInShape } from './emitter';
import { VfxDirector } from './director';
import { parseEffectDef } from './effectDef';
import { TIERS, type EffectDef, type Tier, type VfxDrawItem } from './types';

const here = dirname(fileURLToPath(import.meta.url));
const rawDef = (): unknown => JSON.parse(readFileSync(join(here, 'meteorStorm.def.json'), 'utf8'));
const def = (): EffectDef => parseEffectDef(rawDef());
const clone = (items: readonly VfxDrawItem[]): unknown => JSON.parse(JSON.stringify(items));
const mk = (tier: Tier = 'medium') => new VfxDirector({ defs: [def()], tier });
const TICKS = Array.from({ length: 31 }, (_, i) => i);
const L = NINJA.loom;

const baseOf = (runId: string, actionId = 'meteor_storm', shape: VfxEvent['shape'] = { kind: 'circle', radius: L.range }, centre = { x: 6, z: 0 }) =>
  ({ runId, actionId, ruleset: 'fixture', shape, centre, facing: { x: 1, z: 0 } });

describe('M2: pool pressure never drops a core impact', () => {
  // the `detail` pulse component comes BEFORE the `core` one in every record; 100 records at once
  const decorFirst = (): EffectDef => ({
    schemaVersion: 1, actionId: 'decor_first', id: 'decor_first.v1', class: 'basic', endOffset: 10,
    components: [
      { id: 'dust', assetId: 'vfx_fire_shared_dust_v01', layer: 4, space: 'upright', blend: 'normal', tint: 1, size: 0.3, cut: 'detail', trigger: 'pulse', anchor: 'centre', track: { start: 0, duration: 6 } },
      { id: 'hit', assetId: 'vfx_fire_shared_hit_v01', layer: 4, space: 'upright', blend: 'normal', tint: 1, size: 0.3, cut: 'core', trigger: 'pulse', anchor: 'centre', track: { start: 0, duration: 6 } },
    ],
  });
  const N: Record<Tier, number> = { low: 100, medium: 200, high: 300 }; // raw items (2 per record) exceed the pool cap of every tier
  for (const tier of TIERS) {
    it(`${tier}: ${N[tier]} records -> ${N[tier]} core items kept, decoration is what gets cut`, () => {
      const d = new VfxDirector({ defs: [decorFirst()], tier, maxRecords: 400 });
      for (let n = 0; n < N[tier]; n++) {
        const b = baseOf(`r${n}`, 'decor_first', { kind: 'circle', radius: 5 }, { x: n % 10, z: Math.floor(n / 10) });
        d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 2, 1)]);
      }
      const items = d.evaluate(3);
      expect(items.filter((i) => i.id.includes('|hit|')).length).toBe(N[tier]);
      expect(items.length).toBeLessThan(2 * N[tier]);
    });
  }
});

describe('S1: the guard cuts in the true A3 order while core still fits', () => {
  const scenario = (tier: Tier, area: number, n: number) => {
    const d = new VfxDirector({ defs: [def()], tier, viewAreaM2: area });
    for (let k = 0; k < n; k++) d.ingest(buildMeteorEvents('aimedCircle', { runId: `r${k}`, target: { x: 6 + k, z: k } }));
    const rows: { T: number; g: ReturnType<VfxDirector['stats']>['guard']; cuts: Record<string, number> }[] = [];
    for (const T of TICKS) {
      const items = d.evaluate(T);
      const cuts: Record<string, number> = { detail: 0, field: 0, meteor: 0, core: 0 };
      for (const i of items) cuts[i.cut]++;
      rows.push({ T, g: { ...d.stats().guard }, cuts });
    }
    return rows;
  };
  it('detail goes first: detail cut, no field cut, no trail shortening, no meteor cut (medium, 3 ultimates, view 400 m2)', () => {
    const hit = scenario('medium', 400, 3).filter((r) => !r.g.coreOverBudget && r.g.droppedDetail > 0);
    expect(hit.length).toBeGreaterThan(0); // not vacuous
    for (const r of hit) { expect(r.g.droppedField).toBe(0); expect(r.g.trailsShortened).toBe(0); expect(r.g.droppedMeteor).toBe(0); }
  });
  it('field second (no detail left), trails shorten third, secondary meteors last (medium, 6 ultimates, view 500 m2)', () => {
    const rows = scenario('medium', 500, 6).filter((r) => !r.g.coreOverBudget);
    expect(rows.filter((r) => r.g.droppedField > 0).length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.g.trailsShortened > 0).length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.g.droppedMeteor > 0).length).toBeGreaterThan(0);
    for (const r of rows) {
      if (r.g.droppedField > 0) expect(r.cuts.detail).toBe(0);
      if (r.g.trailsShortened > 0) { expect(r.cuts.detail).toBe(0); expect(r.cuts.field).toBe(0); expect(r.g.droppedField).toBeGreaterThan(0); }
      if (r.g.droppedMeteor > 0) { expect(r.cuts.detail + r.cuts.field).toBe(0); }
    }
  });
});

describe('S4: assetIds and blends match the manifest package', () => {
  it('every assetId in the def matches the manifest pattern, every blend is allowed by the manifest enum', () => {
    const d = def();
    expect(d.components.length).toBeGreaterThan(0);
    for (const c of d.components) {
      expect(c.assetId, c.id).toMatch(ASSET_ID_PATTERN);
      expect((BLENDS as readonly string[]).includes(c.blend), `${c.id} blend ${c.blend}`).toBe(true);
    }
    expect(d.components.some((c) => c.blend === 'additive')).toBe(true);
  });
  it("a def with blend 'add' (the old name) is refused", () => {
    const raw = rawDef() as { components: { blend: string }[] };
    raw.components[6].blend = 'add';
    expect(() => parseEffectDef(raw)).toThrow(/blend must be normal or additive/);
  });
});

describe('S8: recordsOver is a per-evaluate gauge, not a running sum', () => {
  it('evaluating the same tick again does not add up', () => {
    const d = new VfxDirector({ defs: [def()], tier: 'medium', maxRecords: 2 });
    for (let k = 0; k < 5; k++) d.ingest(buildMeteorEvents('aimedCircle', { runId: `r${k}`, startTick: k }));
    for (let n = 0; n < 5; n++) d.evaluate(10);
    expect(d.stats().recordsOver).toBe(3);
    expect(d.stats().recordsOverPeak).toBe(3);
    d.evaluate(0);
    expect(d.stats().recordsOver).toBe(0);
    expect(d.stats().recordsOverPeak).toBe(3);
  });
});

describe('S9: an event ingested before addDef is not lost for good', () => {
  it('ingest -> ignored, addDef, ingest again -> same picture as a director that had the def from the start', () => {
    const events = buildMeteorEvents('aimedCircle');
    const late = new VfxDirector({ tier: 'high' });
    expect(late.ingest(events)).toBe(0);
    expect(late.stats().ignoredEvents).toBe(events.length);
    late.addDef(def());
    expect(late.ingest(events)).toBe(events.length);
    expect(late.stats().duplicateEvents).toBe(0);
    const ref = mk('high'); ref.ingest(events);
    for (const T of TICKS) expect(clone(late.evaluate(T, 0.25))).toEqual(clone(ref.evaluate(T, 0.25)));
  });
});

describe('S10: pulses that do not match the plan', () => {
  const shapes: { name: string; shape: VfxEvent['shape']; centre: { x: number; z: number } }[] = [
    { name: 'circle', shape: { kind: 'circle', radius: L.range }, centre: { x: 6, z: 0 } },
    { name: 'cone', shape: { kind: 'cone', range: L.range, cosHalf: L.cosHalf }, centre: { x: 0, z: 0 } },
    { name: 'rune', shape: { kind: 'rune' }, centre: { x: 0, z: 0 } },
  ];
  for (const s of shapes) for (const ordinal of [4, 7, 0]) {
    it(`${s.name}: a pulse with ordinal ${ordinal} (plan has 3) still draws a core impact inside the shape`, () => {
      const b = baseOf('odd', 'meteor_storm', s.shape, s.centre);
      const e = [makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 6, 1), makeEvent(b, 'pulse', 12, 2), makeEvent(b, 'pulse', 20, ordinal), makeEvent(b, 'end', 27)];
      const d = mk('medium'); d.ingest(e);
      const wave = ordinal - 1;
      const imp = d.evaluate(20).filter((i) => i.id.includes(`|impact|w${wave}m0`));
      expect(imp.length).toBe(1);
      expect(imp[0].cut).toBe('core');
      expect(discInShape(s.shape, s.centre, { x: 1, z: 0 }, imp[0].x, imp[0].z, (imp[0].size * imp[0].scale) / 2, def().meteor!.runeRadius)).toBe(true);
      const d2 = mk('medium'); d2.ingest(e);
      expect(clone(d2.evaluate(20))).toEqual(clone(d.evaluate(20))); // deterministic
      expect(d.evaluate(19).some((i) => i.id.includes(`|impact|w${wave}m0`))).toBe(false);
    });
  }
  it('a pulse later than planned (tick 8 instead of 6): the head waits on its spot until the real pulse, then the impact takes over', () => {
    const b = baseOf('late');
    const d = mk('high');
    d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 8, 1), makeEvent(b, 'pulse', 12, 2), makeEvent(b, 'pulse', 18, 3), makeEvent(b, 'end', 27)]);
    const head = (T: number, a = 0) => d.evaluate(T, a).find((i) => i.id.endsWith('|meteor|w0m0'));
    for (const [T, a] of [[5, 0.9], [6, 0], [6, 0.5], [7, 0], [7, 0.99]] as [number, number][]) {
      const h = head(T, a);
      expect(h, `tick ${T}+${a}`).toBeDefined();
      if (T >= 6) expect(h!.y).toBeLessThan(0.1);
    }
    expect(d.evaluate(7, 0.5).some((i) => i.id.includes('|impact|w0'))).toBe(false);
    expect(head(8)).toBeUndefined();
    expect(d.evaluate(8).some((i) => i.id.endsWith('|impact|w0m0'))).toBe(true);
  });
  it('an early pulse (tick 4) ends the flight at its tick', () => {
    const b = baseOf('early');
    const d = mk('high');
    d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 4, 1), makeEvent(b, 'pulse', 12, 2), makeEvent(b, 'pulse', 18, 3), makeEvent(b, 'end', 27)]);
    expect(d.evaluate(3, 0.9).some((i) => i.id.endsWith('|meteor|w0m0'))).toBe(true);
    expect(d.evaluate(4).some((i) => i.id.endsWith('|meteor|w0m0'))).toBe(false);
    expect(d.evaluate(4).some((i) => i.id.endsWith('|impact|w0m0'))).toBe(true);
  });
  it('a pulse that never arrives leaves no ghost head forever (hold is capped, and stops at the end event)', () => {
    const b = baseOf('never');
    const d = mk('high');
    d.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 12, 2), makeEvent(b, 'pulse', 18, 3), makeEvent(b, 'end', 27)]);
    expect(d.evaluate(9).some((i) => i.id.endsWith('|meteor|w0m0'))).toBe(true);
    expect(d.evaluate(19).some((i) => i.id.endsWith('|meteor|w0m0'))).toBe(false);
    const d2 = mk('high');
    d2.ingest([makeEvent(b, 'start', 0), makeEvent(b, 'pulse', 12, 2), makeEvent(b, 'pulse', 18, 3), makeEvent(b, 'end', 8)]);
    expect(d2.evaluate(8).some((i) => i.id.endsWith('|meteor|w0m0'))).toBe(false);
  });
});

describe('S7: long session (30 minutes of play), bounded memory, identical picture', () => {
  const RUNS = 900, GAP = 60, TOTAL = RUNS * GAP; // 54000 ticks = 30 min at 30 Hz
  const byTick = new Map<number, VfxEvent[]>();
  let total = 0;
  for (let k = 0; k < RUNS; k++) {
    const c = k % 3 === 0 ? 'aimedCircle' : k % 3 === 1 ? 'noAimCone' : 'openRune';
    for (const e of buildMeteorEvents(c, { runId: `s${k}`, startTick: k * GAP, target: { x: 4 + (k % 7), z: (k % 5) - 2 } })) {
      const l = byTick.get(e.tick); if (l) l.push(e); else byTick.set(e.tick, [e]);
      total++;
    }
  }
  const digest = (items: readonly VfxDrawItem[]): string => items.map((i) => `${i.id}|${i.x.toFixed(4)}|${i.z.toFixed(4)}|${i.y.toFixed(4)}|${i.opacity.toFixed(4)}|${i.frame}`).join(';');
  it('pruned + tiny cache == unpruned + huge cache for every picture; structures stay bounded; seeking back past eviction works', () => {
    const pruned = new VfxDirector({ defs: [def()], tier: 'medium', cacheRecords: 40 });
    const full = new VfxDirector({ defs: [def()], tier: 'medium', cacheRecords: 100000 });
    let maxEvents = 0, maxKeys = 0, maxCached = 0, nonEmpty = 0;
    for (let T = 0; T < TOTAL; T++) {
      const ev = byTick.get(T);
      if (ev) { pruned.ingest(ev); full.ingest(ev); }
      if (T % 600 === 599) pruned.pruneBefore(T - 60);
      if (T % 2 === 0 || ev) {
        const a = digest(pruned.evaluate(T, 0.5)), b = digest(full.evaluate(T, 0.5));
        if (a !== b) expect(a).toBe(b);
        if (a !== '') nonEmpty++;
        const s = pruned.sizes();
        if (s.events > maxEvents) maxEvents = s.events;
        if (s.keys > maxKeys) maxKeys = s.keys;
        if (s.cachedRecords > maxCached) maxCached = s.cachedRecords;
      }
    }
    expect(nonEmpty).toBeGreaterThan(10000);
    expect(full.sizes().events).toBe(total);
    expect(maxEvents).toBeLessThan(120); // a few recent records, not the 3600 events of the session
    expect(maxKeys).toBeLessThan(120);
    expect(maxCached).toBeLessThanOrEqual(40);
    expect(pruned.sizes().starts).toBeLessThan(40);
    expect(pruned.stats().recordsOverPeak).toBe(0);
    // seek backward on a director with a tiny cache (records evicted and rebuilt) == the never-evicted director
    const thrash = new VfxDirector({ defs: [def()], tier: 'medium', cacheRecords: 33 });
    for (const l of byTick.values()) thrash.ingest(l);
    for (let i = 0; i < 400; i++) {
      const T = (i * 7919) % TOTAL;
      expect(digest(thrash.evaluate(T, 0.25))).toBe(digest(full.evaluate(T, 0.25)));
    }
    expect(thrash.sizes().cachedRecords).toBeLessThanOrEqual(33);
    // an event older than the prune floor is ignored, not resurrected as a ghost record
    const before = pruned.sizes().starts;
    expect(pruned.ingest(buildMeteorEvents('aimedCircle', { runId: 's0', startTick: 0 }))).toBe(0);
    expect(pruned.sizes().starts).toBe(before);
  }, 120000);
});
