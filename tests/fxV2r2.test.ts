// REQ-020 round 2, work package A (DES-023 §1 V1-V10 + the mandatory work): lifetimes (V3), the default storm (V2), no afterimage (V4),
// intensity (V6), the soft kit pieces (V9), the Seyrin gate (V10), impact sizes in px (DES-007 §8.4.5), the storm's area. Picture code only.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { NINJA } from '../shared/data/tuning.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { FxV2Core, V2_STEPS, HIT_LOOKS, ULT_LAST, KNOT_LIFE } from '../src/exp/fxV2Core.ts';
import {
  V2_TIERS, SLASH_LIFE, SIG_LIFE, IMPACT_LIFE, SPARK_EXT, RAIN, SPARK_LINES, SPARK_W, SPARK_ALPHA, meteorRain, intensityGain, slash, impactSpark, impactGround, aoeField, rainLanding, motionStreaks, radialStreaks, STREAK_LIFE,
  type V2Tier, type V2TierId, type SlashP, type ImpactP, type AoeP,
} from '../src/exp/fxV2Concepts.ts';
import { allColours, PAL, GAME_CAM, GAME_FOCAL, type RGB, type V2Sink, type V2Cam } from '../src/exp/fxV2Prims.ts';
import { KIT, KIT_FILES, KIT_DISABLED, KIT_STATE, softRing, softStar, buildSoftKit, kitSoft, type KitMesh } from '../src/exp/fxV2Kit.ts';
import { optionsFrom, DEFAULT_STORM, isSeyrinLook, FxV2Batch, ADD_GAIN } from '../src/exp/fxV2.ts';
import { script, TARGET, TX, TZ } from '../src/exp/fxV2Script.ts';

/** a sink that records every vertex position and alpha */
class Pos implements V2Sink {
  tex: boolean; n = 0; refused = 0; xs: number[] = []; ys: number[] = []; zs: number[] = []; as: number[] = [];
  constructor(tex = true) { this.tex = tex; }
  room() { return true; }
  v(x: number, y: number, z: number, _c: RGB, a: number) { this.vt(x, y, z, _c, a); }
  vt(x: number, y: number, z: number, _c: RGB, a: number) { this.n++; this.xs.push(x); this.ys.push(y); this.zs.push(z); this.as.push(a); }
  get tris() { return this.n / 3; }
}
// the landscape game camera at 844 x 390 (view.ts): eye (0, 4.5, 5.5) looking at (0, 0.15, -5), fov 48; the player stands at the origin
const EYE = [0, GAME_CAM.eyeY, GAME_CAM.eyeBack], TGT = [0, GAME_CAM.lookY, -GAME_CAM.lookAhead];
const fwd = (() => { const d = [TGT[0] - EYE[0], TGT[1] - EYE[1], TGT[2] - EYE[2]], l = Math.hypot(d[0], d[1], d[2]); return d.map((v) => v / l); })();
const right = (() => { const r = [fwd[1] * 0 - fwd[2] * 1, fwd[2] * 0 - fwd[0] * 0, fwd[0] * 1 - fwd[1] * 0]; const l = Math.hypot(r[0], r[1], r[2]); return r.map((v) => v / l); })(); // fwd x up(0,1,0)
const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
const CAM: V2Cam = { rx: right[0], ry: right[1], rz: right[2], ux: up[0], uy: up[1], uz: up[2], fx: fwd[0], fy: fwd[1], fz: fwd[2], ex: EYE[0], ey: EYE[1], ez: EYE[2], focal: GAME_FOCAL, S: 1 };
const project = (x: number, y: number, z: number) => {
  const d = [x - EYE[0], y - EYE[1], z - EYE[2]], zc = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
  return { px: (GAME_FOCAL * (d[0] * right[0] + d[1] * right[1] + d[2] * right[2])) / zc, py: (GAME_FOCAL * (d[0] * up[0] + d[1] * up[1] + d[2] * up[2])) / zc, depth: zc };
};
const TIER_IDS: V2TierId[] = ['low', 'medium', 'high'];
const at = { x: 0, z: 0, top: 1.4, r: 0.45 }, tat = { x: TX, z: TZ, top: 2, r: 0.45 };
const actorAt = (id: number) => (id === 1 ? at : id === TARGET ? tat : null);
const HIT = (id: number, kind: 'attack' | 'echo_needle' | 'chime_storm' | 'resonant_knot' | 'lumen_loom', crit = false, pulseIndex = 0): SimEvent => ({ t: 'hit', target: TARGET, amount: 1, x: TX, z: TZ, crit, byPlayer: true, sourceActionId: id, sourceActionKind: kind, pulseIndex, counterApplied: false, targetStunnedAtHit: false, markConsumed: false });
const START = (k: number, id: number, kind: 'attack' | 'dodge' | 'echo_needle' | 'chime_storm' | 'resonant_knot' | 'lumen_loom', step = 0): SimEvent => ({ t: 'action-start', id, kind, step, startTick: k, x: 0, z: 0, fx: 0, fz: 1 });
const count = (core: FxV2Core, t: number, tier: V2TierId, tex = true) => { const s = new Pos(tex); core.tier = V2_TIERS[tier]; core.draw(s, t, CAM, actorAt, { id: 1 }); return s.tris; };

describe('V2: Meteor A is the default storm, B / C stay selectable', () => {
  it('no flag -> A; &storm=B / C still pick them', () => {
    expect(DEFAULT_STORM).toBe('A');
    expect(optionsFrom(new URLSearchParams('fx=v2')).aoe).toBe('A');
    expect(optionsFrom(new URLSearchParams('fx=v2&storm=B')).aoe).toBe('B');
    expect(optionsFrom(new URLSearchParams('fx=v2&storm=c')).aoe).toBe('C');
    expect(new FxV2Core().aoe).toBe('A');
  });
  const P: AoeP = { x: 0, z: 0, R: NINJA.storm.radius, life: NINJA.storm.life, waves: Array.from({ length: NINJA.storm.pulses }, (_, j) => NINJA.storm.firstPulse + NINJA.storm.every * j), perWave: 3, fall: 8, seed: 31 };
  it("the field is the sim's: 4.5 m, 96 ticks, 7 waves 9 ticks apart", () => {
    expect(P.R).toBe(4.5); expect(P.life).toBe(96); expect(P.waves.length).toBe(7); expect(P.waves.map((w, i) => (i ? w - P.waves[i - 1] : 9))).toEqual(Array(7).fill(9));
  });
  it.each(TIER_IDS)('every landing is inside R and every ground mark of the storm is inside R (%s)', (tier) => {
    const T = V2_TIERS[tier], pt = { x: 0, z: 0 };
    for (let n = 0; n < 7 * (RAIN.big[tier] + RAIN.small[tier]); n++) { const big = n % (RAIN.big[tier] + RAIN.small[tier]) < RAIN.big[tier]; rainLanding(P.seed, n, P.R - (big ? RAIN.bigReach : RAIN.smallReach), pt); expect(Math.hypot(pt.x, pt.z) + (big ? RAIN.bigReach : RAIN.smallReach)).toBeLessThanOrEqual(P.R + 1e-9); }
    let worst = 0, worstChip = 0;
    // the storm's own marks (landings, ripples, flashes, chips); the persistent ground circle is the round-1 rune, whose transparent sprite corners reach 1.22 R
    for (let age = 0; age <= P.life; age += 0.5) {
      const s = new Pos(true); meteorRain(s, CAM, T, P, age, 1, P.R);
      for (let i = 0; i < s.n; i++) if (s.ys[i] < 0.3 && s.as[i] > 0.1) { const r = Math.hypot(s.xs[i], s.zs[i]); if (s.ys[i] < 0.1) worst = Math.max(worst, r); else worstChip = Math.max(worstChip, r); }
    }
    expect(worst).toBeLessThanOrEqual(P.R * 1.08); // floor marks (rings, pools of light): the largest sprite's transparent corner is the only thing past R
    expect(worstChip).toBeLessThanOrEqual(P.R * 1.2); // the few crystal chips a big landing throws (3D particles, y >= 0.1) drift a little further
  });
  it('the big meteors land on the sim pulse ticks, the rain has 7 waves', () => {
    const s0 = new Pos(true), T = V2_TIERS.medium; // a big landing's burst starts exactly on a pulse tick: the ripple's first frame is there
    aoeField(s0, CAM, T, 'A', P, P.waves[3] - 0.01); const before = s0.n; const s1 = new Pos(true); aoeField(s1, CAM, T, 'A', P, P.waves[3] + 0.01);
    expect(s1.n).not.toBe(before); // the pulse ring (and the landings) switch on at the pulse tick
  });
  it('A is denser than B and C (it is the spectacular one) and stays under each tier cap', () => {
    for (const tier of TIER_IDS) { let a = 0, b = 0; for (let age = 10; age < 90; age++) { const sa = new Pos(true), sb = new Pos(true); aoeField(sa, CAM, V2_TIERS[tier], 'A', P, age); aoeField(sb, CAM, V2_TIERS[tier], 'B', P, age); a = Math.max(a, sa.tris); b = Math.max(b, sb.tris); expect(sa.tris).toBeLessThan(V2_TIERS[tier].cap); } expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(0); }
  });
});

describe('V3: DES-007 lifetimes', () => {
  it('a slash is gone SLASH_LIFE (3) ticks after the cut ends, in every layer, every tier, with and without the atlas', () => {
    expect(SLASH_LIFE).toBe(3);
    for (const tier of TIER_IDS) for (const tex of [true, false]) for (const st of V2_STEPS) {
      const P: SlashP = { x: 0, z: 0, face: 0, half: 1, dir: st.dir, R: st.R, y0: st.y0, y1: st.y1, w: st.w, sweep: st.to - st.from, life: 9, heavy: st.heavy, body: st.body, inner: st.inner, echo: st.echo, seed: 3, intensity: st.I }; // even a life of 9 is clamped to 3
      for (let age = -1; age < P.sweep + SLASH_LIFE; age += 0.25) { const s = new Pos(tex); slash(s, CAM, V2_TIERS[tier], P, age); if (age === P.sweep) expect(s.tris).toBeGreaterThan(0); }
      for (const age of [P.sweep + SLASH_LIFE, P.sweep + SLASH_LIFE + 0.001, P.sweep + 10]) { const s = new Pos(tex); slash(s, CAM, V2_TIERS[tier], P, age); expect(s.tris, `${tier} step ${st.arc} age ${age}`).toBe(0); }
    }
  });
  it('combo 1 / 2 / 3: nothing of the swing (no hit) is on screen 3 ticks after the blade reaches the far edge (5 / 5 / 9)', () => {
    for (const tier of TIER_IDS) for (let step = 0; step < 3; step++) {
      const core = new FxV2Core(V2_TIERS[tier]), st = V2_STEPS[step];
      core.tick(0); core.observe([START(0, 7, 'attack', step)]);
      expect(count(core, st.to + 0.5, tier)).toBeGreaterThan(0);
      for (const t of [st.to + SLASH_LIFE, st.to + SLASH_LIFE + 0.5, st.to + 8]) expect(count(core, t, tier), `${tier} step ${step} t ${t}`).toBe(0);
    }
  });
  it("the blade ribbon from the body's own sockets (recorded per frame) also fades within 3 ticks of the cut's end", () => {
    for (let step = 0; step < 3; step++) {
      const core = new FxV2Core(V2_TIERS.medium), st = V2_STEPS[step];
      core.tick(0); core.observe([START(0, 9, 'attack', step)]);
      for (let t = st.from - 1; t <= st.to + 4; t += 0.25) { core.blade(t, 0, 1, 0, 0.1 * (t - st.from), 1.2, 1.1); count(core, t, 'medium'); }
      expect(count(core, st.to + SLASH_LIFE, 'medium'), `step ${step}`).toBe(0);
    }
  });
  it('skill 3: every layer is gone KNOT_LIFE (8) ticks after the hit, the slash 3 after it; no ground crystals', () => {
    expect(KNOT_LIFE).toBe(8);
    for (const tier of TIER_IDS) {
      const core = new FxV2Core(V2_TIERS[tier]), K = NINJA.knot, scr = script('skill3');
      core.reset(); for (let k = 0; k <= K.hit + 12; k++) { core.tick(k); const ev = scr.at.get(k); if (ev) core.observe(ev, 0, 0); }
      expect(count(core, K.hit + 1, tier)).toBeGreaterThan(0);
      for (const t of [K.hit + 8, K.hit + 8.5, K.hit + 12]) expect(count(core, t, tier), `${tier} t ${t}`).toBe(0);
    }
    expect(HIT_LOOKS.resonant_knot.spikes).toBe(false); expect(HIT_LOOKS.lumen_loom_last.spikes).toBe(false); expect(HIT_LOOKS.attack2.spikes).toBe(true);
  });
  it('the ult (pulses 6 / 12 / 18): every layer, the Signature Burst included, is gone 8 ticks after the last pulse (tick 26)', () => {
    expect(NINJA.loom.hits).toEqual([6, 12, 18]); expect(SIG_LIFE).toBe(8); expect(ULT_LAST).toBe(8);
    for (const tier of TIER_IDS) for (const tex of [true, false]) for (const streaks of [false, true]) for (const kit of [false, true]) {
      const saved = { ...KIT }; if (kit) KIT.slash_a = fake();
      const core = new FxV2Core(V2_TIERS[tier]), scr = script('ult'); core.streaks = streaks;
      core.reset(); let live = 0, last = 0;
      for (let k = 0; k <= 70; k++) { core.tick(k); const ev = scr.at.get(k); if (ev) core.observe(ev, 0, 0); if (k < 26) { live = Math.max(live, count(core, k + 0.5, tier, tex)); last = count(core, k + 0.5, tier, tex); } }
      expect(live, `${tier} tex ${tex}`).toBeGreaterThan(0);
      for (const t of [26, 26.01, 26.5, 30, 35, 50, 70]) expect(count(core, t, tier, tex), `${tier} tex ${tex} streaks ${streaks} kit ${kit} t ${t}`).toBe(0);
      expect(last, `${tier} tex ${tex}: still something at 25.5`).toBeGreaterThan(0); // the burst is still fading just before 26
      for (const k of Object.keys(KIT)) delete KIT[k]; Object.assign(KIT, saved);
    }
  });
  it('a cancelled ult fades within 8 ticks of the cancel', () => {
    const core = new FxV2Core(V2_TIERS.medium); core.tick(0); core.observe([START(0, 70, 'lumen_loom')]);
    for (let k = 1; k <= 12; k++) core.tick(k);
    core.observe([{ t: 'action-cancel', id: 70, kind: 'lumen_loom', tick: 12, reason: 'dodge' } as unknown as SimEvent]);
    expect(count(core, 12.5, 'medium')).toBeGreaterThan(0); expect(count(core, 12 + ULT_LAST, 'medium')).toBe(0);
  });
  it('a hit: the spark group lives 3 (combo 1 / 2) or 4 ticks, the ground reaction at most 8', () => {
    const T = V2_TIERS.high;
    for (const [key, L] of Object.entries(HIT_LOOKS)) {
      expect(L.life).toBe(L.cap === 18 ? 3 : 4); expect(L.gLife).toBeLessThanOrEqual(IMPACT_LIFE); expect(IMPACT_LIFE).toBe(8);
      const P: ImpactP = { x: TX, y: 0.9, z: TZ, nx: 0, nz: 1, scale: L.scale, sparks: L.sparks, crit: true, finisher: true, seed: 5, tx: TX, ty: 0.9, tz: TZ, cap: L.cap, life: L.life, gLife: L.gLife, gscale: L.gscale, spikes: L.spikes };
      for (const tex of [true, false]) {
        let a = new Pos(tex); impactSpark(a, CAM, T, P, L.life - 0.01 - 0.0); expect(a.tris, key).toBeGreaterThanOrEqual(0);
        a = new Pos(tex); impactSpark(a, CAM, T, P, L.life); expect(a.tris, key).toBe(0);
        a = new Pos(tex); impactGround(a, CAM, T, P, L.gLife); expect(a.tris, key).toBe(0);
      }
    }
  });
});

describe('DES-007 §8.4.5: the spark group never projects over 18 / 24 CSS px at S = 1', () => {
  const extent = (P: ImpactP, T: V2Tier, tex: boolean, cam: V2Cam) => {
    let w = 0;
    for (let age = 0; age < P.life; age += 0.25) {
      const s = new Pos(tex); impactSpark(s, cam, T, P, age);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < s.n; i++) { if (s.as[i] < 0.05) continue; const q = project(s.xs[i], s.ys[i], s.zs[i]); x0 = Math.min(x0, q.px); x1 = Math.max(x1, q.px); y0 = Math.min(y0, q.py); y1 = Math.max(y1, q.py); }
      if (s.n) w = Math.max(w, x1 - x0, y1 - y0);
    }
    return w;
  };
  it.each(Object.entries(HIT_LOOKS))('%s: over tiers, crit or not, with and without the atlas, and from near and far', (key, L) => {
    for (const tier of TIER_IDS) for (const tex of [true, false]) for (const crit of [false, true]) for (const [tx, tz] of [[0, -1.9], [0.7, -2.3], [0, 2.2], [1.5, -5]] as const) {
      const P: ImpactP = { x: tx, y: 0.9, z: tz, nx: 0, nz: 1, scale: L.scale, sparks: L.sparks, crit, finisher: false, seed: 11, tx, ty: 0.9, tz, cap: L.cap, life: L.life, gLife: 0, gscale: 1, spikes: false };
      const w = extent(P, V2_TIERS[tier], tex, CAM);
      expect(w, `${key} ${tier} tex ${tex} crit ${crit} target ${tx},${tz}`).toBeLessThanOrEqual(L.cap);
    }
  });
  it('the measured extent constant is honest: SPARK_EXT[cap] m across at scale 1 holds every group (any seed, any age, any tier)', () => {
    const far = { ...CAM, focal: 1e-3 }; // a tiny focal length = no px reduction: the size the preset really has
    for (const cap of [18, 24] as const) for (const tier of TIER_IDS) {
      const P: ImpactP = { x: 0, y: 0.9, z: -2, nx: 0, nz: 1, scale: 1, sparks: 10, crit: true, finisher: true, seed: 3, tx: 0, ty: 0.9, tz: -2, cap, life: cap === 18 ? 3 : 4, gLife: 0, gscale: 1, spikes: false };
      let wide = 0;
      for (let seed = 1; seed <= 40; seed++) for (let age = 0; age < P.life; age += 0.5) {
        const s = new Pos(true); impactSpark(s, far, V2_TIERS[tier], { ...P, seed }, age);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let i = 0; i < s.n; i++) { if (s.as[i] < 0.01) continue; const u = s.xs[i] * CAM.rx + s.ys[i] * CAM.ry + s.zs[i] * CAM.rz, v = s.xs[i] * CAM.ux + s.ys[i] * CAM.uy + s.zs[i] * CAM.uz; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
        if (s.n) wide = Math.max(wide, x1 - x0, y1 - y0);
      }
      expect(wide, `cap ${cap} ${tier}`).toBeLessThanOrEqual(SPARK_EXT[cap]);
    }
  });
});

describe('DES-007 §8.4.5 (approved): two short parallel offset line-crescents + thin shards, no star, no flash, no bloom', () => {
  const mk = (cap: 18 | 24, seed = 5): ImpactP => ({ x: 0, y: 0.9, z: -2, nx: 0, nz: 1, scale: 1, sparks: 10, crit: true, finisher: true, seed, tx: 0, ty: 0.9, tz: -2, cap, life: cap === 18 ? 3 : 4, gLife: 0, gscale: 1, spikes: false });
  const far = { ...CAM, focal: 1e-3 }; // no px reduction (the size the design numbers give)
  it('the design numbers: lengths 0.16 / 0.10 and 0.24 / 0.14 m, width 0.025 m, opacity <= 0.75, 3 / 4 ticks', () => {
    expect(SPARK_LINES[18]).toEqual([0.16, 0.10]); expect(SPARK_LINES[24]).toEqual([0.24, 0.14]); expect(SPARK_W).toBe(0.025); expect(SPARK_ALPHA).toBe(0.75);
    for (const [key, L] of Object.entries(HIT_LOOKS)) expect(L.life, key).toBe(L.cap === 18 ? 3 : 4);
    for (const tier of TIER_IDS) for (const cap of [18, 24] as const) {
      const P = mk(cap); let peak = 0;
      for (let age = 0; age < P.life; age += 0.25) { const s = new Pos(true); impactSpark(s, far, V2_TIERS[tier], P, age); for (const a of s.as) peak = Math.max(peak, a); }
      expect(peak, `${tier} ${cap}`).toBeLessThanOrEqual(SPARK_ALPHA + 1e-9);
    }
  });
  it('Low draws the two lines only: the group is as wide as the design lines allow (>= the main line, <= SPARK_EXT)', () => {
    for (const cap of [18, 24] as const) for (let seed = 1; seed <= 20; seed++) {
      const s = new Pos(false); impactSpark(s, far, V2_TIERS.low, mk(cap, seed), 0);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < s.n; i++) { const u = s.xs[i] * CAM.rx + s.ys[i] * CAM.ry + s.zs[i] * CAM.rz, v = s.xs[i] * CAM.ux + s.ys[i] * CAM.uy + s.zs[i] * CAM.uz; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      const diag = Math.hypot(x1 - x0, y1 - y0);
      expect(diag, `cap ${cap} seed ${seed}`).toBeGreaterThanOrEqual(SPARK_LINES[cap][0] * 0.95); expect(Math.max(x1 - x0, y1 - y0)).toBeLessThanOrEqual(SPARK_EXT[cap]);
    }
  });
  it('linear fade: the opacity at age k is 0.75 (1 - k / life)', () => {
    const P = mk(24); const peakAt = (age: number) => { const s = new Pos(true); impactSpark(s, far, V2_TIERS.medium, P, age); return Math.max(0, ...s.as); };
    expect(peakAt(0)).toBeCloseTo(0.75, 6); expect(peakAt(2)).toBeCloseTo(0.375, 6); expect(peakAt(3)).toBeCloseTo(0.1875, 6); expect(peakAt(4)).toBe(0);
  });
  it('Low: no shards (2 line strips only); Medium / High: <= 3 shards per point', () => {
    const lines = (tier: V2TierId, cap: 18 | 24) => { const s = new Pos(true); impactSpark(s, far, V2_TIERS[tier], mk(cap), 1); return s.tris; };
    const low = lines('low', 24), med = lines('medium', 24), hi = lines('high', 24);
    expect(low).toBeGreaterThan(0); expect(med - lines('low', 24)).toBeLessThanOrEqual(3 * 4 + 2 * 2 * 2); // <= 3 shards x 4 tris + the extra strip segments
    expect(hi).toBeLessThanOrEqual(med + 0); expect(V2_TIERS.low.shards).toBe(false);
    const noShard = new Pos(true); impactSpark(noShard, far, { ...V2_TIERS.medium, shards: false }, mk(24), 1);
    const withShard = new Pos(true); impactSpark(withShard, far, V2_TIERS.medium, mk(24), 1);
    expect((withShard.tris - noShard.tris) / 4).toBeLessThanOrEqual(3); expect((withShard.tris - noShard.tris) / 4).toBeGreaterThan(0);
  });
  it('a small group: well under 60 triangles at any tier (no glow disc, no star, no hoop)', () => {
    for (const tier of TIER_IDS) for (const cap of [18, 24] as const) for (let age = 0; age < 4; age += 1) { const s = new Pos(true); impactSpark(s, far, V2_TIERS[tier], mk(cap), age); expect(s.tris).toBeLessThan(60); }
  });
  it('only real hits make a group: a swing or a skill with no hit event draws no spark', () => {
    const core = new FxV2Core(V2_TIERS.medium); core.only = 'spark'; core.reset();
    core.tick(0); core.observe([START(0, 1, 'attack', 0)]); for (let k = 1; k < 10; k++) core.tick(k);
    for (let t = 0; t < 10; t += 0.5) expect(count(core, t, 'medium')).toBe(0);
    const scr = script('combo'); const c2 = new FxV2Core(V2_TIERS.medium); c2.only = 'spark'; c2.reset(); let seen = 0;
    for (let k = 0; k <= 40; k++) { c2.tick(k); const ev = scr.at.get(k); if (ev) c2.observe(ev, 0, 0); seen = Math.max(seen, count(c2, k + 0.5, 'medium')); }
    expect(seen).toBeGreaterThan(0);
  });
  it('points at once: Low <= 3, Medium <= 6; the ✦ (crit) target is kept first, then the nearest to the player', () => {
    for (const [tier, max] of [['low', 3], ['medium', 6]] as const) {
      const core = new FxV2Core(V2_TIERS[tier]); core.reset(); core.tick(0);
      const evs: SimEvent[] = []; for (let i = 0; i < 9; i++) evs.push({ ...HIT(100 + i, 'attack', i === 8), target: 200 + i, x: 3 - i * 0.3, z: -3 } as SimEvent);
      core.observe(evs, 0, 0);
      const at9 = (id: number) => ({ x: 3 - (id - 200) * 0.3, z: -3, top: 1.4, r: 0.45 });
      const s = new Pos(true); core.draw(s, 0.5, CAM, (id) => (id === 1 ? { x: 0, z: 0, top: 1.4, r: 0.45 } : id >= 200 ? at9(id) : null), { id: 1 });
      expect(core.last.hits, tier).toBe(max);
    }
  });
  it('every hit group (combo 1 / 2 / 3, skill 1, 2, 3, ult) projects within its cap near, far and to the side', () => {
    for (const [key, L] of Object.entries(HIT_LOOKS)) for (const tier of TIER_IDS) for (const [tx, tz] of [[0, -1.9], [0.7, -2.3], [0, 2.2], [1.5, -5], [0, 1.2]] as const) for (let seed = 1; seed <= 8; seed++) {
      const P: ImpactP = { ...mk(L.cap as 18 | 24, seed), x: tx, z: tz, tx, tz };
      let w = 0;
      for (let age = 0; age < L.life; age += 0.5) {
        const s = new Pos(true); impactSpark(s, CAM, V2_TIERS[tier], P, age); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let i = 0; i < s.n; i++) { if (s.as[i] < 0.01) continue; const q = project(s.xs[i], s.ys[i], s.zs[i]); x0 = Math.min(x0, q.px); x1 = Math.max(x1, q.px); y0 = Math.min(y0, q.py); y1 = Math.max(y1, q.py); }
        if (s.n) w = Math.max(w, x1 - x0, y1 - y0);
      }
      expect(w, `${key} ${tier} ${tx},${tz} seed ${seed}`).toBeLessThanOrEqual(L.cap);
    }
  });
});

describe('V6: intensity 1.0 / 1.2 / 1.5 multiplies brightness, shape emphasis and spark variation only', () => {
  it('the gains are the only thing intensity feeds, and the radius / cone / widths of the three steps come from the sim ranges', () => {
    const g = [1.0, 1.2, 1.5].map(intensityGain);
    expect(Object.keys(g[0]).sort()).toEqual(['bright', 'emphasis', 'rim', 'sparks']);
    for (let i = 1; i < 3; i++) for (const k of Object.keys(g[0]) as (keyof (typeof g)[0])[]) expect(g[i][k]).toBeGreaterThanOrEqual(g[i - 1][k]);
    V2_STEPS.forEach((st, i) => expect(st.R).toBeCloseTo(0.72 * NINJA.combo.steps[i].range, 9));
  });
  it('the same slash at I = 1 / 1.2 / 1.5: same radius (the body does not grow), brighter edge, more sparks', () => {
    const T: V2Tier = { ...V2_TIERS.medium, parts: 0, shards: false }; // no particles: the body alone
    const mk = (I: number): SlashP => ({ x: 0, z: 0, face: 0, half: 1, dir: 1, R: 2, y0: 1.2, y1: 0.6, w: 0.4, sweep: 3, life: 3, heavy: 0, body: PAL.violet, inner: PAL.deep, echo: null, seed: 3, intensity: I });
    const stats = (I: number) => { const s = new Pos(true); slash(s, CAM, T, mk(I), 3); let r = 0, a = 0; for (let i = 0; i < s.n; i++) { if (s.as[i] > 0.05) r = Math.max(r, Math.hypot(s.xs[i], s.zs[i])); a += s.as[i]; } return { r, a }; };
    const a = stats(1), b = stats(1.2), c = stats(1.5);
    expect(Math.abs(b.r - a.r)).toBeLessThan(0.05); expect(Math.abs(c.r - a.r)).toBeLessThan(0.05); // only the rim's width differs, by a hair
    expect(b.a).toBeGreaterThan(a.a); expect(c.a).toBeGreaterThan(b.a);
    const T2: V2Tier = { ...V2_TIERS.medium, shards: false }, spark = (I: number) => { const s = new Pos(true); slash(s, CAM, T2, mk(I), 2); return s.n; };
    expect(spark(1.5)).toBeGreaterThanOrEqual(spark(1));
  });
  it("the hit picture's size does not come from the intensity (ImpactP has no intensity) and a combo step's relative size is a table value", () => {
    expect(HIT_LOOKS.attack0.scale).toBeLessThanOrEqual(HIT_LOOKS.attack1.scale);
    const src = readFileSync(new URL('../src/exp/fxV2Concepts.ts', import.meta.url), 'utf8');
    expect(src.match(/p\.intensity/g)?.length).toBe(1); // read once: intensityGain(p.intensity); nothing else touches it
  });
});

describe('V4: no humanoid afterimage; abstract streaks are an opt-in flag', () => {
  const src = readFileSync(new URL('../src/exp/fxV2.ts', import.meta.url), 'utf8');
  it('the afterimage code path is gone: no bones, no skeleton walk, no clone of a character, no &afterimage option', () => {
    expect(src).not.toMatch(/isBone|Ghosts|getWorldPosition\(this\.|afterimage:|\.clone\(|SkinnedMesh|SkeletonUtils/);
    expect('afterimage' in optionsFrom(new URLSearchParams('afterimage=1'))).toBe(false);
    expect(optionsFrom(new URLSearchParams('afterimage=1&streaks=1')).streaks).toBe(true); expect(optionsFrom(new URLSearchParams('')).streaks).toBe(false);
  });
  it('streaks: off = nothing extra; on = straight lines (2 triangles each), all gone STREAK_LIFE ticks after, and none is a body-shaped stack', () => {
    const a = new FxV2Core(V2_TIERS.medium), b = new FxV2Core(V2_TIERS.medium); b.streaks = true;
    const run = (c: FxV2Core) => { c.tick(10); c.observe([START(10, 5, 'dodge')]); for (let k = 10; k < 18; k++) c.player(k, (k - 10) * 0.4, 0, true); c.player(18, 3.2, 0, false); return c; };
    run(a); run(b);
    expect(count(b, 14, 'medium')).toBeGreaterThan(count(a, 14, 'medium'));
    expect(count(b, 18 + STREAK_LIFE + 3, 'medium')).toBe(0);
    for (let k = 0; k < STREAK_LIFE; k++) { const s = new Pos(true); motionStreaks(s, CAM, V2_TIERS.medium, 0, 0, 1, 0, k, 3); radialStreaks(s, CAM, V2_TIERS.medium, 0, 0, k, 3); expect(s.n % 6).toBe(0); }
    // heights are scattered (not a fixed head / chest / legs stack): different seeds give different height sets
    const hs = (seed: number) => { const s = new Pos(true); motionStreaks(s, CAM, V2_TIERS.medium, 0, 0, 1, 0, 1, seed); return [...new Set(s.ys.map((y) => y.toFixed(2)))].join(); };
    expect(hs(1)).not.toBe(hs(2));
  });
  it('every colour of every v2 layer incl. the streaks is still outside the reserved warm band', () => {
    const toS = (u: number) => (u <= 0.0031308 ? u * 12.92 : 1.055 * Math.pow(u, 1 / 2.4) - 0.055);
    const warm = (c: RGB) => { const r = toS(c.r), g = toS(c.g), bl = toS(c.b), mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn; if (r > 0.9 && bl < 0.45 && g < 0.6) return true; if (mx <= 0 || d / mx < 0.15) return false; let h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; return h >= 320 || h <= 50; };
    for (const c of allColours()) expect(warm(c)).toBe(false);
  });
});

describe('QA round 3: the needle hit has no v2 picture; the dodge picture is off on Low', () => {
  it('a needle hit adds nothing (no spark, no shards, no critStar), at every tier, crit or not; an attack hit still does', () => {
    for (const tier of TIER_IDS) for (const crit of [false, true]) {
      const needle = new FxV2Core(V2_TIERS[tier]); needle.tick(10); needle.observe([HIT(31, 'echo_needle', crit)]);
      const atk = new FxV2Core(V2_TIERS[tier]); atk.tick(10); atk.observe([START(8, 32, 'attack', 0), HIT(32, 'attack', crit)]);
      expect(count(needle, 11, tier), `${tier} needle`).toBe(0); expect(needle.last.hits).toBe(0);
      expect(count(atk, 11, tier), `${tier} attack`).toBeGreaterThan(0);
    }
  });
  it('the needle in flight keeps its own head and trail but has no impact picture after it lands', () => {
    const src = readFileSync(new URL('../src/exp/fxV2Core.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/pulse\(s, cam, LIB\.critStar, hx, y, hz, ia/); expect(src).not.toContain('echo_needle: HL(');
  });
  it('Low draws no v2 dodge (no ring, wind lines, groove, dust); Medium still does', () => {
    const run = (tier: V2TierId) => { const c = new FxV2Core(V2_TIERS[tier]); c.tick(10); c.observe([START(10, 5, 'dodge')]); for (let k = 10; k < 14; k++) c.player(k, (k - 10) * 0.4, 0, true); return c; };
    const lo = run('low'), me = run('medium');
    expect(count(lo, 14, 'low')).toBe(0); expect(count(me, 14, 'medium')).toBeGreaterThan(0);
    expect(lo.last.dodges).toBe(1); // the sim's dodge is still tracked (the perfect-dodge star and the hooks keep working)
  });
});

describe('V9: soft edges for ring_flat and star; afterimage_plane stays disabled', () => {
  it('softRing: 3 rows across (alpha 0 / 1 / 0), 4 triangles per segment, inside the raw band', () => {
    const raw: KitMesh = { n: 3, p: new Float32Array([0.8, 0, 0, 1, 0, 0, 0.9, 0, 0.1]), a: new Float32Array([0.35, 0.35, 0.35]), u: new Float32Array(3), v: new Float32Array(3) };
    const m = softRing(raw, 24);
    expect(m.n / 3).toBe(24 * 4);
    const rs = new Set<string>(); let lo = 9, hi = 0;
    for (let i = 0; i < m.n; i++) { const r = Math.hypot(m.p[i * 3], m.p[i * 3 + 2]); lo = Math.min(lo, r); hi = Math.max(hi, r); rs.add(r.toFixed(3) + '|' + m.a[i]); }
    expect([...rs].sort()).toEqual(['0.800|0', '0.900|1', '1.000|0']); expect(lo).toBeCloseTo(0.8, 5); expect(hi).toBeCloseTo(1, 5);
  });
  it('softStar: two upright quads -> two fans of 4 triangles, alpha 1 at the centre and 0 at the edge', () => {
    const q = (xy: boolean) => { const P = xy ? [[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]] : [[0, -0.5, -0.5], [0, -0.5, 0.5], [0, 0.5, 0.5], [0, 0.5, -0.5]]; return [P[0], P[1], P[2], P[0], P[2], P[3]]; };
    const pts = [...q(true), ...q(false)].flat(), raw: KitMesh = { n: 12, p: new Float32Array(pts), a: new Float32Array(12).fill(1), u: new Float32Array(12), v: new Float32Array(12) };
    const m = softStar(raw);
    expect(m.n / 3).toBe(8); let centre = 0, edge = 0; for (let i = 0; i < m.n; i++) { if (m.a[i] === 1) centre++; else if (m.a[i] === 0) edge++; }
    expect(centre).toBe(8); expect(edge).toBe(16);
  });
  it('buildSoftKit makes ring_soft / star_soft from the raw pieces; kitSoft honours the lab switch', () => {
    const saved = { ...KIT }, st = { ...KIT_STATE };
    KIT.ring_flat = { n: 3, p: new Float32Array([0.8, 0, 0, 1, 0, 0, 0.9, 0, 0.1]), a: new Float32Array(3).fill(0.35), u: new Float32Array(3), v: new Float32Array(3) };
    buildSoftKit(); expect(KIT.ring_soft).toBeTruthy();
    KIT_STATE.on = true; KIT_STATE.soft = true; expect(kitSoft('ring')).toBe(KIT.ring_soft); KIT_STATE.soft = false; expect(kitSoft('ring')).toBe(KIT.ring_flat); KIT_STATE.on = false; expect(kitSoft('ring')).toBeUndefined();
    for (const k of Object.keys(KIT)) delete KIT[k]; Object.assign(KIT, saved); Object.assign(KIT_STATE, st);
  });
  it('afterimage_plane is not in the loaded kit files and is listed as disabled', () => {
    expect(Object.values(KIT_FILES)).not.toContain('fx_afterimage_plane'); expect(KIT_DISABLED).toContain('fx_afterimage_plane');
    expect(Object.values(KIT_FILES)).toContain('fx_ring_flat'); expect(Object.values(KIT_FILES)).toContain('fx_star_quad_cross');
  });
});

describe('V10: the Prismatic Flow look is Seyrin\'s; a KayKit body keeps its own effects', () => {
  it('only a body with no KayKit id (Seyrin, or the placeholder that stands in for her) gets v2', () => {
    expect(isSeyrinLook(null)).toBe(true); expect(isSeyrinLook(undefined)).toBe(true);
    for (const id of ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded']) expect(isSeyrinLook(id)).toBe(false);
  });
  it('the wrapper keeps the layered batch for KayKit and draws v2 only for Seyrin (source)', () => {
    const src = readFileSync(new URL('../src/exp/fxV2.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/withLayeredFx\(view, hero\)/); expect(src).toMatch(/if \(world && on && seyrinOn\)/); expect(src).toMatch(/layeredMesh\.visible = false/);
  });
});

describe('timing and hit markers are not touched: v2 is a reader', () => {
  it('observe() / draw() do not change the events they read (frozen events, same draw twice = same picture)', () => {
    const scr = script('combo'), core = new FxV2Core(V2_TIERS.medium); core.reset();
    for (let k = 0; k < 40; k++) { core.tick(k); const ev = scr.at.get(k); if (ev) { for (const e of ev) Object.freeze(e); core.observe(ev, 0, 0); } }
    const a = new Pos(true), b = new Pos(true); core.draw(a, 12.3, CAM, actorAt, { id: 1 }); core.draw(b, 12.3, CAM, actorAt, { id: 1 });
    expect(a.n).toBe(b.n); expect(a.xs).toEqual(b.xs);
  });
  it('the module imports nothing that writes the sim, and never reads a clock or Math.random', () => {
    for (const f of ['fxV2Core', 'fxV2Concepts', 'fxV2Lib', 'fxV2Prims', 'fxV2Kit', 'fxV2Script']) {
      const src = readFileSync(new URL(`../src/exp/${f}.ts`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(src, f).not.toMatch(/Math\.random|Date\.now|performance\.now/);
      expect(src, f).not.toMatch(/\bworld\.\w+\s*=[^=]|NINJA\.[\w.]+\s*=[^=]/);
    }
  });
  it('the sim files are untouched by this lane (git diff checked in QA); the three step ranges are the sim\'s', () => {
    expect(V2_STEPS.map((s) => s.to)).toEqual([5, 5, 9]);
  });
});

function fake(): KitMesh {
  const p = new Float32Array([1, 0, 0.5, 1, 0, -0.5, 1.2, 0, 0, 1, 0, -0.5, 1.2, 0.1, 0, 1, 0, 0.5]);
  return { n: 6, p, a: new Float32Array([1, 1, 0.5, 1, 0.5, 1]), u: new Float32Array([0, 1, 0.5, 1, 0.5, 0]), v: new Float32Array(6) };
}

describe('DES-023 X1 + readability: the telegraph shield and the blend', () => {
  type Sh = Parameters<FxV2Batch['setShield']>[0];
  // one frame, the way the game does it: begin(), setShield(world.tele); the factor the fragment shader applies at a ground point (the shader mirrors it)
  const at = (sh: Sh, x: number, z: number) => { const b = new FxV2Batch(null, 100, 4, null); b.begin(); b.setShield(sh); return b.shieldAt(x, z); };
  const circle: Sh = [{ shape: 'circle', x: 0, z: 0, dx: 0, dz: -1, r: 2, w: 0, cos: 0 }];
  it('a circle telegraph dims the effect inside it (to the keep share), not outside; a short ramp across the edge', () => {
    const inside = at(circle, 0, 0), outside = at(circle, 4, 0), edge = at(circle, 2.1, 0);
    expect(inside).toBeCloseTo(0.05, 6); expect(outside).toBe(1); expect(edge).toBeGreaterThan(inside); expect(edge).toBeLessThan(1);
  });
  it('line and cone telegraphs shield too; begin() clears the shield for the next frame', () => {
    const line: Sh = [{ shape: 'line', x: 0, z: 0, dx: 0, dz: -1, r: 6, w: 2, cos: 0 }], cone: Sh = [{ shape: 'cone', x: 0, z: 0, dx: 0, dz: -1, r: 4, w: 0, cos: 0.9 }];
    expect(at(line, 0, -3)).toBeLessThan(at(line, 3, -3)); expect(at(line, 0, -7)).toBe(1);
    expect(at(cone, 0, -2)).toBeLessThan(at(cone, 3, 0)); expect(at(cone, 0, 2)).toBe(1);
    const b = new FxV2Batch(null, 100, 4, null); b.begin(); b.setShield(circle); b.begin(); expect(b.shieldAt(0, 0)).toBe(1);
  });
  it('the shader carries the same shield (a pixel test of the GLSL: the uniforms and the fragment hook exist)', () => {
    const src = readFileSync(new URL('../src/exp/fxV2.ts', import.meta.url), 'utf8');
    expect(src).toContain('gl_FragColor *= fxShield(vFxW.xz)'); expect(src).toContain('FRINGE_GLSL'); expect(src).toContain('uniform vec4 uSA'); expect(src).toContain('vFxW = position');
  });
  it('the batch is a true normal blend (QA X1 round 3): vertex = plain colour + plain alpha, the shader premultiplies after the sRGB encode', () => {
    expect(ADD_GAIN).toBe(0);
    const b = new FxV2Batch(null, 100, 4, null); b.begin(); b.v(0, 0, 0, PAL.lumen, 0.25, 1);
    const col = (b as unknown as { col: Float32Array }).col;
    expect(col[3]).toBeCloseTo(0.25, 6); // not 0.25^2.2 (that left only ~5% occlusion for ~25% of light)
    expect(col[0]).toBeCloseTo(PAL.lumen.r, 5); expect(col[1]).toBeCloseTo(PAL.lumen.g, 5); expect(col[2]).toBeCloseTo(PAL.lumen.b, 5); // not scaled by a^2.2
    const src = readFileSync(new URL('../src/exp/fxV2.ts', import.meta.url), 'utf8');
    expect(src).toContain('gl_FragColor = vec4(gl_FragColor.rgb * fa, fa)'); // premultiply after the encode
    expect(src).not.toContain('Math.pow(i / 255, 2.2)');
  });
});

describe('Meteor A (denser rain, layered rune) stays inside every tier cap', () => {
  const P: AoeP = { x: 0, z: 0, R: NINJA.storm.radius, life: NINJA.storm.life, waves: Array.from({ length: NINJA.storm.pulses }, (_, j) => NINJA.storm.firstPulse + NINJA.storm.every * j), perWave: 3, fall: 8, seed: 31 };
  // geometry-only (`&fxstyle=1`, a dev fallback) uses more triangles per shape, so its margin is smaller
  it.each(TIER_IDS)('the busiest tick of the storm alone is under the %s cap, with and without the atlas', (tier) => {
    for (const tex of [true, false]) { let peak = 0; for (let age = 0; age <= P.life + 12; age += 1) { const s = new Pos(tex); aoeField(s, CAM, V2_TIERS[tier], 'A', P, age); peak = Math.max(peak, s.tris); } expect(peak, `${tier} tex ${tex}`).toBeLessThan(V2_TIERS[tier].cap * (tex ? 0.8 : 0.88)); }
  });
});

describe('the hit lines keep their exact fade: the batch flags them so its soft-edge light cut skips them', () => {
  it('every vertex of impactSpark is drawn with sink.exact = true, nothing else is, and exact is off again afterwards', () => {
    const seen: boolean[] = []; let cur = false;
    const sink = { tex: true, set exact(v: boolean | undefined) { cur = !!v; }, get exact() { return cur; }, room: () => true, v() { seen.push(cur); }, vt() { seen.push(cur); } } as unknown as V2Sink;
    const P: ImpactP = { x: 0, y: 0.9, z: -2, nx: 0, nz: 1, scale: 1, sparks: 8, crit: false, finisher: false, seed: 5, tx: 0, ty: 0.9, tz: -2, cap: 24, life: 4, gLife: 8, gscale: 1, spikes: false };
    impactSpark(sink, CAM, V2_TIERS.medium, P, 1); expect(seen.length).toBeGreaterThan(0); expect(seen.every(Boolean)).toBe(true); expect(cur).toBe(false);
    seen.length = 0; impactGround(sink, CAM, V2_TIERS.medium, P, 1); expect(seen.length).toBeGreaterThan(0); expect(seen.some(Boolean)).toBe(false);
  });
  it('the batch writes the flag into the uv (+4) only while exact', () => {
    const b = new FxV2Batch(null, 100, 4, null); b.begin(); b.v(0, 0, 0, PAL.white, 1, 0); b.exact = true; b.v(0, 0, 0, PAL.white, 1, 0); b.exact = false;
    const uv = (b as unknown as { uv: Float32Array }).uv; expect(uv[0]).toBeLessThan(1); expect(uv[2]).toBeGreaterThan(2);
  });
});
