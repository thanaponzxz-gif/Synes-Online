// Sound lane (owner 2026-12-04): rock / ice shatter sounds + stage ambience. Pure plans, and the engine on a fake AudioContext:
// voice cap, every node disconnected when its sound ends, the bed's sources, pause / mute, the duck under a warning.
import { describe, expect, it } from 'vitest';
import {
  BEDS, bedTargets, bossHits, combine, playerHits, rockGlassGain, rockPlan, sizeOf, SPRINKLE_PLAN, sprinkleRate, stageGeo, themeFor, lvCount, planLength, panOf, distGain,
  STORM_ROCK_GAIN, TENSION,
  type LVoice, type StageGeo,
} from '../src/sound/lanePlan.ts';
import { BED_SOURCES, BOSS_DUCK, Bed, DUCK, LANE_CAP, WARN_HI, duckLane, laneBus, playPlan } from '../src/sound/laneEngine.ts';
import { SoundLane } from '../src/sound/lane.ts';
import { REAL_LEVEL } from '../src/sound/realSfx.ts';
import { masterLimiterCurve } from '../src/audio.ts';
import { mulberry32 } from '../src/exp/sfxV2Plan.ts';
import { NINJA_LEVEL } from '../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../shared/data/ninjaStage2.ts';
import { NINJA } from '../shared/data/tuning.ts';

// ---------------------------------------------------------------- a fake Web Audio context (records what is made and wired)
type Ev = [string, ...number[]];
class P { value = 0; ev: Ev[] = []; constructor(v = 0) { this.value = v; }
  setValueAtTime(v: number, t: number) { this.ev.push(['set', v, t]); return this; } exponentialRampToValueAtTime(v: number, t: number) { this.ev.push(['exp', v, t]); return this; }
  linearRampToValueAtTime(v: number, t: number) { this.ev.push(['lin', v, t]); return this; } setTargetAtTime(v: number, t: number, c: number) { this.ev.push(['target', v, t, c]); return this; }
  cancelScheduledValues(t: number) { this.ev.push(['cancel', t]); return this; } }
class N { outs = new Set<N | P>(); disc = 0; kind: string; ctx: FakeCtx; constructor(ctx: FakeCtx, kind: string) { this.ctx = ctx; this.kind = kind; ctx.nodes.push(this); }
  connect(n: N | P) { this.outs.add(n); return n; } disconnect() { this.outs.clear(); this.disc++; } }
class Src extends N { startT = -1; stopT = Infinity; onended: (() => void) | null = null; ended = false;
  start(t = 0) { this.startT = t; this.ctx.sources.push(this); } stop(t = 0) { this.stopT = t; } }
class FakeCtx {
  currentTime = 0; sampleRate = 8000; state: 'running' | 'suspended' = 'running'; nodes: N[] = []; sources: Src[] = []; destination: N;
  constructor() { this.destination = new N(this, 'dest'); }
  createGain() { const n = new N(this, 'gain') as N & { gain: P }; n.gain = new P(1); return n; }
  createOscillator() { const n = new Src(this, 'osc') as Src & { frequency: P; detune: P; type: string }; n.frequency = new P(440); n.detune = new P(0); n.type = 'sine'; return n; }
  createBufferSource() { const n = new Src(this, 'buf') as Src & { buffer: unknown; loop: boolean }; n.buffer = null; n.loop = false; return n; }
  createBiquadFilter() { const n = new N(this, 'filter') as N & { frequency: P; Q: P; gain: P; type: string }; n.frequency = new P(350); n.Q = new P(1); n.gain = new P(0); n.type = 'lowpass'; return n; }
  createDynamicsCompressor() { const n = new N(this, 'comp') as N & Record<string, P>; for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new P(0); return n; }
  createWaveShaper() { const n = new N(this, 'shaper') as N & { curve: unknown }; n.curve = null; return n; }
  createStereoPanner() { const n = new N(this, 'pan') as N & { pan: P }; n.pan = new P(0); return n; }
  createBuffer(_ch: number, len: number, sr: number) { const d = new Float32Array(len); return { length: len, sampleRate: sr, getChannelData: () => d }; }
  /** advance the clock and end every source whose stop time has passed */
  advance(to: number) { this.currentTime = to; for (const s of this.sources) if (!s.ended && s.stopT <= to) { s.ended = true; s.onended?.(); } }
  /** sources sounding at time t */
  alive(t: number) { return this.sources.filter((s) => s.startT <= t && s.stopT > t).length; }
}
const fake = () => { const c = new FakeCtx(); const master = c.createGain(); master.connect(c.destination); return { c, master, ac: c as unknown as BaseAudioContext }; };
const impact = (size: number, o: Partial<Parameters<typeof rockPlan>[0]> = {}) => ({ x: 0, z: 0, size, crystal: 0, ice: false, chunks: true, count: 1, boss: false, ...o });
const peakOf = (vs: LVoice[]) => vs.reduce((m, v) => Math.max(m, v.taps ? Math.max(...v.taps.map((t) => t.v * v.v)) : v.v), 0);

// ---------------------------------------------------------------- pure plans
describe('rock shatter plans', () => {
  it('a bigger blow is louder and longer; every plan stays within the lane cap and its taps never overlap', () => {
    let lastPeak = 0, lastLen = 0;
    for (const s of [0, 0.25, 0.5, 0.75, 1]) {
      const vs = rockPlan(impact(s, { crystal: 0.5 }), 3), thump = vs.find((v) => v.pri === 4 && v.k === 'osc')!;
      expect(thump.v).toBeGreaterThanOrEqual(lastPeak); lastPeak = thump.v;
      expect(planLength(vs)).toBeGreaterThanOrEqual(lastLen); lastLen = planLength(vs);
      expect(vs.reduce((n, v) => n + lvCount(v), 0)).toBeLessThanOrEqual(LANE_CAP);
      for (const v of vs) if (v.taps) for (let i = 1; i < v.taps.length; i++) expect(v.taps[i].t).toBeGreaterThanOrEqual(v.taps[i - 1].t + v.taps[i - 1].d);
      for (const v of vs) if (v.taps) for (const t of v.taps) expect(t.t + t.d).toBeLessThanOrEqual(v.d + 1e-9);
    }
  });
  it('no synthesized glass / tinkle / chirp any more (owner-fixes §5 row 1): the only oscillator is the low thump; the recorded glass comes on crystal and ice; dust is small and soft', () => {
    const stone = rockPlan(impact(0.6), 1), cr = rockPlan(impact(0.6, { crystal: 0.8 }), 1), ice = rockPlan(impact(0.6, { ice: true }), 1), dust = rockPlan(impact(0.1, { chunks: false }), 1);
    for (const vs of [stone, cr, ice, dust]) for (const v of vs.filter((x) => x.k === 'osc')) { expect(v.f).toBeLessThan(130); expect(v.taps).toBeUndefined(); }
    expect(rockGlassGain(impact(0.6))).toBe(0); expect(rockGlassGain(impact(0.6, { crystal: 0.04 }))).toBe(0); expect(rockGlassGain(impact(0.1, { chunks: false, crystal: 1 }))).toBe(0);
    expect(rockGlassGain(impact(0.6, { crystal: 0.8 }))).toBeGreaterThan(0); expect(rockGlassGain(impact(0.6, { ice: true }))).toBeGreaterThan(0);
    expect(rockGlassGain(impact(1, { crystal: 1 }))).toBeCloseTo(1, 9); expect(rockGlassGain(impact(0.3, { crystal: 1 }))).toBeLessThan(rockGlassGain(impact(0.9, { crystal: 1 })));
    expect(dust.length).toBeLessThanOrEqual(2); expect(peakOf(dust)).toBeLessThan(peakOf(stone));
  });
  it('the same impact and seed give the same plan (offline renders repeat)', () => {
    expect(rockPlan(impact(0.7, { crystal: 0.4 }), 9)).toEqual(rockPlan(impact(0.7, { crystal: 0.4 }), 9));
  });
  it('size follows the real area: dust kick ~0, knight slot 2 mid, boss slam ~1; one step = one impact led by the biggest burst', () => {
    expect(sizeOf({ x: 0, z: 0, r: 0.7, chunks: false, amount: 0.5 })).toBe(0);
    const knot = playerHits('knight', { kind: 'resonant_knot', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: -1 });
    expect(knot).toHaveLength(1); expect(sizeOf(knot[0])).toBeGreaterThan(0.3); expect(sizeOf(knot[0])).toBeLessThan(0.65);
    const slam = bossHits({ atk: 'slam', x: 0, z: 0, r: 4.5 }, 2)[0]; expect(sizeOf(slam)).toBeGreaterThan(0.85);
    const im = combine([...knot, slam], false, true)!; expect(im.size).toBeCloseTo(sizeOf(slam)); expect(im.count).toBe(2); expect(im.boss).toBe(true);
    expect(combine([], false, false)).toBeNull();
  });
  it('the reach numbers mirror the sim tuning (read-only copy)', () => {
    const k = playerHits('knight', { kind: 'resonant_knot', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: 1 })[0];
    expect(k.z).toBeCloseTo(NINJA.knot.range * 0.55); expect(k.r).toBeCloseTo(NINJA.knot.range * 0.42);
    expect(playerHits('knight', { kind: 'lumen_loom', pulseIndex: NINJA.loom.hits.length - 1, x: 0, z: 0, fx: 0, fz: 1 })[0].r).toBeCloseTo(NINJA.loom.range * 0.44);
  });
  it('moves that do not touch the ground make no sound (rogue slot 2, knight slot 3 pulses, unknown boss attacks)', () => {
    expect(playerHits('rogue', { kind: 'resonant_knot', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: 1 })).toEqual([]);
    expect(playerHits('knight', { kind: 'chime_storm', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: 1 })).toEqual([]);
    expect(bossHits({ atk: 'charge', x: 0, z: 0, r: 2 }, 2)).toEqual([]);
  });
  it('pan and distance: right of the screen pans right; far blows are quieter but never silent', () => {
    expect(panOf(5, 0, 0)).toBeGreaterThan(0); expect(panOf(-5, 0, 0)).toBeLessThan(0); expect(panOf(0, 5, Math.PI / 2)).toBeLessThan(0);
    expect(distGain(3)).toBe(1); expect(distGain(50)).toBe(0.25); expect(distGain(18)).toBeGreaterThan(0.25);
  });
});

describe('ambience plans and targets', () => {
  it('themes per stage', () => {
    expect(themeFor('ninja-roam-1')).toBe('meadow'); expect(themeFor('ninja-stage2-2')).toBe('frost'); expect(themeFor('ninja-stage2-1')).toBe('windleaf'); expect(themeFor('combat-2')).toBe('meadow');
  });
  const meadow = stageGeo(NINJA_LEVEL, 'meadow'), frost = stageGeo(NINJA_STAGE2_FROST_LEVEL, 'frost');
  const calm = { started: false, phase: 1, alive: true, victory: false };
  it('the creek / pond gets louder near the water; the hot spring only matters on the frost lake', () => {
    const w = meadow.water[0];
    expect(bedTargets('meadow', meadow, { x: w.x + w.r + 1, z: w.z }, calm).water).toBeGreaterThan(0.6);
    expect(bedTargets('meadow', meadow, { x: w.x + 40, z: w.z }, calm).water).toBe(0);
    const s = NINJA_STAGE2_FROST_LEVEL.spring;
    expect(frost.water).toEqual([]);
    expect(bedTargets('frost', frost, { x: s.x, z: s.z }, calm).springNear).toBe(1);
    expect(bedTargets('frost', frost, { x: s.x + 30, z: s.z }, calm).springNear).toBe(0);
  });
  it('tension: builds near the arena, 0.7 in the fight, 1 in phase 2, 0 after the victory; calm sprinkles stop in the fight, creaks keep going', () => {
    const a = meadow.arena!;
    expect(bedTargets('meadow', meadow, { x: 0, z: 0 }, calm).tension).toBe(0);
    expect(bedTargets('meadow', meadow, { x: a.x, z: a.z + a.r + 4 }, calm).tension).toBeGreaterThan(0.2);
    const fight = bedTargets('meadow', meadow, { x: a.x, z: a.z }, { ...calm, started: true });
    expect(fight.tension).toBe(0.7); expect(bedTargets('meadow', meadow, a, { ...calm, started: true, phase: 2 }).tension).toBe(1);
    expect(bedTargets('meadow', meadow, a, { ...calm, started: true, victory: true }).tension).toBe(0);
    expect(sprinkleRate('chime', bedTargets('meadow', meadow, a, { ...calm, started: true, phase: 2 }), true)).toBe(0); // a calm sprinkle
    for (const th of Object.keys(BEDS) as (keyof typeof BEDS)[]) expect(BEDS[th].sprinkles.map((s) => s.kind)).not.toContain('bird'); // owner-fixes §5 row 2: birds cut
    expect(sprinkleRate('creak', fight, false)).toBeGreaterThan(0);
  });
  it('every sprinkle is short, soft and within the cap', () => {
    const r = mulberry32(5);
    for (const k of Object.keys(SPRINKLE_PLAN) as (keyof typeof SPRINKLE_PLAN)[]) for (let i = 0; i < 20; i++) {
      const vs = SPRINKLE_PLAN[k](r); expect(planLength(vs)).toBeLessThan(4); expect(peakOf(vs)).toBeLessThanOrEqual(0.16);
      expect(vs.reduce((n, v) => n + lvCount(v), 0)).toBeLessThanOrEqual(8);
    }
  });
  it('every stage has a bed spec', () => { for (const t of ['meadow', 'frost', 'windleaf'] as const) expect(BEDS[t].wind.level).toBeGreaterThan(0); });
});

// ---------------------------------------------------------------- the engine on the fake context
describe('lane engine', () => {
  it('voice cap: a pile of big impacts at once never runs more than LANE_CAP one-shot sources; the cut ones are the low-priority ones', () => {
    const { c, master, ac } = fake(), bus = laneBus(ac, master as unknown as AudioNode);
    let dropped = 0;
    for (let i = 0; i < 8; i++) dropped += playPlan(bus, 'fx', rockPlan(impact(1, { crystal: 1 }), i), 0.01).dropped;
    expect(dropped).toBeGreaterThan(0);
    for (let t = 0; t < 2; t += 0.005) expect(c.alive(t)).toBeLessThanOrEqual(LANE_CAP);
    // the thumps (priority 4) of the first impacts all made it
    expect(c.sources.filter((s) => s.kind === 'osc').length).toBeGreaterThanOrEqual(2);
  });
  it('no leaked nodes: every node a one-shot made is disconnected after its sound ends', () => {
    const { c, master, ac } = fake(), bus = laneBus(ac, master as unknown as AudioNode), before = c.nodes.length;
    playPlan(bus, 'fx', rockPlan(impact(0.8, { crystal: 0.6, ice: true }), 2), 0, { pan: 0.4 });
    playPlan(bus, 'amb', SPRINKLE_PLAN.chime(mulberry32(1)), 0.1);
    expect(bus.stats.liveNodes).toBeGreaterThan(0);
    c.advance(10);
    expect(bus.stats.liveNodes).toBe(0);
    const made = c.nodes.slice(before); expect(made.length).toBe(bus.stats.made);
    for (const n of made) { expect(n.disc).toBeGreaterThan(0); expect(n.outs.size).toBe(0); }
  });
  it('a plan wholly over the cap makes no nodes at all', () => {
    const { c, master, ac } = fake(), bus = laneBus(ac, master as unknown as AudioNode, 0), before = c.nodes.length;
    expect(playPlan(bus, 'fx', rockPlan(impact(0.5), 1), 0).scheduled).toBe(0); expect(c.nodes.length).toBe(before);
  });
  it('the bed: at most BED_SOURCES running sources with the boss tension on; stop() ends them and disconnects every node', () => {
    for (const theme of ['meadow', 'frost', 'windleaf'] as const) {
      const { c, master, ac } = fake(), bus = laneBus(ac, master as unknown as AudioNode), before = c.nodes.length, bed = new Bed(bus, theme);
      bed.start(0, true); expect(bed.sourceCount).toBeLessThanOrEqual(BED_SOURCES);
      bed.set({ wind: 1, water: 0.5, tension: 1, throbHz: 1.25, calm: 0, iceNear: 0, springNear: 0 }, 0.1);
      bed.stop(1, 0.4); c.advance(1.5);
      expect(bus.stats.liveNodes).toBe(0);
      for (const n of c.nodes.slice(before)) expect(n.outs.size).toBe(0);
    }
  });
  it('duck: under a warning the ambience drops to x0.3 and the rock side to x0.5, and both come back when it ends', () => {
    const { master, ac } = fake(), bus = laneBus(ac, master as unknown as AudioNode);
    duckLane(bus, 900, 1);
    const amb = (bus.ambDuck.gain as unknown as P).ev, fx = (bus.fxDuck.gain as unknown as P).ev;
    expect(amb).toContainEqual(['target', DUCK.amb, 1, expect.any(Number)]); expect(amb).toContainEqual(['target', 1, 1.9, expect.any(Number)]);
    expect(fx).toContainEqual(['target', DUCK.fx, 1, expect.any(Number)]);
    const cv = (bus.fxCarve.gain as unknown as P).ev; expect(cv).toContainEqual(['target', -12, 1, expect.any(Number)]); expect(cv).toContainEqual(['target', 0, 1.9, expect.any(Number)]);
    duckLane(bus, 200, 1.2); // a shorter overlapping warning keeps the longer hold
    expect(amb.at(-1)).toEqual(['target', 1, 1.9, expect.any(Number)]);
  });
  it('boss fight (team A 2026-12-08): a warning ducks to x0.20 / x0.25 in 5 ms, dips 3150 Hz by 9 dB, holds to the last warning, back in 150 ms', () => {
    const { master, ac } = fake(), bus = laneBus(ac, master as unknown as AudioNode), ev = (g: AudioParam) => (g as unknown as P).ev;
    expect([BOSS_DUCK.amb, BOSS_DUCK.fx, WARN_HI.hz, WARN_HI.q, WARN_HI.db]).toEqual([0.2, 0.25, 3150, 0.7, -9]);
    duckLane(bus, 900, 1, true);
    for (const [g, k, rest] of [[bus.ambDuck.gain, 0.2, 1], [bus.fxDuck.gain, 0.25, 1], [bus.fxHi.gain, -9, 0], [bus.ambHi.gain, -9, 0], [bus.fxCarve.gain, -12, 0]] as const) {
      const e = ev(g); expect(e).toContainEqual(['lin', k, 1.005]); expect(e).toContainEqual(['set', k, 1.9]); expect(e.at(-1)).toEqual(['lin', rest, 2.05]);
    }
    duckLane(bus, 1500, 1.5, true); // a second, longer warning: held from where it is (no lift between them, no extra cut), released after the last
    const amb = ev(bus.ambDuck.gain), after = amb.slice(amb.map((x) => x[0]).lastIndexOf('cancel') + 1);
    expect(amb.at(amb.length - after.length - 1)).toEqual(['cancel', 1.5]);
    expect(after).toEqual([['set', expect.any(Number), 1.5], ['lin', 0.2, 1.505], ['set', 0.2, 3], ['lin', 1, 3.15]]);
    const { master: m2, ac: ac2 } = fake(), out = laneBus(ac2, m2 as unknown as AudioNode); duckLane(out, 900, 1); // outside the boss fight: the old duck, no 3150 Hz dip
    expect(ev(out.fxHi.gain)).toEqual([]); expect(ev(out.ambDuck.gain)).toContainEqual(['target', DUCK.amb, 1, expect.any(Number)]);
  });
  it('boss-warn masking levels (team A 2026-12-08): shimmer -6 dB, the storm -3 dB (its rock sounds and the real storm)', () => {
    expect(TENSION.shimmer).toBeCloseTo(5 * 10 ** (-6 / 20), 2); expect(STORM_ROCK_GAIN).toBeCloseTo(10 ** (-3 / 20), 2);
    expect(REAL_LEVEL.storm).toBeCloseTo(0.8 * 10 ** (-3 / 20), 2);
  });
  it('master limiter: exactly linear below 0.7, never above 0.93', () => {
    const cv = masterLimiterCurve(4097), at = (x: number) => cv[Math.round((x + 1) / 2 * 4096)];
    expect(at(0.5)).toBeCloseTo(0.5, 3); expect(at(-0.6)).toBeCloseTo(-0.6, 3); expect(Math.max(...cv)).toBeLessThan(0.93); expect(Math.min(...cv)).toBeGreaterThan(-0.93);
  });
});

// ---------------------------------------------------------------- the game glue on a fake world
function fakeWorld(ruleset = 'ninja-roam-1') {
  return { ruleset, seed: 7, tick: 100, level: NINJA_LEVEL, player: { x: 0, z: 0 }, boss: { id: 99, alive: true, x: -2, z: -76, fx: 0, fz: 1, r: 2 },
    tele: [] as any[], pillars: [{ x: 3, z: -70, r: 1, alive: true }], bossStarted: false, phase: 1, victory: false } as any;
}
describe('SoundLane in the game', () => {
  const setup = () => { const f = fake(); const host = { ctx: f.c as unknown as AudioContext, master: f.master as unknown as GainNode, muted: false };
    const lane = new SoundLane(host, { look: () => 'knight', camYaw: () => 0 }); const w = fakeWorld(); lane.onRun(w); return { ...f, host, lane, w }; };
  const knot = { t: 'attack-pulse', actionId: 1, kind: 'resonant_knot', pulseIndex: 0, tick: 100, x: 0, z: 0, fx: 0, fz: -1 } as const;
  it('before the first tap (no context) nothing is made', () => {
    const lane = new SoundLane({ ctx: null, master: null, muted: false }, { look: () => null, camYaw: () => 0 });
    const w = fakeWorld(); lane.onRun(w); lane.afterStep(w, [knot]); expect(lane.report().stats).toBeNull();
  });
  it('a ground skill makes one shatter sound; the bed starts; paused (suspended) makes nothing new', () => {
    const { c, lane, w } = setup();
    lane.afterStep(w, [knot]);
    expect(lane.qa.rocks).toBe(1); expect(lane.report().bed).toBe(true);
    const n = c.nodes.length; c.state = 'suspended';
    for (let i = 0; i < 30; i++) lane.afterStep(w, [knot]);
    expect(c.nodes.length).toBe(n); expect(lane.qa.skippedPaused).toBe(30);
  });
  it('the sound switch: muted stops the bed and schedules nothing; unmuted brings the bed back', () => {
    const { c, host, lane, w } = setup();
    lane.afterStep(w, []); expect(lane.report().bed).toBe(true);
    host.muted = true; lane.afterStep(w, [knot]); c.advance(5);
    expect(lane.report().bed).toBe(false); expect(lane.qa.rocks).toBe(0); expect(lane.report().stats!.liveNodes).toBe(0);
    host.muted = false; for (let i = 0; i < 6; i++) lane.afterStep(w, []); expect(lane.report().bed).toBe(true);
  });
  it('a telegraph ducks the lane; the boss blow sounds when its warning runs out, not when it is cut short', () => {
    const { lane, w } = setup();
    const tele = { id: 5, owner: 99, atk: { id: 'slam' }, shape: 'circle', x: -2, z: -76, dx: 0, dz: 1, r: 4.5, w: 0, cos: 1, t: 0.9, total: 0.9, area: true };
    w.tele = [tele]; lane.afterStep(w, [{ t: 'telegraph', id: 5 }]); expect(lane.qa.ducks).toBe(1);
    tele.t = 1 / 30; lane.afterStep(w, []); w.tele = []; lane.afterStep(w, []);
    expect(lane.qa.rockBig).toBe(1);
    w.tele = [{ ...tele, id: 6, t: 0.5 }]; lane.afterStep(w, []); w.tele = []; lane.afterStep(w, []); // gone with time left (respawn, cancel)
    expect(lane.qa.rockBig).toBe(1);
  });
  it('the boss breaking a pillar sounds; storm pulses are thinned to one dust sound per 120 ms', () => {
    const { c, lane, w } = setup();
    lane.afterStep(w, [{ t: 'pillar-break', i: 0 }]); expect(lane.qa.rocks).toBe(1);
    const lane2 = new SoundLane({ ctx: c as unknown as AudioContext, master: c.createGain() as unknown as GainNode, muted: false }, { look: () => 'ranger', camYaw: () => 0 }); lane2.onRun(w);
    const storm = { ...knot, kind: 'chime_storm' } as const;
    lane2.afterStep(w, [storm]); lane2.afterStep(w, [storm]); expect(lane2.qa.dust).toBe(1);
    c.advance(c.currentTime + 0.2); lane2.afterStep(w, [storm]); expect(lane2.qa.dust).toBe(2);
  });
  it('?rocksfx=0 / ?amb=0 options turn each part off', () => {
    const f = fake(), host = { ctx: f.c as unknown as AudioContext, master: f.master as unknown as GainNode, muted: false };
    const lane = new SoundLane(host, { look: () => 'knight', camYaw: () => 0, rock: false, amb: false }), w = fakeWorld(); lane.onRun(w);
    lane.afterStep(w, [knot]); expect(lane.qa.rocks).toBe(0); expect(lane.report().bed).toBe(false);
  });
  it('the frost stage gets the frost bed and ice impacts', () => {
    const { lane } = setup(); const w = { ...fakeWorld('ninja-stage2-2'), level: NINJA_STAGE2_FROST_LEVEL }; lane.onRun(w);
    expect(lane.theme).toBe('frost'); lane.afterStep(w, [knot]); expect(lane.report().bed).toBe(true);
  });
});
export type { StageGeo };
