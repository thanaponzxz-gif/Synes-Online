// DES-023 guard: the stage 2 frost work (new ruleset `ninja-stage2-2`, Hymar boss) must not change any ninja ruleset that
// already existed: stage 1 (`ninja-roam-1`), the stage 2 graybox (`ninja-stage2-1`) and stages 3-5. The fixture was first made at
// da3e421 (the frost lane's old base); when the lane was merged (2026-12-04) it was made again on `main` ee4c030, before the merge,
// because main's own sim had moved on since (DES-036/037). So it proves the merge leaves main's five rulesets exactly as they were.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { replayRun } from '../shared/rules/validate.ts';
import { tuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { levelFingerprint } from './rulesetDigest.ts';
import { runNinjaCase, NINJA_GOLDEN_RULESETS, type GoldenCase, type GoldenResult } from './ninjaDigest.ts';

const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/ninja-golden.json', import.meta.url), 'utf8')) as {
  generatedAt: string; tuningHash: Record<string, string>; level: Record<string, string>; cases: (GoldenCase & { expect: GoldenResult })[];
};

describe('ninja rulesets that existed before DES-023 are unchanged', () => {
  it('the fixture covers all five of them, 4 cases each', () => {
    expect(Object.keys(golden.tuningHash)).toEqual(NINJA_GOLDEN_RULESETS);
    for (const r of NINJA_GOLDEN_RULESETS) expect(golden.cases.filter((c) => c.ruleset === r).length, r).toBe(4);
  });
  it.each(NINJA_GOLDEN_RULESETS)('%s: tuning hash and level data are the recorded ones', (r) => {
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
