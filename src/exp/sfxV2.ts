// SFX v2 engine: plays the plans of sfxV2Plan.ts on any BaseAudioContext (live game or OfflineAudioContext for the QA renders).
// Active only with ?sfx=v2 (see main.ts). Own bus: voices -> limiter chain (compressor + tanh clip) -> the game's master gain (0.5).
// So the v2 level can never exceed what the master allows today. warn()/telegraph/roar/hurt stay legacy (boss warnings stay the loudest cue).
import { admit, attackPlan, bossPlan, CARVE_HZ, CARVE_Q, dodgePlan, envPoints, gainFor, isBossHook, meteorAPlan, METEOR_PHASE_TICKS, meteorPlan, MIXES, mixFromQuery, mulberry32, REVERB_SECONDS, reverbFromQuery, scaleVoices, skillPlan, uiPlan, ultimatePlan, voiceCount, HIT_TRIM } from './sfxV2Plan.ts';
import type { Interval, Mix, MeteorOpts, ReverbMode, Voice } from './sfxV2Plan.ts';
import { playNoise } from '../sound/noiseCue.ts';

/** v2 bus trim: keeps every v2 player sound at or below its legacy counterpart's level (legacy warn peaks at about -27 dBFS, so it stays the clearest cue) */
export const TRIM = 0.5;
export const VOICE_CAP = 24; // sources (oscillators + noise sources) alive at once
export interface Bus { input: GainNode; verb: GainNode; out: GainNode; comp: DynamicsCompressorNode; noiseBuf: AudioBuffer; mix: Mix; carve: BiquadFilterNode | null; reverb: ReverbMode; setReverb(mode: ReverbMode): void; }

const buses = new WeakMap<BaseAudioContext, Bus>();

export function makeImpulse(ctx: BaseAudioContext, seconds = REVERB_SECONDS.long, seed = 3): AudioBuffer {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds), buf = ctx.createBuffer(2, len, sr), rnd = mulberry32(seed);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((rnd() * 2 - 1) - lp) * 0.55; d[i] = lp * Math.pow(1 - i / len, 2.6); }
  }
  return buf;
}

export interface BusOpts { reverb?: ReverbMode; mix?: Mix; }
const querySearch = () => (typeof location !== 'undefined' ? location.search : '');
/** builds (once per context) the v2 bus; dest is where it plugs in (the game's master gain, or the offline destination).
 *  opts default to the URL flags (`&reverb=`, `&warnmix=`). Reverb 'long' (1.3 s Convolver) is the default until listening tests decide (S5). */
export function makeBus(ctx: BaseAudioContext, dest: AudioNode, opts: BusOpts = {}): Bus {
  const hit = buses.get(ctx); if (hit) return hit;
  const mix = opts.mix ?? mixFromQuery(querySearch());
  const input = ctx.createGain(), verb = ctx.createGain(), wet = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  const clip = ctx.createWaveShaper(), out = ctx.createGain();
  wet.gain.value = 0.5; wet.connect(input);
  let conv: ConvolverNode | null = null;
  const setReverb = (mode: ReverbMode) => { // dry = no Convolver node at all (sends go nowhere)
    if (conv) { verb.disconnect(); conv.disconnect(); conv = null; }
    if (mode !== 'dry') { conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, REVERB_SECONDS[mode]); verb.connect(conv); conv.connect(wet); }
    bus.reverb = mode;
  };
  comp.threshold.value = -16; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.12;
  const curve = new Float32Array(2049); for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 1024 - 1) * 1.0); // |y| < 0.77 for |x| <= 1, always < 1
  clip.curve = curve; out.gain.value = TRIM;
  let carve: BiquadFilterNode | null = null;
  if (mix.carveDb !== 0) { carve = ctx.createBiquadFilter(); carve.type = 'peaking'; carve.frequency.value = CARVE_HZ; carve.Q.value = CARVE_Q; carve.gain.value = 0; input.connect(carve); carve.connect(comp); } else input.connect(comp);
  comp.connect(clip); clip.connect(out); out.connect(dest);
  const len = Math.floor(ctx.sampleRate * 2), noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate), d = noiseBuf.getChannelData(0), r = mulberry32(11);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
  const bus: Bus = { input, verb, out, comp, noiseBuf, mix, carve, reverb: 'long', setReverb };
  setReverb(opts.reverb ?? reverbFromQuery(querySearch()));
  buses.set(ctx, bus); return bus;
}

/** pulls the v2 bus down for a telegraph: level x mix.duckDepth (round-1: 0.55 = -5.19 dB, attack 20 ms), held for ms, ~120 ms release; with mix 2 also a broad carve around the warn tones */
export function applyDuck(bus: Bus, t: number, ms: number) {
  const m = bus.mix, g = bus.out.gain, end = t + ms / 1000;
  g.cancelScheduledValues(t); g.setTargetAtTime(TRIM * m.duckDepth, t, 0.02); g.setTargetAtTime(TRIM, end, 0.12);
  if (bus.carve) { const c = bus.carve.gain; c.cancelScheduledValues(t); c.setTargetAtTime(m.carveDb, t, 0.02); c.setTargetAtTime(0, end, 0.12); }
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
export interface PhaseHookDetail { effect: string; phase: string; tick?: number; x?: number; z?: number; }
/** effect names of `synes-fx-phase` that this file voices. Others are ignored on purpose: the sim already voices the normal attacks/skills/dodges (skill2 = Crescent Cut). DES-024 adds a separate skill2 meteor presentation. */
export const HOOK_EFFECTS = { ultimate: ['ult'] } as const;
// 6aec838 fxV2Concepts.ts:57: charge at tick 0, climax at tick 21 (not release at 9).
const ULT_CHARGE_PHASES = ['anticipation'], ULT_CLIMAX_PHASES = ['peak'];

/** same method names as Sfx (audio.ts) where v2 replaces them, so main.ts can call `(v2 ?? sfx).swing(...)` */
export class SfxV2 {
  stats = { calls: 0, scheduled: 0, dropped: 0, hooks: 0, hookIgnored: 0 };
  private duckUntil = 0; private lastStep = 0; private last: Record<string, number> = {}; private active: Interval[] = []; private detach: (() => void) | null = null;
  private meteorCasts = new Set<string>();
  private host: Host;
  constructor(host: Host, target: EventTarget | null = typeof window !== 'undefined' ? window : null) { this.host = host; if (target) this.attachHooks(target); }
  private bus(): Bus | null {
    const c = this.host.ctx, m = this.host.master; if (!c || !m || this.host.muted) return null;
    return makeBus(c, m);
  }
  private run(tag: string, vs: Voice[], minGapS = 0, origin?: number): void {
    const c = this.host.ctx, b = this.bus(); if (!c || !b) return;
    if (minGapS && c.currentTime - (this.last[tag] ?? -9) < minGapS) return;
    this.last[tag] = c.currentTime;
    const st = playVoices(c, b, vs, origin ?? c.currentTime + 0.005, this.active, VOICE_CAP, tag);
    this.stats.calls++; this.stats.scheduled += st.scheduled; this.stats.dropped += st.dropped;
  }
  /** warn-first levels: the player sounds that compete with the legacy warn are scaled down (mix 'r1' = round-1 levels) */
  private g(id: string): number { const b = this.bus(); return gainFor(id, b ? b.mix.reduce : true); }
  swing(step: number) { this.lastStep = step; this.run('swing', attackPlan(step, false, 'swing')); }
  hit(crit: boolean) { const id = crit ? 'crit' + (this.lastStep === 2 ? 3 : 1) : this.lastStep === 2 ? 'atk3' : ''; this.run(crit ? 'hitc' : 'hit', scaleVoices(attackPlan(this.lastStep, crit, 'hit'), (id ? this.g(id) : 1) * HIT_TRIM), 0.035); }
  dodge() { this.run('dodge', dodgePlan(false)); }
  /** perfect dodge: pitchless noise (team A REVIEW-teamA-2026-12-08-owner-fixes §6, owner "Replace them too"), not the chime */
  perfect() { playNoise(this.host, 'perfect'); }
  skillStart(slot: number) { this.run('skillStart', skillPlan(slot, 'start')); }
  skillHit(slot: number) { this.run('skillHit' + slot, scaleVoices(skillPlan(slot, 'hit'), this.g('skill' + slot)), 0.05); }
  ultimate() { this.run('ult', scaleVoices(ultimatePlan(), this.g('ultimate'))); }
  /** Meteor Storm: pass the impact times (seconds from now; the first one ends the buildup) so it syncs to any visual variant. Default variant A (S3) */
  meteor(o: MeteorOpts) { this.run('meteor', scaleVoices(meteorPlan(o), this.g('meteor' + (o.variant ?? 'A')))); }
  /** the UI tap before the real click is decoded: a noise click (owner-fixes §5 row 6), not the FM bell */
  tap() { playNoise(this.host, 'click'); }
  confirm() { this.run('confirm', uiPlan('confirm')); }
  cancel() { this.run('cancel', uiPlan('cancel')); }
  /** a boss telegraph appeared: pull the v2 player sounds down so the (legacy) warning stays the clearest cue. Holds for the whole telegraph, then ~120 ms release */
  duck(ms = 380) {
    const c = this.host.ctx, b = this.bus(); if (!c || !b) return;
    const t = c.currentTime; ms = Math.max(ms, (this.duckUntil - t) * 1000); this.duckUntil = t + ms / 1000; // overlapping telegraphs: hold until the latest one ends
    applyDuck(b, t, ms);
  }

  // ---- S4: presentation-side sync. Listens to render-side window events only; the sim is never read or changed. ----
  /** `synes-fx-phase` (VFX v2, detail {effect, phase, tick, x, z}) and `synes-bossfx-hook` (boss presentation, detail {hook, t}) */
  onFxPhase(d: PhaseHookDetail) {
    if (!d || typeof d.effect !== 'string' || typeof d.phase !== 'string') { this.stats.hookIgnored++; return; }
    const c = this.host.ctx; const now = c ? c.currentTime : 0;
    const q = new URLSearchParams(querySearch());
    const offset = METEOR_PHASE_TICKS[d.phase];
    if (d.effect === 'skill2' && q.get('fx') === 'v2' && q.get('sfx') === 'v2' && typeof offset === 'number' && Number.isFinite(d.tick)) {
      // Derive one cast key and absolute audio origin from any supported anchor.
      // Later phases never append a new relative delay or restart queued voices.
      const key = [d.tick! - offset, d.x ?? 0, d.z ?? 0].join(':');
      if (!this.meteorCasts.has(key)) {
        this.meteorCasts.add(key);
        if (this.meteorCasts.size > 128) this.meteorCasts.delete(this.meteorCasts.values().next().value!);
        const voices = meteorAPlan().filter(v => v.t >= offset / 30 - 1e-9);
        this.run('meteor-hook', scaleVoices(voices, this.g('meteorA')), 0, now - offset / 30);
        this.stats.hooks++; return;
      }
    }
    if ((HOOK_EFFECTS.ultimate as readonly string[]).includes(d.effect)) {
      if (ULT_CHARGE_PHASES.includes(d.phase) && now - (this.last.hookUltCharge ?? -9) > 3) { this.last.hookUltCharge = now; this.run('ult-charge', scaleVoices(ultimatePlan('charge'), this.g('ultimate'))); this.stats.hooks++; return; }
      if (ULT_CLIMAX_PHASES.includes(d.phase) && now - (this.last.hookUltClimax ?? -9) > 3) { this.last.hookUltClimax = now; this.run('ult-climax', scaleVoices(ultimatePlan('climax'), this.g('ultimate'))); this.stats.hooks++; return; }
    }
    this.stats.hookIgnored++;
  }
  onBossHook(d: { hook?: unknown; t?: number }) {
    if (!d || !isBossHook(d.hook)) { this.stats.hookIgnored++; return; }
    this.run('boss-' + d.hook, bossPlan(d.hook)); this.stats.hooks++;
  }
  attachHooks(target: EventTarget) {
    this.detach?.();
    const a = (e: Event) => this.onFxPhase((e as CustomEvent).detail), b = (e: Event) => this.onBossHook((e as CustomEvent).detail);
    target.addEventListener('synes-fx-phase', a); target.addEventListener('synes-bossfx-hook', b);
    this.detach = () => { target.removeEventListener('synes-fx-phase', a); target.removeEventListener('synes-bossfx-hook', b); this.detach = null; };
  }
  dispose() { this.detach?.(); }
}
export { MIXES };
