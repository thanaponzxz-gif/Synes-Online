// Sound lane engine (Web Audio; works on the live AudioContext and on an OfflineAudioContext for the QA renders).
// Bus: rock fx + real -> fx duck -> fx carve -> fx hi --\
//      ambience -> warn carve -> amb hi -> amb duck ------> limiter (compressor + tanh clip) -> trim -> the game's master gain (mute + 0.5)
// The legacy warn (src/audio.ts sfx.warn) does not pass through here: ducking this bus under a telegraph keeps the warn on top.
// Voice cap: one-shot sources (rock + ambience sprinkles) share LANE_CAP (lowest priority dropped first). Persistent bed sources
// (at most BED_SOURCES) are counted apart. Every node a one-shot makes is disconnected when its source ends (stats.liveNodes).
import { admit, envPoints, type Interval } from '../exp/sfxV2Plan.ts';
import { BEDS, FLOOR, TENSION, WARN_CARVE, lvCount, type BedSpec, type BedTargets, type LVoice, type Theme } from './lanePlan.ts';

export const LANE_CAP = 16;
/** sources the bed keeps running: wind noise + its 2 LFOs (+1 for the cold whistle), water noise + its wobble, tension 2 saws + throb */
export const BED_SOURCES = 9;
/** lane level into the game's master, and each side's level into the limiter (tuned on the offline renders, docs/qa/sound-lane:
 *  the biggest boss impact peaks just under the legacy warn, a player skill's rock layer ~6 dB under the v2 skill sound) */
export const LANE_TRIM = 0.5;
export const FX_TRIM = 0.43, AMB_TRIM = 1.8;
/** real combat samples (peak -1 dBFS each) into the limiter: a single hit stays far under its threshold (linear) */
export const REAL_TRIM = 0.2;
/** under a telegraph: ambience x0.3 (-10.5 dB), rock + real combat sounds x0.35 (-9 dB) and their warn band (`FX_CARVE`, 200-800 Hz)
 *  cut a further 12 dB (the real booms are broadband); 20 ms down, held for the whole warning, ~150 ms back */
export const DUCK = { amb: 0.3, fx: 0.35, down: 0.02, up: 0.15 } as const;
export const FX_CARVE = { hz: 400, q: 0.6, db: -12 } as const;
/** in the boss fight (team A 2026-12-08, docs/design/REVIEW-teamA-2026-12-08-boss-warn-audio.md §2: the warn stood only 3.6 dB over the
 *  rest in 2-5 kHz there) a warning ducks harder instead (these values replace DUCK, they do not multiply it): ambience x0.20 (-14 dB),
 *  rock + real x0.25 (-12 dB), straight ramps reaching the target in 5 ms and back in 150 ms; and both sides get a dip at 3150 Hz
 *  (`WARN_HI`, 0 dB otherwise) so the warn's noise head and harmonics stand clear. Held to the last of overlapping warnings. */
export const BOSS_DUCK = { amb: 0.2, fx: 0.25, down: 0.005, up: 0.15 } as const;
export const WARN_HI = { hz: 3150, q: 0.7, db: -9 } as const;

export interface LaneStats { calls: number; scheduled: number; dropped: number; liveNodes: number; made: number }
export interface LaneBus {
  ctx: BaseAudioContext; fx: GainNode; amb: GainNode; /** the real combat sounds (realSfx.ts): ducked with the rocks */ real: GainNode; fxDuck: GainNode; ambDuck: GainNode; carve: BiquadFilterNode;
  /** the warn-band cut of the fx side, 0 dB except under a warning */ fxCarve: BiquadFilterNode;
  /** the 3150 Hz dip of each side (`WARN_HI`), 0 dB except under a boss-fight warning */ fxHi: BiquadFilterNode; ambHi: BiquadFilterNode;
  comp: DynamicsCompressorNode; clip: WaveShaperNode; out: GainNode; noise: AudioBuffer;
  active: Interval[]; cap: number; duckUntil: number; stats: LaneStats;
}
const buses = new WeakMap<BaseAudioContext, LaneBus>();

/** 2 s of white noise from a fixed seed (one buffer for every noise voice and the bed) */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 2), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let a = 0x5eed1234; for (let i = 0; i < len; i++) { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1; }
  return b;
}

/** the lane bus of a context (made once); dest = the game's master gain, or an offline destination */
export function laneBus(ctx: BaseAudioContext, dest: AudioNode, cap = LANE_CAP): LaneBus {
  const hit = buses.get(ctx); if (hit) return hit;
  const fx = ctx.createGain(), amb = ctx.createGain(), real = ctx.createGain(), fxDuck = ctx.createGain(), ambDuck = ctx.createGain(), carve = ctx.createBiquadFilter();
  const comp = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper(), out = ctx.createGain(), fxCarve = ctx.createBiquadFilter();
  fxCarve.type = 'peaking'; fxCarve.frequency.value = FX_CARVE.hz; fxCarve.Q.value = FX_CARVE.q; fxCarve.gain.value = 0;
  const fxHi = ctx.createBiquadFilter(), ambHi = ctx.createBiquadFilter();
  for (const f of [fxHi, ambHi]) { f.type = 'peaking'; f.frequency.value = WARN_HI.hz; f.Q.value = WARN_HI.q; f.gain.value = 0; }
  carve.type = 'peaking'; carve.frequency.value = WARN_CARVE.hz; carve.Q.value = WARN_CARVE.q; carve.gain.value = WARN_CARVE.db;
  // a safety limiter only: one sound alone stays under the threshold (no pumping); a pile-up is held down. (The compressor's fixed
  // makeup gain, +3.4 dB here, is part of the calibration.) Then a clip that is exactly linear up to 0.5 and bends toward 1.
  comp.threshold.value = -6; comp.knee.value = 3; comp.ratio.value = 20; comp.attack.value = 0.002; comp.release.value = 0.15;
  const curve = new Float32Array(2049); for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a <= 0.5 ? a : 0.5 + 0.5 * Math.tanh((a - 0.5) / 0.5)); }
  clip.curve = curve; out.gain.value = LANE_TRIM; fx.gain.value = FX_TRIM; amb.gain.value = AMB_TRIM;
  fx.connect(fxDuck); real.connect(fxDuck); real.gain.value = REAL_TRIM; amb.connect(carve); carve.connect(ambHi); ambHi.connect(ambDuck); fxDuck.connect(fxCarve); fxCarve.connect(fxHi); fxHi.connect(comp); ambDuck.connect(comp); comp.connect(clip); clip.connect(out); out.connect(dest);
  const bus: LaneBus = { ctx, fx, amb, real, fxDuck, ambDuck, carve, fxCarve, fxHi, ambHi, comp, clip, out, noise: noiseBuffer(ctx), active: [], cap, duckUntil: 0, stats: { calls: 0, scheduled: 0, dropped: 0, liveNodes: 0, made: 0 } };
  buses.set(ctx, bus); return bus;
}

/** cancel what is scheduled from `at` on, keeping the value the param has there (a new warning never makes the level jump) */
function holdAt(p: AudioParam, at: number) {
  const h = p as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
  if (typeof h.cancelAndHoldAtTime === 'function') h.cancelAndHoldAtTime(at); else { const v = p.value; p.cancelScheduledValues(at); p.setValueAtTime(v, at); }
}
/** pull the lane down for a warning of `ms`; overlapping warnings hold until the latest one ends (no extra cut, no lift between them).
 *  boss = a boss fight is on: BOSS_DUCK + the WARN_HI dip instead of DUCK */
export function duckLane(bus: LaneBus, ms: number, at = bus.ctx.currentTime, boss = false) {
  const end = Math.max(at + ms / 1000, bus.duckUntil); bus.duckUntil = end;
  if (!boss) {
    for (const [g, k, rest] of [[bus.ambDuck.gain, DUCK.amb, 1], [bus.fxDuck.gain, DUCK.fx, 1], [bus.fxCarve.gain, FX_CARVE.db, 0]] as const) {
      holdAt(g, at); g.setTargetAtTime(k, at, DUCK.down / 3); g.setTargetAtTime(rest, end, DUCK.up / 3);
    }
    return;
  }
  const D = BOSS_DUCK;
  for (const [g, k, rest] of [[bus.ambDuck.gain, D.amb, 1], [bus.fxDuck.gain, D.fx, 1], [bus.fxCarve.gain, FX_CARVE.db, 0], [bus.fxHi.gain, WARN_HI.db, 0], [bus.ambHi.gain, WARN_HI.db, 0]] as const) {
    holdAt(g, at); g.linearRampToValueAtTime(k, at + D.down); g.setValueAtTime(k, end); g.linearRampToValueAtTime(rest, end + D.up);
  }
}

export interface PlayOpts { gain?: number; pan?: number; tag?: string }
/** schedule a plan at context time t0 into the fx or amb side. Voices past the cap are dropped (lowest pri first). */
export function playPlan(bus: LaneBus, side: 'fx' | 'amb', voices: readonly LVoice[], t0: number, o: PlayOpts = {}): { scheduled: number; dropped: number } {
  const ctx = bus.ctx, st = { scheduled: 0, dropped: 0 }, S = bus.stats;
  const order = voices.map((v, i) => ({ v, i })).sort((a, b) => (b.v.pri ?? 1) - (a.v.pri ?? 1) || a.v.t - b.v.t || a.i - b.i);
  const keep: LVoice[] = [];
  for (const { v } of order) {
    const s = Math.max(t0 + v.t, ctx.currentTime), e = s + v.d + 0.03;
    if (admit(bus.active, ctx.currentTime, s, e, lvCount(v), bus.cap)) keep.push(v); else st.dropped++;
  }
  S.calls++; S.dropped += st.dropped;
  if (!keep.length) return st;
  // one gain (+ pan) per call; disconnected when its last voice ends
  const callNodes: AudioNode[] = [], g = ctx.createGain(); g.gain.value = o.gain ?? 1; callNodes.push(g);
  let head: AudioNode = g;
  if (o.pan && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); head = p; callNodes.push(p); }
  head.connect(side === 'fx' ? bus.fx : bus.amb);
  S.made += callNodes.length; S.liveNodes += callNodes.length;
  let left = keep.length;
  const done = (nodes: AudioNode[]) => {
    for (const n of nodes) n.disconnect(); S.liveNodes -= nodes.length;
    if (--left === 0) { for (const n of callNodes) n.disconnect(); S.liveNodes -= callNodes.length; }
  };
  for (const v of keep) { voice(bus, v, Math.max(t0 + v.t, ctx.currentTime), g, done); st.scheduled++; }
  S.scheduled += st.scheduled;
  return st;
}

function voice(bus: LaneBus, v: LVoice, s: number, dest: AudioNode, done: (nodes: AudioNode[]) => void) {
  const ctx = bus.ctx, nodes: AudioNode[] = [], g = ctx.createGain(); nodes.push(g);
  const end = s + v.d + 0.02;
  if (v.taps) { // a rattle: one source, one burst per tap (pitch / filter jumps to each tap's f)
    g.gain.setValueAtTime(FLOOR, s);
    for (const tp of v.taps) {
      const a = s + tp.t, atk = Math.min(0.002, tp.d * 0.3);
      g.gain.setValueAtTime(FLOOR, a); g.gain.exponentialRampToValueAtTime(Math.max(FLOOR * 2, tp.v * v.v), a + atk); g.gain.exponentialRampToValueAtTime(FLOOR, a + tp.d);
    }
  } else {
    const pts = envPoints(v.shape ?? 'exp', v.v, v.d, v.atk);
    g.gain.setValueAtTime(pts[0][1], s); for (let i = 1; i < pts.length; i++) g.gain.exponentialRampToValueAtTime(pts[i][1], s + pts[i][0]);
  }
  let src: AudioScheduledSourceNode;
  if (v.k === 'osc') {
    const o = ctx.createOscillator(); o.type = v.w ?? 'sine'; nodes.push(o);
    if (v.taps) { const k = v.f2 ? v.f2 / v.f : 1; for (const tp of v.taps) { const f = tp.f ?? v.f; o.frequency.setValueAtTime(f, s + tp.t); if (k !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * k), s + tp.t + tp.d); } }
    else { o.frequency.setValueAtTime(v.f, s); if (v.f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, v.f2), s + v.d); }
    if (v.fmR) {
      const m = ctx.createOscillator(), mg = ctx.createGain(); nodes.push(m, mg); m.frequency.value = v.f * v.fmR;
      mg.gain.setValueAtTime(v.f * (v.fmD ?? 0.5), s); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, v.f * (v.fmD ?? 0.5) * 0.05), s + v.d);
      m.connect(mg); mg.connect(o.frequency); m.start(s); m.stop(end);
    }
    o.connect(g); src = o;
  } else {
    const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(); nodes.push(b, f);
    b.buffer = bus.noise; b.loop = true; f.type = v.ft ?? 'bandpass'; f.Q.value = v.fq ?? 1;
    if (v.taps) for (const tp of v.taps) f.frequency.setValueAtTime(tp.f ?? v.f, s + tp.t);
    else { f.frequency.setValueAtTime(v.f, s); if (v.f2) f.frequency.exponentialRampToValueAtTime(Math.max(20, v.f2), s + v.d); }
    b.connect(f); f.connect(g); src = b;
  }
  g.connect(dest);
  bus.stats.made += nodes.length; bus.stats.liveNodes += nodes.length;
  src.onended = () => done(nodes);
  if (v.k === 'noise') (src as AudioBufferSourceNode).start(s, (s * 0.37) % 1.5); else src.start(s);
  src.stop(end);
}

// ------------------------------------------------------------------ the bed (persistent loops)
/** the stage's looping layers. start() makes them (the sources run until stop()); set() moves their levels smoothly. */
export class Bed {
  readonly theme: Theme; readonly spec: BedSpec; running = false;
  private nodes: AudioNode[] = []; private sources: AudioScheduledSourceNode[] = [];
  private windAmp!: GainNode; private windLevel!: GainNode; private whistle: GainNode | null = null; private waterLevel!: GainNode;
  private tension: { level: GainNode; throb: OscillatorNode } | null = null; private windSrc: AudioBufferSourceNode | null = null;
  private bus: LaneBus;
  constructor(bus: LaneBus, theme: Theme) { this.bus = bus; this.theme = theme; this.spec = BEDS[theme]; }
  get sourceCount() { return this.sources.length; }
  private keep<T extends AudioNode>(n: T): T { this.nodes.push(n); this.bus.stats.made++; this.bus.stats.liveNodes++; return n; }
  private lfo(t: number, hz: number, depth: number, target: AudioParam, phase = 0) {
    const o = this.keep(this.bus.ctx.createOscillator()), g = this.keep(this.bus.ctx.createGain());
    o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(target); o.start(t + phase); this.sources.push(o); return o;
  }
  start(t = this.bus.ctx.currentTime, tension = false) {
    if (this.running) return; this.running = true;
    const c = this.bus.ctx, W = this.spec.wind, R = this.spec.water;
    // wind
    const wsrc = this.keep(c.createBufferSource()); wsrc.buffer = this.bus.noise; wsrc.loop = true;
    const lp = this.keep(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = W.lp; lp.Q.value = 0.6;
    this.windAmp = this.keep(c.createGain()); this.windAmp.gain.value = 1 - W.gustDepth / 2;
    this.windLevel = this.keep(c.createGain()); this.windLevel.gain.value = FLOOR;
    wsrc.connect(lp); lp.connect(this.windAmp); this.windAmp.connect(this.windLevel); this.windLevel.connect(this.bus.amb);
    this.lfo(t, W.sweepHz, W.sweep, lp.frequency); this.lfo(t, W.gustHz, W.gustDepth / 2, this.windAmp.gain, 0);
    if (W.whistle) {
      const bp = this.keep(c.createBiquadFilter()); bp.type = 'bandpass'; bp.frequency.value = W.whistle.f; bp.Q.value = W.whistle.q;
      this.whistle = this.keep(c.createGain()); this.whistle.gain.value = W.whistle.level / W.level;
      wsrc.connect(bp); bp.connect(this.whistle); this.whistle.connect(this.windAmp);
      this.lfo(t, W.sweepHz * 1.7, W.whistle.sweep, bp.frequency);
    }
    wsrc.start(t, 0.3); this.sources.push(wsrc); this.windSrc = wsrc;
    // water (creek babble / hot spring simmer): its own read point in the noise so it never moves with the wind
    const rsrc = this.keep(c.createBufferSource()); rsrc.buffer = this.bus.noise; rsrc.loop = true;
    const rf = this.keep(c.createBiquadFilter()); rf.type = R.ft; rf.frequency.value = R.f; rf.Q.value = R.q;
    this.waterLevel = this.keep(c.createGain()); this.waterLevel.gain.value = FLOOR;
    rsrc.connect(rf); rf.connect(this.waterLevel); this.waterLevel.connect(this.bus.amb);
    this.lfo(t, R.wobbleHz, R.wobble, rf.frequency); rsrc.start(t, 1.1); this.sources.push(rsrc);
    if (tension) this.ensureTension(t);
  }
  /** the boss bed is made only when the player nears the arena (or the fight starts), then kept until stop() */
  ensureTension(t = this.bus.ctx.currentTime) {
    if (this.tension || !this.running) return;
    const c = this.bus.ctx, T = TENSION, lp = this.keep(c.createBiquadFilter()), throbG = this.keep(c.createGain()), level = this.keep(c.createGain());
    lp.type = 'lowpass'; lp.frequency.value = T.lp; lp.Q.value = T.q; throbG.gain.value = 1 - T.throbDepth; level.gain.value = FLOOR;
    T.hz.forEach((hz, i) => { const o = this.keep(c.createOscillator()); o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = i ? 4 : -3; o.connect(lp); o.start(t); this.sources.push(o); });
    lp.connect(throbG);
    if (this.windSrc) { // the shimmer rides the wind's noise: no extra source
      const bp = this.keep(c.createBiquadFilter()), sg = this.keep(c.createGain()); bp.type = 'bandpass'; bp.frequency.value = T.shimmerHz; bp.Q.value = T.shimmerQ; sg.gain.value = T.shimmer;
      this.windSrc.connect(bp); bp.connect(sg); sg.connect(throbG);
    } throbG.connect(level); level.connect(this.bus.amb);
    const throb = this.lfo(t, T.throbHz[0], T.throbDepth, throbG.gain);
    this.tension = { level, throb };
  }
  /** move the layers toward the targets (time constant tc s) */
  set(tg: BedTargets, t = this.bus.ctx.currentTime, tc = 0.6) {
    if (!this.running) return;
    const W = this.spec.wind, R = this.spec.water, lv = (x: number) => Math.max(FLOOR, x);
    this.windLevel.gain.setTargetAtTime(lv(W.level * tg.wind), t, tc);
    this.waterLevel.gain.setTargetAtTime(lv(R.level * tg.water), t, tc);
    if (tg.tension > 0.001) this.ensureTension(t);
    if (this.tension) { this.tension.level.gain.setTargetAtTime(lv(TENSION.level * tg.tension), t, tg.tension > 0.001 ? tc * 1.5 : 1.2); this.tension.throb.frequency.setTargetAtTime(tg.throbHz, t, 1); }
  }
  /** fade out (s), then stop every source and disconnect every node */
  stop(t = this.bus.ctx.currentTime, fade = 0.4) {
    if (!this.running) return; this.running = false;
    for (const g of [this.windLevel, this.waterLevel, this.tension?.level]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(FLOOR, t, fade / 4); }
    const nodes = this.nodes, srcs = this.sources, S = this.bus.stats; this.nodes = []; this.sources = []; this.tension = null; this.whistle = null; this.windSrc = null;
    let left = srcs.length;
    const gone = () => { if (--left > 0) return; for (const n of nodes) n.disconnect(); S.liveNodes -= nodes.length; };
    if (!left) { left = 1; gone(); return; }
    for (const s of srcs) { s.onended = gone; s.stop(t + fade); }
  }
}
