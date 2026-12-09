// DES-041 §8 (owner 2026-12-08 "ปรับอันติลูกไฟ ให้ตกเพิ่ม นานกว่านี้ ซัก 3-4 วิ"): the long ult rain. A sim change, gated by the run's recorded
// variant (`ult: 'rain'`) on a skill-aim ruleset: 10 beats over 3.5 s, each a blow on every enemy in the ult's circle, 120 in all
// (the old 24 + 32 + 64), a heavy last blow. Every run without the variant, and every old log, is what it was (the goldens prove the
// rulesets; here: the events of a run without the variant carry none of the new fields).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import { server } from '../server/index.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Actor, SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN, InputLog, NO_INPUT, type TickInput } from '../shared/sim/input.ts';
import { DEFAULT_VARIANT, parseVariant, type RunVariant } from '../shared/sim/variant.ts';
import { NINJA, NINJA_SKILL_AIM, NINJA_ULT_RAIN } from '../shared/data/tuning.ts';
import { tuningHash, runTuningHash, SKILL_AIM_RULESETS, NINJA_RULESETS, type Ruleset } from '../shared/sim/ruleset.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { FireUltCore, FIRE_ULT, rainPlan, splash, type FireImpact, type FireSprite } from '../src/render/fireUlt.ts';
import { CueMapper } from '../src/sound/realSfx.ts';
import { shakeOf } from '../src/seyrin/screenShake.ts';
import { UltFeel } from '../src/seyrin/ultFeel.ts';
import { ultBlow } from '../src/render/ultBeat.ts';
import { Bot } from './bot.ts';
import { AUTO_ON } from './autoBossRun.ts';

const R = NINJA_SKILL_AIM.ultR, B = NINJA_ULT_RAIN, LAST = B.beats.length - 1;
const RAIN: RunVariant = { ...DEFAULT_VARIANT, combatClass: 'knight', ult: 'rain' }, OLD: RunVariant = { ...DEFAULT_VARIANT, combatClass: 'knight' };
type Pulse = Extract<SimEvent, { t: 'attack-pulse' }>; type Hit = Extract<SimEvent, { t: 'hit' }>; type Start = Extract<SimEvent, { t: 'action-start' }>;

/** a knight with a full meter, one sturdy enemy 2 m ahead (the lock), `more` = other enemies by offset from the lock; presses the ult on
 *  tick 0 and `press[i]` on tick i after it; returns every event per tick */
function cast(variant: RunVariant, o: { ruleset?: Ruleset; ticks?: number; more?: [number, number][]; press?: Record<number, number>; kill?: number } = {}) {
  const w = createWorld(3, variant, o.ruleset ?? ('ninja-roam-2' as Ruleset)) as NinjaWorld, p = w.player;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  p.fx = 0; p.fz = -1;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap'), put = (a: Actor, x: number, z: number) => Object.assign(a, { alive: true, hp: 9999, maxHp: 9999, x, z, state: 'recover', st: 1e9, active: true, flinch: 0 });
  const lock = put(mobs[0], p.x, p.z - 2), others = (o.more ?? []).map(([dx, dz], i) => put(mobs[i + 1], lock.x + dx, lock.z + dz));
  (w as unknown as { setMeter(v: number): void }).setMeter(100);
  const t0 = w.tick, ev: SimEvent[] = [], byTick: SimEvent[][] = [];
  for (let i = 0; i < (o.ticks ?? 140); i++) {
    if (o.kill === i) (w as unknown as { fall(now: number): void }).fall(w.tick); // the caster falls (as a boss blow would do it)
    const e = w.step(quantize(0, 0, i === 0 ? BTN.ULT : o.press?.[i] ?? 0)); ev.push(...e); byTick.push(e);
    if (o.kill === undefined || i < o.kill) p.hp = p.maxHp;
  }
  return { w, t0, ev, byTick, lock, others, px: p.x, pz: p.z };
}
const pulses = (ev: SimEvent[]) => ev.filter((e): e is Pulse => e.t === 'attack-pulse' && e.kind === 'lumen_loom');
const hitsOn = (ev: SimEvent[], id: number) => ev.filter((e): e is Hit => e.t === 'hit' && e.byPlayer && e.target === id);

describe('the variant: recorded, whitelisted, left out = the old ult', () => {
  it('parseVariant takes ult: "rain" and nothing else; without it the parsed variant has no ult field (old logs)', () => {
    expect(parseVariant({ ult: 'rain' })).toEqual({ dodgeCdTicks: 17, start: 'normal', ult: 'rain' });
    expect(parseVariant({ combatClass: 'knight', ult: 'rain' })).toEqual({ dodgeCdTicks: 17, start: 'normal', combatClass: 'knight', ult: 'rain' });
    for (const bad of ['long', 'RAIN', true, 1, null, {}]) expect(parseVariant({ ult: bad }), String(bad)).toBeNull();
    expect(parseVariant({ combatClass: 'knight' })).toEqual({ dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' });
    expect('ult' in parseVariant(undefined)!).toBe(false);
  });
  it('the tuning hash of every ruleset is what it was; only a run with the rain covers its numbers', () => {
    for (const r of NINJA_RULESETS) { expect(runTuningHash(r), r).toBe(tuningHash(r)); expect(runTuningHash(r, OLD), r).toBe(tuningHash(r)); }
    for (const r of SKILL_AIM_RULESETS) expect(runTuningHash(r, RAIN), r).not.toBe(tuningHash(r));
    expect('beats' in NINJA.loom).toBe(false); // kept out of NINJA
  });
  it('the numbers: 10 beats, the last 3.5 s after the press (the owner\'s 3-4 s), the old total, a heavy last blow', () => {
    expect(B.beats.length).toBe(10); expect(B.dmg.length).toBe(B.beats.length);
    expect(B.beats[LAST] / 30).toBeGreaterThanOrEqual(3); expect(B.beats[LAST] / 30).toBeLessThanOrEqual(4);
    expect([...B.beats]).toEqual([...B.beats].sort((a, b) => a - b)); expect(new Set(B.beats).size).toBe(B.beats.length);
    expect(B.dmg.reduce((a, b) => a + b, 0)).toBe(NINJA.loom.dmg.reduce((a, b) => a + b, 0));
    expect(B.dmg[LAST]).toBeGreaterThanOrEqual(3 * Math.max(...B.dmg.slice(0, LAST)));
  });
});

describe('the sim: the damage follows the rain', () => {
  const run = cast(RAIN, { more: [[R - 0.5, 0], [R + 2, 0]] }), ps = pulses(run.ev);
  it('one blow per beat on its tick, on the point locked at the press, with the ult\'s circle', () => {
    expect(ps.map((p) => p.tick - run.t0)).toEqual([...B.beats]);
    expect(ps.map((p) => p.pulseIndex)).toEqual(B.beats.map((_, i) => i));
    for (const p of ps) { expect([p.x, p.z, p.ring, p.beats]).toEqual([run.lock.x, run.lock.z, R, B.beats.length]); }
    const s = run.ev.find((e): e is Start => e.t === 'action-start' && e.kind === 'lumen_loom')!;
    expect([s.tx, s.tz]).toEqual([run.lock.x, run.lock.z]); expect(s.beats).toEqual([...B.beats]);
  });
  it('each target in the circle takes every beat: 8 x 9 + 48 = 120, the same total as the old ult; outside the circle nothing', () => {
    for (const e of [run.lock, run.others[0]]) {
      const h = hitsOn(run.ev, e.id);
      expect(h.map((x) => x.amount)).toEqual([...B.dmg]);
      expect(9999 - e.hp).toBe(120);
      expect(h.every((x) => x.sourceActionKind === 'lumen_loom' && x.beats === B.beats.length)).toBe(true);
      expect(new Set(h.map((x) => x.sourceActionId)).size).toBe(1); // one press: one damage total on screen
    }
    expect(hitsOn(run.ev, run.others[1].id)).toHaveLength(0); expect(run.others[1].hp).toBe(9999);
    const old = cast(OLD); expect(9999 - old.lock.hp).toBe(120);
  });
  it('the caster is busy only for the cast (as before); a dodge cancels his action, not the rain', () => {
    expect(run.w.ns.action).toBeNull();
    const d = cast(RAIN, { press: { 10: BTN.DODGE } });
    expect(d.ev.some((e) => e.t === 'action-cancel' && e.kind === 'lumen_loom')).toBe(true);
    expect(pulses(d.ev).length).toBe(B.beats.length); expect(9999 - d.lock.hp).toBe(120);
    const o = cast(OLD, { press: { 10: BTN.DODGE } }); expect(9999 - o.lock.hp).toBe(NINJA.loom.dmg[0]); // the old ult loses its later blows
  });
  it('the circle stays where it was laid: an enemy that walks out stops taking beats; the rain ends when the caster falls', () => {
    const w = cast(RAIN, { ticks: 1 });
    const out: number[] = [];
    for (let i = 1; i < 140; i++) { if (i === 40) { w.lock.x += R + 3; } w.w.player.hp = w.w.player.maxHp; for (const e of w.w.step(quantize(0, 0, 0))) if (e.t === 'hit' && e.byPlayer) out.push(i); }
    expect(out).toEqual(B.beats.filter((b) => b < 40));
    const f = cast(RAIN, { kill: 30 });
    expect(pulses(f.ev).map((p) => p.tick - f.t0)).toEqual(B.beats.filter((b) => b < 30)); expect(f.w.rains).toHaveLength(0);
  });
  it('no meter from the rain (the ult never gives any) and a second ult cannot start without a full meter', () => {
    expect(run.w.ns.meter).toBe(0); expect(run.w.run.ults).toBe(1);
  });
  it('only where the ult goes to the locked enemy: on an older ruleset the variant changes nothing', () => {
    const a = cast(RAIN, { ruleset: 'ninja-roam-1' as Ruleset }), b = cast(OLD, { ruleset: 'ninja-roam-1' as Ruleset });
    expect(JSON.stringify(a.ev)).toBe(JSON.stringify(b.ev)); expect(a.w.ultRain).toBe(false);
  });
  it('a run without the variant carries none of the new fields (old pictures, sounds and logs see what they saw)', () => {
    const o = cast(OLD), s = JSON.stringify(o.ev);
    expect(s).not.toContain('"beats"'); expect(o.w.ultRain).toBe(false); expect(o.w.rains).toHaveLength(0);
    expect(pulses(o.ev).map((p) => p.tick - o.t0)).toEqual([...NINJA.loom.hits]);
  });
  it('deterministic: the same seed and inputs give the same events, tick by tick', () => {
    expect(JSON.stringify(cast(RAIN, { more: [[R - 0.5, 0], [R + 2, 0]] }).ev)).toBe(JSON.stringify(run.ev));
  });
});

describe('replay: the server path replays the rain from the recorded variant', () => {
  it('a boss fight with ults (bot walks in, Auto fights, the ult pressed whenever the meter is full) replays to the same result; without the variant it does not', () => {
    const v: RunVariant = { dodgeCdTicks: 17, start: 'boss', combatClass: 'knight', ult: 'rain' };
    const w = createWorld(4, v, 'ninja-roam-2' as Ruleset) as NinjaWorld, log = new InputLog(), bot = new Bot(1);
    let on = false, beats = 0;
    for (let i = 0; i < 30 * 70 && !w.finished && !w.ns.down; i++) {
      let inp: TickInput = w.bossStarted ? { ...NO_INPUT } : bot.think(w);
      if (w.bossStarted && !on) { inp = { ...inp, auto: AUTO_ON }; on = true; }
      if (w.bossStarted && w.ns.meter >= NINJA.loom.meterCost && i % 2 === 0) inp = { ...inp, b: inp.b | BTN.ULT }; // every other tick: a press is an edge
      log.push(inp);
      for (const e of w.step(inp)) if (e.t === 'attack-pulse' && e.kind === 'lumen_loom') { expect(e.beats).toBe(B.beats.length); beats++; }
    }
    expect(w.run.ults).toBeGreaterThanOrEqual(1); expect(beats).toBeGreaterThanOrEqual(B.beats.length);
    const a = replayRun(4, log.data, undefined, v, 'ninja-roam-2' as Ruleset), b = replayRun(4, log.data, undefined, v, 'ninja-roam-2' as Ruleset);
    expect(a.ok).toBe(true); expect(a.summary).toEqual(w.summary()); expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect((a as { runDmg?: Record<string, number> }).runDmg).toEqual({ ...w.run.dmg });
    const old = replayRun(4, log.data, undefined, { dodgeCdTicks: 17, start: 'boss', combatClass: 'knight' }, 'ninja-roam-2' as Ruleset);
    expect(JSON.stringify(old)).not.toBe(JSON.stringify(a)); // the variant is part of the run: the same inputs under the old ult are another run
  });
});

describe('the server: the variant is whitelisted and bound to the run', () => {
  let base = ''; const env = process.env.SYNES_REVIEW_RULESETS;
  beforeAll(async () => { process.env.SYNES_REVIEW_RULESETS = '1'; await new Promise<void>((r) => server.listen(0, r)); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; });
  afterAll(() => { server.close(); if (env === undefined) delete process.env.SYNES_REVIEW_RULESETS; else process.env.SYNES_REVIEW_RULESETS = env; });
  const post = (p: string, b: unknown) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, body: await r.json() }));
  it('accepts ult: "rain" on a skill-aim ruleset (and echoes it), rejects it elsewhere and any other value; the hash must be the run\'s', async () => {
    const ok = await post('/api/run/start', { variant: { combatClass: 'knight', ult: 'rain' }, rulesetVersion: 'ninja-roam-2', tuningHash: runTuningHash('ninja-roam-2', RAIN) });
    expect(ok.status).toBe(200); expect(ok.body.variant.ult).toBe('rain'); expect(ok.body.tuningHash).toBe(runTuningHash('ninja-roam-2', RAIN));
    const plain = await post('/api/run/start', { variant: { combatClass: 'knight' }, rulesetVersion: 'ninja-roam-2', tuningHash: tuningHash('ninja-roam-2') });
    expect(plain.status).toBe(200); expect('ult' in plain.body.variant).toBe(false);
    expect((await post('/api/run/start', { variant: { combatClass: 'knight', ult: 'rain' }, rulesetVersion: 'ninja-roam-2', tuningHash: tuningHash('ninja-roam-2') })).body.error).toBe('tuning-mismatch');
    for (const r of ['ninja-roam-1', 'combat-2']) expect((await post('/api/run/start', { variant: { ult: 'rain' }, rulesetVersion: r })).body.error, r).toBe('bad-variant');
    expect((await post('/api/run/start', { variant: { ult: 'storm' }, rulesetVersion: 'ninja-roam-2' })).body.error).toBe('bad-variant');
  });
});

describe('the pictures follow the beats (src/render/fireUlt.ts)', () => {
  const run = cast(RAIN, { ticks: 200 });
  const play = (low: boolean, ev = run.byTick) => {
    const core = new FireUltCore(low), frames: { t: number; s: FireSprite[] }[] = [], impacts: FireImpact[] = [], field: number[] = [];
    ev.forEach((e, i) => { impacts.push(...core.observe(e)); frames.push({ t: run.t0 + i, s: core.frame(run.t0 + i + 0.5, low).map((x) => ({ ...x })) }); field.push(core.field(run.t0 + i + 0.5).length); });
    return { core, frames, impacts, field };
  };
  const med = play(false), low = play(true), plan = rainPlan(B.beats);
  it('one meteor per beat, landing on the sim\'s blow tick; the last is the big one, alone on the locked enemy', () => {
    for (const r of [med, low]) {
      expect(r.impacts.map((i) => i.tick - run.t0)).toEqual([...B.beats]);
      expect(r.impacts.map((i) => i.big)).toEqual(B.beats.map((_, i) => i === LAST));
      expect([r.impacts[LAST].x, r.impacts[LAST].z]).toEqual([run.lock.x, run.lock.z]);
    }
    expect(plan.map((m) => m.wave)).toEqual([0, 0, 1, 0, 0, 1, 0, 0, 1, 2]);
  });
  it('every landing inside the circle locked at the press with its whole splash, off the caster, not behind him, each on its own spot', () => {
    for (const i of med.impacts) {
      const m = plan[i.n], sp = splash(m.wave, m.k);
      expect(Math.hypot(i.x - run.lock.x, i.z - run.lock.z) + sp, `n${i.n}`).toBeLessThanOrEqual(R + 1e-9);
      if (!i.big) expect(Math.hypot(i.x - run.px, i.z - run.pz), `n${i.n}`).toBeGreaterThanOrEqual(FIRE_ULT.meteor.scatter.keep + sp - 1e-9);
      expect(-(i.z - run.pz), `n${i.n}`).toBeGreaterThanOrEqual(-1e-9); // the caster faces -z
    }
    expect(new Set(med.impacts.map((i) => `${i.x.toFixed(2)},${i.z.toFixed(2)}`)).size).toBe(B.beats.length);
  });
  it('the budget does not grow with the rain: Low never over 72 quads, Medium never over 160, and never more than 2 meteors in the air', () => {
    let pl = 0, pm = 0;
    for (const f of low.frames) pl = Math.max(pl, f.s.length);
    for (const f of med.frames) { pm = Math.max(pm, f.s.length); expect(new Set(f.s.filter((s) => s.tag === 'meteor').map((s) => s.n)).size).toBeLessThanOrEqual(2); }
    expect(pl).toBeLessThanOrEqual(FIRE_ULT.cap.low - 12); expect(pm).toBeLessThanOrEqual(FIRE_ULT.cap.medium - 40); // room to spare, nothing dropped
  });
  it('team A\'s fades hold for the long rain: each landing\'s fire is gone within 30 ticks of its own blow, everything within 30 of the last; the field within 6', () => {
    const lastHit = run.t0 + B.beats[LAST];
    for (const r of [med, low]) {
      const last = [...r.frames].reverse().find((x) => x.s.length > 0)!;
      expect(last.t + 0.5 - lastHit).toBeLessThanOrEqual(30);
      expect(r.field.slice(1, B.beats[LAST] + 1).every((n) => n === 1)).toBe(true); // lit through the rain
      expect(r.field[B.beats[LAST] + 6]).toBe(0);
      // a 02 landing (flames + crack) early in the rain: nothing of it left 31 ticks after its blow
      const m = plan.find((x) => x.wave === 1)!, im = r.impacts[m.n];
      const near = (s: FireSprite) => s.tag !== 'meteor' && s.tag !== 'spark' && Math.hypot(s.x - im.x, s.z - im.z) < 1.2;
      expect(r.frames.find((f) => f.t === im.tick + 5)!.s.some(near)).toBe(true);
      expect(r.frames.find((f) => f.t === im.tick + 31)!.s.filter((s) => s.tag === 'burn' || s.tag === 'crack' || s.tag === 'erupt').some(near)).toBe(false);
    }
  });
  it('a dodge that cancels the cast does not stop the pictures either; a fall clears them', () => {
    const d = cast(RAIN, { ticks: 200, press: { 10: BTN.DODGE } }), r = play(false, d.byTick);
    expect(r.impacts.length).toBe(B.beats.length);
    const f = cast(RAIN, { ticks: 60, kill: 30 }), c = new FireUltCore();
    f.byTick.forEach((e) => c.observe(e));
    expect(c.busy).toBe(false);
  });
});

describe('thinned feedback: no heavy sound, shake or held frame on every fireball', () => {
  const run = cast(RAIN);
  it('real sounds: fire rushing down at the press, a light impact per beat, the heavy one only on the last', () => {
    const map = new CueMapper(), heard: [string, number, number][] = [];
    run.byTick.forEach((es, i) => { for (const c of map.map(es, 'knight', run.t0 + i)) if (/^(ult_|fire_)/.test(c.id)) heard.push([c.id, i, c.gain]); });
    expect(heard.filter((h) => h[0] === 'ult_final').map((h) => h[1])).toEqual([B.beats[LAST]]);
    expect(heard.filter((h) => h[0] === 'fire_tail')).toHaveLength(1); expect(heard.filter((h) => h[0] === 'fire_down').map((h) => h[1])).toEqual([0]);
    const light = heard.filter((h) => h[0] === 'ult_hit');
    expect(light.map((h) => h[1])).toEqual(B.beats.slice(0, LAST)); expect(Math.max(...light.map((h) => h[2]))).toBeLessThanOrEqual(0.55);
  });
  it('shake: the first blow lightly, the last heavily, none between', () => {
    const ctx = { playerId: run.w.player.id, bossId: -1, stepOf: () => 0 };
    const asks = hitsOn(run.ev, run.lock.id).map((h) => shakeOf(h, ctx));
    expect(asks.map((a) => a !== null)).toEqual(B.beats.map((_, i) => i === 0 || i === LAST));
  });
  it('camera feel: the push-in lasts the cast only and no frame is held (the player is free while it rains)', () => {
    const f = new UltFeel(); run.byTick.forEach((e) => f.observe(e));
    expect(f.push(run.t0 + 10, true)).toBeGreaterThan(0);
    expect(f.push(run.t0 + NINJA.loom.end + 12, true)).toBe(0);
    expect((f as unknown as { hold: unknown }).hold).toBeNull();
  });
  it('the older readers see the rain as first / middle / heavy last', () => {
    expect(B.beats.map((_, i) => ultBlow(i, B.beats.length))).toEqual([0, 1, 1, 1, 1, 1, 1, 1, 1, 2]);
    expect([0, 1, 2].map((i) => ultBlow(i))).toEqual([0, 1, 2]);
  });
});
