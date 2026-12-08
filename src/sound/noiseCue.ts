// Pitchless noise sounds in place of the synthesized notes that are not warnings (owner 2026-12-07 "เสียงในเกมยังมีเป็นโน้ตอยู่";
// team A docs/design/REVIEW-teamA-2026-12-08-owner-fixes.md §5 rows 6-7 and §6, the owner's "Replace them too" 2026-12-08). No
// oscillator, no key, no sweep: seeded white noise -> fixed filters (4th-order Butterworth high / low-pass, so the band team A names is the
// band; the Web Audio band-pass) -> the 2-5 kHz carve team A asks of every new sound (§5: 3.2 kHz bell -6 dB, Q 0.8, so the warnings'
// band stays theirs) -> a straight-line envelope, one buffer per sound. The level: the
// buffer's peak sits where the game's master (src/audio.ts, gain 0.5) puts it at -18 dBFS (§5: noise fallbacks start at peak <= -18 dBFS
// after the envelope, and nothing makes them louder later). Pure part first (the same samples every time, so renders compare), the
// Web Audio part (one cached AudioBuffer per context and sound) after. Warnings, the monsters' wind-up tones and the boss roar are not here.
import { mulberry32 } from '../exp/sfxV2Plan.ts';

/** hp / lp: 4th-order Butterworth high- / low-pass (Hz); bp: the Web Audio band-pass (0 dB at the centre, Q bq); attack + release = dur (s) */
export interface NoiseShape { dur: number; attack: number; release: number; hp?: number; lp?: number; bp?: number; bq?: number; seed: number; note: string }
export const NOISE = {
  click: { dur: 0.025, attack: 0.002, release: 0.023, hp: 600, lp: 1800, seed: 0x11, note: '§5 #11: a UI tap before the real click is decoded' },
  whoosh: { dur: 0.07, attack: 0.005, release: 0.065, bp: 800, bq: 1, seed: 0x12, note: '§5 #12: a bolt / arrow before the real sounds are decoded (band-pass Q: the Web Audio default, team A gave none)' },
  victory: { dur: 0.45, attack: 0.03, release: 0.42, hp: 250, lp: 1600, seed: 0x61, note: '§6: win, a rush of wind' },
  defeat: { dur: 0.35, attack: 0.02, release: 0.33, hp: 150, lp: 700, seed: 0x62, note: '§6: defeat, a low wind' },
  perfect: { dur: 0.08, attack: 0.002, release: 0.078, hp: 500, lp: 1600, seed: 0x63, note: '§6: perfect dodge, a short brush (attack 2 ms: team B, team A gave the length only)' },
  mark: { dur: 0.06, attack: 0.002, release: 0.058, hp: 300, lp: 1200, seed: 0x64, note: '§6: the mark eaten, a dry hit (attack 2 ms: team B, team A gave the length only)' },
} as const satisfies Record<string, NoiseShape>;
export type NoiseId = keyof typeof NOISE;
/** where a recorded sound of the set is missing (an older set, ?sfx=synth, before the files are decoded) the game plays one of these
 *  instead of the old notes. Team B's picks among team A's shapes (team A gave the files, not a fallback): the drink -> the short whoosh,
 *  the stun -> the dry hit, the arena gate -> the low wind */
export const NOISE_FALLBACK: Readonly<Record<'heal' | 'stun' | 'gate', NoiseId>> = { heal: 'whoosh', stun: 'mark', gate: 'defeat' };
/** §5's carve for new sounds: a peaking dip in the warnings' 2-5 kHz */
export const NOISE_CARVE = { hz: 3200, db: -6, q: 0.8 } as const;
/** the peak at the game's output (dBFS) and the master gain in front of it (src/audio.ts Sfx.unlock) */
export const NOISE_OUT_PEAK_DB = -18, GAME_MASTER = 0.5;
/** the buffer's own peak: GAME_MASTER x this = NOISE_OUT_PEAK_DB */
export const NOISE_PEAK = 10 ** (NOISE_OUT_PEAK_DB / 20) / GAME_MASTER;

type Biquad = [number, number, number, number, number]; // b0 b1 b2 a1 a2 (a0 = 1)
/** RBJ cookbook coefficients (the same ones Web Audio's BiquadFilterNode uses); db: the peaking filter's gain */
function rbj(type: 'hp' | 'lp' | 'bp' | 'peak', f: number, q: number, sr: number, db = 0): Biquad {
  const w = (2 * Math.PI * f) / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * q);
  if (type === 'peak') { const A = 10 ** (db / 40), a0 = 1 + al / A; return [(1 + al * A) / a0, (-2 * cw) / a0, (1 - al * A) / a0, (-2 * cw) / a0, (1 - al / A) / a0]; }
  const a0 = 1 + al, [b0, b1, b2] = type === 'lp' ? [(1 - cw) / 2, 1 - cw, (1 - cw) / 2] : type === 'hp' ? [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2] : [al, 0, -al];
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cw) / a0, (1 - al) / a0];
}
/** the two biquad Qs of a 4th-order Butterworth */
const BW4 = [1 / (2 * Math.cos(Math.PI / 8)), 1 / (2 * Math.cos((3 * Math.PI) / 8))];
function run(x: Float32Array, [b0, b1, b2, a1, a2]: Biquad) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
}
/** the sound's samples at this sample rate: peak = NOISE_PEAK, 0 at both ends */
export function noiseBuffer(sr: number, id: NoiseId): Float32Array {
  const S: NoiseShape = NOISE[id], n = Math.max(2, Math.round(S.dur * sr)), d = new Float32Array(n), rnd = mulberry32(S.seed);
  for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1;
  if (S.hp) for (const q of BW4) run(d, rbj('hp', S.hp, q, sr));
  if (S.lp) for (const q of BW4) run(d, rbj('lp', S.lp, q, sr));
  if (S.bp) run(d, rbj('bp', S.bp, S.bq ?? 1, sr));
  run(d, rbj('peak', NOISE_CARVE.hz, NOISE_CARVE.q, sr, NOISE_CARVE.db));
  let pk = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, e = t < S.attack ? t / S.attack : Math.max(0, 1 - (t - S.attack) / S.release);
    d[i] *= i === n - 1 ? 0 : e; pk = Math.max(pk, Math.abs(d[i]));
  }
  const k = pk > 0 ? NOISE_PEAK / pk : 0;
  for (let i = 0; i < n; i++) d[i] *= k;
  return d;
}

const cache = new WeakMap<BaseAudioContext, Map<NoiseId, AudioBuffer>>();
/** the sound as an AudioBuffer of this context (made once per context) */
export function noiseAudioBuffer(ctx: BaseAudioContext, id: NoiseId): AudioBuffer {
  let m = cache.get(ctx); if (!m) { m = new Map(); cache.set(ctx, m); }
  let b = m.get(id);
  if (!b) { const d = noiseBuffer(ctx.sampleRate, id); b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); m.set(id, b); }
  return b;
}
/** play one noise sound into the game's master (so mute and pause act on it); one buffer source, gone when it ends */
export function playNoise(bus: { ctx: AudioContext | null; master: GainNode | null; muted: boolean }, id: NoiseId, delay = 0): boolean {
  const c = bus.ctx, m = bus.master; if (!c || !m || bus.muted) return false;
  const s = c.createBufferSource(); s.buffer = noiseAudioBuffer(c, id); s.connect(m); s.onended = () => s.disconnect(); s.start(c.currentTime + delay);
  return true;
}
