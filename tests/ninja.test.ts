// `ninja-roam-1` (DES-007 rev 4 §3, §8.3-8.4): tick-exact rules. t0 = the tick that accepts a command; an action runs on
// local ticks [0, end); "hit at 5" means the step that simulates tick t0+5.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { lab, dummy, stunnedBoss, enemyHit, step, until, of, dealt, taken } from './ninjaLab.ts';
import { World } from '../shared/sim/world.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import { BTN } from '../shared/sim/input.ts';
import { DEFAULT_VARIANT } from '../shared/sim/variant.ts';
import { levelFor, enemiesFor, tuningHash, parseRuleset, rulesetFromQuery, NINJA_RULESET, RULESETS, ALL_RULESETS } from '../shared/sim/ruleset.ts';
import { segmentCrossesCircle, rayCircle, walkReach } from '../shared/sim/ninjaGeom.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Telegraph } from '../shared/sim/world.ts';
import type { LevelDef } from '../shared/data/level.ts';
import { TICK, NINJA } from '../shared/data/tuning.ts';
import { fingerprint } from './rulesetDigest.ts';

const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/ruleset-golden.json', import.meta.url), 'utf8'));
const x0 = -2, z0 = -76;
const A = BTN.ATTACK, D = BTN.DODGE, S1 = BTN.SKILL, S2 = BTN.SKILL2, S3 = BTN.SKILL3, ULT = BTN.ULT, P = BTN.POTION;

describe('the ruleset', () => {
  it('is a separate world: createWorld gives it, the plain World refuses it', () => {
    expect(NINJA_RULESET).toBe('ninja-roam-1');
    expect(ALL_RULESETS).toEqual([...RULESETS, 'ninja-roam-1', 'ninja-stage2-1', 'ninja-stage3-1', 'ninja-stage4-1', 'ninja-stage5-1', 'ninja-stage2-2', 'ninja-windleaf-1', 'ninja-roam-2', 'ninja-roam-3', 'ninja-stage2-3', 'ninja-windleaf-2', 'ninja-roam-3-ci1', 'ninja-stage2-3-ci1', 'ninja-windleaf-2-ci1', 'ninja-roam-3-ci2', 'ninja-stage2-3-ci2', 'ninja-windleaf-2-ci2']); // DES-049 trial version ci2 after the three ci1; DES-038 added ninja-roam-2 (stage 1 hunt); DES-043 the three pack-leader versions; DES-049 the three class-identity rulesets
    expect(parseRuleset('ninja-roam-1')).toBe('ninja-roam-1');
    expect(() => new World(1, { ...DEFAULT_VARIANT }, NINJA_RULESET)).toThrow(/createWorld/);
    const w = createWorld(1, { ...DEFAULT_VARIANT }, NINJA_RULESET);
    expect([w.player.maxHp, w.player.r]).toEqual([120, 0.42]);
    expect(createWorld(1, { ...DEFAULT_VARIANT }, 'combat-2').constructor).toBe(World);
  });
  it('is never what the published client picks', () => {
    for (const s of ['', 'roam=0', 'combo=A', 'combo=1', 'ninja=1', 'combo=ninja-roam-1']) expect(rulesetFromQuery(new URLSearchParams(s))).not.toBe(NINJA_RULESET);
  });
  it('plays on its own copy of the roam-1 level and enemy numbers taken at the implementation base', () => {
    expect(fingerprint(levelFor(NINJA_RULESET))).not.toBe(golden.level['roam-1']); // 2026-12-03 (owner): the ninja stage gained trail-side solid trees, so it is no longer the roam-1 layout recorded at the base
    expect(fingerprint(enemiesFor(NINJA_RULESET))).not.toBe(golden.enemies); // DES-034 (2026-12-03): the rush band is 1.84 m wide here, so the copy no longer equals the base numbers
    expect(levelFor(NINJA_RULESET)).not.toBe(levelFor('roam-1'));
    expect(enemiesFor(NINJA_RULESET)).not.toBe(enemiesFor('roam-1'));
  });
  it('has its own tuning hash', () => {
    expect(tuningHash(NINJA_RULESET)).toMatch(/^[0-9a-f]{16}$/);
    expect(new Set(ALL_RULESETS.map(tuningHash)).size).toBe(ALL_RULESETS.length);
    for (const r of RULESETS) expect(tuningHash(r), r).toBe(golden.tuningHash[r]);
  });
  it('shared/ never calls trig, random or the clock', () => {
    const files = fs.readdirSync(new URL('../shared/', import.meta.url), { recursive: true }).map(String).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(8);
    for (const f of files) {
      const code = fs.readFileSync(new URL(`../shared/${f.replace(/\\/g, '/')}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/Math\.(sin|cos|tan|atan2?|asin|acos|pow|random|exp|log|hypot)\b|Date\.|new Date|performance\.now/);
    }
  });
});

describe('combo 1-3', () => {
  it('hits on ticks 5 / 5 / 9, ends at 11 / 12 / 18, for 10 / 12 / 20', () => {
    const w = lab(), t = dummy(w, 'puffcap', 0, -2);
    const r = [...step(w, A)];
    r.push(...until(w, 4)); r.push(...step(w, A)); // buffered for the end of swing 1 (11 - 4 < 8)
    r.push(...until(w, 18)); r.push(...step(w, A)); // buffered for the end of swing 2 (23 - 18 < 8)
    r.push(...until(w, 50));
    expect(dealt(r)).toEqual([[5, t.id, 10], [16, t.id, 12], [32, t.id, 20]]);
    expect(of(r, 'action-start').map((x) => [x.tick, x.e.kind, x.e.step])).toEqual([[0, 'attack', 0], [11, 'attack', 1], [23, 'attack', 2]]);
    expect(w.ns.action).toBeNull();
    expect(of(r, 'swing')).toEqual([]); // the old Wayfarer swing event (and its VFX ranges) is never sent
  });
  it('buffers one press for 8 ticks only', () => {
    const early = lab(); dummy(early, 'puffcap', 0, -2);
    step(early, A); until(early, 3); step(early, A); // 11 - 3 = 8: too old
    expect(of(until(early, 30), 'action-start')).toEqual([]);
    const ok = lab(); dummy(ok, 'puffcap', 0, -2);
    step(ok, A); until(ok, 4); step(ok, A);
    expect(of(until(ok, 30), 'action-start').map((x) => [x.tick, x.e.step])).toEqual([[11, 1]]);
  });
  it('continues until end+18 and then starts over at swing 1', () => {
    for (const [at, want] of [[11 + 17, 1], [11 + 18, 0]]) {
      const w = lab(); dummy(w, 'puffcap', 0, -2);
      step(w, A); until(w, at);
      expect(of(step(w, A), 'action-start')[0].e.step, `press at ${at}`).toBe(want);
    }
  });
  it('after swing 3 the next press is swing 1 again', () => {
    const w = lab(); dummy(w, 'puffcap', 0, -2);
    step(w, A); until(w, 8); step(w, A); until(w, 19); step(w, A); until(w, 41);
    expect(of(step(w, A), 'action-start')[0].e.step).toBe(0);
  });
  it('range includes the target radius (1.9 + 0.55)', () => {
    for (const [d, hit] of [[2.445, true], [2.455, false]] as const) {
      const w = lab(); dummy(w, 'puffcap', 0, -d);
      step(w, A);
      expect(dealt(until(w, 12)).length, `d=${d}`).toBe(hit ? 1 : 0);
    }
  });
  it('a 60 degree half arc, ignored when the target touches (r + 0.6)', () => {
    for (const [deg, d, hit] of [[59.5, 2.0, true], [60.5, 2.0, false], [180, 1.14, true], [180, 1.17, false]] as const) {
      const w = lab(); dummy(w, 'puffcap', 0, -1.2); // the nearer, active one takes the aim: facing stays (0,-1)
      const rad = (deg * Math.PI) / 180;
      const side = dummy(w, 'puffcap', d * Math.sin(rad), -d * Math.cos(rad), { active: false });
      step(w, A);
      expect(dealt(until(w, 12)).some((h) => h[1] === side.id), `${deg}deg at ${d}`).toBe(hit);
    }
  });
  it('aims at the nearest enemy within 3.0 m, else the stick, else keeps facing, and never re-aims mid swing', () => {
    const w = lab(), near = dummy(w, 'puffcap', 3.4, 0); // 3.4 - 0.55 = 2.85 < 3.0
    step(w, A, 0, 1);
    expect([w.player.fx, w.player.fz]).toEqual([1, 0]);
    near.x = w.player.x; near.z = w.player.z + 2; step(w, 0, 0, 1);
    expect([w.player.fx, w.player.fz]).toEqual([1, 0]);
    const far = lab(); dummy(far, 'puffcap', 3.6, 0);
    step(far, A, 0, 1);
    expect([far.player.fx, far.player.fz]).toEqual([0, 1]);
    const none = lab();
    step(none, A);
    expect([none.player.fx, none.player.fz]).toEqual([0, -1]);
  });
  it('walks at 0.35 speed while swinging, with no lunge and no knockback', () => {
    const w = lab(), t = dummy(w, 'puffcap', 0, -2.2);
    step(w, A);
    expect([w.player.x, w.player.z]).toEqual([x0, z0]);
    step(w, 0, 1, 0);
    expect(w.player.x - x0).toBeCloseTo(5.2 * 0.35 * TICK, 9);
    const tz = t.z; until(w, 12);
    expect(t.z).toBe(tz);
  });
});

describe('dodge', () => {
  it('moves 0.4 m on ticks 0-8 (3.6 m), then is ready again at tick 24', () => {
    const w = lab();
    step(w, D);
    expect(w.player.z).toBeCloseTo(z0 - 0.4, 9);
    until(w, 30);
    expect(w.player.z).toBeCloseTo(z0 - 3.6, 9);
    const w2 = lab(); step(w2, D); until(w2, 23);
    expect(of(step(w2, D), 'dodge')).toEqual([]);
    step(w2);
    expect(of(step(w2, D), 'dodge').length).toBe(1);
  });
  it('keeps the old facing for ticks 0-8 (hold-start) while dashing where the stick points', () => {
    const w = lab();
    const [first] = of(step(w, D, 1, 0), 'dodge');
    expect(first.e).toMatchObject({ preFx: 0, preFz: -1, dashX: 1, dashZ: 0 });
    for (let i = 0; i < 8; i++) { step(w, 0, 0, 1); expect([w.player.fx, w.player.fz]).toEqual([0, -1]); }
    expect(w.player.x - x0).toBeCloseTo(3.6, 9);
    step(w, 0, 0, 1);
    expect([w.player.fx, w.player.fz]).toEqual([0, 1]);
  });
  it('is invulnerable on ticks 0-8 only', () => {
    for (const [k, hurt] of [[0, false], [8, false], [9, true]] as const) {
      const w = lab(); enemyHit(w, k, 7);
      const r = [...step(w, D), ...until(w, 12)];
      expect(taken(r).length, `k=${k}`).toBe(hurt ? 1 : 0);
    }
  });
  it('perfect only on ticks 0-2: one counter charge, no meter (DES-028), once per dodge, no cooldown refund', () => {
    const w = lab(); enemyHit(w, 2, 7); enemyHit(w, 2, 7); enemyHit(w, 4, 7);
    const r = [...step(w, D), ...until(w, 10)];
    expect(of(r, 'perfect').map((x) => x.tick)).toEqual([2]);
    expect(w.stats.perfect).toBe(1);
    expect(w.ns.meter).toBe(0);
    expect(w.ns.counterUntil).toBe(2 + 90);
    until(w, 23);
    expect(of(step(w, D), 'dodge')).toEqual([]); // still on the full 24-tick cooldown
    const late = lab(); enemyHit(late, 3, 7);
    expect(of([...step(late, D), ...until(late, 10)], 'perfect')).toEqual([]);
    expect([late.ns.meter, late.ns.counterUntil, taken(until(late, 11)).length]).toEqual([0, 0, 0]);
  });
});

describe('counterEcho (x1.5 on the first pulse that hits)', () => {
  const withCounter = () => { const w = lab(); w.ns.counterUntil = 90; return w; };
  it('boosts every target of that one pulse, then is spent', () => {
    const w = withCounter(), a = dummy(w, 'puffcap', 0, -2), b = dummy(w, 'puffcap', 0.6, -2.1, { active: false });
    step(w, A); const r = until(w, 5 + 1);
    expect(dealt(r)).toEqual([[5, a.id, 15], [5, b.id, 15]]);
    expect(of(r, 'hit').every((x) => x.e.counterApplied)).toBe(true);
    expect(w.ns.counterUntil).toBe(0);
    step(w, A); until(w, 11); expect(dealt(until(w, 20)).map((h) => h[2])).toEqual([12, 12]);
  });
  it('is kept by a miss and expires 90 ticks after it was earned', () => {
    const w = withCounter();
    step(w, A); until(w, 40);
    expect(w.ns.counterUntil).toBe(90);
    const t = dummy(w, 'puffcap', 0, -2);
    until(w, 84); expect(dealt([...step(w, A), ...until(w, 100)])).toEqual([[89, t.id, 15]]);
    const late = withCounter(); dummy(late, 'puffcap', 0, -2);
    until(late, 85); expect(dealt([...step(late, A), ...until(late, 100)]).map((h) => h[2])).toEqual([10]); // hit tick 90: gone
  });
  it('does not stack: a new perfect only restarts the 90 ticks', () => {
    const w = withCounter(); enemyHit(w, 31, 5);
    until(w, 30); step(w, D); step(w);
    expect(w.ns.counterUntil).toBe(31 + 90);
  });
});

describe('potion', () => {
  it('spends a charge at the start, heals 45 on tick 18 and ends at 19', () => {
    const w = lab(); w.player.hp = 50;
    step(w, P);
    expect(w.ns.potions).toBe(1);
    const r = until(w, 19);
    expect(of(r, 'heal').map((x) => [x.tick, x.e.amount])).toEqual([[18, 45]]);
    expect(w.player.hp).toBe(95);
    expect(w.ns.action?.kind).toBe('potion');
    step(w); expect(w.ns.action).toBeNull();
  });
  it('a dodge on tick 18 cancels before the heal and the charge is not returned', () => {
    const w = lab(); w.player.hp = 50;
    step(w, P); until(w, 18);
    const r = [...step(w, D), ...until(w, 30)];
    expect(of(r, 'heal')).toEqual([]);
    expect([w.player.hp, w.ns.potions]).toEqual([50, 1]);
  });
  it('walks at 0.4 while drinking; refused at full HP or with no charges', () => {
    const w = lab(); w.player.hp = 50;
    step(w, P); step(w, 0, 1, 0);
    expect(w.player.x - x0).toBeCloseTo(5.2 * 0.4 * TICK, 9);
    const full = lab(); step(full, P);
    expect([full.ns.action, full.ns.potions]).toEqual([null, 2]);
    const none = lab(); none.player.hp = 10; none.ns.potions = 0; step(none, P);
    expect(none.ns.action).toBeNull();
  });
});

describe('skill 1, spin slash (DES-025: replaced the echo needle)', () => {
  const R = NINJA.spin.radius + 0.55;
  it('hits all around on ticks 6 and 12 for 14, ends at 18, cooldown 120', () => {
    const w = lab(), front = dummy(w, 'puffcap', 0, -2, { active: false }), back = dummy(w, 'puffcap', 0, R - 0.01, { active: false }), out = dummy(w, 'puffcap', R + 0.01, 0, { active: false });
    const r = [...step(w, S1), ...until(w, 18)];
    expect(of(r, 'action-start').map((x) => x.e.kind)).toEqual(['spin_slash']);
    for (const e of [front, back]) expect(dealt(r).filter((h) => h[1] === e.id).map((h) => [h[0], h[2]])).toEqual([[6, 14], [12, 14]]);
    expect(dealt(r).some((h) => h[1] === out.id)).toBe(false);
    step(w); expect(w.ns.action).toBeNull();
    expect(w.skillCooldown(1).total).toBe(120 * TICK);
    until(w, 119); expect(of(step(w, S1), 'action-start')).toEqual([]);
    step(w); expect(of(step(w, S1), 'action-start').map((x) => x.e.kind)).toEqual(['spin_slash']);
  });
  it('stands still for the whole spin', () => {
    const w = lab();
    step(w, S1, 1, 0); until(w, 18, 0, 1);
    expect([w.player.x, w.player.z]).toEqual([x0, z0]);
  });
  it('a dodge cancels the pulses that have not landed; the cooldown is spent', () => {
    const a = lab(); dummy(a, 'puffcap', 0, -2, { active: false });
    step(a, S1); until(a, 6);
    expect(dealt([...step(a, D, 1, 0), ...until(a, 30)])).toEqual([]);
    expect(a.skillCooldown(1).remaining).toBeGreaterThan(0);
    const b = lab(), t = dummy(b, 'puffcap', 0, -2, { active: false });
    const r = [...step(b, S1), ...until(b, 7), ...step(b, D, 1, 0), ...until(b, 30)];
    expect(dealt(r).filter((h) => h[1] === t.id).map((h) => h[0])).toEqual([6]);
  });
  it('counterEcho boosts only the first pulse that hits', () => {
    const w = lab(), t = dummy(w, 'puffcap', 0, -2, { active: false }); w.ns.counterUntil = 90;
    expect(dealt([...step(w, S1), ...until(w, 18)])).toEqual([[6, t.id, 21], [12, t.id, 14]]);
  });
  it('gives 6 meter per pulse that hits (12 a spin), no stunned bonus, and leaves no mark', () => {
    const w = lab(); stunnedBoss(w, 0, -3);
    const r = [...step(w, S1), ...until(w, 18)];
    expect(dealt(r).length).toBe(2);
    expect([w.ns.meter, w.ns.mark]).toEqual([12, null]);
  });
});

describe('the sound mark', () => {
  const marked = (d = 2) => { const w = lab(), t = dummy(w, 'puffcap', 0, -d); w.ns.mark = { target: t.id, at: 0 }; return { w, t }; };
  it('is eaten by a combo hit for +8, once', () => {
    const { w, t } = marked();
    const r = [...step(w, A), ...until(w, 6)];
    expect(dealt(r)).toEqual([[5, t.id, 18]]);
    expect(of(r, 'mark-consume').map((x) => x.e.target)).toEqual([t.id]);
    expect(of(r, 'hit')[0].e.markConsumed).toBe(true);
    expect(w.ns.mark).toBeNull();
  });
  it('is kept by a miss and expires after 90 ticks', () => {
    const { w, t } = marked();
    t.x += 30; step(w, A); until(w, 89);
    expect(w.ns.mark).toEqual({ target: t.id, at: 0 });
    step(w); expect(w.ns.mark).toEqual({ target: t.id, at: 0 });
    expect(of(step(w), 'mark-expire').map((x) => [x.tick, x.e.reason])).toEqual([[90, 'time']]);
  });
  it('goes when its target dies', () => {
    const { w, t } = marked(); t.hp = 1;
    const r = [...step(w, A), ...until(w, 6)];
    expect(w.ns.mark).toBeNull();
    expect(of(r, 'death').map((x) => x.e.id)).toEqual([t.id]);
  });
});

describe('skill 2, resonant knot (DES-025: moved from slot 3)', () => {
  it('hits on tick 14 and ends at 24; +12 base on a stunned target, x1.5 on a stunned boss', () => {
    const w = lab(), t = dummy(w, 'puffcap', 0, -2.5);
    expect(dealt([...step(w, S2), ...until(w, 24)])).toEqual([[14, t.id, 32]]);
    const s = lab(), b = stunnedBoss(s, 0, -3.5);
    expect(dealt([...step(s, S2), ...until(s, 24)])).toEqual([[14, b.id, 66]]);
    const all = lab(), b2 = stunnedBoss(all, 0, -3.5); all.ns.counterUntil = 90; all.ns.mark = { target: b2.id, at: 0 };
    expect(dealt([...step(all, S2), ...until(all, 24)])).toEqual([[14, b2.id, 117]]); // floor((32+8+12) x 1.5 x 1.5)
    until(w, 209); expect(of(step(w, S2), 'action-start')).toEqual([]);
    step(w); expect(of(step(w, S2), 'action-start').length).toBe(1);
  });
  it('reaches 3.2 m + radius in a 45 degree half arc (owner 2026-11-30 widened it from 2.5)', () => {
    for (const [deg, d, hit] of [[0, 3.74, true], [0, 3.76, false], [44.5, 3.2, true], [45.5, 3.2, false]] as const) {
      const w = lab(), rad = (deg * Math.PI) / 180;
      dummy(w, 'puffcap', d * Math.sin(rad), -d * Math.cos(rad), { active: false });
      expect(dealt([...step(w, S2), ...until(w, 24)]).length, `${deg}/${d}`).toBe(hit ? 1 : 0);
    }
  });
  it('locks where it started and which way it faces; walking and stick changes do nothing', () => {
    const w = lab();
    step(w, S2, 1, 0); until(w, 14, 0, 1);
    expect([w.player.x, w.player.z]).toEqual([x0, z0]);
    const pulse = of(step(w, 0, 0, 1), 'attack-pulse')[0].e;
    expect([pulse.x, pulse.z, pulse.fx, pulse.fz]).toEqual([x0, z0, 1, 0]);
  });
});

describe('skill 3, chime storm (DES-025: moved from slot 2, pressed by hand only)', () => {
  const R = NINJA.storm.radius, PULSES = [28, 37, 46, 55, 64, 73, 82];
  it('casts 18 ticks without walking; the circle appears on tick 10 where the player stood, outlives the cast, ends on tick 106; cd 210', () => {
    const w = lab();
    const r = [...step(w, S3, 1, 0), ...until(w, 18, 1, 0)];
    expect([w.player.fx, w.player.fz]).toEqual([1, 0]);
    expect([w.player.x, w.player.z]).toEqual([x0, z0]);
    expect(of(r, 'field-spawn').map((x) => [x.tick, x.e.x, x.e.z, x.e.r])).toEqual([[10, x0, z0, R]]);
    until(w, 40, 1, 0);
    expect(w.player.x).toBeGreaterThan(x0 + 2); // walked off after the cast; the circle stays
    expect(w.ns.fields.map((f) => [f.x, f.z])).toEqual([[x0, z0]]);
    const later = until(w, 209);
    expect(of(later, 'field-end').map((x) => [x.tick, x.e.reason])).toEqual([[106, 'time']]);
    expect(w.ns.fields).toEqual([]);
    expect(of(step(w, S3), 'action-start')).toEqual([]);
    step(w); expect(of(step(w, S3), 'action-start').map((x) => x.e.kind)).toEqual(['chime_storm']);
  });
  it('rains 7 pulses of 6, 9 ticks apart from tick 28, on every enemy whose circle touches the 4.5 m radius', () => {
    const w = lab(), near = dummy(w, 'puffcap', 0, -2), edge = dummy(w, 'puffcap', R + 0.55 - 0.01, 0), out = dummy(w, 'puffcap', -(R + 0.55 + 0.01), 0);
    const r = [...step(w, S3), ...until(w, 120)];
    expect(of(r, 'attack-pulse').map((x) => [x.tick, x.e.kind, x.e.pulseIndex])).toEqual(PULSES.map((t, i) => [t, 'chime_storm', i]));
    for (const e of [near, edge]) expect(dealt(r).filter((h) => h[1] === e.id).map((h) => [h[0], h[2]])).toEqual(PULSES.map((t) => [t, 6]));
    expect(dealt(r).some((h) => h[1] === out.id)).toBe(false);
  });
  it('a dodge during the cast, before tick 10, leaves no circle; the cooldown is spent', () => {
    const w = lab();
    const r = [...step(w, S3), ...until(w, 5), ...step(w, D), ...until(w, 120)];
    expect(of(r, 'field-spawn')).toEqual([]);
    expect(w.skillCooldown(3).remaining).toBeGreaterThan(0);
  });
  it('the circle keeps raining while the player swings the combo, and it is cleared when the player gets up again', () => {
    const w = lab(), t = dummy(w, 'puffcap', 0, -2);
    const r = [...step(w, S3), ...until(w, 30), ...step(w, A), ...until(w, 50)];
    expect(dealt(r).filter((h) => h[1] === t.id).map((h) => h[0])).toEqual(expect.arrayContaining([28, 37, 46]));
    expect(w.ns.fields.length).toBe(1);
    (w as unknown as { respawn(): void }).respawn();
    expect(w.ns.fields).toEqual([]);
  });
});

describe('ult, lumen loom', () => {
  const full = () => { const w = lab(); w.ns.meter = 100; return w; };
  it('needs 4 on the meter, spends it at once, hits 24 / 32 / 64 on ticks 6 / 12 / 18 and ends at 27 (DES-035)', () => {
    const w = full(), t = dummy(w, 'puffcap', 0, -2);
    const r = step(w, ULT);
    expect(w.ns.meter).toBe(0);
    expect(of(r, 'meter-change').map((x) => x.e.value)).toEqual([0]);
    expect(dealt(until(w, 27))).toEqual([[6, t.id, 24], [12, t.id, 32], [18, t.id, 64]]);
    expect(w.ns.action?.kind).toBe('lumen_loom');
    step(w); expect(w.ns.action).toBeNull();
    const no = lab(); no.ns.meter = 99; step(no, ULT);
    expect([no.ns.action, no.ns.meter]).toEqual([null, 99]);
  });
  it('the ult neither gets nor uses up the counter (DES-034 / DES-035); a stunned boss takes x1.5 = 180; its own hits add no meter', () => {
    const w = full(), b = stunnedBoss(w, 0, -3); w.ns.counterUntil = 90;
    expect(dealt([...step(w, ULT), ...until(w, 27)]).map((h) => h[2])).toEqual([36, 48, 96]); expect(w.ns.counterUntil).toBe(90);
    expect([w.ns.meter, b.alive]).toEqual([0, true]);
  });
  it('a dodge cancels the later pulses only, with no refund; cancelled before pulse 1 nothing hits', () => {
    const w = full(); dummy(w, 'puffcap', 0, -2);
    const r = [...step(w, ULT), ...until(w, 12)];
    r.push(...step(w, D, 1, 0), ...until(w, 40));
    expect(dealt(r).map((h) => h[2])).toEqual([24]);
    expect(w.ns.meter).toBe(0);
    const v = full(); dummy(v, 'puffcap', 0, -2);
    step(v, ULT); until(v, 6);
    expect(dealt([...step(v, D, 1, 0), ...until(v, 40)])).toEqual([]);
  });
});

describe('the meter', () => {
  // DES-028 par.4 (owner 2026-12-03): the ult is earned by fighting
  it('starts at 0; a combo that hits gives 4 / 5 / 8 = 17, a miss gives 0, a stunned target gives no bonus', () => {
    const w = lab(); stunnedBoss(w, 0, -2);
    expect(w.ns.meter).toBe(0);
    step(w, A); until(w, 11); expect(w.ns.meter).toBe(4);
    step(w, A); until(w, 23); expect(w.ns.meter).toBe(9);
    step(w, A); until(w, 42); expect(w.ns.meter).toBe(17);
    const miss = lab(); dummy(miss, 'puffcap', 0, -9);
    step(miss, A); until(miss, 12); step(miss, S1); until(miss, 40);
    expect(miss.ns.meter).toBe(0);
  });
  it('one gain per pulse however many enemies it hits: spin 6 + 6, knot 12, storm 2 x 7', () => {
    const w = lab(); for (const [x, z] of [[0, -1.5], [1.5, 0], [-1.5, 0], [0, 1.5], [1, 1]]) Object.assign(dummy(w, 'puffcap', x, z, { active: false }), { hp: 500, maxHp: 500 });
    step(w, S1); until(w, 18); expect(w.ns.meter).toBe(12);
    const k = lab(); stunnedBoss(k, 0, -2);
    step(k, S2); until(k, 24); expect(k.ns.meter).toBe(12);
    const s = lab(); stunnedBoss(s, 0, -2);
    step(s, S3); until(s, 110); expect(s.ns.meter).toBe(14);
  });
  it('is capped at 100; at 99 the ult is refused and nothing is spent; the ult itself gives nothing', () => {
    const w = lab(); w.ns.meter = 96; stunnedBoss(w, 0, -2);
    step(w, S2); until(w, 24); expect(w.ns.meter).toBe(100);
    step(w, ULT); expect(w.ns.meter).toBe(0); until(w, 60); expect(w.ns.meter).toBe(0);
  });
  it('gains nothing when the boss charges into a pillar (DES-028: the old bonuses are 0)', () => {
    const w = lab(); w.ns.meter = 99;
    const b = dummy(w, 'prismback', 0, 0);
    Object.assign(b, { x: -8.2, z: -73.2, state: 'charge', st: 0, dx: 0, dz: 1, travel: 0, hitDone: true });
    const r = step(w);
    expect(of(r, 'pillar-break').length).toBe(1);
    expect(w.ns.meter).toBe(99);
    expect(of(r, 'meter-change')).toEqual([]);
  });
  it('is lost on death, with the mark and the counter', () => {
    const w = lab(); w.ns.meter = 100; w.ns.counterUntil = 90;
    const t = dummy(w, 'puffcap', 5, 0, { active: false }); w.ns.mark = { target: t.id, at: 0 };
    w.player.hp = 1; enemyHit(w, 0, 50);
    const r = step(w);
    expect(of(r, 'mark-expire').map((x) => x.e.reason)).toEqual(['player-death']);
    expect([w.ns.down, w.ns.meter, w.ns.counterUntil, w.ns.mark]).toEqual([true, 0, 0, null]);
  });
});

describe('the pillar windows', () => {
  const stunTicks = (setup: (w: ReturnType<typeof lab>) => void) => {
    const w = lab(); setup(w);
    let n = 0;
    for (let i = 0; i < 200; i++) { step(w); if (w.boss.state === 'stunned') n++; else if (n) break; }
    return n;
  };
  it('pillar stun lasts exactly 78 ticks and a missed charge exactly 27', () => {
    expect(stunTicks((w) => Object.assign(dummy(w, 'prismback', 0, 0), { x: -8.2, z: -73.2, state: 'charge', st: 0, dx: 0, dz: 1, travel: 0, hitDone: true }))).toBe(78);
    expect(stunTicks((w) => { Object.assign(w.player, { x: 6, z: -76 }); Object.assign(dummy(w, 'prismback', 0, 0), { x: -2, z: -76, state: 'charge', st: 0, dx: -1, dz: 0, travel: 17.9, hitDone: true }); })).toBe(27);
  });
});

describe('input priority and cancels', () => {
  it('accepts one action per tick: dodge > potion > ult > skill 3 > skill 2 > skill 1 > attack (storm, knot, spin)', () => {
    const order = [D, P, ULT, S3, S2, S1, A], kinds = ['dodge', 'potion', 'lumen_loom', 'chime_storm', 'resonant_knot', 'spin_slash', 'attack'];
    for (let i = 0; i < order.length; i++) {
      const w = lab(); w.ns.meter = 100; w.player.hp = 60;
      const b = order.slice(i).reduce((x, y) => x | y, 0);
      expect(of(step(w, b), 'action-start').map((x) => x.e.kind), kinds[i]).toEqual([kinds[i]]);
    }
  });
  it('a command that is not ready spends nothing and lets the next one in', () => {
    const w = lab(); w.ns.meter = 50; // ult not ready, potion at full HP not allowed
    expect(of(step(w, P | ULT | S2 | A), 'action-start').map((x) => x.e.kind)).toEqual(['resonant_knot']);
    expect([w.ns.meter, w.ns.potions]).toEqual([50, 2]);
  });
  it('during an action only a ready dodge gets in (skills and potion do not interrupt)', () => {
    const w = lab(); w.player.hp = 60; w.ns.meter = 100;
    step(w, A); step(w); step(w, P | ULT | S1 | S2 | S3);
    expect(w.ns.action?.kind).toBe('attack');
    expect([w.ns.potions, w.ns.meter, w.skillCooldown(1).remaining]).toEqual([2, 100, expect.any(Number)]);
    expect(w.skillCooldown(1).remaining).toBeLessThanOrEqual(0);
    step(w);
    const r = step(w, D);
    expect(of(r, 'action-cancel').length).toBe(1);
    expect(w.ns.action?.kind).toBe('dodge');
  });
  it.each([['attack 1', A, 5], ['knot', S2, 14], ['loom pulse 1', ULT, 6]] as const)('dodging on the hit tick of %s removes that hit; one tick later it stays', (_n, b, hit) => {
    for (const [at, count] of [[hit, 0], [hit + 1, 1]] as const) {
      const w = lab(); w.ns.meter = 100; dummy(w, 'puffcap', 0, -2);
      const r = [...step(w, b), ...until(w, at), ...step(w, D, 1, 0), ...until(w, 45)];
      expect(dealt(r).length, `dodge at ${at}`).toBe(count);
    }
  });
  it('the cancelled action ends at once: the rest of the swing never happens', () => {
    const w = lab(); dummy(w, 'puffcap', 0, -2);
    step(w, A); until(w, 2);
    expect(dealt([...step(w, D, 1, 0), ...until(w, 30)])).toEqual([]);
  });
});

describe('tick order', () => {
  it('a player pulse that kills an enemy stops that enemy\'s damage on the same tick', () => {
    const w = lab(), t = dummy(w, 'puffcap', 0, -2, { hp: 5 });
    step(w, A); until(w, 5);
    enemyHit(w, 5, 30, t);
    const r = step(w);
    expect(dealt(r)).toEqual([[5, t.id, 10]]);
    expect(taken(r)).toEqual([]);
  });
  it('enemy damage from several sources applies by actor id, and stops when the player falls', () => {
    const w = lab(); w.player.hp = 10;
    const hi = dummy(w, 'thornling', 0, -9, { active: false }), lo = dummy(w, 'puffcap', 3, -9, { active: false });
    expect(lo.id).toBeLessThan(hi.id);
    enemyHit(w, 0, 7, hi); enemyHit(w, 0, 6, lo); enemyHit(w, 0, 99, hi);
    expect(taken(step(w))).toEqual([[0, 6], [0, 7]]);
    expect(w.stats.damageTaken).toBe(13);
  });
});

describe('falling and getting up', () => {
  it('retry works from 25 ticks after the fall and restores a fresh fighter', () => {
    const w = lab(); w.player.hp = 1; w.ns.potions = 0; enemyHit(w, 3, 10);
    until(w, 4);
    expect(w.ns.down).toBe(true);
    until(w, 3 + 24);
    step(w, BTN.RETRY);
    expect(w.ns.down).toBe(true);
    step(w);
    const r = step(w, BTN.RETRY); // tick 3 + 26
    expect(of(r, 'respawn').length).toBe(1);
    expect([w.ns.down, w.player.hp, w.ns.potions, w.ns.meter, w.ns.action, w.ns.needles.length]).toEqual([false, 120, 2, 0, null, 0]);
  });
  it('the exact edge is tick 25', () => {
    for (const [wait, up] of [[24, false], [25, true]] as const) {
      const w = lab(); w.player.hp = 1; enemyHit(w, 0, 10); step(w);
      until(w, wait); step(w, BTN.RETRY);
      expect(!w.ns.down, `after ${wait}`).toBe(up);
    }
  });
});

describe('what the renderer and HUD read stays consistent', () => {
  it('mirrors potions, dodge ring, counter, swing and fall into ps, and never starts a Wayfarer cast', () => {
    const w = lab(); w.player.hp = 60;
    step(w, A); expect([w.ps.combo, w.ps.swingT > 0, w.ps.cast]).toEqual([0, true, null]);
    until(w, 11); step(w, P); expect([w.ps.potions, w.ps.drinkT > 0]).toEqual([1, true]);
    step(w, D); expect(w.ps.dodgeT > 0).toBe(true);
    expect(w.ps.dodgeCd).toBeGreaterThan(0);
    until(w, 80); expect(w.ps.dodgeCd).toBeLessThanOrEqual(0);
    step(w, S1); expect([w.ps.cast, w.skillCooldown(1).total]).toEqual([null, 120 * TICK]);
    expect(w.skillCooldown(1).remaining).toBeCloseTo(119 * TICK, 9);
    expect(w.skillCharges(1)).toEqual({ ready: 0, max: 1 });
  });
});

// Team A review of DES-009, round 1 (DES-009 §10.5): sweeps over the whole path, the needle's last contact, hopping enemies,
// a continuous Auto path check, and Auto choosing after things expire.
describe('team A review, round 1', () => {
  type Geo = { walkLimit(sx: number, sz: number, dx: number, dz: number, L: number, r: number): number; walkableAt(x: number, z: number, r: number): boolean };
  const geo = (w: NinjaWorld) => w as unknown as Geo;
  /** a ground of two circles far from everything, with a 0.04 m strip between them that a 0.42 m body cannot stand on */
  const twoCircles = (w: NinjaWorld, secondX: number) => {
    (w as unknown as { level: LevelDef }).level = { ...w.level, obstacles: [], walkable: [
      { id: 'a', type: 'circle', x: 100, z: 100, r: 2 }, { id: 'b', type: 'circle', x: secondX, z: 100, r: 2 }] };
  };
  const tele = (w: NinjaWorld, t: Partial<Telegraph>) => w.tele.push({ id: 7000 + w.tele.length, owner: 0, atk: { id: 'lab', nameTh: 'lab', shape: 'circle', windup: 1, dmg: 1, r: 1, tipTh: '' },
    enemyTh: 'lab', shape: 'circle', x: 0, z: 0, dx: 0, dz: 1, r: 1, w: 0, cos: 0, t: 1, total: 1, area: true, ...t });

  it('on the real stage every point of a walk-limited path is ground the body can stand on', () => {
    const w = createWorld(1, undefined, NINJA_RULESET) as NinjaWorld, g = geo(w);
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.6, 0.8], [-0.8, 0.6], [-0.6, -0.8], [0.8, -0.6]];
    let checked = 0;
    for (let x = -26; x <= 26; x += 0.93) for (let z = -90; z <= 10; z += 1.07) {
      for (const r of [0.42, 0.12]) {
        if (!g.walkableAt(x, z, r)) continue;
        for (const [dx, dz] of dirs) {
          const reach = g.walkLimit(x, z, dx, dz, 3, r);
          for (let s = 0; s <= reach; s += 0.02) if (!g.walkableAt(x + dx * s, z + dz * s, r)) throw new Error(`gap crossed from (${x}, ${z}) along (${dx}, ${dz}) at ${s}, reach ${reach}`);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(5000);
  });
  it('walkReach is exact on circles and capsules, joins overlapping shapes, and is 0 off the ground', () => {
    const cap = { id: 'c', type: 'capsule', ax: 0, az: 0, bx: 10, bz: 0, r: 2 } as const;
    expect(walkReach([cap], 1, 0, 1, 0, 20, 0.5)).toBeCloseTo(10.5, 12); // to the round end: 10 + 1.5 - 1
    expect(walkReach([cap], 5, 0, 0, 1, 20, 0.5)).toBeCloseTo(1.5, 12); // across the band
    expect(walkReach([cap], 0, 0, 0.6, 0.8, 20, 0.5)).toBeCloseTo(1.875, 12); // out through the side: 1.5 / 0.8
    expect(walkReach([cap], 1, 0, 1, 0, 3, 0.5)).toBe(3); // capped at L
    const disc = { id: 'd', type: 'circle', x: 12, z: 0, r: 2 } as const, far = { id: 'f', type: 'circle', x: 16, z: 0, r: 2 } as const;
    expect(walkReach([cap, disc, far], 1, 0, 1, 0, 30, 0.5)).toBeCloseTo(12.5, 12); // on to x 13.5 through the disc that overlaps, not past the gap to the next
    expect(walkReach([cap], 1, 5, 1, 0, 3, 0.5)).toBe(0);
    expect(walkReach([{ ...cap, r: 0.4 }], 1, 0, 1, 0, 3, 0.5)).toBe(0); // too narrow for the body
  });
  it('Auto chooses after this tick\'s ends: an expired mark or a finished action is already gone when it looks', () => {
    const w = lab(), t = dummy(w, 'puffcap', 8, 0, { active: false });
    w.ns.mark = { target: t.id, at: 0 };
    const seen: { mark: unknown; action: unknown }[] = [];
    const orig = w.auto.resolve.bind(w.auto);
    w.auto.resolve = (ww, inp) => { seen[ww.tick] = { mark: (ww as NinjaWorld).ns.mark, action: (ww as NinjaWorld).ns.action?.kind ?? null }; return orig(ww, inp); };
    step(w, A); until(w, 91);
    expect([seen[10].action, seen[11].action]).toEqual(['attack', null]);
    expect(seen[89].mark).not.toBeNull();
    expect(seen[90].mark).toBeNull();
  });
});
