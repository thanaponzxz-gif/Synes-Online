// Owner 2026-12-07 ("เอาไปไว้หลังบอสตาย ให้มีวาปขึ้นมาเพื่อไปด่าน2", "เข้าวาปแล้วมีให้เลือกไปต่อหรือกลับเมือง"): the warp gate after the stage 1
// boss and its card (on to stage 2 / back to the camp) (src/stageWarp.ts, src/render/warpGate.ts, main.ts). Client only: these check the pure helpers, that the hero can really walk into the gate with the
// sim's own movement, that the walk after the win animates the legs again, and that the gate keeps to the palette.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WARP_TO, STAGE, WarpTrigger, warpTo, hasWarp, warpText, warpSpot, insideWarp, warpUrl, arrivedByWarp, withoutWarp, WARP_ENTER_R, WARP_REARM_R, type StageKey } from '../src/stageWarp.ts';
const WARP_FROM = Object.keys(WARP_TO) as Ruleset[];
import { NINJA_RULESETS, NINJA_HUNT_RULESET, NINJA_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_WINDLEAF_RULESET, levelFor, tuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { AXIS, NO_INPUT, type TickInput } from '../shared/sim/input.ts';
import { HeroAnimator, heroTick, type AnimPlan } from '../src/seyrin/animPlan.ts';
import { warpGateGeometry, postShade, WARP_FRAME } from '../src/render/warpGate.ts';
import { Color, SRGBColorSpace } from 'three';
import { Bot } from './bot.ts';

describe('the route (DES-050 §3: meadow -> frost -> wind-leaf -> end of the demo route)', () => {
  it('which bosses leave a warp and where "ไปต่อ" leads; never the graybox stages or the Wayfarer rulesets', () => {
    expect(warpTo(NINJA_HUNT_RULESET)).toBe('frost');
    expect(warpTo(NINJA_RULESET)).toBe('frost');
    expect(warpTo(NINJA_STAGE2_FROST_RULESET)).toBe('windleaf');
    expect(warpTo(NINJA_WINDLEAF_RULESET)).toBeNull();
    expect(hasWarp(NINJA_WINDLEAF_RULESET)).toBe(true); // the card still opens there (only the way back)
    for (const r of ['ninja-stage2-1', 'ninja-stage3-1', 'ninja-stage4-1', 'ninja-stage5-1', 'combat-1', 'combat-2', 'roam-1'] as Ruleset[]) { expect(hasWarp(r), r).toBe(false); expect(warpTo(r)).toBeNull(); }
  });
  it("the stage keys are the hub lane's (DES-050 §6) and each one opens its ruleset with its level's own name", () => {
    expect(Object.keys(STAGE).sort()).toEqual(['frost', 'meadow', 'windleaf']);
    for (const [k, v] of Object.entries(STAGE)) { expect(NINJA_RULESETS as readonly string[], k).toContain(v.ruleset); expect(v.nameTh, k).toBe(levelFor(v.ruleset).nameTh); }
    for (const r of WARP_FROM) { const k = warpTo(r); if (k) expect(STAGE[k].ruleset).not.toBe(r); }
  });
  it('the route is flow data only: no level data or tuning hash changed (DES-050 §7)', () => {
    for (const r of NINJA_RULESETS) expect('warpTo' in (levelFor(r) as object), r).toBe(false);
    expect(typeof tuningHash(NINJA_HUNT_RULESET)).toBe('string');
  });
  it('the card words: "ไปต่อ · <stage>", "ครบเส้นทางเดโมแล้ว" at the end, "กลับเมือง" with the hub and "กลับแคมป์" without', () => {
    const t = warpText(NINJA_HUNT_RULESET, false);
    expect(t).toMatchObject({ button: 'ไปที่วาป', title: 'เลือกเส้นทาง', next: 'ไปต่อ · ทะเลสาบผลึกเยือกแข็ง', nextOff: null, back: 'กลับแคมป์', results: 'ผลรัน', colour: 'violet' });
    expect(warpText(NINJA_HUNT_RULESET, true).back).toBe('กลับเมือง');
    expect(warpText(NINJA_STAGE2_FROST_RULESET, true)).toMatchObject({ next: 'ไปต่อ · ป่าใบลมผลึก', colour: 'gold' });
    expect(warpText(NINJA_WINDLEAF_RULESET, true)).toMatchObject({ next: 'ไปต่อ', nextOff: 'ครบเส้นทางเดโมแล้ว', back: 'กลับเมือง', colour: 'lumen' });
  });
  it("team A 2026-12-08 §2: the gate's name + sign per destination, and the walk prompt", () => {
    expect(warpText(NINJA_HUNT_RULESET, false)).toMatchObject({ plate: 'วาป · ทะเลสาบผลึกเยือกแข็ง', mark: 'snow', walkHint: 'เดินเข้าประตูวาป แล้วเลือกไปต่อหรือกลับแคมป์' });
    expect(warpText(NINJA_STAGE2_FROST_RULESET, false)).toMatchObject({ plate: 'วาป · ป่าใบลมผลึก', mark: 'leaf' });
    expect(warpText(NINJA_WINDLEAF_RULESET, false)).toMatchObject({ plate: 'วาป · กลับแคมป์', mark: 'camp' });
    expect(warpText(NINJA_WINDLEAF_RULESET, true)).toMatchObject({ plate: 'วาป · กลับเมือง', walkHint: 'เดินเข้าประตูวาป แล้วเลือกไปต่อหรือกลับเมือง' });
  });
});

describe('the gate: the town warps language (team A 2026-12-09 A7), inside the hub budget (DES-050: warps + labels <= 2 calls / 2,000 tris)', () => {
  it.each([['violet', 'snow'], ['gold', 'leaf'], ['lumen', 'camp']] as const)('%s + %s: an upright open arch 1.4 x 2.2 m with its sign above; frame + veil = 2 meshes, under 2,000 tris', (colour, sign) => {
    const { frame, veil } = warpGateGeometry(colour, sign), tris = (frame.getAttribute('position').count + veil.getAttribute('position').count) / 3;
    expect(tris).toBeLessThan(2000);
    frame.computeBoundingBox(); const b = frame.boundingBox!;
    expect(b.max.x - b.min.x).toBeCloseTo(WARP_FRAME.w, 1); // 1.4 m wide
    expect(b.min.y).toBeGreaterThanOrEqual(-1e-6); // its foot on the ground, nothing below
    expect(b.max.y).toBeGreaterThan(WARP_FRAME.h); // the sign over the 2.2 m arch
    veil.computeBoundingBox(); const v = veil.boundingBox!;
    expect(v.max.y).toBeLessThanOrEqual(WARP_FRAME.h + 1e-6); // the veil stays inside the opening (no base, no fill below or around)
    expect(v.max.z - v.min.z).toBeLessThan(1e-6); // upright, flat: never lying on the ground
    const a = veil.getAttribute('color') as unknown as { count: number; getW(i: number): number };
    let maxA = 0; for (let i = 0; i < a.count; i++) maxA = Math.max(maxA, a.getW(i));
    expect(maxA).toBeLessThanOrEqual(0.2 + 1e-6); // A3: alpha <= 0.20
  });
  it('the posts keep the destination hue (gold never drifts into the reserved orange band 9-39 deg); no ring, sprite or point in the gate', () => {
    for (const hex of [0x5cf2e6, 0xa78bfa, 0xffc857]) { const h = { h: 0, s: 0, l: 0 }; postShade(new Color(hex)).getHSL(h, SRGBColorSpace); const deg = h.h * 360; expect(deg < 9 || deg > 39).toBe(true); }
    const src = readFileSync('src/render/warpGate.ts', 'utf8').replace(/\/\/.*$/gm, '');
    expect(src.match(/new Mesh\(/g)?.length).toBe(2);
    expect(src.match(/forceSinglePass: true/g)?.length).toBe(2); // transparent + DoubleSide would draw each mesh twice (4 calls)
    expect(src).not.toMatch(/Sprite|Points|RingGeometry|CircleGeometry|PointLight|SpotLight/);
  });
});

describe('the gate opens its card (DES-050 §4: 1.0 m in, 1.5 m out before it opens again)', () => {
  const s = { x: 0, z: 0 };
  it('opens once per entry, never before it has risen or while the card is open', () => {
    const t = new WarpTrigger(0, 5, s);
    expect(t.step(0, 1.2, true, false)).toBe(false); // near, not in
    expect(t.step(0, 0.9, false, false)).toBe(false); // in, not risen
    expect(t.step(0, 0.9, true, false)).toBe(true); // in: open
    expect(t.step(0, 0.9, true, true)).toBe(false);
    expect(t.step(0, 0.5, true, false)).toBe(false); // ✕, still in
    expect(t.step(0, 1.4, true, false)).toBe(false); // out of the gate but not past 1.5 m
    expect(t.step(0, 0.5, true, false)).toBe(false); // back in: still not re-armed
    expect(t.step(0, 1.6, true, false)).toBe(false); // past 1.5 m: re-armed
    expect(t.step(0, 0.8, true, false)).toBe(true);
    expect(WARP_ENTER_R).toBe(1.0); expect(WARP_REARM_R).toBe(1.5);
  });
  it('a hero already standing at the gate when it rises has to step out first', () => {
    const t = new WarpTrigger(0, 0.3, s);
    expect(t.step(0, 0.3, true, false)).toBe(false);
    expect(t.step(0, 2, true, false)).toBe(false);
    expect(t.step(0, 0.3, true, false)).toBe(true);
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
      const T = w.level.boss.trigger, wk = (w as unknown as { walkableAt(x: number, z: number, r: number): boolean }).walkableAt.bind(w);
      const from = [[0, 0.65], [0.6, 0.3], [-0.6, 0.3], [0.55, -0.35], [-0.55, -0.35]].map(([fx, fz]) => [T.x + fx * T.r, T.z + fz * T.r]).filter(([x, z]) => wk(x, z, p.r) && Math.hypot(x - s.x, z - s.z) > 2.5);
      expect(from.length, r).toBeGreaterThanOrEqual(3);
      for (const [sx, sz] of from) {
        p.x = sx; p.z = sz;
        let k = 0;
        for (; k < 300 && !insideWarp(p.x, p.z, s); k++) { const dx = s.x - p.x, dz = s.z - p.z, l = Math.hypot(dx, dz); mv({ ...NO_INPUT, mx: Math.round((dx / l) * AXIS), mz: Math.round((dz / l) * AXIS) }, w.tick); }
        expect(insideWarp(p.x, p.z, s), `${r} from ${sx},${sz}`).toBe(true);
      }
    }
  });
});

describe("the next stage's page (no hub yet)", () => {
  it("same page and settings, the stage's query, the class, warp=1; drops the stage 1 test start and the hunt switch", () => {
    const u = new URL(warpUrl('https://example.test/Synes-Online/seyrin/?offline&q=low&hunt=0&start=boss&seed=3', 'knight', 'frost'));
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
    expect(new URL(warpUrl('https://example.test/?stage=2', 'mage', 'windleaf')).searchParams.get('stage')).toBe('windleaf');
    const meadow: StageKey = 'meadow';
    expect(new URL(warpUrl('https://example.test/?stage=2', undefined, meadow)).searchParams.has('stage')).toBe(false); // stage 1 = no stage param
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
