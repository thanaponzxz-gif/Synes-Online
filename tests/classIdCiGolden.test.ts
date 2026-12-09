// DES-049 guard for the class-identity trial versions themselves (team A review 2026-12-08: "keep ci1 and its replays bit-for-bit",
// "show that the replay hash really covers w.ci").
//   ci1: 18 bot-played runs (3 rulesets x knight / ranger / mage x a normal start and a boss start, 1 minute each), recorded by
//        tools/qa/class-id-ci-golden.ts at 71a3549 (the code team A reviewed) BEFORE ci2 and its rule existed.
//   ci2: the same, recorded with the first ci2 code. A later change of the sim = a ci3, never a new recording of these.
// The recorded input logs are replayed on the current code: same events and same whole state on every tick. On these rulesets the
// digest also takes the class state `w.ci` (tests/ninjaDigest.ts); the last tests show that it does.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { tuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { fnv } from './rulesetDigest.ts';
import { runNinjaCase, type GoldenCase, type GoldenResult } from './ninjaDigest.ts';

type Fixture = { generatedAt: string; tuningHash: Record<string, string>; cases: (GoldenCase & { expect: GoldenResult })[] };
const load = (v: string) => JSON.parse(fs.readFileSync(new URL(`./fixtures/class-id-${v}-golden.json`, import.meta.url), 'utf8')) as Fixture;

describe.each(['ci1', 'ci2'])('class-identity trial version %s replays as recorded', (v) => {
  const golden = load(v);
  it('the fixture covers its three rulesets, 6 cases each', () => {
    expect(Object.keys(golden.tuningHash)).toEqual([`ninja-roam-3-${v}`, `ninja-stage2-3-${v}`, `ninja-windleaf-2-${v}`]);
    for (const r of Object.keys(golden.tuningHash)) expect(golden.cases.filter((c) => c.ruleset === r).length, r).toBe(6);
  });
  it.each(Object.keys(golden.tuningHash))('%s: the tuning hash is the recorded one', (r) => {
    expect(tuningHash(r as Ruleset)).toBe(golden.tuningHash[r]);
  });
  it.each(golden.cases.map((c) => [c.id, c] as const))('%s: whole-state digest (with w.ci) and summary are identical', (_id, c) => {
    expect(runNinjaCase(c)).toEqual(c.expect);
  });
});

describe('the replay digest covers the class state w.ci', () => {
  const ci1 = load('ci1'), ci2 = load('ci2');
  it('ci1 and ci2 have different tuning hashes for the same stage', () => {
    for (const r of Object.keys(ci1.tuningHash)) expect(ci2.tuningHash[r.replace('ci1', 'ci2')]).not.toBe(ci1.tuningHash[r]);
  });
  /** the digest of a run in which `poke` may change w.ci before one tick. Events are left OUT here, so only the state can tell. */
  function stateDigest(c: GoldenCase, poke?: (w: NinjaWorld, tick: number) => void): { h: string; ciSeen: boolean } {
    const w = createWorld(c.seed, c.variant, c.ruleset) as NinjaWorld; let h = 0x811c9dc5, t = 0, ciSeen = false;
    for (const inp of InputLog.iterate(c.log)) { poke?.(w, t++); w.step(inp); h = fnv(JSON.stringify([w.ci, w.ps, w.ns]), h); ciSeen ||= w.ci.wards > 0 || w.ci.trail !== null; if (w.finished) break; }
    return { h: h.toString(16), ciSeen };
  }
  it('a ward that the inputs did not earn changes the digest of a recorded knight run, even when it changes no event and no other state', () => {
    const c = ci2.cases.find((x) => x.id === 'ninja-roam-3-ci2/knight/boss')!;
    const plain = runNinjaCase(c);
    expect(plain).toEqual(c.expect);
    // the same log, but one ward is slipped in for the very last tick: too late to be spent, so events and `ns` are what they were
    const last = c.expect.ticks - 1;
    const w = createWorld(c.seed, c.variant, c.ruleset) as NinjaWorld; let h = 0x811c9dc5, t = 0;
    const ev: string[] = [];
    for (const inp of InputLog.iterate(c.log)) {
      if (t === last) { w.ci.wards = 1; w.ci.wardUntil = w.tick + 1000; }
      const e = JSON.stringify(w.step(inp)); ev.push(e); h = fnv(e, h);
      h = fnv(JSON.stringify([w.ci, ...JSON.parse(JSON.stringify([w.actors.map((a) => [a.id, a.kind, a.x, a.z, a.fx, a.fz, a.hp, a.alive, a.active, a.state, a.st, a.atk, a.travel, a.hitDone, a.flinch]), w.ps, w.ns, w.tele.map((x) => [x.id, x.owner, x.atk.id, x.shape, x.x, x.z, x.dx, x.dz, x.r, x.w, x.t, x.total]), w.pillars.map((p) => p.alive), w.gates, w.bossStarted, w.phase, w.bossNext, w.checkpoint, w.stats, w.finished, w.victory]))]), h);
      t++; if (w.finished) break;
    }
    expect(t).toBe(c.expect.ticks);
    expect(ev.some((e) => e.includes('class-ward'))).toBe(false); // nothing in the events gives the forged ward away
    expect(h.toString(16)).not.toBe(plain.digest); // only the state part of the digest can, and it does
  });
  it('the ranger\'s mark is in it too: the recorded ranger runs really set marks, and dropping one silently changes the state digest', () => {
    const c = ci2.cases.find((x) => x.id === 'ninja-roam-3-ci2/ranger/boss')!;
    const a = stateDigest(c);
    expect(a.ciSeen).toBe(true);
    let poked = false;
    const b = stateDigest(c, (w) => { if (!poked && w.ci.trail) { w.ci.trail = null; poked = true; } });
    expect(poked).toBe(true);
    expect(b.h).not.toBe(a.h);
  });
  it('on a ruleset without a kit the digest is the old one (w.ci is not appended there)', () => {
    const c: GoldenCase = { ...ci2.cases.find((x) => x.id === 'ninja-roam-3-ci2/mage/boss')!, ruleset: 'ninja-roam-2' as Ruleset };
    const w = createWorld(c.seed, c.variant, c.ruleset) as NinjaWorld;
    expect(w.ciKit).toBeNull();
    expect(runNinjaCase({ ...c, ruleset: 'ninja-roam-3-ci2' as Ruleset }).digest).toBe(runNinjaCase(c).digest); // the mage has no kit: same run, same digest
  });
});
