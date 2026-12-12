import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NINJA, NINJA_ULT_RAIN } from '../../../../shared/data/tuning';
import { eventKey, dedupeEvents, visualSeed, compareEvents, type VfxEvent } from './vfxEvents';
import { buildMeteorEvents, METEOR_CASES, FIXTURE_FILES } from './meteorFixture';

const dir = new URL('../../../tests/fixtures/vfx/', import.meta.url);

describe('meteor fixture derives from the 3-blow sim ult (NINJA.loom)', () => {
  it('ticks 6/12/18, end 27, damage 24/32/64 equal the imported tuning', () => {
    const ev = buildMeteorEvents('aimedCircle');
    const pulses = ev.filter((e) => e.kind === 'pulse');
    expect(pulses.map((e) => e.tick)).toEqual([6, 12, 18]);
    expect(pulses.map((e) => e.damage)).toEqual([24, 32, 64]);
    expect(pulses.map((e) => e.ordinal)).toEqual([1, 2, 3]);
    expect(ev[0]).toMatchObject({ kind: 'start', tick: 0 });
    expect(ev[ev.length - 1]).toMatchObject({ kind: 'end', tick: 27 });
    expect(NINJA.loom.hits).toEqual([6, 12, 18]);
    expect(NINJA.loom.dmg).toEqual([24, 32, 64]);
    expect(NINJA.loom.end).toBe(27);
    expect(NINJA.loom.range).toBe(4.5);
    expect(NINJA.loom.cosHalf).toBe(0.5);
  });
  it('is not the 10-beat rain variant', () => {
    expect(NINJA_ULT_RAIN.beats.length).toBe(10);
    expect(buildMeteorEvents('openRune').filter((e) => e.kind === 'pulse').length).toBe(3);
  });
  it('offsets with start tick B', () => {
    const ev = buildMeteorEvents('noAimCone', { startTick: 100 });
    expect(ev.map((e) => e.tick)).toEqual([100, 106, 112, 118, 127]);
  });
  it('shapes per ruleset case', () => {
    expect(buildMeteorEvents('aimedCircle')[0].shape).toEqual({ kind: 'circle', radius: 4.5 });
    expect(buildMeteorEvents('aimedCircle')[0].centre).toEqual({ x: 6, z: 0 });
    expect(buildMeteorEvents('noAimCone')[0].shape).toEqual({ kind: 'cone', range: 4.5, cosHalf: 0.5 });
    expect(buildMeteorEvents('noAimCone')[0].centre).toEqual({ x: 0, z: 0 });
    expect(buildMeteorEvents('openRune')[0].shape).toEqual({ kind: 'rune' });
  });
  it('events are ordered and keys unique', () => {
    for (const c of METEOR_CASES) {
      const ev = buildMeteorEvents(c);
      expect([...ev].sort(compareEvents)).toEqual(ev);
      expect(new Set(ev.map(eventKey)).size).toBe(ev.length);
    }
  });
});

describe('dedupe and visualSeed', () => {
  it('dedupes by event key, keeps order', () => {
    const ev = buildMeteorEvents('aimedCircle');
    const noisy: VfxEvent[] = [ev[3], ev[1], ev[1], ev[0], ev[2], ev[4], ev[3], ev[0]];
    expect(dedupeEvents(noisy)).toEqual(ev);
  });
  it('visualSeed is deterministic across calls and separate per event', () => {
    expect(buildMeteorEvents('openRune')).toEqual(buildMeteorEvents('openRune'));
    expect(visualSeed('r', 'a', 6, 1, 'pulse')).toBe(visualSeed('r', 'a', 6, 1, 'pulse'));
    const seeds = buildMeteorEvents('openRune').map((e) => e.visualSeed);
    expect(new Set(seeds).size).toBe(seeds.length);
    for (const s of seeds) { expect(Number.isInteger(s)).toBe(true); expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThan(2 ** 32); }
    expect(visualSeed('r1', 'a', 6, 1, 'pulse')).not.toBe(visualSeed('r2', 'a', 6, 1, 'pulse'));
  });
});

describe('JSON fixture files match the generator', () => {
  for (const c of METEOR_CASES) {
    it(FIXTURE_FILES[c], () => {
      const url = new URL(FIXTURE_FILES[c], dir);
      const want = JSON.stringify(buildMeteorEvents(c), null, 2) + '\n';
      if (process.env.UPDATE_VFX_FIXTURES === '1') writeFileSync(fileURLToPath(url), want);
      expect(readFileSync(url, 'utf8').replace(/\r\n/g, '\n')).toBe(want); // CRLF checkout (core.autocrlf) is fine
    });
  }
});

describe('ordering ties break on runId / actionId', () => {
  const mk = (runId: string, actionId: string): VfxEvent => ({
    runId, actionId, kind: 'pulse', tick: 6, ordinal: 1, visualSeed: 0, shape: { kind: 'rune' },
    centre: { x: 0, z: 0 }, facing: { x: 0, z: 1 }, ruleset: 'x',
  });
  it('same tick/kind/ordinal sorts the same whatever the input order', () => {
    const a = mk('r1', 'a'), b = mk('r1', 'b'), c = mk('r2', 'a');
    const keys = (l: VfxEvent[]) => dedupeEvents(l).map(eventKey);
    expect(keys([c, b, a])).toEqual(keys([a, b, c]));
    expect(keys([a, b, c])).toEqual([eventKey(a), eventKey(b), eventKey(c)]);
    expect(compareEvents(a, b)).toBeLessThan(0);
    expect(compareEvents(b, c)).toBeLessThan(0);
    expect(compareEvents(a, a)).toBe(0);
  });
});
