// DES-028 §2 (replacing DES-026 package B's numbers): the pure plan of the mage's grand skill effects (src/exp/mageGrandFx.ts).
// No three.js object is made here. Expectations changed from DES-026 -> DES-028: pulse pictures are now the pillars / shock rings /
// debris (the white band cores belong to the bands themselves), hit flash alpha 0.85 -> 0.9, debris cap 36 -> 96 (Low 48, Low keeps
// half the debris instead of none), a fourth colour D (#100D2A dark ground), action end ticks (combo h+8, spin 20, knot 24, loom 33),
// and the new pillar heights (knot 6 m, storm 7 m, ult 8 m).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MageGrandPlan, HUE_HEX, CAPS, maskAlpha, type Piece, type PlanOpts } from '../src/exp/mageGrandFx.ts';
import { NINJA } from '../shared/data/tuning.ts';
import type { SimEvent, NinjaActionKind } from '../shared/sim/world.ts';

const MED: PlanOpts = { low: false, reduced: false }, LOW: PlanOpts = { low: true, reduced: false };
const START = 100;
const start = (id: number, kind: NinjaActionKind, step = 0, tick = START): SimEvent => ({ t: 'action-start', id, kind, step, startTick: tick, x: 0, z: 0, fx: 1, fz: 0 });
const pulse = (id: number, kind: NinjaActionKind, i: number, tick: number): SimEvent => ({ t: 'attack-pulse', actionId: id, kind, pulseIndex: i, tick, x: 0, z: 0, fx: 1, fz: 0 });
const at = (plan: MageGrandPlan, t: number, o = MED, tagFilter?: string) => plan.collect(t, o, []).filter((p) => !tagFilter || p.tag === tagFilter);
const sweep = (plan: MageGrandPlan, t0: number, t1: number, o = MED, step = 0.25) => { const r: { t: number; ps: Piece[] }[] = []; for (let t = t0; t <= t1; t += step) r.push({ t, ps: plan.collect(t, o, []) }); return r; };
const nonFlash = (ps: Piece[]) => ps.filter((p) => !p.flash);
/** a pulse picture: a pillar, a shock ring (arc at y 0.2), or debris */
const pulsePic = (ps: Piece[]) => ps.some((p) => p.layer === 'pillar' || p.debris || (p.shape.s === 'arc' && p.shape.y === 0.2));
const pillarTop = (ps: Piece[]) => Math.max(0, ...ps.filter((p) => p.layer === 'pillar' && p.shape.s === 'upright').map((p) => (p.shape as { y1: number }).y1));

/** every action with all its real pulses, from one start tick; storm = the cast plus the field the sim spawns on tick start + 10 */
function fullRun(kind: NinjaActionKind, step = 0) {
  const plan = new MageGrandPlan(), evs: SimEvent[] = [start(1, kind, step)];
  const ticks = kind === 'attack' ? [START + NINJA.combo.steps[step].hit] : kind === 'spin_slash' ? NINJA.spin.hits.map((h) => START + h)
    : kind === 'resonant_knot' ? [START + NINJA.knot.hit] : kind === 'lumen_loom' ? NINJA.loom.hits.map((h) => START + h) : [];
  ticks.forEach((tk, i) => evs.push(pulse(1, kind, i, tk)));
  plan.observe(evs, START);
  if (kind === 'chime_storm') {
    const s = START + NINJA.storm.spawnTick;
    plan.observe([{ t: 'field-spawn', id: 9, actionId: 1, tick: s, x: 0, z: 0, r: NINJA.storm.radius }], s);
    for (let k = 0; k < NINJA.storm.pulses; k++) plan.observe([pulse(1, 'chime_storm', k, s + NINJA.storm.firstPulse + k * NINJA.storm.every)], s);
  }
  return plan;
}
const KINDS: [NinjaActionKind, number, number][] = [['attack', 0, NINJA.combo.steps[0].range], ['attack', 1, NINJA.combo.steps[1].range], ['attack', 2, NINJA.combo.steps[2].range],
  ['spin_slash', 0, NINJA.spin.radius], ['resonant_knot', 0, NINJA.knot.range], ['chime_storm', 0, NINJA.storm.radius], ['lumen_loom', 0, NINJA.loom.range]];

describe('DES-028 mage grand effects: the plan', () => {
  it('pulse pictures appear on the sim ticks of NINJA and not before', () => {
    const hitsOf = (kind: NinjaActionKind, step = 0) => kind === 'attack' ? [NINJA.combo.steps[step].hit] : kind === 'spin_slash' ? [...NINJA.spin.hits] : kind === 'resonant_knot' ? [NINJA.knot.hit] : [...NINJA.loom.hits];
    expect(NINJA.spin.hits).toEqual([6, 12]); expect(NINJA.spin.end).toBe(18); expect(NINJA.knot.hit).toBe(14); expect(NINJA.loom.hits).toEqual([9, 15, 21]);
    expect(NINJA.combo.steps.map((s) => s.hit)).toEqual([5, 5, 9]);
    for (const [kind, step] of [['attack', 0], ['attack', 1], ['attack', 2], ['spin_slash', 0], ['resonant_knot', 0], ['lumen_loom', 0]] as [NinjaActionKind, number][]) {
      const plan = fullRun(kind, step), h = hitsOf(kind, step)[0];
      expect(pulsePic(at(plan, START + h + 0.5)), `${kind}${step}`).toBe(true);
      expect(pulsePic(at(plan, START + h - 0.5)), `${kind}${step}`).toBe(false);
    }
    // storm: 28, 37 .. 82 (action ticks): the pillars come down on the pulse tick
    const storm = fullRun('chime_storm');
    const ps = [28, 37, 46, 55, 64, 73, 82];
    expect(Array.from({ length: NINJA.storm.pulses }, (_, k) => NINJA.storm.spawnTick + NINJA.storm.firstPulse + k * NINJA.storm.every)).toEqual(ps);
    for (const p of ps) { expect(at(storm, START + p + 0.5).some((q) => q.layer === 'pillar')).toBe(true); expect(at(storm, START + p - 0.5).some((q) => q.layer === 'pillar')).toBe(false); }
    expect(at(storm, START + 91).some((q) => q.layer === 'pillar')).toBe(false);
  });

  it('no pulse picture without a real attack-pulse event (a miss still has its release)', () => {
    const plan = new MageGrandPlan(); plan.observe([start(1, 'attack', 2)], START);
    for (const { ps } of sweep(plan, START, START + 20)) expect(pulsePic(ps)).toBe(false);
    expect(at(plan, START + 8.5).some((p) => p.layer === 'band' && p.hue === 'V')).toBe(true); // the release itself is drawn
  });

  it('pillar heights reach DES-028: combo 3.2, spin 3.8, knot 6, storm 7, ult 8 m', () => {
    const top = (kind: NinjaActionKind, step = 0) => Math.max(...sweep(fullRun(kind, step), START, START + 110, MED, 0.25).map(({ ps }) => pillarTop(ps)));
    expect(top('attack', 2)).toBeCloseTo(3.2, 5); expect(top('attack', 0)).toBe(0);
    expect(top('spin_slash')).toBeCloseTo(3.8, 5); expect(top('resonant_knot')).toBeCloseTo(6, 5);
    expect(top('chime_storm')).toBeCloseTo(7, 5); expect(top('lumen_loom')).toBeCloseTo(8, 5);
    // every pillar is three quads on Medium (halo L, sheath V, core W) and two on Low (no halo)
    const knot = fullRun('resonant_knot'), t = START + NINJA.knot.hit + 2;
    const cnt = (o: PlanOpts) => { const ps = at(knot, t, o); return [ps.filter((p) => p.layer === 'pillar' && p.hue === 'L').length, ps.filter((p) => p.layer === 'pillar' && p.hue === 'V').length, ps.filter((p) => p.shape.s === 'upright' && p.hue === 'W').length]; };
    expect(cnt(MED)).toEqual([3, 3, 3]); expect(cnt(LOW)).toEqual([0, 3, 3]);
  });

  it('the dark ground D under every move, at the DES-028 alpha', () => {
    const maxD = (kind: NinjaActionKind, step = 0) => Math.max(...sweep(fullRun(kind, step), START, START + 110, MED, 0.25).map(({ ps }) => Math.max(0, ...ps.filter((p) => p.layer === 'dark').map((p) => p.alpha))));
    expect(maxD('attack', 0)).toBeCloseTo(0.28, 5); expect(maxD('spin_slash')).toBeCloseTo(0.48, 5); expect(maxD('resonant_knot')).toBeCloseTo(0.58, 5);
    expect(maxD('chime_storm')).toBeCloseTo(0.58, 5); expect(maxD('lumen_loom')).toBeCloseTo(0.68, 5);
  });

  it('hit flashes come only from real byPlayer hits and last 3 ticks', () => {
    const plan = new MageGrandPlan();
    plan.observe([{ t: 'hit', target: 5, amount: 3, x: 1, z: 0, crit: false, byPlayer: false, sourceActionKind: 'attack' }], START);
    expect(at(plan, START, MED, 'flash')).toHaveLength(0);
    plan.observe([{ t: 'hit', target: 5, amount: 3, x: 1, z: 0, crit: false, byPlayer: true, sourceActionKind: 'attack' }], START);
    expect(at(plan, START, MED, 'flash').length).toBe(2); // core + halo
    expect(at(plan, START + 3, MED, 'flash')).toHaveLength(0);
    expect(Math.max(...at(plan, START, MED, 'flash').map((p) => p.alpha))).toBeCloseTo(0.9, 5);
  });

  it('radii never exceed the sim ranges', () => {
    expect([NINJA.spin.radius, NINJA.knot.range, NINJA.storm.radius, NINJA.loom.range]).toEqual([2.4, 3.2, 4.5, 3.6]);
    expect(NINJA.combo.steps.map((s) => s.range)).toEqual([1.9, 2.0, 2.2]);
    for (const [kind, step, R] of KINDS) {
      const plan = fullRun(kind, step);
      for (const o of [MED, LOW]) for (const { ps } of sweep(plan, START - 1, START + 125, o, 0.5)) for (const p of nonFlash(ps)) expect(p.reach, `${p.tag} ${p.shape.s}`).toBeLessThanOrEqual(R + 1e-9);
    }
  });

  it('uses only V, L, W and the dark D (never orange #FF7A1A or red #FF3355)', () => {
    expect(HUE_HEX).toEqual({ V: 0xa78bfa, L: 0x5cf2e6, W: 0xc6faf6, D: 0x100d2a });
    const seen = new Set<string>();
    for (const [kind, step] of KINDS) for (const o of [MED, LOW]) for (const { ps } of sweep(fullRun(kind, step), START, START + 125, o, 0.5)) for (const p of ps) seen.add(p.hue);
    expect([...seen].sort()).toEqual(['D', 'L', 'V', 'W']);
    const src = readFileSync(new URL('../src/exp/mageGrandFx.ts', import.meta.url), 'utf8').toLowerCase();
    expect(src).not.toContain('ff7a1a'); expect(src).not.toContain('ff3355');
    expect(src).not.toContain('stage.'); // no stage multiplier on top of DES-028's values
  });

  it('Low drops the halos and storm plates, halves the debris; keeps the dark ground and every pulse', () => {
    for (const [kind, step] of KINDS) {
      const plan = fullRun(kind, step);
      let med = 0, low = 0, medDebris = 0, lowDebris = 0, lowHalo = 0;
      for (let t = START; t <= START + 125; t += 0.5) {
        const m = plan.collect(t, MED, []), l = plan.collect(t, LOW, []);
        med += m.length; low += l.length; medDebris += m.filter((p) => p.debris).length; lowDebris += l.filter((p) => p.debris).length; lowHalo += l.filter((p) => p.halo).length;
        expect(l.some((p) => p.layer === 'pillar')).toBe(m.some((p) => p.layer === 'pillar')); // same pulse moments
        expect(l.some((p) => p.layer === 'dark')).toBe(m.some((p) => p.layer === 'dark'));
      }
      expect(medDebris).toBeGreaterThan(0); expect(lowDebris).toBeLessThanOrEqual(medDebris / 2); expect(lowHalo).toBe(0); expect(low).toBeLessThan(med);
    }
    const storm = fullRun('chime_storm');
    expect(at(storm, START + 40, MED).some((p) => p.shape.s === 'plate')).toBe(true);
    expect(at(storm, START + 40, LOW).some((p) => p.shape.s === 'plate')).toBe(false);
    const sheaths = (o: PlanOpts) => at(storm, START + 28.5, o).filter((p) => p.layer === 'pillar' && p.hue === 'V').length;
    expect([sheaths(MED), sheaths(LOW)]).toEqual([6, 3]);
  });

  it('limits: 96 (Low 48) debris chips, 6 / 3 hit flashes', () => {
    const plan = new MageGrandPlan(), evs: SimEvent[] = [];
    for (let i = 0; i < 8; i++) evs.push({ t: 'hit', target: 10 + i, amount: 1, x: i, z: 0, crit: false, byPlayer: true, sourceActionKind: 'chime_storm' });
    plan.observe(evs, START);
    const flashes = (o: PlanOpts) => new Set(at(plan, START, o, 'flash').map((p) => (p.shape as { x: number }).x)).size;
    expect([flashes(MED), flashes(LOW)]).toEqual([CAPS.flashMedium, CAPS.flashLow]);
    // two ults on top of each other: past the cap the oldest chips go
    const loom = fullRun('lumen_loom');
    loom.observe([start(2, 'lumen_loom', 0, START + 20), pulse(2, 'lumen_loom', 0, START + 29), pulse(2, 'lumen_loom', 1, START + 35), pulse(2, 'lumen_loom', 2, START + 41)], START + 20);
    for (const { ps } of sweep(loom, START, START + 60)) { expect(ps.filter((p) => p.debris).length).toBeLessThanOrEqual(CAPS.debris); }
    for (const { ps } of sweep(loom, START, START + 60, LOW)) expect(ps.filter((p) => p.debris).length).toBeLessThanOrEqual(CAPS.debrisLow);
  });

  it('a cancel fades what is shown within 3 ticks and later pulses make no picture', () => {
    for (const [kind, step, c] of [['spin_slash', 0, 5], ['lumen_loom', 0, 8], ['resonant_knot', 0, 6], ['attack', 2, 4]] as [NinjaActionKind, number, number][]) {
      const plan = new MageGrandPlan(); plan.observe([start(1, kind, step)], START);
      plan.observe([{ t: 'action-cancel', id: 1, kind, tick: START + c }], START + c);
      // the sim sends no pulse after a cancel; a stray one is ignored all the same
      const hits = kind === 'attack' ? [NINJA.combo.steps[2].hit] : kind === 'spin_slash' ? [...NINJA.spin.hits] : kind === 'resonant_knot' ? [NINJA.knot.hit] : [...NINJA.loom.hits];
      hits.forEach((h, i) => { if (h >= c) plan.observe([pulse(1, kind, i, START + h)], START + h); });
      for (const { t, ps } of sweep(plan, START + c, START + 60)) {
        if (t >= START + c + 3) expect(ps.length).toBe(0);
        expect(pulsePic(ps)).toBe(false);
      }
      const a0 = Math.max(0, ...at(plan, START + c - 0.01).map((p) => p.alpha)), a1 = Math.max(0, ...at(plan, START + c + 1.5).map((p) => p.alpha));
      expect(a1).toBeLessThanOrEqual(a0 + 1e-9);
    }
    // a cancel before the release stops the release too
    const plan = new MageGrandPlan(); plan.observe([start(1, 'attack', 0), { t: 'action-cancel', id: 1, kind: 'attack', tick: START + 1 }], START + 1);
    expect(at(plan, START + 4.5).some((p) => p.layer === 'band')).toBe(false);
  });

  it('the storm field stays where it was cast and survives a cancel of the action; field-end fades it within 3 ticks', () => {
    const s = START + NINJA.storm.spawnTick, plan = new MageGrandPlan();
    plan.observe([start(1, 'chime_storm'), { t: 'field-spawn', id: 9, actionId: 1, tick: s, x: 3, z: -2, r: NINJA.storm.radius }, { t: 'action-cancel', id: 1, kind: 'chime_storm', tick: s + 4 }], s);
    const f = at(plan, s + 40).filter((p) => p.shape.s === 'steps' || p.shape.s === 'disc');
    expect(f.length).toBeGreaterThan(1);
    for (const p of f) { const sh = p.shape as { x: number; z: number }; expect([sh.x, sh.z]).toEqual([3, -2]); }
    plan.observe([{ t: 'field-end', id: 9, tick: s + 50, reason: 'respawn' }], s + 50);
    expect(at(plan, s + 50 + 3).length).toBe(0);
    expect(at(plan, s + 49.9).length).toBeGreaterThan(0);
  });

  it('nothing is left after each action\'s last fade tick', () => {
    const END: Record<string, number> = { combo0: 5 + 8, combo1: 5 + 8, combo2: 9 + 8, spin: 20, knot: NINJA.knot.end, storm: NINJA.storm.spawnTick + NINJA.storm.life, loom: NINJA.loom.end };
    expect([NINJA.knot.end, NINJA.loom.end, NINJA.storm.spawnTick + NINJA.storm.life]).toEqual([24, 33, 106]);
    for (const [kind, step] of KINDS) {
      const plan = fullRun(kind, step), tag = kind === 'attack' ? `combo${step}` : kind === 'spin_slash' ? 'spin' : kind === 'resonant_knot' ? 'knot' : kind === 'chime_storm' ? 'storm' : 'loom';
      for (const { t, ps } of sweep(plan, START + END[tag], START + 130)) expect(ps.length, `${tag} t=${t - START}`).toBe(0);
    }
    expect(at(fullRun('spin_slash'), START + 19.9).length).toBeGreaterThan(0); // the last pulse's debris ends at t20
    expect(at(fullRun('lumen_loom'), START + 32.9).length).toBeGreaterThan(0);
    expect(at(fullRun('chime_storm'), START + 105.9).length).toBeGreaterThan(0);
  });

  it('the masks: nothing inside an enemy warning, alpha capped near the player / a target, halos dropped', () => {
    const none = () => false, inside = (x: number) => x < 0;
    expect(maskAlpha(0.36, -1, 0, {}, inside, [])).toBe(0);
    expect(maskAlpha(0.36, 1, 0, {}, inside, [])).toBe(0.36);
    expect(maskAlpha(0.36, 0.3, 0, {}, none, [[0, 0]])).toBe(0.12);
    expect(maskAlpha(0.85, 0.3, 0, { flash: true }, none, [[0, 0]])).toBe(0.45);
    expect(maskAlpha(0.14, 0.3, 0, { halo: true }, none, [[0, 0]])).toBe(0);
    expect(maskAlpha(0.36, 0.7, 0, {}, none, [[0, 0]])).toBe(0.36);
  });

  it('timing keys: the combo release opens over [h-2,h); the knot plates close to 50% over [12,14); the ult pulse band reaches 3.6 m by p+2', () => {
    const plan = fullRun('attack', 0), h = NINJA.combo.steps[0].hit;
    const span = (t: number) => { const a = at(plan, START + t).find((p) => p.shape.s === 'arc' && p.hue === 'V' && p.shape.y === 0.9); return a && a.shape.s === 'arc' ? a.shape.a1 - a.shape.a0 : 0; };
    expect(span(h - 2.01)).toBe(0); expect(span(h - 1)).toBeCloseTo(Math.PI / 3, 5); expect(span(h)).toBeCloseTo((2 * Math.PI) / 3, 5);
    const knot = fullRun('resonant_knot'), width = (t: number) => { const a = at(knot, START + t).find((p) => p.hue === 'V' && p.shape.s === 'plate'); return a && a.shape.s === 'plate' ? a.shape.w : 0; };
    expect(width(11.9) / width(13.99)).toBeCloseTo(2, 1);
    const loom = fullRun('lumen_loom'), outer = (t: number) => Math.max(0, ...at(loom, START + t).filter((p) => p.hue === 'V' && p.shape.s === 'arc').map((p) => (p.shape as { r: number }).r));
    expect(outer(9 + 2)).toBeCloseTo(NINJA.loom.range, 5);
  });
});
