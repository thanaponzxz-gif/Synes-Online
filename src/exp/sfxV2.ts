// SFX v2 engine: plays the plans of sfxV2Plan.ts on any BaseAudioContext (live game or OfflineAudioContext for the QA renders).
// Active only with ?sfx=v2 (see main.ts). Own bus: voices -> limiter chain (compressor + tanh clip) -> the game's master gain (0.5).
// So the v2 level can never exceed what the master allows today. warn()/telegraph/roar/hurt stay legacy (boss warnings stay the loudest cue).
import { admit, attackPlan, dodgePlan, envPoints, meteorPlan, mulberry32, skillPlan, uiPlan, ultimatePlan, voiceCount } from './sfxV2Plan.ts';
import type { Interval, MeteorOpts, Voice } from './sfxV2Plan.ts';

/** v2 bus trim: keeps every v2 player sound at or below its legacy counterpart's level (legacy warn peaks at about -27 dBFS, so it stays the clearest cue) */
export const TRIM = 0.5;
export const VOICE_CAP = 24; // sources (oscillators + noise sources) alive at once
export interface Bus { input: GainNode; verb: GainNode; out: GainNode; comp: DynamicsCompressorNode; noiseBuf: AudioBuffer; }

const buses = new WeakMap<BaseAudioContext, Bus>();

export function makeImpulse(ctx: BaseAudioContext, seconds = 1.3, seed = 3): AudioBuffer {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds), buf = ctx.createBuffer(2, len, sr), rnd = mulberry32(seed);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((rnd() * 2 - 1) - lp) * 0.55; d[i] = lp * Math.pow(1 - i / len, 2.6); }
  }
  return buf;
}

/** builds (once per context) the v2 bus; dest is where it plugs in (the game's master gain, or the offline destination) */
export function makeBus(ctx: BaseAudioContext, dest: AudioNode): Bus {
  const hit = buses.get(ctx); if (hit) return hit;
  const input = ctx.createGain(), verb = ctx.createGain(), conv = ctx.createConvolver(), wet = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  const clip = ctx.createWaveShaper(), out = ctx.createGain();
  conv.buffer = makeImpulse(ctx); wet.gain.value = 0.5; verb.connect(conv); conv.connect(wet); wet.connect(input);
  comp.threshold.value = -16; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.12;
  const curve = new Float32Array(2049); for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 1024 - 1) * 1.0); // |y| < 0.77 for |x| <= 1, always < 1
  clip.curve = curve; out.gain.value = TRIM;
  input.connect(comp); comp.connect(clip); clip.connect(out); out.connect(dest);
  const len = Math.floor(ctx.sampleRate * 2), noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate), d = noiseBuf.getChannelData(0), r = mulberry32(11);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
  const bus = { input, verb, out, comp, noiseBuf }; buses.set(ctx, bus); return bus;
}

export interface PlayStats { scheduled: number; dropped: number; }
/** schedules the voices at absolute time t0 (context seconds). The cap drops low-priority voices first and warns on the console. */
export function playVoices(ctx: BaseAudioContext, bus: Bus, voices: readonly Voice[], t0: number, active: Interval[] = [], cap = VOICE_CAP, tag = ''): PlayStats {
  const order = voices.map((v, i) => ({ v, i })).sort((a, b) => (b.v.pri ?? 1) - (a.v.pri ?? 1) || a.v.t - b.v.t || a.i - b.i);
  const st: PlayStats = { scheduled: 0, dropped: 0 };
  for (const { v } of order) {
    const s = Math.max(t0 + v.t, ctx.currentTime), e = s + v.d + 0.03, n = voiceCount(v); // never schedule before 'now' (negative times throw RangeError)
    if (!admit(active, ctx.currentTime, s, e, n, cap)) { st.dropped++; continue; }
    const g = ctx.createGain(), pts = envPoints(v.shape ?? 'exp', v.v, v.d, v.atk);
    g.gain.setValueAtTime(pts[0][1], s);
    for (let i = 1; i < pts.length; i++) g.gain.exponentialRampToValueAtTime(pts[i][1], s + pts[i][0]);
    let src: AudioScheduledSourceNode, tail: AudioNode;
    if (v.k === 'osc') {
      const o = ctx.createOscillator(); o.type = v.w ?? 'sine'; o.frequency.setValueAtTime(v.f, s);
      if (v.f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, v.f2), s + v.d);
      if (v.fmR) {
        const m = ctx.createOscillator(), mg = ctx.createGain(); m.frequency.value = v.f * v.fmR;
        mg.gain.setValueAtTime(v.f * (v.fmD ?? 0.5), s); mg.gain.exponentialRampToValueAtTime(0.01, s + v.d * 0.7);
        m.connect(mg); mg.connect(o.frequency); m.start(s); m.stop(s + v.d + 0.03);
      }
      src = o; tail = o;
    } else {
      const b = ctx.createBufferSource(); b.buffer = bus.noiseBuf; b.loop = true;
      const f = ctx.createBiquadFilter(); f.type = v.ft ?? 'bandpass'; f.frequency.setValueAtTime(v.f, s); f.Q.value = v.fq ?? 1;
      if (v.f2) f.frequency.exponentialRampToValueAtTime(Math.max(20, v.f2), s + v.d);
      b.connect(f); src = b; tail = f;
    }
    tail.connect(g); g.connect(bus.input);
    if (v.send) { const sg = ctx.createGain(); sg.gain.value = v.send; g.connect(sg); sg.connect(bus.verb); }
    if (v.k === 'noise') (src as AudioBufferSourceNode).start(s, (s * 0.37) % 1.5); else src.start(s);
    src.stop(s + v.d + 0.03);
    st.scheduled++;
  }
  if (st.dropped && tag) console.warn(`[sfxV2] voice cap ${cap} hit in "${tag}": dropped ${st.dropped} of ${voices.length} voices`);
  return st;
}

type Host = { ctx: AudioContext | null; master: GainNode | null; muted: boolean };

/** same method names as Sfx (audio.ts) where v2 replaces them, so main.ts can call `(v2 ?? sfx).swing(...)` */
export class SfxV2 {
  stats = { calls: 0, scheduled: 0, dropped: 0 };
  private duckUntil = 0; private lastStep = 0; private last: Record<string, number> = {}; private active: Interval[] = [];
  private host: Host;
  constructor(host: Host) { this.host = host; }
  private bus(): Bus | null {
    const c = this.host.ctx, m = this.host.master; if (!c || !m || this.host.muted) return null;
    return makeBus(c, m);
  }
  private run(tag: string, vs: Voice[], minGapS = 0): void {
    const c = this.host.ctx, b = this.bus(); if (!c || !b) return;
    if (minGapS && c.currentTime - (this.last[tag] ?? -9) < minGapS) return;
    this.last[tag] = c.currentTime;
    const st = playVoices(c, b, vs, c.currentTime + 0.005, this.active, VOICE_CAP, tag);
    this.stats.calls++; this.stats.scheduled += st.scheduled; this.stats.dropped += st.dropped;
  }
  swing(step: number) { this.lastStep = step; this.run('swing', attackPlan(step, false, 'swing')); }
  hit(crit: boolean) { this.run(crit ? 'hitc' : 'hit', attackPlan(this.lastStep, crit, 'hit'), 0.035); }
  dodge() { this.run('dodge', dodgePlan(false)); }
  perfect() { this.run('perfect', dodgePlan(true)); }
  skillStart(slot: number) { this.run('skillStart', skillPlan(slot, 'start')); }
  skillHit(slot: number) { this.run('skillHit' + slot, skillPlan(slot, 'hit'), 0.05); }
  ultimate() { this.run('ult', ultimatePlan()); }
  /** Meteor Storm: pass the impact times (seconds from now; the first one ends the buildup) so it syncs to any visual variant */
  meteor(o: MeteorOpts) { this.run('meteor', meteorPlan(o)); }
  tap() { this.run('tap', uiPlan('tap')); }
  confirm() { this.run('confirm', uiPlan('confirm')); }
  cancel() { this.run('cancel', uiPlan('cancel')); }
  /** a boss telegraph appeared: pull the v2 player sounds down for a moment so the (legacy) warning stays the clearest cue */
  duck(ms = 380) {
    const c = this.host.ctx, b = this.bus(); if (!c || !b) return;
    const t = c.currentTime; ms = Math.max(ms, (this.duckUntil - t) * 1000); this.duckUntil = t + ms / 1000; // overlapping telegraphs: hold until the latest one ends
    b.out.gain.cancelScheduledValues(t); b.out.gain.setTargetAtTime(TRIM * 0.55, t, 0.02); b.out.gain.setTargetAtTime(TRIM, t + ms / 1000, 0.12);
  }
}
