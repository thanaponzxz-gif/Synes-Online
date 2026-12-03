// `ninja-stage2-2` (DES-023 stage 2 frost lake): same graybox layout as `ninja-stage2-1`, its own level id and look data; the level
// is sound, a whole run can be won, and the server replay agrees.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { NINJA_RULESET, NINJA_STAGE2_RULESET, NINJA_STAGE2_FROST_RULESET, levelFor, enemiesFor, tuningHash, isNinja, parseRuleset } from '../shared/sim/ruleset.ts';
import type { Shape } from '../shared/data/level.ts';
import { Bot } from './bot.ts';

const L = levelFor(NINJA_STAGE2_FROST_RULESET), G = levelFor(NINJA_STAGE2_RULESET);
const inside = (s: Shape, x: number, z: number, r: number) => {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) <= s.r - r;
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) <= s.r - r;
};
const onGround = (x: number, z: number, r: number) => L.walkable.some((s) => inside(s, x, z, r));

export function frostBotRun(seed: number, start: 'normal' | 'boss' = 'normal', skill = 1, maxTicks = 30 * 60 * 10) {
  const w = createWorld(seed, { dodgeCdTicks: 17, start }, NINJA_STAGE2_FROST_RULESET) as NinjaWorld, bot = new Bot(skill), log = new InputLog();
  while (!w.finished && w.tick < maxTicks) { const i = bot.think(w); log.push(i); w.step(i); }
  return { w, log };
}

describe('stage 2 frost ruleset (ninja-stage2-2)', () => {
  it('is a ninja ruleset, a new version next to the graybox, with the stage 1 enemy numbers', () => {
    expect(isNinja(NINJA_STAGE2_FROST_RULESET)).toBe(true);
    expect(parseRuleset('ninja-stage2-2')).toBe('ninja-stage2-2');
    expect(parseRuleset('ninja-stage2-1')).toBe('ninja-stage2-1'); // the graybox stays playable / replayable
    const w = createWorld(1, undefined, NINJA_STAGE2_FROST_RULESET);
    expect(w).toBeInstanceOf(NinjaWorld);
    expect(w.level.id).toBe('frostglass-lake-graybox');
    expect(w.level.nameTh).toBe('ทะเลสาบผลึกเยือกแข็ง');
    expect(enemiesFor(NINJA_STAGE2_FROST_RULESET)).toBe(enemiesFor(NINJA_RULESET));
    expect(tuningHash(NINJA_STAGE2_FROST_RULESET)).not.toBe(tuningHash(NINJA_STAGE2_RULESET));
  });
  it('keeps the graybox layout: ground, gates, spawns, triggers, spring, boss, pillars and every collision circle', () => {
    for (const k of ['walkable', 'paths', 'gates', 'spawns', 'clearingTrigger', 'spring', 'boss', 'pillars', 'autoZones', 'start', 'bounds', 'roam'] as const) expect(L[k], k).toEqual(G[k]);
    expect(L.obstacles.map((o) => [o.x, o.z, o.r])).toEqual(G.obstacles.map((o) => [o.x, o.z, o.r]));
    // the look: snow pines only, ice crystals as cover on the lake and in the cave
    expect(L.obstacles.filter((o) => o.kind === 'tree').every((o) => o.model === 'tree_pine')).toBe(true);
    expect(L.obstacles.filter((o) => o.model === 'crystal_cluster').length).toBe(8);
    expect(G.obstacles.some((o) => o.model === 'tree_round')).toBe(true); // the graybox object itself is untouched
  });
  it('start, spawns, spring, boss and pillars stand on open ground, clear of scenery', () => {
    const E = enemiesFor(NINJA_STAGE2_FROST_RULESET);
    expect(onGround(L.start.x, L.start.z, 0.42)).toBe(true);
    for (const s of L.spawns) {
      const r = E[s.kind].radius;
      expect(onGround(s.x, s.z, r), `${s.kind} ${s.x},${s.z}`).toBe(true);
      for (const o of L.obstacles) expect(Math.hypot(s.x - o.x, s.z - o.z), `${s.x},${s.z} vs ${o.kind} ${o.x},${o.z}`).toBeGreaterThan(r + o.r);
    }
    expect(onGround(L.spring.x, L.spring.z, 0)).toBe(true);
    for (const p of [...L.pillars, L.boss]) expect(onGround(p.x, p.z, 0)).toBe(true);
  });
  it('the scripted player can walk it end to end and beat the boss', () => {
    const { w } = frostBotRun(1);
    expect(w.victory).toBe(true);
  });
  it('is deterministic, and the server replay of the log gives the same summary', () => {
    const a = frostBotRun(2);
    const v = replayRun(2, a.log.data, undefined, { dodgeCdTicks: 17, start: 'normal' }, NINJA_STAGE2_FROST_RULESET);
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(a.w.summary());
  });
});
