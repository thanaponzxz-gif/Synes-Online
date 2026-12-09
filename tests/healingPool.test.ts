// The spring checkpoint's new look (owner 2026-12-07 "Keep, new look", src/render/healingPool.ts): a pool of water in a ring of
// stones instead of the kit's glowing lumen disc with crystals (it read as a warp). Render only: the sim's spring is unchanged.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { POOL } from '../src/render/healingPool.ts';
import { NINJA_RULESETS, levelFor } from '../shared/sim/ruleset.ts';
import { FOREST_SOUTH } from '../src/render/forest.ts';

describe('the spring pool', () => {
  it('fits the stone basin the forest keeps clear (plants keep off r 1.7, the trodden ground is 2.0)', () => {
    const outer = POOL.stoneR + 0.08 + 0.25 * 1.35; // the farthest stone edge (jitter + the largest stretched stone)
    expect(outer).toBeLessThanOrEqual(1.7);
    expect(POOL.water).toBeLessThan(POOL.stoneR);
    expect(FOREST_SOUTH.springClear).toBeGreaterThanOrEqual(1.7);
  });
  it('sits inside the sim\'s spring circle on every ninja stage (the refill area is unchanged)', () => {
    for (const r of NINJA_RULESETS) expect(POOL.stoneR, r).toBeLessThan(levelFor(r).spring.r);
  });
  it('no light ring, no crystal, nothing floating: no lumen colour, no crystal geometry, no warning colour', () => {
    const src = readFileSync('src/render/healingPool.ts', 'utf8').replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/5cf2e6|a78bfa|Octahedron|ConeGeometry|crystal/i);
    expect(src).not.toMatch(/ff7a1a|ff3355/i);
  });
  it('view.ts uses it on the ninja stages only, and ?spring=old brings back the kit prop', () => {
    const v = readFileSync('src/render/view.ts', 'utf8');
    expect(v).toMatch(/isNinja\(world\.ruleset\) && this\.flags\.get\('spring'\) !== 'old' \? makeHealingPool\(\)/);
  });
});
