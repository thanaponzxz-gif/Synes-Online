// DES-043 guard: the pack leader work adds new rulesets (ninja-roam-3, ninja-stage2-3, ninja-windleaf-2) and must not change the three
// it builds on. tests/fixtures/pack-base-golden.json was made by tools/qa/pack-base-golden.ts at origin/main 96cbf75, before any DES-043
// change under shared/: tuning hash, level data, and a whole-state digest of every tick of 15 recorded runs (bots of three classes and
// random play, from the camp and from the boss checkpoint) must stay what they were.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { replayRun } from '../shared/rules/validate.ts';
import { tuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { levelFingerprint } from './rulesetDigest.ts';
import { runNinjaCase, type GoldenCase, type GoldenResult } from './ninjaDigest.ts';

const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/pack-base-golden.json', import.meta.url), 'utf8')) as {
  generatedAt: string; tuningHash: Record<string, string>; level: Record<string, string>; cases: (GoldenCase & { expect: GoldenResult })[];
};
const RS = ['ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1'];

describe('DES-043: the rulesets the pack leaders build on are unchanged', () => {
  it('the fixture covers ninja-roam-2, ninja-stage2-2 and ninja-windleaf-1, 5 cases each', () => {
    expect(Object.keys(golden.tuningHash)).toEqual(RS);
    for (const r of RS) expect(golden.cases.filter((c) => c.ruleset === r).length, r).toBe(5);
  });
  it.each(RS)('%s: tuning hash and level data are the recorded ones', (r) => {
    expect(tuningHash(r as Ruleset)).toBe(golden.tuningHash[r]);
    expect(levelFingerprint(r as Ruleset)).toBe(golden.level[r]);
  });
  it.each(golden.cases.map((c) => [c.id, c] as const))('%s: whole-state digest and summary are identical', (_id, c) => {
    expect(runNinjaCase(c)).toEqual(c.expect);
  });
  it('every case replays through the server path to the recorded summary', () => {
    for (const c of golden.cases) {
      const v = replayRun(c.seed, c.log, undefined, c.variant, c.ruleset);
      expect(v.ok, c.id).toBe(true);
      expect(v.summary, c.id).toEqual(c.expect.summary);
    }
  });
});
