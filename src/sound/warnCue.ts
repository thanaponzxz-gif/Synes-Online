// The boss warning cue as one buffer (team A 2026-12-08, docs/design/REVIEW-teamA-2026-12-08-boss-warn-audio.md §2): the old core
// (heavy: sawtooth 220 Hz gliding x1.6; light: triangle 440 Hz gliding x1.5; 0.35 s; gain 0.09 with the same exponential envelope) plus
// a short breath of band noise at its start (3200 Hz, Q 0.8; 3 ms up, held to 15 ms, smoothly gone at 100 ms) so a phone speaker, which
// plays little of 220-700 Hz, still catches the onset. The head carries no pitch (no bell, no melody). Its level is set per warn type:
// its 2-5 kHz RMS over the first 100 ms = the core's 200-700 Hz RMS there, -6 dB. Pure (no DOM): the same samples every time (seeded
// noise), so before / after renders compare. Played by src/audio.ts Sfx.warn as ONE buffer source (no extra one-shot).
import { bandEnergy } from '../exp/sfxV2Analyze.ts';
import { mulberry32 } from '../exp/sfxV2Plan.ts';

export const WARN_CORE = { dur: 0.35, vol: 0.09, heavy: { f: 220, wave: 'sawtooth', slide: 1.6 }, light: { f: 440, wave: 'triangle', slide: 1.5 } } as const;
export const WARN_HEAD = { hz: 3200, q: 0.8, attack: 0.003, hold: 0.015, end: 0.1, belowCoreDb: -6, seed: 0x3200 } as const;

/** the old oscillator core: a band-limited wave (harmonics up to Nyquist, like Web Audio's built-in types, peak-normalised to 1) whose
 *  frequency glides exponentially f -> f x slide over dur, under the old gain envelope (0.0001 -> vol in 10 ms, -> 0.0001 at dur) */
export function warnCore(sr: number, heavy: boolean): Float32Array {
  const C = heavy ? WARN_CORE.heavy : WARN_CORE.light, D = WARN_CORE.dur, n = Math.round(D * sr), raw = new Float32Array(n);
  let phase = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = C.f * C.slide ** (t / D), K = Math.floor(sr / 2 / f), th = 2 * Math.PI * phase;
    // sin(k th) by the Chebyshev recurrence: s_k = 2 cos(th) s_(k-1) - s_(k-2)
    const c2 = 2 * Math.cos(th); let s0 = 0, s1 = Math.sin(th), v = 0;
    for (let k = 1; k <= K; k++) {
      if (heavy) v += ((k & 1 ? 1 : -1) * s1) / k; // sawtooth: (-1)^(k+1) sin(k th) / k
      else if (k & 1) v += ((k & 2 ? -1 : 1) * s1) / (k * k); // triangle: odd k, alternating sign, 1 / k^2
      const s2 = c2 * s1 - s0; s0 = s1; s1 = s2;
    }
    raw[i] = v; peak = Math.max(peak, Math.abs(v)); phase += f / sr; phase -= Math.floor(phase);
  }
  const lo = 0.0001, up = 0.01;
  for (let i = 0; i < n; i++) {
    const t = i / sr, g = t < up ? lo * (WARN_CORE.vol / lo) ** (t / up) : WARN_CORE.vol * (lo / WARN_CORE.vol) ** ((t - up) / (D - up));
    raw[i] = (raw[i] / peak) * g;
  }
  return raw;
}

/** the noise head before its level: seeded white noise -> the Web Audio bandpass (RBJ, 0 dB at the centre) -> its envelope; n = buffer length */
export function warnHeadRaw(sr: number, n: number): Float32Array {
  const H = WARN_HEAD, w0 = (2 * Math.PI * H.hz) / sr, al = Math.sin(w0) / (2 * H.q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = (-2 * Math.cos(w0)) / a0, a2 = (1 - al) / a0, rnd = mulberry32(H.seed), out = new Float32Array(n);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, x = t < H.end ? rnd() * 2 - 1 : 0, y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const e = t < H.attack ? t / H.attack : t < H.hold ? 1 : t < H.end ? 0.5 + 0.5 * Math.cos((Math.PI * (t - H.hold)) / (H.end - H.hold)) : 0;
    out[i] = y * e;
  }
  return out;
}

/** the head's gain for this core: its 2-5 kHz energy over [0, 100 ms) = the core's 200-700 Hz energy there, belowCoreDb lower */
export function headGain(core: Float32Array, head: Float32Array, sr: number): number {
  const b = Math.round(WARN_HEAD.end * sr), ec = bandEnergy(core, sr, 200, 700, 0, b), eh = bandEnergy(head, sr, 2000, 5000, 0, b);
  return eh > 0 ? Math.sqrt(ec / eh) * 10 ** (WARN_HEAD.belowCoreDb / 20) : 0;
}

/** the whole cue (core + head) for one warn type at this sample rate */
export function warnCue(sr: number, heavy: boolean): Float32Array {
  const core = warnCore(sr, heavy), head = warnHeadRaw(sr, core.length), g = headGain(core, head, sr), out = new Float32Array(core.length);
  for (let i = 0; i < out.length; i++) out[i] = core[i] + g * head[i];
  return out;
}
