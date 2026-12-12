import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NINJA } from '../../../../shared/data/tuning';
import { METEOR_CASES, buildMeteorEvents, type MeteorCase } from '../../view/dto/meteorFixture';
import { makeEvent, type VfxEvent } from '../../view/dto/vfxEvents';
import { applyGuard, DEFAULT_VIEW_AREA_M2 } from './guard';
import { discInShape, planSpots } from './emitter';
import { itemCoverage } from './guard';
import { VfxDirector } from './director';
import { parseEffectDef } from './effectDef';
import { ObjectPool } from './pool';
import { EffectDefError, TIERS, TIER_CAPS, type EffectDef, type Tier, type VfxDrawItem } from './types';

const here = dirname(fileURLToPath(import.meta.url));
const rawDef = (): unknown => JSON.parse(readFileSync(join(here, 'meteorStorm.def.json'), 'utf8'));
const def = (): EffectDef => parseEffectDef(rawDef());
const clone = (items: readonly VfxDrawItem[]): unknown => JSON.parse(JSON.stringify(items));
const mk = (tier: Tier = 'medium') => new VfxDirector({ defs: [def()], tier });
const TICKS = Array.from({ length: 31 }, (_, i) => i);
const L = NINJA.loom;

function play(events: readonly VfxEvent[], tier: Tier, alpha: number): unknown[] {
  const d = mk(tier), out: unknown[] = [];
  for (const T of TICKS) { d.ingest(events.filter((e) => e.tick === T)); out.push(clone(d.evaluate(T, alpha))); }
  return out;
}

describe('effect definition (JSON)', () => {
  it('the example def parses and mirrors the sim loom (6/12/18, end 27)', () => {
    const d = def();
    expect(d.meteor!.pulseOffsets).toEqual([...L.hits]);
    expect(d.endOffset).toBe(L.end);
    expect(d.components.every((c) => [1, 2, 4].includes(c.layer))).toBe(true);
  });
  it('layer 5 / 6 (and any layer that is not 1/2/4) are rejected, also from an imported preset', () => {
    for (const layer of [5, 6, 3, 0]) {
      const raw = rawDef() as { components: { layer: number }[] };
      raw.components[1].layer = layer;
      expect(() => parseEffectDef(raw)).toThrow(EffectDefError);
      expect(() => new VfxDirector({ defs: [raw as unknown as EffectDef] })).toThrow(EffectDefError);
    }
  });
  it('rejects a broken def with readable problems', () => {
    const raw = rawDef() as { class: string; components: unknown[] };
    raw.class = 'x'; raw.components = [];
    expect(() => parseEffectDef(raw)).toThrow(/class must be/);
  });
  it('a registered def is a frozen deep copy: mutating the caller object afterwards (even to layer 5) changes nothing', () => {
    const d = def();
    const dir = new VfxDirector({ defs: [d], tier: 'high' });
    const ref = new VfxDirector({ defs: [def()], tier: 'high' });
    (d.components[3] as { layer: number }).layer = 5; // the impact
    dir.ingest(buildMeteorEvents('aimedCircle')); ref.ingest(buildMeteorEvents('aimedCircle'));
    for (const T of TICKS) {
      const got = dir.evaluate(T);
      for (const it of got) expect(it.layer as number).toBeLessThan(5);
      expect(clone(got)).toEqual(clone(ref.evaluate(T)));
    }
    expect(dir.stats().rejectedLayer).toBe(0);
  });
});

describe('purity: seek == play == repeat == restart', () => {
  for (const c of METEOR_CASES) for (const tier of TIERS) for (const alpha of [0, 0.5]) {
    it(`${c} / ${tier} / alpha ${alpha}`, () => {
      const events = buildMeteorEvents(c);
      const played = play(events, tier, alpha);
      // seek: all events known, ticks visited in a scrambled order
      const seekDir = mk(tier);
      seekDir.ingest(events);
      const order = [...TICKS].sort((a, b) => ((a * 7) % 31) - ((b * 7) % 31));
      const seek: unknown[] = [];
      for (const T of order) seek[T] = clone(seekDir.evaluate(T, alpha));
      expect(seek).toEqual(played);
      // repeat: the same director, the whole run again, backwards and forwards
      const rep: unknown[] = [];
      for (const T of [...TICKS].reverse()) seekDir.evaluate(T, alpha);
      for (const T of TICKS) rep[T] = clone(seekDir.evaluate(T, alpha));
      expect(rep).toEqual(played);
      // restart: forget everything, ingest again
      seekDir.reset(); seekDir.ingest(events);
      const restart: unknown[] = [];
      for (const T of TICKS) restart[T] = clone(seekDir.evaluate(T, alpha));
      expect(restart).toEqual(played);
      // two fresh runs agree too
      expect(play(events, tier, alpha)).toEqual(played);
    });
  }
  it('an event from the future never changes the picture before its tick', () => {
    const events = buildMeteorEvents('noAimCone');
    const all = mk('high'); all.ingest(events);
    for (const T of TICKS) {
      const part = mk('high'); part.ingest(events.filter((e) => e.tick <= T));
      expect(clone(part.evaluate(T, 0.25))).toEqual(clone(all.evaluate(T, 0.25)));
    }
  });
  it('the picture is not empty (sanity) and the rune lives until the end event', () => {
    const d = mk('medium'); d.ingest(buildMeteorEvents('aimedCircle'));
    expect(d.evaluate(10).some((i) => i.id.includes('|rune'))).toBe(true);
    expect(d.evaluate(L.end - 1).some((i) => i.id.includes('|rune'))).toBe(true);
    expect(d.evaluate(L.end).some((i) => i.id.includes('|rune'))).toBe(false);
    expect(d.evaluate(0).length).toBeGreaterThan(0);
  });
});

describe('events', () => {
  it('duplicate events are dropped and change nothing', () => {
    const events = buildMeteorEvents('aimedCircle');
    const a = mk('high'), b = mk('high');
    expect(a.ingest(events)).toBe(events.length);
    expect(b.ingest([...events, ...events, events[1]])).toBe(events.length);
    expect(b.stats().duplicateEvents).toBe(events.length + 1);
    for (const T of TICKS) expect(clone(b.evaluate(T))).toEqual(clone(a.evaluate(T)));
  });
  it('events of unknown actions are ignored', () => {
    const d = mk();
    const other = buildMeteorEvents('aimedCircle', { actionId: 'something_else' });
    expect(d.ingest(other)).toBe(0);
    expect(d.stats().ignoredEvents).toBe(other.length);
    expect(d.evaluate(10).length).toBe(0);
  });
  for (const c of METEOR_CASES) {
    it(`cancel stops the effect (${c})`, () => {
      const full = buildMeteorEvents(c);
      const start = full[0];
      const base = { runId: start.runId, actionId: start.actionId, ruleset: start.ruleset, shape: start.shape, centre: start.centre, facing: start.facing };
      const events = [full[0], full.find((e) => e.kind === 'pulse' && e.ordinal === 1)!, makeEvent(base, 'cancel', 8),
        full.find((e) => e.kind === 'pulse' && e.ordinal === 2)!, full[full.length - 1]]; // a pulse after the cancel must be ignored
      const d = mk('high'); d.ingest(events);
      expect(d.evaluate(7).some((i) => i.id.includes('|impact|'))).toBe(true);
      // at the cancel tick: no impact, no rune, no decal; only fading in-air meteors
      const atCancel = d.evaluate(8);
      expect(atCancel.every((i) => i.id.includes('|meteor|') || i.id.includes('|trail|'))).toBe(true);
      expect(atCancel.length).toBeGreaterThan(0);
      expect(atCancel.every((i) => i.opacity <= 1)).toBe(true);
      // the in-air meteors fade out by cancelFade ticks and nothing comes back, also not at the second pulse tick
      for (const T of [8 + 3, 12, 15, 18, 25, 30]) expect(d.evaluate(T).length).toBe(0);
      const fading = d.evaluate(9);
      for (const i of fading) expect(i.opacity).toBeLessThan(1);
    });
  }
});

describe('meteors land exactly on the pulse tick, inside the shape', () => {
  for (const c of METEOR_CASES) {
    it(`${c}: every meteor impact starts at its pulse tick (6 / 12 / 18) and the head is gone at that tick`, () => {
      const events = buildMeteorEvents(c);
      const d = mk('high'); d.ingest(events);
      const first = new Map<string, number>();
      const headLast = new Map<string, number>();
      for (const T of TICKS) {
        for (const i of d.evaluate(T)) {
          if (i.id.includes('|impact|') && !first.has(i.id)) first.set(i.id, T);
          if (i.id.includes('|meteor|')) headLast.set(i.id, T);
        }
      }
      expect(first.size).toBe(7); // high: 2 + 2 + 3
      for (const [id, T] of first) {
        const wave = Number(/\|w(\d)m/.exec(id)![1]);
        expect(T).toBe(L.hits[wave]);
      }
      for (const [id, T] of headLast) {
        const wave = Number(/\|w(\d)m/.exec(id)![1]);
        expect(T).toBeLessThan(L.hits[wave]); // in the air only before the landing
      }
      // sub-tick: just before the pulse tick the head is on the ground spot, at the pulse tick it is replaced
      for (const sp of planSpots(events[0], def().meteor!)) {
        const P = L.hits[sp.wave];
        const near = d.evaluate(P - 1, 0.999).find((i) => i.id.endsWith(`|meteor|w${sp.wave}m${sp.idx}`));
        expect(near, `head w${sp.wave}m${sp.idx} must exist just before its landing (high tier draws every planned meteor)`).toBeDefined();
        expect(near!.y).toBeLessThan(0.1);
        expect(Math.hypot(near!.x - sp.x, near!.z - sp.z)).toBeLessThan(0.1);
        expect(d.evaluate(P).some((i) => i.id.endsWith(`|meteor|w${sp.wave}m${sp.idx}`))).toBe(false);
      }
    });
    it(`${c}: all impact art sits inside the shape (many seeds)`, () => {
      const dd = def();
      for (let n = 0; n < 60; n++) {
        const ev = buildMeteorEvents(c, { runId: `run-${n}`, startTick: n });
        const spots = planSpots(ev[0], dd.meteor!);
        expect(spots.length).toBe(7);
        for (const sp of spots) {
          expect(discInShape(ev[0].shape, ev[0].centre, ev[0].facing, sp.x, sp.z, sp.radius, dd.meteor!.runeRadius)).toBe(true);
        }
        // the last wave's primary is on the lock (circle) / ahead of the caster
        const big = spots.find((s) => s.wave === 2 && s.idx === 0)!;
        if (c === 'aimedCircle') expect([big.x, big.z]).toEqual([ev[0].centre.x, ev[0].centre.z]);
      }
    });
    it(`${c}: drawn impact / residual / decal quads fit the footprint inside the shape`, () => {
      const d = mk('high'); const events = buildMeteorEvents(c); d.ingest(events);
      const dd = def();
      for (const T of TICKS) for (const i of d.evaluate(T)) {
        if (!/\|(impact|residual|decal)\|/.test(i.id)) continue;
        const wave = Number(/\|w(\d)m/.exec(i.id)![1]);
        expect(discInShape(events[0].shape, events[0].centre, events[0].facing, i.x, i.z, (i.size * i.scale) / 2, dd.meteor!.runeRadius)).toBe(true);
        void wave;
      }
    });
  }
  it('seeded: the spots follow the run id, and are the same for every tier', () => {
    const dd = def();
    const a = planSpots(buildMeteorEvents('aimedCircle', { runId: 'a' })[0], dd.meteor!);
    const b = planSpots(buildMeteorEvents('aimedCircle', { runId: 'b' })[0], dd.meteor!);
    expect(a).not.toEqual(b);
    const prim: Record<string, string> = {};
    for (const tier of TIERS) {
      const d = mk(tier); d.ingest(buildMeteorEvents('aimedCircle'));
      prim[tier] = JSON.stringify(d.evaluate(6, 0).filter((i) => i.id.includes('|impact|w0m0')).map((i) => [i.x, i.z]));
    }
    expect(prim.low).toBe(prim.medium);
    expect(prim.medium).toBe(prim.high);
    // launches are staggered: not every meteor of the high tier launches on the same tick
    const d = mk('high'); d.ingest(buildMeteorEvents('aimedCircle'));
    const starts = new Set<number>();
    const seen = new Set<string>();
    for (const T of TICKS) for (const i of d.evaluate(T)) if (i.id.includes('|meteor|') && !seen.has(i.id)) { seen.add(i.id); starts.add(T); }
    expect(starts.size).toBeGreaterThan(1);
  });
  it('the flipbook frame is floor(age * fps / 30)', () => {
    const d = mk('high'); d.ingest(buildMeteorEvents('aimedCircle'));
    const imp = (T: number, a: number) => d.evaluate(T, a).find((i) => i.id.endsWith('|impact|w0m0'))!;
    expect(imp(6, 0).frame).toBe(0);
    expect(imp(9, 0).frame).toBe(3);
    expect(imp(6, 0.5).frame).toBe(0);
    expect(imp(7, 0.5).frame).toBe(Math.floor((1.5 * 30) / 30));
    const res = d.evaluate(9, 0).find((i) => i.id.endsWith('|residual|w0m0'))!; // age 2 at 15 fps
    expect(res.frame).toBe(Math.floor((2 * 15) / 30));
  });
  it('residual flames live only in [P+1, P+6) and the last one is out before the end', () => {
    const d = mk('high'); d.ingest(buildMeteorEvents('aimedCircle'));
    const live = (T: number) => d.evaluate(T).some((i) => i.id.includes('|residual|w2'));
    expect(live(18)).toBe(false);
    expect(live(19)).toBe(true);
    expect(live(23)).toBe(true);
    expect(live(24)).toBe(false);
    expect(24).toBeLessThan(L.end);
  });
});

describe('quality tiers and the budget guard', () => {
  const cov = (items: readonly VfxDrawItem[], f: (i: VfxDrawItem) => boolean) => items.filter(f).reduce((s, i) => s + itemCoverage(i, DEFAULT_VIEW_AREA_M2), 0);
  for (const tier of TIERS) {
    it(`${tier}: caps hold at every tick of every fixture, core impact and meteor heads are kept`, () => {
      const caps = TIER_CAPS[tier];
      for (const c of METEOR_CASES) {
        const events = buildMeteorEvents(c);
        const d = mk(tier); d.ingest(events);
        for (const T of TICKS) for (const a of [0, 0.5]) {
          const items = d.evaluate(T, a);
          expect(items.length).toBeLessThanOrEqual(caps.sprites);
          expect(cov(items, () => true)).toBeLessThanOrEqual(caps.coverage + 1e-9);
          expect(cov(items, (i) => i.ult)).toBeLessThanOrEqual(caps.ultCoverage + 1e-9);
          expect(cov(items, (i) => i.blend === 'additive')).toBeLessThanOrEqual(caps.additive + 1e-9);
          expect(d.stats().guard.coreOverBudget).toBe(false);
          expect(items.every((i) => [1, 2, 4].includes(i.layer))).toBe(true);
        }
        // core impact retained on every pulse tick (primary meteor of each wave)
        L.hits.forEach((P, w) => expect(d.evaluate(P).some((i) => i.id.endsWith(`|impact|w${w}m0`))).toBe(true));
        // an in-air primary head is retained
        expect(d.evaluate(3).some((i) => i.part === 'head' && !i.secondary)).toBe(true);
      }
    });
  }
  it('low drops decal + sparks (6 components), keeps the light pool; medium and high keep all 8', () => {
    const ids = (tier: Tier) => {
      const d = mk(tier); d.ingest(buildMeteorEvents('aimedCircle'));
      const s = new Set<string>();
      for (const T of TICKS) for (const i of d.evaluate(T)) s.add(i.id.split('|')[3]);
      return s;
    };
    expect([...ids('low')].sort()).toEqual(['impact', 'light', 'meteor', 'residual', 'rune', 'trail']);
    expect(ids('medium').size).toBe(8);
    expect(ids('high').size).toBe(8);
  });
  it('overload (8 ultimates at once): caps hold, every primary impact survives, pool never exceeds its cap', () => {
    for (const tier of TIERS) {
      const d = mk(tier);
      for (let n = 0; n < 8; n++) d.ingest(buildMeteorEvents('aimedCircle', { runId: `r${n}`, target: { x: 6 + n, z: n } }));
      for (const T of TICKS) {
        const items = d.evaluate(T);
        const g = d.stats().guard;
        if (!g.coreOverBudget) {
          expect(items.length).toBeLessThanOrEqual(TIER_CAPS[tier].sprites);
          expect(cov(items, () => true)).toBeLessThanOrEqual(TIER_CAPS[tier].coverage + 1e-9);
        }
        L.hits.forEach((P, w) => { if (T === P) expect(items.filter((i) => i.id.endsWith(`|impact|w${w}m0`)).length).toBe(8); });
        expect(d.stats().poolHighWater).toBeLessThanOrEqual(d.stats().poolCap);
      }
    }
  });
  it('overload cuts in order detail -> field -> trail length -> secondary meteors, never core', () => {
    const mkItem = (id: string, cut: VfxDrawItem['cut'], o: Partial<VfxDrawItem> = {}): VfxDrawItem => ({
      id, assetId: 'a', frame: 0, tint: 0, blend: 'normal', space: 'ground', layer: 4, sortKey: 0, tieOrder: 0, x: 0, y: 0, z: 0, scale: 1, size: 1, stretch: 1,
      rotation: 0, opacity: 1, cut, ult: false, part: 'plain', secondary: false, recordKey: 'k', ...o,
    });
    const build = () => [
      mkItem('core1', 'core'), mkItem('det1', 'detail'), mkItem('det2', 'detail'), mkItem('fld1', 'field'),
      mkItem('trail1', 'meteor', { part: 'trail', stretch: 4 }), mkItem('sec1', 'meteor', { secondary: true }), mkItem('core2', 'core'),
    ];
    const run = (sprites: number) => {
      const items = build();
      const r = applyGuard(items, items.length, 'low', 1, { sprites, coverage: 1e9, ultCoverage: 1e9, additive: 1e9 });
      return { ids: items.slice(0, r.n).map((i) => i.id), r: r.result };
    };
    expect(run(6).ids).not.toContain('det2');           // the later detail goes first
    expect(run(6).ids).toContain('det1');
    expect(run(5).r.droppedDetail).toBe(2);
    expect(run(5).ids).toContain('fld1');
    expect(run(4).ids).not.toContain('fld1');
    expect(run(4).ids).toContain('sec1');
    expect(run(3).ids).not.toContain('sec1');
    const tight = run(1);                                // cannot fit: core stays, reported
    expect(tight.ids).toEqual(expect.arrayContaining(['core1', 'core2', 'trail1']));
    expect(tight.r.coreOverBudget).toBe(true);
    // coverage cap shortens the trail before dropping the secondary meteor
    const items = [mkItem('core1', 'core'), mkItem('trail1', 'meteor', { part: 'trail', stretch: 4 }), mkItem('sec1', 'meteor', { secondary: true }), mkItem('core2', 'core')];
    const r = applyGuard(items, items.length, 'low', 1, { sprites: 99, coverage: 5.5, ultCoverage: 1e9, additive: 1e9 });
    expect(r.result.trailsShortened).toBe(1);
    expect(items.slice(0, r.n).find((i) => i.id === 'trail1')!.stretch).toBe(2);
    expect(items.slice(0, r.n).map((i) => i.id)).toContain('sec1');
  });
});

describe('pool', () => {
  it('prewarms to the cap, never exceeds it, and keeps reserved slots for core', () => {
    let made = 0;
    const p = new ObjectPool(() => ({ n: ++made }), () => undefined, 10, 3);
    expect(p.created).toBe(10);
    expect(made).toBe(10);
    let got = 0;
    while (p.acquire(false)) got++;
    expect(got).toBe(7);                                // decoration stops 3 short of the cap
    for (let i = 0; i < 3; i++) expect(p.acquire(true)).not.toBeNull();
    expect(p.acquire(true)).toBeNull();
    expect(p.highWater).toBe(10);
    expect(p.created).toBe(10);
    expect(made).toBe(10);                              // nothing allocated while running
    p.releaseAll();
    expect(p.inUse).toBe(0);
    expect(() => new ObjectPool(() => 1, () => undefined, 3, 3)).toThrow();
  });
});

describe('source hygiene', () => {
  it('core has no Math.random, no Date, no engine or DOM imports', () => {
    const files = readdirSync(here).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = readFileSync(join(here, f), 'utf8');
      expect(src, f).not.toMatch(/Math\.random/);
      expect(src, f).not.toMatch(/\bDate\b/);
      expect(src, f).not.toMatch(/performance\.now/);
      expect(src, f).not.toMatch(/from\s+['"](pixi|three|@pixi)[^'"]*['"]/);
      expect(src, f).not.toMatch(/\b(document|window)\./);
    }
  });
});
