// SFX v2 (candidate for team A review, ADR-007): pure "plans" = lists of voices with absolute offsets in seconds.
// A plan is data only (no WebAudio), so it can be unit-tested and rendered live or offline by sfxV2.ts. No audio files are used:
// every sound is oscillators + filtered noise + FM + envelopes (+ a generated reverb impulse in sfxV2.ts).
// Timeline phases follow the premium VFX order: anticipation -> buildup -> release -> peak -> impact -> sustain -> dissipation.

export type Phase = 'anticipation' | 'buildup' | 'release' | 'peak' | 'impact' | 'sustain' | 'dissipation';
export const PHASES: readonly Phase[] = ['anticipation', 'buildup', 'release', 'peak', 'impact', 'sustain', 'dissipation'];
export type Shape = 'exp' | 'swell' | 'pad';

export interface Voice {
  k: 'osc' | 'noise';
  ph: Phase;
  t: number; // start offset (s)
  d: number; // duration (s)
  f: number; // osc frequency / noise filter centre (Hz)
  f2?: number; // end frequency (exponential glide)
  w?: OscillatorType; // oscillator wave (default sine)
  v: number; // peak gain of this voice before the bus
  atk?: number; // attack (s) for shape 'exp'
  shape?: Shape; // default 'exp'
  fmR?: number; // FM modulator ratio (adds one oscillator = bell/glass)
  fmD?: number; // FM depth as a multiple of f
  ft?: BiquadFilterType; // noise filter type (default bandpass)
  fq?: number; // filter Q
  send?: number; // reverb send 0..1
  pri?: number; // lower = dropped first when the voice cap is hit (default 1)
}

/** every hit sound -4.5 dB (team A 2026-12-08, docs/design/REVIEW-teamA-2026-12-08-boss-warn-audio.md §3: hits sat 1.1 dB over the
 *  warning cue): the real hit / hit_heavy / hit_light levels (realSfx.ts REAL_LEVEL) and each synthesized hit layer, once per path */
export const HIT_TRIM = 0.596;
export function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** oscillators a voice needs (an FM voice has a carrier and a modulator) */
export const voiceCount = (v: Voice) => (v.k === 'osc' && v.fmR ? 2 : 1);
export const planDuration = (vs: readonly Voice[]) => vs.reduce((m, v) => Math.max(m, v.t + v.d), 0);
export const shift = (vs: readonly Voice[], dt: number): Voice[] => vs.map((v) => ({ ...v, t: v.t + dt }));

/** most sources sounding at the same time (a voice counts from t to t+d) */
export function peakVoices(vs: readonly Voice[]): number {
  const ev: [number, number][] = [];
  for (const v of vs) { ev.push([v.t, voiceCount(v)], [v.t + v.d, -voiceCount(v)]); }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); // ends before starts at the same instant
  let cur = 0, max = 0;
  for (const [, n] of ev) { cur += n; if (cur > max) max = cur; }
  return max;
}

/** per phase: where it starts and ends in the plan (phases the plan does not use are absent) */
export function phaseSpans(vs: readonly Voice[]): Partial<Record<Phase, [number, number]>> {
  const out: Partial<Record<Phase, [number, number]>> = {};
  for (const v of vs) { const s = out[v.ph]; const e = v.t + v.d; out[v.ph] = s ? [Math.min(s[0], v.t), Math.max(s[1], e)] : [v.t, e]; }
  return out;
}

const FLOOR = 0.0001;
/** gain envelope as [time, gain] points joined by exponential ramps (all gains > 0) */
export function envPoints(shape: Shape, v: number, d: number, atk = 0.006): [number, number][] {
  if (shape === 'swell') return [[0, FLOOR], [d * 0.86, v], [d, FLOOR]];
  if (shape === 'pad') return [[0, FLOOR], [d * 0.32, v], [d * 0.7, v * 0.6], [d, FLOOR]];
  const a = Math.min(atk, d * 0.4);
  return [[0, FLOOR], [a, v], [d, FLOOR]];
}

export interface Interval { s: number; e: number; n: number; }
/** voice-cap gate: admit a voice only if the sources alive at its start stay within cap (pure, so it can be tested) */
export function admit(active: Interval[], now: number, s: number, e: number, n: number, cap: number): boolean {
  for (let i = active.length - 1; i >= 0; i--) if (active[i].e <= now) active.splice(i, 1);
  // the count only changes where a voice starts, so checking s and every start inside (s, e) covers the whole interval
  const pts = [s]; for (const a of active) if (a.s > s && a.s < e) pts.push(a.s);
  for (const p of pts) { let alive = n; for (const a of active) if (a.s <= p && a.e > p) alive += a.n; if (alive > cap) return false; }
  active.push({ s, e, n });
  return true;
}

// ---------- helpers that build voices ----------
const osc = (ph: Phase, t: number, d: number, f: number, v: number, o: Partial<Voice> = {}): Voice => ({ k: 'osc', ph, t, d, f, v, ...o });
const noise = (ph: Phase, t: number, d: number, f: number, v: number, o: Partial<Voice> = {}): Voice => ({ k: 'noise', ph, t, d, f, v, ...o });
const bell = (ph: Phase, t: number, d: number, f: number, v: number, o: Partial<Voice> = {}): Voice => osc(ph, t, d, f, v, { fmR: 2.76, fmD: 0.9, ...o });

// ---------- 1-2. normal attack (combo 1-2-3) + crit ----------
const SWING_HIT_AT = [0.1, 0.11, 0.14]; // seconds after the swing starts (preview only; in game the sim's hit event decides)
export type AttackPart = 'swing' | 'hit' | 'full';
export function attackPlan(step: number, crit = false, part: AttackPart = 'full'): Voice[] {
  const s = Math.max(0, Math.min(2, step | 0)), out: Voice[] = [];
  if (part !== 'hit') {
    out.push(osc('anticipation', 0, 0.06, 420 + s * 90, 0.03, { f2: (420 + s * 90) * 1.5, shape: 'swell' }));
    out.push(noise('release', 0, 0.1 + s * 0.025, 1500 + s * 600, 0.07 + s * 0.015, { f2: 3800 + s * 900, fq: 0.9, shape: 'swell' }));
  }
  if (part !== 'swing') {
    const t = part === 'full' ? SWING_HIT_AT[s] : 0, f0 = [784, 987.77, 1174.66][s];
    out.push(bell('impact', t, 0.16 + s * 0.07, f0, 0.075 + s * 0.012, { send: 0.25 }));
    out.push(osc('impact', t, 0.1, f0 * 2, 0.025));
    if (s === 2) { // combo finisher: heavier (thump + fifth + sparkle)
      out.push(osc('impact', t, 0.16, 190, 0.15, { f2: 75 }));
      out.push(bell('sustain', t + 0.02, 0.5, f0 * 1.5, 0.05, { send: 0.5 }));
      out.push(noise('peak', t, 0.12, 5200, 0.03, { ft: 'highpass', fq: 0.7 }));
    }
    if (crit) { // shimmering layer
      out.push(osc('peak', t, 0.12, 2400, 0.032, { f2: 4800 }));
      [2349, 3136, 3951].forEach((f, i) => out.push(osc('sustain', t + i * 0.03, 0.42, f, 0.028, { send: 0.6 })));
    }
  }
  return out;
}

// ---------- 3. dodge / perfect dodge ----------
export function dodgePlan(perfect = false): Voice[] {
  const out: Voice[] = [
    noise('release', 0, 0.24, 600, 0.08, { f2: 2800, fq: 0.5, shape: 'swell' }),
    noise('peak', 0.04, 0.16, 4200, 0.02, { f2: 8000, ft: 'highpass', fq: 0.6, shape: 'swell' }),
    osc('release', 0, 0.2, 280, 0.05, { f2: 140 }),
  ];
  if (perfect) { // glassy time-slow bloom
    [1397, 1760, 2349].forEach((f, i) => out.push(bell('peak', 0.04 + i * 0.03, 0.9 - i * 0.1, f, 0.06 - i * 0.012, { fmR: 3.01, fmD: 0.4, send: 0.7 })));
    out.push(osc('sustain', 0.08, 0.6, 2000, 0.03, { f2: 500, shape: 'swell', send: 0.5 }));
    out.push(osc('dissipation', 0.3, 0.9, 1047, 0.02, { shape: 'pad', send: 0.8 }));
  }
  return out;
}

// ---------- 4. skills 1/2/3 ----------
export const SKILL_PREP_S = [10 / 30, 6 / 30, 15 / 30] as const; // prepTicks of SKILLS in shared/data/tuning.ts (read only, not imported)
export type SkillPart = 'start' | 'hit' | 'full';
export function skillPlan(slot: number, part: SkillPart = 'full', seed = 7): Voice[] {
  const sl = Math.max(1, Math.min(3, slot | 0)), prep = SKILL_PREP_S[sl - 1], rnd = mulberry32(seed * 31 + sl);
  const start: Voice[] = [], hit: Voice[] = [];
  if (sl === 1) { // Chime Burst: bell cluster
    start.push(osc('buildup', 0, prep, 440, 0.05, { f2: 880, shape: 'swell' }), noise('anticipation', 0, prep, 3000, 0.02, { f2: 6000, ft: 'highpass', shape: 'swell' }));
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => hit.push(bell(i === 0 ? 'release' : 'peak', i * 0.03, 0.55 + i * 0.05, f, 0.06, { send: 0.5 })));
    hit.push(osc('impact', 0, 0.14, 130, 0.12, { f2: 60 }), osc('sustain', 0.05, 0.8, 523.25, 0.03, { shape: 'pad', send: 0.8 }), osc('sustain', 0.05, 0.8, 783.99, 0.03, { shape: 'pad', send: 0.8 }));
    hit.push(osc('dissipation', 0.35, 0.5, 2093, 0.015, { send: 0.9 }));
  } else if (sl === 2) { // Crescent Cut: bright sweep
    start.push(noise('anticipation', 0, prep, 5000, 0.025, { ft: 'highpass', shape: 'swell' }), osc('anticipation', 0, prep, 600, 0.03, { f2: 900, shape: 'swell' }));
    hit.push(osc('release', 0, 0.22, 800, 0.07, { f2: 3400, w: 'triangle', shape: 'swell' }), noise('peak', 0, 0.24, 1800, 0.07, { f2: 8000, fq: 0.7, shape: 'swell' }));
    hit.push(bell('impact', 0.12, 0.35, 1568, 0.06, { send: 0.4 }), osc('sustain', 0.15, 0.5, 2349, 0.02, { send: 0.7 }), noise('dissipation', 0.25, 0.3, 8000, 0.012, { ft: 'highpass' }));
  } else { // Crystal Break: glass shatter = noise bursts + high inharmonic partials
    start.push(osc('buildup', 0, prep, 70, 0.08, { f2: 150, shape: 'swell' }), osc('anticipation', 0, prep, 1200, 0.03, { f2: 2600, shape: 'swell' }), noise('anticipation', 0, prep, 4000, 0.02, { ft: 'highpass', shape: 'swell' }));
    for (let i = 0; i < 12; i++) hit.push(noise(i < 4 ? 'release' : 'peak', rnd() * 0.18, 0.03 + rnd() * 0.05, 3000 + rnd() * 6000, 0.035, { ft: 'bandpass', fq: 3 }));
    [2217, 2960, 3729, 4435].forEach((f, i) => hit.push(osc('impact', i * 0.012, 0.15 + i * 0.12, f, 0.045 - i * 0.006, { send: 0.5 })));
    hit.push(osc('impact', 0, 0.2, 120, 0.13, { f2: 50 }));
    for (let i = 0; i < 5; i++) hit.push(osc('dissipation', 0.2 + rnd() * 0.4, 0.08 + rnd() * 0.07, 3000 + rnd() * 3000, 0.02, { send: 0.6 }));
  }
  if (part === 'start') return start;
  if (part === 'hit') return hit;
  return [...start, ...shift(hit, prep)];
}

// ---------- 5. Meteor Storm (AOE atmosphere), synced to N impacts ----------
export type MeteorVariant = 'A' | 'B' | 'C'; // A Prismatic Meteor Rain, B Crystal Starfall, C Arcane Storm
/** S3 (DES-023): Meteor A is the provisional primary; B and C stay selectable */
export const DEFAULT_METEOR_VARIANT: MeteorVariant = 'A';
// VFX 6aec838: field at cast+10; seven major waves at field+18+9*j.
// Small decorative landings depend on a seed/tier absent from the hook.
export const METEOR_A_IMPACT_TICKS = [28, 37, 46, 55, 64, 73, 82] as const;
export const METEOR_PHASE_TICKS: Readonly<Record<string, number>> = { anticipation: 0, release: 10, peak: 28 };
export const meteorAPlan = () => meteorPlan({ impacts: METEOR_A_IMPACT_TICKS.map(t => t / 30), variant: 'A' });
export interface MeteorOpts { impacts: readonly number[]; variant?: MeteorVariant; tail?: number; seed?: number; }
const SCALES: Record<MeteorVariant, number[]> = {
  A: [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5],
  B: [1046.5, 1174.66, 1318.5, 1568, 1760, 2093, 2349.3],
  C: [440, 523.25, 587.33, 659.25, 783.99, 880],
};
/** impacts: seconds from the start of the sequence (t=0 = start of the cast / riser). Any count and spacing; sustain pad runs first..last impact + tail. */
export function meteorPlan(o: MeteorOpts): Voice[] {
  const imp = [...o.impacts].filter((x) => Number.isFinite(x) && x >= 0).sort((a, b) => a - b), V = o.variant ?? DEFAULT_METEOR_VARIANT, tail = o.tail ?? 1.4, out: Voice[] = [];
  if (!imp.length) return out;
  const first = imp[0], last = imp[imp.length - 1], n = imp.length, sc = SCALES[V], rnd = mulberry32((o.seed ?? 5) * 17 + n);
  const lvl = Math.sqrt(Math.min(1, 6 / Math.max(n, 6))); // many impacts -> each one quieter, so the bus stays light
  // anticipation + buildup riser from t=0 to exactly the first impact (an impact at 0 / <0.05 s has no room for a riser: it is skipped, never a negative start)
  out.push(bell('anticipation', 0, 0.3, V === 'B' ? 3136 : V === 'C' ? 880 : 1568, 0.03, { send: 0.5 }));
  if (first >= 0.05) {
    out.push(noise('buildup', 0, first, V === 'C' ? 200 : 300, V === 'B' ? 0.035 : 0.05, { f2: V === 'C' ? 1800 : 3200, fq: 1.2, shape: 'swell' }));
    out.push(osc('buildup', 0, first, V === 'C' ? 165 : 220, 0.04, { f2: V === 'C' ? 660 : 880, shape: 'swell', w: 'triangle' }));
    out.push(osc('release', Math.max(0, first - 0.1), Math.min(0.1, first), 1500, 0.04, { f2: 3500, shape: 'swell' }));
  }
  // light impacts (no sub-bass: the body is a short 150-220 Hz tick)
  imp.forEach((t, i) => {
    const f = sc[(i * 3 + (i >> 1) + Math.floor(rnd() * 2)) % sc.length];
    out.push(bell('impact', t, V === 'B' ? 0.18 : 0.26, f, 0.055 * lvl, { fmR: V === 'C' ? 1.41 : V === 'B' ? 3.5 : 2.76, fmD: 0.8, send: 0.35, pri: 1.5 }));
    out.push(noise('impact', t, 0.045, 3500 + rnd() * 2500, 0.03 * lvl, { ft: 'highpass', fq: 0.7, pri: 0 }));
    out.push(osc('impact', t, 0.07, 220, 0.04 * lvl, { f2: 150, pri: 0 }));
    if (i % 3 === 0) out.push(osc('peak', t, 0.15, f * 2, 0.02 * lvl, { send: 0.5, pri: 0 }));
    out.push(osc('dissipation', t + 0.02, 0.12, f * 3, 0.012 * lvl, { send: 0.7, pri: 0 }));
  });
  // sustain pad: soft chord, slow attack, fades out
  const pad = V === 'B' ? [1046.5, 1568, 2093] : V === 'C' ? [440, 659.25, 880] : [523.25, 783.99, 1318.5];
  pad.forEach((f, i) => out.push(osc('sustain', first, last - first + tail, f * (1 + i * 0.0015), 0.032, { shape: 'pad', send: 0.9, pri: 2 })));
  // dissipation: faint high shimmer dying out
  [2093, 3136].forEach((f) => out.push(osc('dissipation', last + 0.15, tail, f, 0.014, { send: 1, pri: 2 })));
  out.push(noise('dissipation', last + 0.1, tail * 0.7, 8000, 0.012, { ft: 'highpass', pri: 0 }));
  return out;
}
/** evenly spaced impacts helper for the lab / previews */
export function evenImpacts(count: number, start = 1.0, span = 3.0): number[] {
  const c = Math.max(1, count | 0); return Array.from({ length: c }, (_, i) => start + (c === 1 ? 0 : (i * span) / (c - 1)));
}

// ---------- 6. signature ultimate (musical: charge -> chord -> long tail) ----------
export const ULT_CLIMAX_T = 1.45; // the climax chord starts here inside the full plan
export type UltPart = 'full' | 'charge' | 'climax';
/** 'charge' = everything before the chord, 'climax' = the chord and tail with t=0 at the chord (used by the presentation hook, S4) */
export function ultimatePlan(part: UltPart = 'full'): Voice[] {
  const all = ultimateFull();
  if (part === 'full') return all;
  return part === 'charge' ? all.filter((v) => v.t < ULT_CLIMAX_T - 1e-9) : shift(all.filter((v) => v.t >= ULT_CLIMAX_T - 1e-9), -ULT_CLIMAX_T);
}
function ultimateFull(): Voice[] {
  const out: Voice[] = [];
  const arp = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
  arp.forEach((f, i) => out.push(bell(i < 2 ? 'anticipation' : 'buildup', i * 0.16, 0.35, f, 0.02 + i * 0.005, { fmR: 2, fmD: 0.3, send: 0.4 })));
  out.push(osc('buildup', 0, 1.4, 130, 0.07, { f2: 520, shape: 'swell', w: 'triangle' }), noise('buildup', 0, 1.4, 200, 0.03, { f2: 2500, ft: 'lowpass', fq: 0.8, shape: 'swell' }));
  out.push(osc('release', 1.28, 0.14, 800, 0.045, { f2: 3200, shape: 'swell' }));
  const T = ULT_CLIMAX_T; // climax chord (Cadd9 spread over 4 octaves)
  out.push(osc('impact', T, 0.55, 65.4, 0.1, { f2: 61 }), osc('peak', T, 1.4, 130.8, 0.06, { shape: 'pad' }));
  [392, 523.25, 659.25, 1046.5].forEach((f, i) => out.push(bell('peak', T + i * 0.012, 1.6 - i * 0.1, f, 0.05, { fmR: 2, fmD: 0.35, send: 0.6 })));
  [783.99, 1318.5, 1568, 2093].forEach((f, i) => out.push(osc('peak', T + 0.02 + i * 0.012, 1.1 + i * 0.1, f, 0.035, { send: 0.6 })));
  [523.25, 783.99, 1046.5, 1318.5].forEach((f, i) => out.push(osc('sustain', T + 0.1, 1.9, f * (1 + i * 0.001), 0.03, { shape: 'pad', send: 0.85, pri: 2 })));
  [2093, 3136].forEach((f) => out.push(osc('dissipation', T + 0.8, 1.5, f, 0.013, { send: 1, pri: 2 })));
  return out;
}

// ---------- 7. UI ----------
export function uiPlan(kind: 'tap' | 'confirm' | 'cancel'): Voice[] {
  if (kind === 'tap') return [bell('impact', 0, 0.07, 1318.5, 0.05, { fmR: 2, fmD: 0.3 })];
  if (kind === 'confirm') return [bell('impact', 0, 0.16, 783.99, 0.06, { send: 0.3 }), bell('impact', 0.07, 0.3, 1174.66, 0.06, { send: 0.4 })];
  return [osc('impact', 0, 0.12, 784, 0.05, { w: 'triangle' }), osc('impact', 0.06, 0.18, 523.25, 0.05, { w: 'triangle' })];
}

const RAW_SOUNDS: { id: string; label: string; plan: () => Voice[]; group: string }[] = [
  { id: 'atk1', label: 'ตี 1', group: 'โจมตีปกติ', plan: () => attackPlan(0) },
  { id: 'atk2', label: 'ตี 2', group: 'โจมตีปกติ', plan: () => attackPlan(1) },
  { id: 'atk3', label: 'ตี 3 (จบคอมโบ)', group: 'โจมตีปกติ', plan: () => attackPlan(2) },
  { id: 'crit1', label: 'คริ (ตี 1)', group: 'โจมตีปกติ', plan: () => attackPlan(0, true) },
  { id: 'crit3', label: 'คริ (ตี 3)', group: 'โจมตีปกติ', plan: () => attackPlan(2, true) },
  { id: 'dodge', label: 'หลบ', group: 'หลบ', plan: () => dodgePlan(false) },
  { id: 'perfect', label: 'หลบเพอร์เฟกต์', group: 'หลบ', plan: () => dodgePlan(true) },
  { id: 'skill1', label: 'สกิล 1 Chime Burst', group: 'สกิล', plan: () => skillPlan(1) },
  { id: 'skill2', label: 'สกิล 2 Crescent Cut', group: 'สกิล', plan: () => skillPlan(2) },
  { id: 'skill3', label: 'สกิล 3 Crystal Break', group: 'สกิล', plan: () => skillPlan(3) },
  { id: 'meteorA', label: 'Meteor A Prismatic Rain', group: 'Meteor Storm', plan: meteorAPlan },
  { id: 'stun', label: 'Stun crystal shiver + crack (candidate)', group: 'Boss', plan: stunPlan },
  { id: 'meteorB', label: 'Meteor B Crystal Starfall', group: 'Meteor Storm', plan: () => meteorPlan({ impacts: evenImpacts(14, 1.0, 2.6), variant: 'B' }) },
  { id: 'meteorC', label: 'Meteor C Arcane Storm', group: 'Meteor Storm', plan: () => meteorPlan({ impacts: evenImpacts(7, 1.1, 3.2), variant: 'C' }) },
  { id: 'ultimate', label: 'Ultimate', group: 'อัลติเมต', plan: () => ultimatePlan() },
  { id: 'ui_tap', label: 'UI tap', group: 'UI', plan: () => uiPlan('tap') },
  { id: 'ui_confirm', label: 'UI confirm', group: 'UI', plan: () => uiPlan('confirm') },
  { id: 'ui_cancel', label: 'UI cancel', group: 'UI', plan: () => uiPlan('cancel') },
];

// ---------- 8. boss presentation sounds (S4, provisional: played from `synes-bossfx-hook`; the design is team A's to replace) ----------
/** DES-024 candidate: dry high crystal shivers, then crack; ends at 0.5 s (+0.03 stop guard). */
export const STUN_SOUND = { shiverHz: [2349, 3136, 3951], shiverGapS: 0.045, shiverDurationS: 0.22,
  shiverGain: 0.025, crackAtS: 0.14, crackHz: 6500, crackDurationS: 0.055, crackGain: 0.018,
  shardHz: 4698, shardAtS: 0.18, shardDurationS: 0.32, shardGain: 0.012 } as const;
export function stunPlan(): Voice[] {
  const p = STUN_SOUND;
  return [...p.shiverHz.map((f, i) => osc('buildup', i * p.shiverGapS, p.shiverDurationS, f, p.shiverGain)),
    noise('impact', p.crackAtS, p.crackDurationS, p.crackHz, p.crackGain, { ft: 'highpass', fq: 0.7 }),
    osc('dissipation', p.shardAtS, p.shardDurationS, p.shardHz, p.shardGain)];
}
export type BossHook = 'onIntroStart' | 'onIntroPeak' | 'onPhaseShift' | 'onVictoryStart' | 'onVictoryPeak' | 'onStunStart';
export function bossPlan(hook: BossHook): Voice[] {
  switch (hook) {
    case 'onStunStart': return stunPlan();
    case 'onIntroStart': return [osc('buildup', 0, 1.3, 98, 0.05, { f2: 196, shape: 'swell', w: 'triangle' }), noise('buildup', 0, 1.3, 300, 0.02, { f2: 1600, ft: 'lowpass', fq: 0.8, shape: 'swell' }), bell('anticipation', 0.2, 0.5, 392, 0.025, { send: 0.6 })];
    case 'onIntroPeak': return [osc('impact', 0, 0.5, 65.4, 0.09, { f2: 52 }), bell('peak', 0.01, 1.2, 392, 0.04, { fmR: 2, fmD: 0.35, send: 0.6 }), bell('peak', 0.03, 1.0, 587.33, 0.03, { send: 0.6 }), osc('sustain', 0.05, 1.6, 261.63, 0.02, { shape: 'pad', send: 0.85, pri: 2 })];
    case 'onPhaseShift': return [osc('impact', 0, 0.35, 90, 0.09, { f2: 45 }), bell('release', 0, 0.8, 1174.66, 0.04, { f2: 880, send: 0.6 }), noise('peak', 0, 0.3, 5000, 0.02, { ft: 'highpass', shape: 'swell' }), osc('dissipation', 0.1, 1.1, 1568, 0.012, { send: 0.9, pri: 2 })];
    case 'onVictoryStart': return [523.25, 659.25, 783.99, 1046.5].map((f, i) => bell(i < 2 ? 'buildup' : 'release', i * 0.14, 0.6, f, 0.035, { send: 0.5 }));
    case 'onVictoryPeak': return [523.25, 783.99, 1046.5, 1318.5].map((f, i) => osc('peak', i * 0.012, 1.8, f * (1 + i * 0.001), 0.03, { shape: 'pad', send: 0.8 })).concat([bell('peak', 0, 1.2, 2093, 0.025, { send: 0.9 })]);
  }
}
/** `synes-bossfx-hook` names the boss presentation hook fires (boss presentation lane); anything else is ignored */
export const isBossHook = (h: unknown): h is BossHook => typeof h === 'string' && ['onIntroStart', 'onIntroPeak', 'onPhaseShift', 'onVictoryStart', 'onVictoryPeak', 'onStunStart'].includes(h);

// ---------- 9. warn-first mix (S1/S2): player effects that compete with the legacy warn are turned down; the warn itself is untouched ----------
/** gain per sound id applied to every voice of that sound. Found by bisection on the offline render so the peaks land at about: atk3/crit/skill1/skill3 -24.5 dBFS, skill2/meteor -26, ultimate -23 (round 1: up to -18.1), against the legacy warn peak of -27.4 dBFS. Sounds not listed keep gain 1. */
export const PLAYER_GAIN: Record<string, number> = { atk3: 0.4, crit1: 0.75, crit3: 0.35, skill1: 0.55, skill2: 0.9, skill3: 0.6, ultimate: 0.45, meteorA: 0.65, meteorB: 0.65, meteorC: 0.55 };
export const gainFor = (id: string, reduce = true) => (reduce ? PLAYER_GAIN[id] ?? 1 : 1);
export const scaleVoices = (vs: readonly Voice[], g: number): Voice[] => (g === 1 ? [...vs] : vs.map((v) => ({ ...v, v: v.v * g })));

export interface Mix { id: string; reduce: boolean; duckDepth: number; carveDb: number; }
export const DUCK_DEPTH = 0.55; // round-1 duck: x0.55 = -5.19 dB, hold for the telegraph, ~120 ms release
export const CARVE_HZ = 400, CARVE_Q = 0.7; // broad notch that covers the warn tones (heavy 220-350 Hz, light 440-660 Hz)
/** listening variants (`?sfx=v2&warnmix=...`). 'r1' = round-1 levels (for A/B listening), 0 = default (turned-down player sounds), 1 = + deeper duck (-9.1 dB), 2 = 1 + a -8 dB carve around the warn tones while ducked */
export const MIXES: Record<string, Mix> = {
  r1: { id: 'r1', reduce: false, duckDepth: DUCK_DEPTH, carveDb: 0 },
  '0': { id: '0', reduce: true, duckDepth: DUCK_DEPTH, carveDb: 0 },
  '1': { id: '1', reduce: true, duckDepth: 0.35, carveDb: 0 },
  '2': { id: '2', reduce: true, duckDepth: 0.35, carveDb: -8 },
};
export function mixFromQuery(search: string): Mix { const v = new URLSearchParams(search).get('warnmix'); return MIXES[v ?? '0'] ?? MIXES['0']; }
export type ReverbMode = 'long' | 'short' | 'dry';
/** S5: `&reverb=long|short|dry`; the default stays 'long' (the 1.3 s Convolver) until listening tests decide */
export function reverbFromQuery(search: string): ReverbMode { const v = new URLSearchParams(search).get('reverb'); return v === 'short' || v === 'dry' ? v : 'long'; }
export const REVERB_SECONDS: Record<ReverbMode, number> = { long: 1.3, short: 0.45, dry: 0 };

/** every named sound the lab and the offline renderer know (plan = new warn-first levels, raw = round-1 levels) */
export const SOUND_LIST: { id: string; label: string; plan: () => Voice[]; raw: () => Voice[]; group: string }[] = RAW_SOUNDS.map((r) => ({ ...r, raw: r.plan, plan: () => scaleVoices(r.plan(), gainFor(r.id)) }));
