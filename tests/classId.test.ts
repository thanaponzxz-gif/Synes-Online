// DES-049 class identity (team A; owner approved 2026-12-07), round 1: the knight's ตราปราการ and the ranger's ตราเปลี่ยนมุม with their
// own slots 1-3, on the class-identity rulesets only (trial versions `ci1` and `ci2` of `ninja-roam-3-`, `ninja-stage2-3-`,
// `ninja-windleaf-2-`; the tests play `ci2`, the one ?classid=1 asks for, and name `ci1` where the two differ). Tick-exact:
// t0 = the tick that accepts a press; "hit at 12" = the step that simulates tick t0 + 12. Every number is NINJA_CLASS_ID's.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Actor, SimEvent, World } from '../shared/sim/world.ts';
import { BTN, InputLog } from '../shared/sim/input.ts';
import { DEFAULT_VARIANT, type CombatClass, type RunVariant } from '../shared/sim/variant.ts';
import { ALL_RULESETS, CLASS_ID_RULESETS, CLASS_ID_ENTRY_RULESETS, classIdFor, classIdRule, classIdRuleset, stageRuleset, tuningHash, levelFor, skillAimFor, autoBossFor, parseRuleset, isNinja, type Ruleset } from '../shared/sim/ruleset.ts';
import { NINJA, NINJA_CLASS_ID, NINJA_DES042, TICK } from '../shared/data/tuning.ts';
import { NINJA_ENEMIES } from '../shared/data/ninjaStage.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { classNumbers, classIdNumbers } from '../shared/sim/ninjaClass.ts';
import { dummy, stunnedBoss, enemyHit, step, until, of, dealt, taken, type Rec } from './ninjaLab.ts';
import { runNinjaCase, type GoldenCase, type GoldenResult } from './ninjaDigest.ts';
import { runBoss } from './autoBossRun.ts';
import { Bot } from './bot.ts';

const CI = 'ninja-roam-3-ci2' as Ruleset, CI1 = 'ninja-roam-3-ci1' as Ruleset, BASE = 'ninja-roam-2' as Ruleset;
const K = NINJA_CLASS_ID.knight, R = NINJA_CLASS_ID.ranger;
const A = BTN.ATTACK, D = BTN.DODGE, S1 = BTN.SKILL, S2 = BTN.SKILL2, S3 = BTN.SKILL3;

/** an empty world on `r` for `cls`: every enemy gone, the player in the middle of the boss arena facing -z */
function lab(cls: CombatClass, r: Ruleset = CI): NinjaWorld {
  const w = createWorld(1, { ...DEFAULT_VARIANT, combatClass: cls }, r) as NinjaWorld;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  w.tele = [];
  Object.assign(w.player, { x: -2, z: -76, fx: 0, fz: -1 });
  w.events = [];
  return w;
}
type CE<T extends SimEvent['t']> = Extract<SimEvent, { t: T }>;
const wards = (r: Rec[]) => of(r, 'class-ward').map((x) => [x.tick, x.e.reason, x.e.n]);
const trails = (r: Rec[]) => of(r, 'class-trail').map((x) => [x.tick, x.e.reason, x.e.target]);
/** one perfect dodge starting on the next tick (an enemy hit lands on its tick 1); returns the events up to the end of the dodge */
function perfect(w: NinjaWorld): Rec[] { const t = w.tick; enemyHit(w, t + 1, 7); return [...step(w, D), ...until(w, t + NINJA.dodge.end)]; }
const move = (w: NinjaWorld, dx: number, dz = 0) => { w.player.x += dx; w.player.z += dz; };

describe('the class-identity rulesets', () => {
  it('are new ids (trial versions ci1 and ci2) on top of their stage rulesets; nothing older is one; ?classid=1 asks for ci2', () => {
    expect([...CLASS_ID_RULESETS]).toEqual(['ninja-roam-3-ci1', 'ninja-stage2-3-ci1', 'ninja-windleaf-2-ci1', 'ninja-roam-3-ci2', 'ninja-stage2-3-ci2', 'ninja-windleaf-2-ci2']);
    expect(CLASS_ID_RULESETS.map(stageRuleset)).toEqual(['ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1', 'ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1']);
    expect([...CLASS_ID_ENTRY_RULESETS]).toEqual(['ninja-roam-3-ci2', 'ninja-stage2-3-ci2', 'ninja-windleaf-2-ci2']);
    expect(ALL_RULESETS.map(classIdRule).filter((v) => v > 0)).toEqual([1, 1, 1, 2, 2, 2]);
    for (const r of ALL_RULESETS) { expect(classIdFor(r), r).toBe((CLASS_ID_RULESETS as readonly string[]).includes(r)); if (!classIdFor(r)) expect(stageRuleset(r)).toBe(r); }
    for (const r of CLASS_ID_RULESETS) {
      const b = stageRuleset(r);
      expect([isNinja(r), parseRuleset(r), classIdRuleset(b), skillAimFor(r), autoBossFor(r)]).toEqual([true, r, r.replace('ci1', 'ci2'), true, true]);
      expect(levelFor(r)).toBe(levelFor(b));
      expect(tuningHash(r)).not.toBe(tuningHash(b));
      expect(createWorld(1, undefined, r).constructor).toBe(createWorld(1, undefined, b).constructor); // stage 2 keeps Hymar's sim
      expect((createWorld(1, undefined, r) as World).player.maxHp).toBe(NINJA_DES042.maxHp);
    }
    expect(classIdRuleset('ninja-roam-1' as Ruleset)).toBe('ninja-roam-1');
    expect(parseRuleset('ninja-roam-3-ci3')).toBeNull(); // an unknown version is rejected, never read as an older one
    // ci1's hashes are the ones recorded before ci2 existed; ci2 has its own (same numbers, another rule)
    expect(['ninja-roam-3-ci1', 'ninja-stage2-3-ci1', 'ninja-windleaf-2-ci1'].map((r) => tuningHash(r as Ruleset))).toEqual(['de9ba9aded5b5f49', '97e74537f972f793', '39e57ebb04beb9bf']);
    expect(new Set(CLASS_ID_RULESETS.map((r) => tuningHash(r))).size).toBe(6);
  });
  it('only the knight and the ranger get a kit there; every other class, and both of them on the stage rulesets, play today\'s numbers', () => {
    for (const c of ['melee', 'mage', 'barbarian', 'rogue', 'rogue_hooded'] as CombatClass[]) { const w = lab(c); expect(w.ciKit, c).toBeNull(); expect(w.C).toEqual(classNumbers(c)); expect(w.classState()).toBeNull(); }
    for (const c of ['knight', 'ranger'] as const) {
      expect(lab(c).ciKit).toBe(c); expect(lab(c).C).toEqual(classIdNumbers(c));
      expect(lab(c, BASE).ciKit).toBeNull(); expect(lab(c, BASE).C).toEqual(classNumbers(c));
    }
  });
  it('the kit keeps what DES-049 says is unchanged: both basic attacks and the knight\'s slot 1', () => {
    const k = classIdNumbers('knight'), r = classIdNumbers('ranger');
    expect(k.combo.map((s) => [s.hit, s.end, s.dmg])).toEqual([[5, 11, 10], [5, 12, 12], [9, 18, 20]]);
    expect([k.spin, NINJA.spin.hits, NINJA.spin.end, NINJA.spin.radius]).toEqual([{ dmg: 14, cdTicks: 120 }, [6, 12], 18, 2.4]);
    expect([r.ranged, r.boltDmg, r.combo.map((s) => [s.hit, s.end])]).toEqual([true, [6, 7, 12], [[4, 9], [4, 10], [7, 15]]]);
    expect([k.knot, k.storm]).toEqual([{ hit: 12, end: 22, dmg: 32, stunnedBonus: 0, cdTicks: 210 }, { spawnTick: 10, end: 18, dmg: 8, cdTicks: 240 }]);
    expect([r.spin, r.knot, r.storm]).toEqual([{ dmg: 16, cdTicks: 120 }, { hit: 10, end: 20, dmg: 36, stunnedBonus: 0, cdTicks: 180 }, { spawnTick: 10, end: 18, dmg: 8, cdTicks: 240 }]);
  });
});

describe('knight: ตราปราการ', () => {
  it('one per perfect dodge, at most 2, all gone 90 ticks after the latest gain', () => {
    const w = lab('knight');
    const a = perfect(w); expect(wards(a)).toEqual([[1, 'gain', 1]]);
    until(w, 30);
    const b = perfect(w); expect(wards(b)).toEqual([[31, 'gain', 2]]);
    until(w, 60);
    const c = perfect(w); expect(wards(c)).toEqual([[61, 'gain', 2]]); // the cap; the gain restarts the 90 ticks
    expect(w.classState()).toMatchObject({ kit: 'knight', wards: 2, wardMax: 2 });
    const rest = until(w, 61 + K.ward.lifeTicks + 2);
    expect(wards(rest)).toEqual([[61 + K.ward.lifeTicks, 'time', 0]]);
    expect(w.ci.wards).toBe(0);
  });
  it('none for standing in a ring, for a dodge that is not perfect, or for hitting; none on the stage ruleset', () => {
    const w = lab('knight'); dummy(w, 'puffcap', 0, -2);
    enemyHit(w, 2, 7); const hitRecs = until(w, 4); expect(taken(hitRecs).length).toBe(1); // stood in it
    enemyHit(w, w.tick + 5, 7); const late = [...step(w, D), ...until(w, w.tick + 12)]; expect(taken(late).length).toBe(0); expect(of(late, 'perfect').length).toBe(0); // i-frames, not perfect
    const swing = [...step(w, A), ...until(w, w.tick + 12)]; expect(dealt(swing).length).toBe(1);
    expect(wards([...hitRecs, ...late, ...swing])).toEqual([]); expect(w.ci.wards).toBe(0);
    const old = lab('knight', BASE); const p = perfect(old);
    expect([of(p, 'perfect').length, wards(p), old.ci.wards]).toEqual([1, [], 0]);
  });
  it('slot 2 hits on tick 12, ends at 22, cooldown 210; it spends every mark on the press for +8 each', () => {
    const plain = lab('knight'), t0 = dummy(plain, 'puffcap', 0, -2);
    const r0 = [...step(plain, S2), ...until(plain, 30)];
    expect(dealt(r0)).toEqual([[K.seal.hit, t0.id, 32]]);
    expect(of(r0, 'action-start').map((x) => [x.e.kind, x.tick])).toEqual([['resonant_knot', 0]]);
    expect(plain.ns.readyAt[1]).toBe(K.seal.cdTicks);
    step(plain, A); expect(plain.ns.action?.kind).toBe('attack'); // free again from tick 22
    const w = lab('knight'), t = dummy(w, 'puffcap', 0, -2);
    perfect(w); until(w, 30); perfect(w);
    expect(dealt([...step(w, A), ...until(w, w.tick + 30)]).map((h) => h[2])).toEqual([15]); // a basic hit uses up the perfect's counter (10 x 1.5); the marks stay
    expect([w.ci.wards, w.ns.counterUntil <= w.tick]).toEqual([2, true]);
    const press = w.tick, r = [...step(w, S2), ...until(w, press + 30)];
    expect(wards(r)).toEqual([[press, 'spend', 0]]);
    expect(of(r, 'class-ward')[0].e.bonus).toBe(16);
    expect(dealt(r)).toEqual([[press + K.seal.hit, t.id, 48]]);
    expect(w.ci.wards).toBe(0);
  });
  it('the bonus is added before the counter and the stunned-boss multiplier, floored once; no +12 on a stunned target', () => {
    const w = lab('knight'), t = dummy(w, 'puffcap', 0, -2);
    perfect(w); // 1 mark + the counter
    const p1 = w.tick, r = [...step(w, S2), ...until(w, p1 + 20)];
    expect(dealt(r)).toEqual([[p1 + 12, t.id, Math.floor((32 + 8) * 1.5)]]);
    const b = lab('knight'), boss = stunnedBoss(b, 0, -3.5);
    expect(dealt([...step(b, S2), ...until(b, 20)])).toEqual([[12, boss.id, 48]]); // 32 x 1.5, not (32 + 12) x 1.5
    const c = lab('knight'), boss2 = stunnedBoss(c, 0, -3.5);
    perfect(c); const p2 = c.tick;
    expect(dealt([...step(c, S2), ...until(c, p2 + 20)])).toEqual([[p2 + 12, boss2.id, Math.floor((32 + 8) * 1.5 * 1.5)]]);
  });
  it('a miss or a dodge cancel before the hit still costs the marks and the cooldown', () => {
    const w = lab('knight'); perfect(w); until(w, 40);
    const press = w.tick; step(w, S2); until(w, press + 5);
    const r = [...step(w, D), ...until(w, press + 40)];
    expect(of(r, 'action-cancel').map((x) => x.e.kind)).toEqual(['resonant_knot']);
    expect([dealt(r), w.ci.wards, w.ns.readyAt[1]]).toEqual([[], 0, press + K.seal.cdTicks]);
  });
  it('a fall takes the marks; a retry starts with none', () => {
    const w = lab('knight'); perfect(w); until(w, 20);
    enemyHit(w, w.tick + 1, 999);
    const r = until(w, w.tick + 3);
    expect(of(r, 'player-down').length).toBe(1);
    expect(wards(r)).toEqual([[21, 'fall', 0]]);
  });
  it('slot 3 lays a 2.5 m circle on the locked enemy; 8 damage on ticks 10 / 25 / 40 / 55 from the press; gone 60 ticks after it appeared', () => {
    const w = lab('knight'), t = dummy(w, 'puffcap', 0, -3), out = dummy(w, 'puffcap', 0, -3 - K.ground.radius - 1.2); // (a melee class locks within 3 m of the enemy's edge)
    const ex = t.x, ez = t.z;
    const r = [...step(w, S3), ...until(w, 90)];
    const sp = of(r, 'field-spawn')[0];
    expect([sp.tick, sp.e.x, sp.e.z, sp.e.r]).toEqual([K.ground.spawnTick, ex, ez, 2.5]);
    expect(dealt(r).filter((d) => d[1] === t.id)).toEqual([[10, t.id, 8], [25, t.id, 8], [40, t.id, 8], [55, t.id, 8]]);
    expect(dealt(r).filter((d) => d[1] === out.id)).toEqual([]);
    expect(of(r, 'field-end').map((x) => [x.tick, x.e.reason])).toEqual([[K.ground.spawnTick + K.ground.life, 'time']]);
    expect([w.ns.readyAt[2], of(r, 'action-start')[0].e.kind, w.ns.meter]).toEqual([K.ground.cdTicks, 'chime_storm', 4 * NINJA.meter.storm]);
    const self = lab('knight'), x0 = self.player.x, z0 = self.player.z;
    const s2 = of([...step(self, S3), ...until(self, 12)], 'field-spawn')[0];
    expect([s2.e.x, s2.e.z]).toEqual([x0, z0]); // no enemy locked: under the knight
  });
  it('the circle slows a common monster walking in by 20 %, and never changes when its attack lands', () => {
    const run = (cls: CombatClass, cast: boolean) => {
      const w = lab(cls), lock = dummy(w, 'puffcap', 0, -3), m = dummy(w, 'thornling', 0, -5.6);
      lock.st = 1e9; Object.assign(m, { state: 'approach', st: 0, active: true });
      const recs = [...step(w, cast ? S3 : 0), ...until(w, 14)];
      const z14 = m.z; recs.push(...until(w, 15));
      return { w, m, recs, moved: Math.abs(m.z - z14) };
    };
    const free = run('knight', false), slow = run('knight', true);
    expect(free.moved).toBeCloseTo(NINJA_ENEMIES.thornling.speed * TICK, 9);
    expect(slow.moved / free.moved).toBeCloseTo((100 - K.ground.slowPct) / 100, 9);
    // the tell -> strike time of a basic attack that starts inside the circle is the monster's own
    const w = slow.w, m = slow.m; Object.assign(m, { x: w.player.x, z: w.player.z - 1.4 });
    const recs = until(w, 80), tell = of(recs, 'mob-tell').find((x) => x.e.id === m.id)!, strike = of(recs, 'mob-strike').find((x) => x.e.id === m.id)!;
    expect(strike.tick - tell.tick).toBe(NINJA.mob.thornling.basic.hit);
    expect(taken(recs).some((h) => h[0] === strike.tick)).toBe(true); // and it still hurts a knight who stands there
  });
});

describe('ranger: ตราเปลี่ยนมุม', () => {
  const mark = (w: NinjaWorld) => [...step(w, S1), ...until(w, w.tick + 20)]; // cast (12 ticks) and the arrow's flight
  /** one basic arrow, landed; `wait` 30 = the combo chain has run out (the next one is step 1 again: 6), 12 = the next press chains (step 2: 7) */
  const shot = (w: NinjaWorld, wait = 30) => { const t = w.tick; return [...step(w, A), ...until(w, t + wait)]; };
  it('slot 1: one arrow leaves on tick 5 (the cast ends at 12, cooldown 120), does 16 and marks the enemy it hit for 120 ticks', () => {
    const w = lab('ranger'), t = dummy(w, 'puffcap', 0, -3), x0 = w.player.x, z0 = w.player.z;
    const r = [...step(w, S1), ...until(w, 14)];
    expect(of(r, 'action-start').map((x) => [x.tick, x.e.kind])).toEqual([[0, 'echo_needle']]);
    expect(of(r, 'needle-spawn').map((x) => [x.tick, x.e.bolt])).toEqual([[R.seal.release, true]]);
    const hit = dealt(r); expect(hit.map((h) => [h[1], h[2]])).toEqual([[t.id, 16]]);
    expect(trails(r)).toEqual([[hit[0][0], 'set', t.id]]);
    expect(w.classState()).toMatchObject({ kit: 'ranger', trailTarget: t.id, trailX: x0, trailZ: z0 });
    expect([w.ns.readyAt[0], w.ns.action, w.ns.meter, w.ns.mark]).toEqual([R.seal.cdTicks, null, NINJA.meter.spin, null]);
    const end = until(w, hit[0][0] + R.trail.lifeTicks + 2);
    expect(trails(end)).toEqual([[hit[0][0] + R.trail.lifeTicks, 'time', t.id]]);
  });
  it('a basic arrow on the marked enemy gets +4 only from a new spot >= 1.5 m away, at most once per 30 ticks', () => {
    const w = lab('ranger'), t = dummy(w, 'puffcap', 0, -3);
    step(w, S1); until(w, 12); // marked (the arrow lands about tick 10); short, so the whole test fits in the mark's 120 ticks
    expect(dealt(shot(w)).map((h) => h[2])).toEqual([6]); // same spot: no bonus
    move(w, 1.49); expect(dealt(shot(w)).map((h) => h[2])).toEqual([6]); // not far enough
    move(w, 0.02); const a = shot(w, 12);
    expect(dealt(a).map((h) => h[2])).toEqual([6 + R.trail.bonus]);
    expect(trails(a).map((x) => x[1])).toEqual(['bonus']);
    const bonusAt = of(a, 'class-trail')[0].tick;
    move(w, -1.6); const b = shot(w, 12); // far enough from the last bonus spot, but its arrow lands less than 30 ticks after that bonus
    expect(of(b, 'hit')[0].tick - bonusAt).toBeLessThan(R.trail.gapTicks);
    expect(dealt(b).map((h) => h[2])).toEqual([7]); // combo step 2, no bonus
    until(w, bonusAt + R.trail.gapTicks + 1);
    const c = shot(w);
    expect(dealt(c).map((h) => h[2])).toEqual([6 + R.trail.bonus]); // same spot as `b`, now 30 ticks on (and the mark's 120 ticks are not over)
    expect(of(c, 'hit')[0].tick).toBeLessThan(of(a, 'class-trail')[0].tick + R.trail.lifeTicks);
    expect(t.alive).toBe(true);
  });
  it('the release point counts, not where the ranger is when the arrow lands', () => {
    const w = lab('ranger'); dummy(w, 'puffcap', 0, -5.5);
    mark(w); until(w, 40);
    step(w, A); until(w, w.tick + 4); // released on tick 4 of the swing, from the marking spot
    move(w, 3); // then she runs
    expect(dealt(until(w, w.tick + 14)).map((h) => h[2])).toEqual([6]);
  });
  it('an arrow that hits another enemy gets nothing; marking another enemy moves the mark; a dead target or a fall ends it', () => {
    const w = lab('ranger'), far = dummy(w, 'puffcap', 0, -5.5);
    const m1 = mark(w);
    expect(trails(m1).map((x) => [x[1], x[2]])).toEqual([['set', far.id]]);
    until(w, R.seal.cdTicks);
    const t = dummy(w, 'thornling', 1.5, 0); // now the nearest: the lock, so the next marking arrow goes to it (and lands before the old mark's time is up)
    const m2 = mark(w);
    expect(trails(m2).map((x) => [x[1], x[2]])).toEqual([['moved', far.id], ['set', t.id]]);
    far.alive = false; far.hp = 0;
    until(w, w.tick + 20); move(w, 0, 2); t.hp = 5;
    const kill = shot(w);
    expect(trails(kill).map((x) => x[1])).toEqual(['bonus', 'target-death']);
    expect(w.ci.trail).toBeNull();
    const f = lab('ranger'); dummy(f, 'puffcap', 0, -3); mark(f);
    enemyHit(f, f.tick + 1, 999);
    expect(trails(until(f, f.tick + 3)).map((x) => x[1])).toEqual(['fall']);
  });
  it('ci2 (team A 2026-12-08): a basic arrow that really hits another enemy clears the mark at once; on ci1 the mark stays', () => {
    const play = (r: Ruleset) => {
      const w = lab('ranger', r), far = dummy(w, 'puffcap', 0, -5.5);
      mark(w); expect(w.ci.trail?.target).toBe(far.id);
      const near = dummy(w, 'thornling', 1.5, 0); // now the lock: the next basic arrow goes to it
      const a = shot(w, 12), hitAt = of(a, 'hit').find((x) => x.e.byPlayer && x.e.target === near.id)!.tick;
      return { w, far, near, a, hitAt };
    };
    const v2 = play(CI);
    expect(trails(v2.a)).toEqual([[v2.hitAt, 'moved', v2.far.id]]); // on the tick of the hit, not later
    expect(dealt(v2.a).map((h) => [h[1], h[2]])).toEqual([[v2.near.id, 6]]); // and no bonus for it
    expect(v2.w.ci.trail).toBeNull(); expect(v2.w.classState()).toMatchObject({ trailTarget: 0, trailLeft: 0 });
    // the old target is plain again: a basic arrow on it from a new spot gets nothing until slot 1 marks it anew
    v2.near.alive = false; v2.near.hp = 0; until(v2.w, v2.w.tick + 30); move(v2.w, 2);
    expect(dealt(shot(v2.w)).map((h) => [h[1], h[2]])).toEqual([[v2.far.id, 6]]);
    const v1 = play(CI1);
    expect(trails(v1.a)).toEqual([]); expect(v1.w.ci.trail?.target).toBe(v1.far.id);
  });
  it('ci2: a basic arrow that misses or stops on a pillar moves nothing; a basic arrow on the marked enemy keeps the mark', () => {
    const w = lab('ranger'), far = dummy(w, 'puffcap', 0, -5.5);
    mark(w);
    expect(trails(shot(w))).toEqual([]); expect(w.ci.trail?.target).toBe(far.id); // hit the marked enemy itself
    w.pillars.push({ ...w.pillars[0], x: w.player.x, z: w.player.z - 2, alive: true });
    const p = shot(w, 20);
    expect(of(p, 'needle-despawn').map((x) => x.e.reason)).toEqual(['scene']); expect(dealt(p)).toEqual([]);
    expect(trails(p)).toEqual([]); expect(w.ci.trail?.target).toBe(far.id);
    w.pillars.pop(); far.x += 40; // out of reach: the arrow flies out
    const m = shot(w, 40);
    expect(dealt(m)).toEqual([]); expect(of(m, 'needle-despawn').map((x) => x.e.reason)).toEqual(['range']);
    expect(trails(m)).toEqual([]); expect(w.ci.trail?.target).toBe(far.id);
  });
  it('ci2: slot 1 on another enemy replaces the mark with a new one of 120 ticks from that hit; slots 2-3 on another enemy move nothing', () => {
    const w = lab('ranger'), far = dummy(w, 'puffcap', 0, -5.5);
    mark(w); until(w, R.seal.cdTicks);
    const near = dummy(w, 'thornling', 1.5, 0, { hp: 5000 });
    const m2 = mark(w), setAt = of(m2, 'class-trail').find((x) => x.e.reason === 'set')!.tick;
    expect(trails(m2).map((x) => [x[1], x[2]])).toEqual([['moved', far.id], ['set', near.id]]);
    expect(w.classState()).toMatchObject({ trailTarget: near.id, trailLeft: setAt + R.trail.lifeTicks - w.tick });
    far.alive = false; far.hp = 0;
    const other = dummy(w, 'puffcap', -1.2, 0, { hp: 5000 }); // nearer still: slots 2 and 3 go to it
    const s = [...step(w, S2), ...until(w, w.tick + 24), ...step(w, S3), ...until(w, w.tick + 24)];
    expect(dealt(s).some((h) => h[1] === other.id)).toBe(true);
    expect(trails(s)).toEqual([]); expect(w.ci.trail?.target).toBe(near.id);
  });
  it('slot 2: one arrow on tick 10 (cast ends at 20, cooldown 180) for 36; the first enemy in the line takes it, nothing behind', () => {
    const w = lab('ranger'), front = dummy(w, 'puffcap', 0, -2.5), back = dummy(w, 'puffcap', 0, -4.5);
    const r = [...step(w, S2), ...until(w, 40)];
    expect(of(r, 'needle-spawn').map((x) => x.tick)).toEqual([R.opening.release]);
    expect(of(r, 'attack-pulse')).toEqual([]); // no cone
    expect(dealt(r).map((h) => [h[1], h[2]])).toEqual([[front.id, 36]]);
    expect(back.hp).toBe(1000);
    expect([w.ns.readyAt[1], w.ns.meter, w.ci.trail]).toEqual([R.opening.cdTicks, NINJA.meter.knot, null]);
    const s = lab('ranger'), boss = stunnedBoss(s, 0, -4);
    expect(dealt([...step(s, S2), ...until(s, 30)]).map((h) => [h[1], h[2]])).toEqual([[boss.id, 54]]); // x1.5 on the stunned boss, no +12
  });
  it('a pillar stops both skill arrows', () => {
    for (const b of [S1, S2]) {
      const w = lab('ranger'), t = dummy(w, 'puffcap', 0, -4);
      w.pillars.push({ ...w.pillars[0], x: w.player.x, z: w.player.z - 2, alive: true });
      const r = [...step(w, b), ...until(w, 40)];
      expect(dealt(r), String(b)).toEqual([]); expect(t.hp).toBe(1000); expect(w.ci.trail).toBeNull();
      expect(of(r, 'needle-despawn').map((x) => x.e.reason)).toEqual(['scene']);
    }
  });
  it('slot 3 lays a 2.8 m circle on the locked enemy: 8 on ticks 10 / 25 / 40 / 55, gone 46 ticks after it appeared, no slow', () => {
    const w = lab('ranger'), t = dummy(w, 'puffcap', 0, -4), walker = dummy(w, 'thornling', 0, -6.6);
    Object.assign(walker, { state: 'approach', st: 0 });
    const ex = t.x, ez = t.z, r = [...step(w, S3), ...until(w, 14)];
    const z14 = walker.z; r.push(...until(w, 15));
    expect(Math.abs(walker.z - z14)).toBeCloseTo(NINJA_ENEMIES.thornling.speed * TICK, 9);
    walker.alive = false; r.push(...until(w, 80));
    const sp = of(r, 'field-spawn')[0];
    expect([sp.tick, sp.e.x, sp.e.z, sp.e.r]).toEqual([10, ex, ez, 2.8]);
    expect(dealt(r).filter((d) => d[1] === t.id)).toEqual([[10, t.id, 8], [25, t.id, 8], [40, t.id, 8], [55, t.id, 8]]);
    expect(of(r, 'field-end').map((x) => x.tick)).toEqual([10 + R.volley.life]);
  });
  it('the counter from a perfect dodge is used by the first arrow hit (basic, slot 1 or 2), never by the circle', () => {
    const w = lab('ranger'), t = dummy(w, 'puffcap', 0, -3);
    perfect(w); const p = w.tick;
    const r = [...step(w, S3), ...until(w, p + 30)];
    expect(dealt(r).filter((d) => d[1] === t.id).map((h) => h[2])).toEqual([8, 8]);
    expect(of([...step(w, S1), ...until(w, w.tick + 14)], 'hit').filter((x) => x.e.byPlayer && x.e.sourceActionKind === 'echo_needle').map((x) => [x.e.amount, x.e.counterApplied])).toEqual([[24, true]]);
  });
});

describe('older rulesets and other classes are not touched', () => {
  const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/class-id-golden.json', import.meta.url), 'utf8')) as { tuningHash: Record<string, string>; cases: (GoldenCase & { expect: GoldenResult })[] };
  it('a class without a kit plays a class-identity ruleset tick for tick as its stage ruleset (recorded on main before this work)', () => {
    const others = golden.cases.filter((c) => c.variant.combatClass !== 'knight' && c.variant.combatClass !== 'ranger');
    expect(others.length).toBe(12);
    for (const c of others) {
      const got = runNinjaCase({ ...c, ruleset: classIdRuleset(c.ruleset) });
      expect([got.digest, got.ticks], c.id).toEqual([c.expect.digest, c.expect.ticks]);
    }
  });
  it('the knight and the ranger really play differently there (the kit is on)', () => {
    for (const c of golden.cases.filter((x) => x.id === 'ninja-roam-2/knight/boss' || x.id === 'ninja-roam-2/ranger/boss')) expect(runNinjaCase({ ...c, ruleset: CI }).digest, c.id).not.toBe(c.expect.digest);
  });
});

describe('replay, warnings and Auto on the class-identity ruleset', () => {
  const play = (cls: CombatClass, seed: number, ticks: number, r: Ruleset = CI) => {
    const variant: RunVariant = { dodgeCdTicks: 17, start: 'boss', combatClass: cls };
    const w = createWorld(seed, variant, r) as NinjaWorld, bot = new Bot(1, { useSkills: true }), log = new InputLog(), ev: Record<string, any>[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let i = 0; i < ticks && !w.finished; i++) { const inp = bot.think(w); log.push(inp); const at = w.tick; for (const e of w.step(inp)) ev.push({ ...e, at }); }
    return { w, log, ev, variant };
  };
  it.each(CLASS_ID_RULESETS.flatMap((r) => (['knight', 'ranger'] as const).map((c) => [r, c] as const)))('%s %s: the server path replays the client\'s run to the same summary, twice', (r, cls) => {
    const { w, log, variant } = play(cls, 5, 1500, r as Ruleset);
    const a = replayRun(5, log.data, undefined, variant, r as Ruleset), b = replayRun(5, log.data, undefined, variant, r as Ruleset);
    expect(a.ok).toBe(true);
    expect(a.summary).toEqual(w.summary());
    expect(b).toEqual(a);
    const wrong = replayRun(5, log.data, undefined, variant, stageRuleset(r as Ruleset)); // the same inputs under the stage ruleset are another run
    expect(wrong.summary).not.toEqual(a.summary);
  });
  it.each(['knight', 'ranger'] as const)('%s: every enemy warning keeps its full time while the kit is used (fields, arrows, marks)', (cls) => {
    const { w, ev } = play(cls, 3, 2400);
    expect(ev.some((e) => e.t === 'field-spawn')).toBe(true);
    const B = NINJA.mob;
    for (const t of ev) {
      if (t.t !== 'mob-tell') continue;
      const kind = w.actors.find((a) => a.id === t.id)!.kind as 'puffcap' | 'thornling';
      expect(t.hit).toBe(B[kind].basic.hit);
      const s = ev.find((x) => x.t === 'mob-strike' && x.id === t.id && x.at >= t.at);
      if (s) expect(s.at - t.at).toBe(t.hit);
    }
    // a ring's whole time is its attack's own windup (x the boss's phase-2 factor): nothing the kit does shortens one
    const seen = new Map<number, number>();
    const w2 = createWorld(3, { dodgeCdTicks: 17, start: 'boss', combatClass: cls }, CI) as NinjaWorld, bot = new Bot(1, { useSkills: true });
    for (let i = 0; i < 2400 && !w2.finished; i++) { w2.step(bot.think(w2)); for (const t of w2.tele) if (!seen.has(t.id)) seen.set(t.id, t.total); }
    expect(seen.size).toBeGreaterThan(5);
    for (const [, total] of seen) expect(total).toBeGreaterThanOrEqual(0.65 - 1e-9);
  });
  it('Auto alone (no input) does not beat the stage 1 boss with either kit, on any of 5 seeds', () => {
    for (const cls of ['knight', 'ranger'] as const) for (const s of [1, 2, 3, 4, 5]) expect(runBoss(CI, s, 'auto', cls).win1, `${cls} ${s}`).toBe(false);
  });
});
