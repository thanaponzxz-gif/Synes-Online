// DES-049 guard: the class-identity work (new rulesets `ninja-roam-3-ci1`, `ninja-stage2-3-ci1`, `ninja-windleaf-2-ci1`) must not
// change the stage rulesets they are built on. The fixture was made by tools/qa/class-id-golden.ts from an untouched copy of
// origin/main (94f8361) before any of this work: 24 bot-played runs (3 rulesets x knight / ranger / mage / rogue x a normal start and
// a boss start, 1 minute each). Here the recorded input logs are replayed on the current code: same events and same whole state on
// every tick. tests/ninjaGolden.test.ts guards the five older ninja rulesets the same way.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { tuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { runNinjaCase, type GoldenCase, type GoldenResult } from './ninjaDigest.ts';

const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/class-id-golden.json', import.meta.url), 'utf8')) as {
  generatedAt: string; tuningHash: Record<string, string>; cases: (GoldenCase & { expect: GoldenResult })[];
};

describe('the stage rulesets under the class-identity rulesets are unchanged', () => {
  it('the fixture covers the three of them, 8 cases each', () => {
    expect(Object.keys(golden.tuningHash)).toEqual(['ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1']);
    for (const r of Object.keys(golden.tuningHash)) expect(golden.cases.filter((c) => c.ruleset === r).length, r).toBe(8);
  });
  it.each(Object.keys(golden.tuningHash))('%s: the tuning hash is the recorded one', (r) => {
    expect(tuningHash(r as Ruleset)).toBe(golden.tuningHash[r]);
  });
  it.each(golden.cases.map((c) => [c.id, c] as const))('%s: whole-state digest and summary are identical', (_id, c) => {
    expect(runNinjaCase(c)).toEqual(c.expect);
  });
});
