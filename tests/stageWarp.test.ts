// Owner 2026-12-07 ("เอาไปไว้หลังบอสตาย ให้มีวาปขึ้นมาเพื่อไปด่าน2", "เข้าวาปแล้วมีให้เลือกไปต่อหรือกลับเมือง"): the warp gate after the stage 1
// boss and its card (on to stage 2 / back to the camp) (src/stageWarp.ts, src/render/warpGate.ts, main.ts). Client only: these check the pure helpers, that the hero can really walk into the gate with the
// sim's own movement, that the walk after the win animates the legs again, and that the gate keeps to the palette.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WARP_TO, WarpTrigger, warpFor, warpSpot, insideWarp, warpUrl, arrivedByWarp, withoutWarp, WARP_ENTER_R } from '../src/stageWarp.ts';
const WARP_FROM = Object.keys(WARP_TO) as Ruleset[];
import { NINJA_RULESETS, NINJA_HUNT_RULESET, NINJA_RULESET, levelFor, type Ruleset } from '../shared/sim/ruleset.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { AXIS, NO_INPUT, type TickInput } from '../shared/sim/input.ts';
import { HeroAnimator, heroTick, type AnimPlan } from '../src/seyrin/animPlan.ts';
import { Bot } from './bot.ts';

describe('which stages open the warp', () => {
  it('stage 1 only (the hunt = the /seyrin/ default, and ?hunt=0); never stage 2 (no stage 3 number yet) or the graybox stages', () => {
    expect([...WARP_FROM].sort()).toEqual([NINJA_HUNT_RULESET, NINJA_RULESET].sort());
    for (const r of NINJA_RULESETS) expect(!!warpFor(r), r).toBe(r === NINJA_HUNT_RULESET || r === NINJA_RULESET);
    for (const r of ['combat-1', 'combat-2', 'roam-1'] as Ruleset[]) expect(warpFor(r)).toBeNull();
    const t = warpFor(NINJA_HUNT_RULESET)!;
    expect(t.next).toMatchObject({ kind: 'stage', ruleset: 'ninja-stage2-2', query: { stage: '2' } });
    expect(t.back.kind).toBe('camp');
  });
  it('the destinations are data: every stage destination opens a known ninja stage, every label is set', () => {
    for (const [r, d] of Object.entries(WARP_TO)) for (const x of [d!.next, d!.back]) {
      expect(x.label.length, r).toBeGreaterThan(0);
      if (x.kind === 'stage') { expect(NINJA_RULESETS as readonly string[], r).toContain(x.ruleset); expect(x.ruleset).not.toBe(r); expect(levelFor(x.ruleset).nameTh).toBeTruthy(); }
    }
  });
});

describe('the gate opens its card when the hero walks in', () => {
  it('once per entry: after ✕ it opens again only after the hero stepped out and back in; never before it has risen', () => {
    const t = new WarpTrigger(false);
    expect(t.step(true, false, false)).toBe(false); // not risen yet
    expect(t.step(true, true, false)).toBe(true); // in: the card opens
    expect(t.step(true, true, true)).toBe(false); // open
    expect(t.step(true, true, false)).toBe(false); // ✕ closed it, still standing in the gate: nothing
    expect(t.step(false, true, false)).toBe(false); // stepped out
    expect(t.step(true, true, false)).toBe(true); // and back in
  });
  it('a hero already standing in the gate when it opens has to step out first', () => {
    const t = new WarpTrigger(true);
    expect(t.step(true, true, false)).toBe(false);
    expect(t.step(false, true, false)).toBe(false);
    expect(t.step(true, true, false)).toBe(true);
  });
});

describe('the gate spot', () => {
  it.each(WARP_FROM)('%s: the boss start spot, on open ground, clear of every pillar and obstacle', (r) => {
    const L = levelFor(r), s = warpSpot(L);
    expect(s).toEqual({ x: L.boss.x, z: L.boss.z });
    for (const p of L.pillars ?? []) expect(Math.hypot(p.x - s.x, p.z - s.z) - p.r, 'pillar').toBeGreaterThan(1.45 + 1);
    for (const o of L.obstacles ?? []) expect(Math.hypot(o.x - s.x, o.z - s.z) - o.r, 'obstacle').toBeGreaterThan(1.45);
    const w = createWorld(1, { dodgeCdTicks: 17, start: 'boss' }, r) as NinjaWorld;
    expect((w as unknown as { walkableAt(x: number, z: number, r: number): boolean }).walkableAt(s.x, s.z, w.player.r)).toBe(true);
  });
  it('inside = within WARP_ENTER_R of the centre', () => {
    const s = { x: -2, z: -80 };
    expect(insideWarp(-2, -80, s)).toBe(true);
    expect(insideWarp(-2 + WARP_ENTER_R - 0.01, -80, s)).toBe(true);
    expect(insideWarp(-2 + WARP_ENTER_R + 0.01, -80, s)).toBe(false);
  });
  it('a hero standing anywhere in the arena walks into it with the stick (the sim\'s own movement: pillars and walls push as in play)', () => {
    for (const r of WARP_FROM) {
      const w = createWorld(2, { dodgeCdTicks: 17, start: 'boss' }, r) as NinjaWorld, bot = new Bot(1);
      for (let i = 0; i < 3000 && !w.bossStarted; i++) w.step(bot.think(w));
      const s = warpSpot(w.level), mv = (w as unknown as { movePlayer(i: TickInput, now: number): void }).movePlayer.bind(w), p = w.player;
      for (const [sx, sz] of [[-8, -72], [4, -74], [-2, -68], [-9.5, -80], [3, -84]]) {
        p.x = sx; p.z = sz;
        let k = 0;
        for (; k < 300 && !insideWarp(p.x, p.z, s); k++) { const dx = s.x - p.x, dz = s.z - p.z, l = Math.hypot(dx, dz); mv({ ...NO_INPUT, mx: Math.round((dx / l) * AXIS), mz: Math.round((dz / l) * AXIS) }, w.tick); }
        expect(insideWarp(p.x, p.z, s), `${r} from ${sx},${sz}`).toBe(true);
      }
    }
  });
});

describe('the stage 2 address', () => {
  it('same page and settings, stage 2, the class, warp=1; drops the stage 1 test start and the hunt switch', () => {
    const u = new URL(warpUrl('https://example.test/Synes-Online/seyrin/?offline&q=low&hunt=0&start=boss&seed=3', 'knight', warpFor(NINJA_HUNT_RULESET)!.next));
    expect(u.pathname).toBe('/Synes-Online/seyrin/');
    expect(u.searchParams.get('stage')).toBe('2');
    expect(u.searchParams.get('player')).toBe('knight');
    expect(u.searchParams.get('warp')).toBe('1');
    expect(u.searchParams.has('hunt')).toBe(false);
    expect(u.searchParams.has('start')).toBe(false);
    expect(u.searchParams.has('offline')).toBe(true);
    expect(u.searchParams.get('q')).toBe('low');
    expect(arrivedByWarp(u.searchParams)).toBe(true);
    expect(new URL(withoutWarp(u.toString())).searchParams.has('warp')).toBe(false);
  });
  it('no class known: the page\'s own pick (no player param)', () => {
    expect(new URL(warpUrl('https://example.test/?stage=1', undefined, warpFor(NINJA_RULESET)!.next)).searchParams.has('player')).toBe(false);
  });
});

describe('the walk to the gate animates the legs (src/seyrin/animPlan.ts)', () => {
  const W = (p: AnimPlan, clip: string) => p.lower.filter((c) => c.clip === clip).reduce((s, c) => s + c.weight, 0);
  it('after the victory clip the stance stays ready while won; with postRunWalk set the legs walk again', () => {
    const an = new HeroAnimator(), t = (tick: number, x: number, won: boolean) => ({ tick, x, z: 0, fx: 1, fz: 0, action: null, down: false, hurt: false, won });
    for (let k = 0; k < 10; k++) an.observe(t(k, 0, false));
    an.observe(t(10, 0, true));
    let x = 0;
    for (let k = 11; k < 80; k++) { x += 4 / 30; an.observe(t(k, x, true)); } // moved while won: no walking (team A Q1 stays)
    expect(W(an.sample(79), 'walk') + W(an.sample(79), 'run')).toBe(0);
    for (let k = 80; k < 110; k++) { x += 4 / 30; an.observe(t(k, x, false)); } // the warp walk: won is false again
    expect(W(an.sample(109), 'walk') + W(an.sample(109), 'run')).toBeGreaterThan(0.9);
  });
  it('heroTick reports won = false only when the client set postRunWalk on a won world', () => {
    const w = createWorld(1, undefined, NINJA_HUNT_RULESET) as NinjaWorld;
    (w as unknown as { victory: boolean }).victory = true;
    expect(heroTick(w, []).won).toBe(true);
    (w as unknown as { postRunWalk: boolean }).postRunWalk = true;
    expect(heroTick(w, []).won).toBe(false);
  });
});

describe('the gate and its button keep to the palette', () => {
  it('lumen / violet / gold only; never the reserved warning orange #FF7A1A or red #FF3355', () => {
    const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); // the comments name the reserved colours to forbid them
    const src = code(readFileSync('src/render/warpGate.ts', 'utf8')) + code(readFileSync('src/style.css', 'utf8')).split('\n').filter((l) => /warp/i.test(l)).join('\n');
    expect(src).not.toMatch(/ff7a1a|ff3355|255,\s*122,\s*26|255,\s*51,\s*85/i);
    expect(src).toMatch(/5cf2e6/i); expect(src).toMatch(/a78bfa/i); expect(src).toMatch(/ffc857/i);
  });
});
