// `ninja-windleaf-1` (ADR-022: the owner's stage 3 "ป่าใบลมผลึก" on its own layout, team B draft): the level is sound, its route
// differs from the DES-017 graybox that the frost lake uses, a whole run can be won, and the server replay agrees.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { NINJA_RULESET, NINJA_STAGE2_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_WINDLEAF_RULESET, levelFor, enemiesFor, tuningHash, isNinja, parseRuleset } from '../shared/sim/ruleset.ts';
import { WINDLEAF_ROUTE } from '../shared/data/ninjaWindleaf.ts';
import type { Shape } from '../shared/data/level.ts';
import { Bot } from './bot.ts';

const L = levelFor(NINJA_WINDLEAF_RULESET);
const inside = (s: Shape, x: number, z: number, r: number) => {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) <= s.r - r;
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) <= s.r - r;
};
const onGround = (x: number, z: number, r: number, shapes = L.walkable) => shapes.some((s) => inside(s, x, z, r));
const shape = (id: string) => L.walkable.find((s) => s.id === id)!;

export function windleafBotRun(seed: number, start: 'normal' | 'boss' = 'normal', skill = 1, maxTicks = 30 * 60 * 10) {
  const w = createWorld(seed, { dodgeCdTicks: 17, start }, NINJA_WINDLEAF_RULESET) as NinjaWorld, bot = new Bot(skill), log = new InputLog();
  while (!w.finished && w.tick < maxTicks) { const i = bot.think(w); log.push(i); w.step(i); }
  return { w, log };
}

describe('stage 3 windleaf ruleset (ninja-windleaf-1)', () => {
  it('is a ninja ruleset of its own, next to the graybox and the frost lake, with the stage 1 enemy numbers', () => {
    expect(isNinja(NINJA_WINDLEAF_RULESET)).toBe(true);
    expect(parseRuleset('ninja-windleaf-1')).toBe('ninja-windleaf-1');
    expect(parseRuleset('ninja-stage2-1')).toBe('ninja-stage2-1'); // the graybox stays playable / replayable
    const w = createWorld(1, undefined, NINJA_WINDLEAF_RULESET);
    expect(w).toBeInstanceOf(NinjaWorld);
    expect(w.level.id).toBe('windleaf-forest-1');
    expect(w.level.nameTh).toBe('ป่าใบลมผลึก');
    expect(enemiesFor(NINJA_WINDLEAF_RULESET)).toBe(enemiesFor(NINJA_RULESET));
    for (const r of [NINJA_STAGE2_RULESET, NINJA_STAGE2_FROST_RULESET]) expect(tuningHash(NINJA_WINDLEAF_RULESET)).not.toBe(tuningHash(r));
  });
  it('has the shapes and group the sim, Auto and the renderer look up', () => {
    for (const id of ['camp', 'clearing', 'approach', 'arenaEntry', 'arena', 'hollow']) expect(shape(id), id).toBeDefined();
    expect(shape('approach').gate).toBe('clearingExit');
    expect(shape('arenaEntry').gate).toBe('arenaEntry');
    expect(L.spawns.filter((s) => s.group === 'clearing').length).toBe(8);
    for (const z of L.autoZones) for (const id of z.shapes) expect(shape(id), `${z.id}: ${id}`).toBeDefined();
    expect(L.autoZones.flatMap((z) => z.shapes)).not.toContain('arena');
  });
  it('is a different layout from the DES-017 graybox (the frost lake): other places for the clearing, the spring and the arena', () => {
    const G = levelFor(NINJA_STAGE2_FROST_RULESET), far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    const c = shape('clearing'), gc = G.walkable.find((s) => s.id === 'clearing')!, a = shape('arena'), ga = G.walkable.find((s) => s.id === 'arena')!;
    if (c.type !== 'circle' || gc.type !== 'circle' || a.type !== 'circle' || ga.type !== 'circle') throw new Error('circles');
    expect(far(c, gc)).toBeGreaterThan(3);
    expect(far(a, ga)).toBeGreaterThan(10);
    expect(far(L.spring, G.spring)).toBeGreaterThan(5);
    expect(L.walkable.map((s) => s.id)).not.toEqual(G.walkable.map((s) => s.id));
  });
  it('start, spawns, spring + its respawn spot, boss, pillars and the route stand on open ground, clear of scenery', () => {
    const E = enemiesFor(NINJA_WINDLEAF_RULESET);
    expect(onGround(L.start.x, L.start.z, 0.42)).toBe(true);
    for (const s of L.spawns) {
      const r = E[s.kind].radius;
      expect(onGround(s.x, s.z, r), `${s.kind} ${s.x},${s.z}`).toBe(true);
      for (const o of L.obstacles) expect(Math.hypot(s.x - o.x, s.z - o.z), `${s.x},${s.z} vs ${o.kind} ${o.x},${o.z}`).toBeGreaterThan(r + o.r);
    }
    expect(onGround(L.spring.x, L.spring.z, 0)).toBe(true);
    expect(onGround(L.spring.x, L.spring.z + 1.2, 0.42)).toBe(true); // the spring checkpoint (respawn) spot
    for (const p of [...L.pillars, L.boss]) expect(inside(shape('arena'), p.x, p.z, 1)).toBe(true);
    for (const [x, z] of WINDLEAF_ROUTE) expect(onGround(x, z, 0.42), `route ${x},${z}`).toBe(true);
    // the gates sit where their capsules leave the ground before them: gate A on the ring grove's rim, gate B on the arena's rim
    const gA = L.gates.find((g) => g.id === 'clearingExit')!, gB = L.gates.find((g) => g.id === 'arenaEntry')!, c = shape('clearing'), a = shape('arena');
    if (c.type !== 'circle' || a.type !== 'circle') throw new Error('circles');
    expect(Math.abs(Math.hypot(gA.x - c.x, gA.z - c.z) - c.r)).toBeLessThan(0.3);
    expect(Math.abs(Math.hypot(gB.x - a.x, gB.z - a.z) - a.r)).toBeLessThan(0.3);
    for (const g of [gA, gB]) expect(Math.abs(Math.hypot(g.dirx, g.dirz) - 1)).toBeLessThan(0.01);
  });
  it('the route never heads toward the camera: every leg runs north (−z) or across', () => {
    for (let i = 1; i < WINDLEAF_ROUTE.length; i++) expect(WINDLEAF_ROUTE[i][1], `leg ${i}`).toBeLessThanOrEqual(WINDLEAF_ROUTE[i - 1][1] + 0.5);
  });
  it('the scripted player can walk it end to end and beat the boss', () => {
    const { w } = windleafBotRun(1);
    expect(w.victory).toBe(true);
  });
  it('is deterministic, and the server replay of the log gives the same summary', () => {
    const a = windleafBotRun(2);
    const v = replayRun(2, a.log.data, undefined, { dodgeCdTicks: 17, start: 'normal' }, NINJA_WINDLEAF_RULESET);
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(a.w.summary());
  });
  it('the boss start (spring checkpoint) works on this layout', () => {
    const { w } = windleafBotRun(3, 'boss');
    expect(w.victory).toBe(true);
  });
});
