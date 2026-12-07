// start screen v2 + loading screen (owner mockup 2026-12-07): the loading screen's stage names are the levels' own names, the % only
// goes up and reaches 100 % only when every real part is done, and the new look keeps clear of the warning colours.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { STAGE_LABEL, stageLabel, LoadProgress, LOAD_WEIGHTS, TIPS } from '../src/ui/titleV2.ts';
import { NINJA_LEVEL, NINJA_HUNT_LEVEL, NINJA_HUNT_PACK_LEVEL } from '../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_LEVEL, NINJA_STAGE2_FROST_LEVEL, NINJA_STAGE2_FROST_PACK_LEVEL } from '../shared/data/ninjaStage2.ts';
import { NINJA_STAGE3_LEVEL } from '../shared/data/ninjaStage3.ts';
import { NINJA_STAGE4_LEVEL } from '../shared/data/ninjaStage4.ts';
import { NINJA_STAGE5_LEVEL } from '../shared/data/ninjaStage5.ts';
import { NINJA_WINDLEAF_LEVEL, NINJA_WINDLEAF_PACK_LEVEL } from '../shared/data/ninjaWindleaf.ts';
import { NINJA_RULESETS, stageRuleset } from '../shared/sim/ruleset.ts';

describe('loading screen stage names', () => {
  it('every ninja ruleset has a label, and each name is the level nameTh the game shows in play', () => {
    const levels: Record<string, string> = {
      'ninja-roam-1': NINJA_LEVEL.nameTh, 'ninja-roam-2': NINJA_HUNT_LEVEL.nameTh, 'ninja-stage2-1': NINJA_STAGE2_LEVEL.nameTh,
      'ninja-stage2-2': NINJA_STAGE2_FROST_LEVEL.nameTh, 'ninja-stage3-1': NINJA_STAGE3_LEVEL.nameTh, 'ninja-stage4-1': NINJA_STAGE4_LEVEL.nameTh,
      'ninja-stage5-1': NINJA_STAGE5_LEVEL.nameTh, 'ninja-windleaf-1': NINJA_WINDLEAF_LEVEL.nameTh,
      'ninja-roam-3': NINJA_HUNT_PACK_LEVEL.nameTh, 'ninja-stage2-3': NINJA_STAGE2_FROST_PACK_LEVEL.nameTh, 'ninja-windleaf-2': NINJA_WINDLEAF_PACK_LEVEL.nameTh,
    };
    for (const r of NINJA_RULESETS) { const s = stageRuleset(r); expect(STAGE_LABEL[s], r).toBeDefined(); expect(stageLabel(r).name, r).toBe(levels[s]); } // DES-049: a class-identity ruleset shows its stage's label
    expect(stageLabel('ninja-roam-2').no).toBe('ด่าน 1');
    expect(stageLabel('unknown').name).toBe(NINJA_LEVEL.nameTh);
  });
  it('tips are the how-to page wording (non-empty, Thai, "ทิป:" first)', () => {
    expect(TIPS.length).toBeGreaterThan(1);
    for (const t of TIPS) expect(t.startsWith('ทิป: ')).toBe(true);
  });
});

describe('LoadProgress (the loading %)', () => {
  it('follows the reported parts, never goes back, and is 100 % only when all are done', () => {
    const seen: number[] = [];
    const p = new LoadProgress({ ...LOAD_WEIGHTS }, (v) => seen.push(v));
    p.set('mon', 0.5); p.set('rest', 1); p.set('mon', 0.2); // a lower report never moves it back
    const mid = p.value;
    expect(mid).toBeGreaterThan(0); expect(mid).toBeLessThan(1);
    p.skip('hero', 'world', 'level'); p.set('mon', 1);
    expect(p.value).toBeLessThan(1); // the first drawn frame is still missing
    p.set('frame', 1);
    expect(p.value).toBeCloseTo(1, 9);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1]);
  });
  it('unknown parts and out-of-range values are ignored / clamped', () => {
    const p = new LoadProgress({ a: 1, b: 1 }, () => {});
    p.set('zzz', 1); expect(p.value).toBe(0);
    p.set('a', 7); expect(p.value).toBeCloseTo(0.5, 9);
    p.set('b', -3); expect(p.value).toBeCloseTo(0.5, 9);
  });
});

describe('the v2 look keeps clear of the warning colours', () => {
  it('no #FF7A1A / #FF3355 in the v2 stylesheet, the module or the page', () => {
    for (const f of ['../src/ui/titleV2.css', '../src/ui/titleV2.ts', '../index.html']) {
      const s = readFileSync(new URL(f, import.meta.url), 'utf8').toLowerCase();
      expect(s.includes('#ff7a1a'), f).toBe(false); expect(s.includes('#ff3355'), f).toBe(false);
    }
  });
});
