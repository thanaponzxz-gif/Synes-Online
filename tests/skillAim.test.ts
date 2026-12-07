// DES-040 §3 (owner 2026-12-04 "ปรับการใช้สกิลให้ใช้ใส่มอนเตอร์ที่เราทาเกตอยู่"): on the rulesets that turn it on, skills 1-3 and the
// ult go to the enemy the gold target ring is on (the same pick the basic attack makes, or the last enemy hit for 1.5 s); with no
// such enemy they work as before. The old rulesets (the golden five and the rest) are not touched.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Actor, SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { ALL_RULESETS, skillAimFor, stageRuleset, SKILL_AIM_RULESETS, type Ruleset } from '../shared/sim/ruleset.ts';
import { DEFAULT_VARIANT, type CombatClass } from '../shared/sim/variant.ts';
import { NINJA, NINJA_SKILL_AIM } from '../shared/data/tuning.ts';
import { packAuto, defaultAuto } from '../shared/sim/auto.ts';

type Start = Extract<SimEvent, { t: 'action-start' }>;
type Spawn = Extract<SimEvent, { t: 'field-spawn' }>;
type Hit = Extract<SimEvent, { t: 'hit' }>;

/** a world on `r` with every enemy gone, the player facing -z; `put` brings one resting, sturdy common monster back at (dx, dz) */
function lab(r: Ruleset, cls?: CombatClass) {
  const w = createWorld(3, cls ? { ...DEFAULT_VARIANT, combatClass: cls } : DEFAULT_VARIANT, r) as NinjaWorld, p = w.player;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  w.tele = []; p.fx = 0; p.fz = -1;
  const put = (dx: number, dz: number, hp = 9999): Actor => {
    const e = w.actors.find((a) => a.kind === 'puffcap' && !a.alive)!;
    Object.assign(e, { alive: true, hp, maxHp: hp, x: p.x + dx, z: p.z + dz, state: 'recover', st: 1e9, active: true, flinch: 0 });
    return e;
  };
  return { w, p, put };
}
/** press `b` on the first tick (stick mx, mz on every tick), step `ticks`, keep the player alive; returns every event */
function press(w: NinjaWorld, b: number, ticks: number, mx = 0, mz = 0): SimEvent[] {
  const ev: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { const q = quantize(mx, mz, i === 0 ? b : 0); ev.push(...w.step(q)); w.player.hp = w.player.maxHp; }
  return ev;
}
const start = (ev: SimEvent[], kind: string) => ev.find((e): e is Start => e.t === 'action-start' && e.kind === kind);
const hits = (ev: SimEvent[], kind: string, id?: number) => ev.filter((e): e is Hit => e.t === 'hit' && e.byPlayer === true && e.sourceActionKind === kind && (id === undefined || e.target === id));
const full = (w: NinjaWorld) => { (w as unknown as { setMeter(v: number): void }).setMeter(NINJA.loom.meterCost); };
const AIM = 'ninja-roam-2' as Ruleset, OLD = 'ninja-roam-1' as Ruleset;

describe('which rulesets aim skills at the locked target', () => {
  it('the stage 1 hunt, the frost lake and the wind-leaf forest; never the golden five or any other', () => {
    expect([...SKILL_AIM_RULESETS].sort()).toEqual(['ninja-roam-2', 'ninja-roam-3', 'ninja-stage2-2', 'ninja-stage2-3', 'ninja-windleaf-1', 'ninja-windleaf-2']); // DES-043: the pack-leader versions too
    for (const r of ALL_RULESETS) expect(skillAimFor(r), r).toBe((SKILL_AIM_RULESETS as readonly string[]).includes(stageRuleset(r))); // DES-049: a class-identity ruleset aims as its stage ruleset does
    for (const r of ['ninja-roam-1', 'ninja-stage2-1', 'ninja-stage3-1', 'ninja-stage4-1', 'ninja-stage5-1'] as Ruleset[]) expect(skillAimFor(r), r).toBe(false);
  });
});

describe.each(SKILL_AIM_RULESETS.map((r) => [r]))('%s: skills go to the locked enemy', (r) => {
  it('the ult turns to an enemy at the side and all three blows land on it (the old rule would face ahead and miss)', () => {
    const { w, put } = lab(r as Ruleset); const e = put(2, 0); full(w);
    expect(w.skillTargetId()).toBe(e.id);
    const ev = press(w, BTN.ULT, NINJA.loom.end + 1);
    const s = start(ev, 'lumen_loom')!;
    expect([s.fx, s.fz].map((v) => +v.toFixed(6))).toEqual([1, 0]);
    expect(hits(ev, 'lumen_loom', e.id).map((h) => h.amount)).toEqual([...NINJA.loom.dmg]);
  });
  it('the ult bursts in a circle round the locked enemy: everything within ultR of it is hit, behind the player too; farther is not', () => {
    const { w, p, put } = lab(r as Ruleset); const e = put(2, 0), back = put(-2, 0), far = put(-3.6, 0); full(w);
    const ex = e.x, ez = e.z; // where it stood at the press (bodies may be nudged later)
    expect(Math.hypot(far.x - ex, far.z - ez)).toBeGreaterThan(NINJA_SKILL_AIM.ultR + far.r);
    const ev = press(w, BTN.ULT, NINJA.loom.end + 1);
    expect(start(ev, 'lumen_loom')).toMatchObject({ tx: ex, tz: ez });
    const pulses = ev.filter((x): x is Extract<SimEvent, { t: 'attack-pulse' }> => x.t === 'attack-pulse' && x.kind === 'lumen_loom');
    expect(pulses.map((x) => [x.x, x.z, x.ring])).toEqual([[ex, ez, NINJA_SKILL_AIM.ultR], [ex, ez, NINJA_SKILL_AIM.ultR], [ex, ez, NINJA_SKILL_AIM.ultR]]);
    for (const t of [e, back]) expect(hits(ev, 'lumen_loom', t.id).map((h) => h.amount), `${t.x - p.x}`).toEqual([...NINJA.loom.dmg]);
    expect(hits(ev, 'lumen_loom', far.id).length).toBe(0);
  });
  it('with no enemy locked the ult bursts round the player (an enemy behind is hit, unlike the old cone)', () => {
    const { w, p, put } = lab(r as Ruleset); full(w); const x0 = p.x, z0 = p.z; const behind = put(0, 3.8); behind.active = false; behind.state = 'idle';
    expect(w.skillTargetId()).toBe(0);
    const ev = press(w, BTN.ULT, NINJA.loom.end + 1);
    expect(start(ev, 'lumen_loom')).toMatchObject({ tx: x0, tz: z0 });
    expect(hits(ev, 'lumen_loom', behind.id).length).toBe(3);
  });
  it('a locked enemy beyond castReach: the burst goes castReach toward it', () => {
    const { w, p, put } = lab(r as Ruleset); const e = put(0, -1.5, 99999);
    press(w, BTN.ATTACK, 12); e.x = p.x + 8; e.z = p.z; full(w); const x0 = p.x, z0 = p.z;
    const s = start(press(w, BTN.ULT, 2), 'lumen_loom')!;
    expect(s.tz! - z0).toBeCloseTo(0, 9);
    expect(s.tx! - x0).toBeCloseTo(NINJA_SKILL_AIM.castReach, 9);
  });
  it('per enemy the ult still deals 24 / 32 / 64, and against a group it fells no fewer than skill 3', () => {
    const group = (b: number) => {
      const { w, put } = lab(r as Ruleset, 'knight'); full(w);
      const g = [put(0, -2), put(1.5, -3), put(-1.5, -3)].map((e) => { e.hp = e.maxHp = 72; return e; });
      press(w, b, b === BTN.ULT ? NINJA.loom.end + 1 : NINJA.storm.spawnTick + NINJA.storm.life + 2);
      return { felled: g.filter((e) => !e.alive).length, dmg: g.reduce((s, e) => s + (72 - Math.max(0, e.hp)), 0) };
    };
    const u = group(BTN.ULT), s = group(BTN.SKILL3);
    expect(u.felled).toBe(3);
    expect(u.felled).toBeGreaterThanOrEqual(s.felled);
    expect(u.dmg).toBeGreaterThanOrEqual(s.dmg);
  });
  it('the skill target is aimTargetId() of that tick whenever there is one (12 layouts)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { w, p, put } = lab(r as Ruleset);
      const rnd = (k: number) => ((Math.imul(seed * 7919 + k, 2654435761) >>> 0) / 4294967296);
      for (let i = 0; i < 3; i++) { const an = rnd(i) * Math.PI * 2, d = 1.2 + 2.2 * rnd(i + 10); put(Math.cos(an) * d, Math.sin(an) * d); }
      full(w);
      const id = w.aimTargetId(), t = w.actors.find((a) => a.id === id)!, tx = t.x, tz = t.z;
      expect(id, `seed ${seed}`).not.toBe(0);
      expect(w.skillTargetId()).toBe(id);
      const s = start(press(w, BTN.ULT, 2, -tx + p.x, -tz + p.z), 'lumen_loom')!; // the stick pushed AWAY from it
      expect([s.tx, s.tz], `seed ${seed}`).toEqual([tx, tz]);
    }
  });
  it('no new protection: a warning that lands during the ult still hurts', () => {
    const { w, p, put } = lab(r as Ruleset); const e = put(2, 0); full(w);
    const src = w.actors.find((a) => a.kind === 'thornling' && !a.alive)!;
    Object.assign(src, { alive: true, hp: 9999, maxHp: 9999, x: p.x, z: p.z - 9, state: 'recover', st: 1e9, active: false });
    w.tele.push({ id: 777, owner: src.id, atk: { id: 'lab', nameTh: 'lab', shape: 'circle', windup: 1, dmg: 10, r: 60, tipTh: '' }, enemyTh: 'lab', shape: 'circle',
      x: p.x, z: p.z, dx: 0, dz: 1, r: 60, w: 0, cos: 0, t: 8.5 / 30, total: 1, area: true } as never);
    const ev: SimEvent[] = []; const hp0 = p.hp;
    for (let i = 0; i < 12; i++) ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0)));
    expect(start(ev, 'lumen_loom')).toBeTruthy();
    expect(p.hp).toBe(hp0 - 10);
    void e;
  });
  it('skill 3 lays its circle on the locked enemy, not under the player', () => {
    const { w, p, put } = lab(r as Ruleset); const e = put(-3, 0.5); const x0 = p.x, z0 = p.z;
    const ev = press(w, BTN.SKILL3, NINJA.storm.spawnTick + 2);
    const f = ev.find((x): x is Spawn => x.t === 'field-spawn')!;
    expect([f.x, f.z]).toEqual([e.x, e.z]);
    expect([f.x, f.z]).not.toEqual([x0, z0]);
  });
  it('skill 2 (the knot cone) and skill 1 turn to the locked enemy', () => {
    const k = lab(r as Ruleset); const e = k.put(0, 2.5);
    const kev = press(k.w, BTN.SKILL2, NINJA.knot.end + 1);
    expect([start(kev, 'resonant_knot')!.fx, start(kev, 'resonant_knot')!.fz].map((v) => +v.toFixed(6))).toEqual([0, 1]);
    expect(hits(kev, 'resonant_knot', e.id).length).toBe(1);
    const s = lab(r as Ruleset); s.put(-1.5, 0);
    const sev = press(s.w, BTN.SKILL, 3);
    expect([start(sev, 'spin_slash')!.fx, start(sev, 'spin_slash')!.fz].map((v) => +v.toFixed(6))).toEqual([-1, 0]);
  });
  it('the locked enemy wins over the stick, as it does for the basic attack', () => {
    const { w, put } = lab(r as Ruleset); put(2, 0); full(w);
    const s = start(press(w, BTN.ULT, 2, 0, -1), 'lumen_loom')!;
    expect([s.fx, s.fz].map((v) => +v.toFixed(6))).toEqual([1, 0]);
  });
  it('with no enemy locked the skills work as before: the stick, else the facing; the circle under the player', () => {
    const a = lab(r as Ruleset); full(a.w); a.put(20, 0);
    expect(a.w.skillTargetId()).toBe(0);
    const s = start(press(a.w, BTN.ULT, 2, -1, 0), 'lumen_loom')!;
    expect([s.fx, s.fz].map((v) => +v.toFixed(6))).toEqual([-1, 0]);
    const b = lab(r as Ruleset); const x0 = b.p.x, z0 = b.p.z;
    const ev = press(b.w, BTN.SKILL3, NINJA.storm.spawnTick + 2);
    expect(start(ev, 'chime_storm')).toMatchObject({ fx: 0, fz: -1 });
    const f = ev.find((x): x is Spawn => x.t === 'field-spawn')!;
    expect([f.x, f.z]).toEqual([x0, z0]);
  });
  it('the last enemy hit stays locked for 1.5 s after it left the attack reach (the ring lingers that long too)', () => {
    const { w, p, put } = lab(r as Ruleset); const e = put(0, -1.5, 99999);
    press(w, BTN.ATTACK, 12); // the first swing lands on it
    const hitAt = w.tick; e.x = p.x - 7; e.z = p.z; // it is thrown far to the west: out of the attack's reach
    expect(w.aimTargetId()).toBe(0);
    expect(w.skillTargetId()).toBe(e.id);
    full(w); const s = start(press(w, BTN.ULT, 2), 'lumen_loom')!;
    expect([s.fx, s.fz].map((v) => +v.toFixed(6))).toEqual([-1, 0]);
    // after the linger it is no longer locked
    const b = lab(r as Ruleset); const e2 = b.put(0, -1.5, 99999); press(b.w, BTN.ATTACK, 12); e2.x = b.p.x - 7; e2.z = b.p.z;
    press(b.w, 0, NINJA_SKILL_AIM.lingerTicks + 1);
    expect(b.w.skillTargetId()).toBe(0);
    expect(hitAt).toBeGreaterThan(0);
  });
  it('a far locked enemy: the circle goes toward it, at most castReach away, on open ground', () => {
    const { w, p, put } = lab(r as Ruleset); const e = put(0, -1.5, 99999);
    press(w, BTN.ATTACK, 12); e.x = p.x + 10; e.z = p.z; const x0 = p.x, z0 = p.z;
    const ev = press(w, BTN.SKILL3, NINJA.storm.spawnTick + 2);
    const f = ev.find((x): x is Spawn => x.t === 'field-spawn')!;
    expect(Math.abs(f.z - z0)).toBeLessThan(1e-9);
    expect(f.x - x0).toBeGreaterThan(0);
    expect(f.x - x0).toBeLessThanOrEqual(NINJA_SKILL_AIM.castReach + 1e-9);
  });
  it('asking for the target changes nothing, and the same log gives the same run', () => {
    const run = () => { const { w, put } = lab(r as Ruleset); put(2, 0); put(-2.5, 1); full(w); const ev = press(w, BTN.ULT, 30); return JSON.stringify(ev) + JSON.stringify(w.actors.map((a) => [a.x, a.z, a.hp])); };
    const { w, put } = lab(r as Ruleset); put(2, 0); const snap = JSON.stringify(w.actors.map((a) => [a.x, a.z, a.hp, a.state]));
    w.skillTargetId(); w.skillTargetId();
    expect(JSON.stringify(w.actors.map((a) => [a.x, a.z, a.hp, a.state]))).toBe(snap);
    expect(run()).toBe(run());
  });
});

describe('the old rulesets keep the old rule', () => {
  it.each(['ninja-roam-1', 'ninja-stage2-1', 'ninja-stage5-1'] as Ruleset[])('%s: the ult faces ahead even with an enemy aimed at the side', (r) => {
    const { w, put } = lab(r); const e = put(2, 0); full(w);
    expect(w.aimTargetId()).toBe(e.id);
    const ev = press(w, BTN.ULT, NINJA.loom.end + 1);
    expect(start(ev, 'lumen_loom')).toMatchObject({ fx: 0, fz: -1 });
    expect(hits(ev, 'lumen_loom', e.id).length).toBe(0);
    expect(ev.some((x) => x.t === 'attack-pulse' && 'ring' in x)).toBe(false); // the old cone, no ring on its events
    expect(start(ev, 'lumen_loom')).not.toHaveProperty('tx');
  });
  it('ninja-roam-1: skill 3 is still laid under the player', () => {
    const { w, p, put } = lab(OLD); put(-3, 0.5); const x0 = p.x, z0 = p.z;
    const f = press(w, BTN.SKILL3, NINJA.storm.spawnTick + 2).find((x): x is Spawn => x.t === 'field-spawn')!;
    expect([f.x, f.z]).toEqual([x0, z0]);
  });
});

describe('Auto still fights on an aiming ruleset', () => {
  it('Auto with all three skills on uses them on its target and wears it down', () => {
    const { w, put } = lab(AIM); const e = put(2.2, 0.4, 400);
    const s = { ...defaultAuto(), enabled: true, skills: [true, true, true] as [boolean, boolean, boolean] };
    const ev: SimEvent[] = [];
    for (let i = 0; i < 400 && e.alive; i++) { const q = quantize(0, 0, 0); if (i === 0) q.auto = packAuto(s); ev.push(...w.step(q)); w.player.hp = w.player.maxHp; }
    const kinds = new Set(hits(ev, 'chime_storm').concat(hits(ev, 'spin_slash'), hits(ev, 'attack')).map((h) => h.sourceActionKind));
    expect(kinds.has('chime_storm')).toBe(true);
    expect(e.alive).toBe(false);
  });
});

describe('DES-040 §2: the ult out-damages skill 3 on one target, for every class', () => {
  it.each(['knight', 'mage', 'barbarian', 'ranger', 'rogue', 'rogue_hooded'] as CombatClass[])('%s', (cls) => {
    const u = lab(AIM, cls); const ue = u.put(0, -2); full(u.w);
    const ult = hits(press(u.w, BTN.ULT, NINJA.loom.end + 1), 'lumen_loom', ue.id).reduce((s, h) => s + h.amount, 0);
    const st = lab(AIM, cls); const se = st.put(0, -2);
    const storm = hits(press(st.w, BTN.SKILL3, NINJA.storm.spawnTick + NINJA.storm.life + 2), 'chime_storm', se.id).reduce((s, h) => s + h.amount, 0);
    expect(ult).toBe(120);
    expect(storm).toBeGreaterThan(0);
    expect(ult).toBeGreaterThan(2 * storm); // 120 vs 35-56
  });
});
