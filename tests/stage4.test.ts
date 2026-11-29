// `ninja-stage4-1` (DES-019 stage 4 graybox): the level is sound, a whole run can be won, and the server replay agrees.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { NINJA_RULESET, NINJA_STAGE4_RULESET, levelFor, enemiesFor, tuningHash, isNinja } from '../shared/sim/ruleset.ts';
import type { Shape } from '../shared/data/level.ts';
import { Bot } from './bot.ts';

const L = levelFor(NINJA_STAGE4_RULESET);
const inside = (s: Shape, x: number, z: number, r: number) => {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) <= s.r - r;
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) <= s.r - r;
};
const onGround = (x: number, z: number, r: number) => L.walkable.some((s) => inside(s, x, z, r));

function botRun(seed: number, start: 'normal' | 'boss' = 'normal') {
  const w = createWorld(seed, { dodgeCdTicks: 17, start }, NINJA_STAGE4_RULESET) as NinjaWorld, bot = new Bot(1), log = new InputLog();
  while (!w.finished && w.tick < 30 * 60 * 10) { const i = bot.think(w); log.push(i); w.step(i); }
  return { w, log };
}

describe('stage 4 graybox ruleset', () => {
  it('is a ninja ruleset with its own level and the stage 1 enemy numbers', () => {
    expect(isNinja(NINJA_STAGE4_RULESET)).toBe(true);
    const w = createWorld(1, undefined, NINJA_STAGE4_RULESET);
    expect(w).toBeInstanceOf(NinjaWorld);
    expect(w.level.id).toBe('goldbell-outskirts-graybox');
    expect(enemiesFor(NINJA_STAGE4_RULESET)).toBe(enemiesFor(NINJA_RULESET));
    expect(tuningHash(NINJA_STAGE4_RULESET)).not.toBe(tuningHash(NINJA_RULESET));
  });
  it('start, spawns, spring, boss and pillars stand on open ground, clear of scenery', () => {
    const E = enemiesFor(NINJA_STAGE4_RULESET);
    expect(onGround(L.start.x, L.start.z, 0.42)).toBe(true);
    for (const s of L.spawns) {
      const r = E[s.kind].radius;
      expect(onGround(s.x, s.z, r), `${s.kind} ${s.x},${s.z}`).toBe(true);
      for (const o of L.obstacles) expect(Math.hypot(s.x - o.x, s.z - o.z), `${s.x},${s.z} vs ${o.kind} ${o.x},${o.z}`).toBeGreaterThan(r + o.r);
    }
    expect(onGround(L.spring.x, L.spring.z, 0)).toBe(true);
    for (const p of [...L.pillars, L.boss]) expect(onGround(p.x, p.z, 0)).toBe(true);
    for (const id of ['camp', 'clearing', 'approach', 'arenaEntry', 'arena', 'wallRoadA']) expect(L.walkable.some((s) => s.id === id)).toBe(true);
    // every cliff boulder sits wholly outside the walkable ground (it must never poke into the trail)
    for (const o of L.obstacles) if (o.kind === 'rock' && o.r > 1) expect(L.walkable.some((w) => inside(w, o.x, o.z, -o.r - 0.29)), `${o.x},${o.z}`).toBe(false);
    for (const z of L.autoZones) for (const id of z.shapes) expect(L.walkable.some((s) => s.id === id), id).toBe(true);
  });
  it('the scripted player can walk it end to end and beat the boss', () => {
    const { w } = botRun(1);
    expect(w.victory).toBe(true);
  });
  it('is deterministic, and the server replay of the log gives the same summary', () => {
    const a = botRun(2);
    const v = replayRun(2, a.log.data, undefined, { dodgeCdTicks: 17, start: 'normal' }, NINJA_STAGE4_RULESET);
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(a.w.summary());
    expect(replayRun(2, a.log.data, undefined, { dodgeCdTicks: 17, start: 'normal' }, NINJA_RULESET).summary).not.toEqual(a.w.summary());
  });
});
