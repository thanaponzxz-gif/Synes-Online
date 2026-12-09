// The warp's travel sound (team A review 2026-12-08 §2 + §5 row 8): a short rush of air as the hero goes through the gate, played ONCE
// when a trip is confirmed ("ไปต่อ", or the way back to town with the hub), never when the gate rises, when the hero walks in or when a
// card closes. Noise only, no oscillator, no key / bell / loop: white noise through a 250 Hz high-pass and a 1.6 kHz low-pass (2nd-order
// each), 0.35 s, attack 40 ms, release 310 ms, peak -18 dBFS after the envelope at the game's output (src/audio.ts master 0.5; its
// limiter is linear below 0.7, so the peak is not changed). The samples are made here (seeded, deterministic) and played as one buffer,
// so tests/warpWhoosh.test.ts measures exactly what is heard. Kept out of the sound lane's files (team A: that lane takes the other swaps).

export const WARP_WHOOSH = { hp: 250, lp: 1600, dur: 0.35, attack: 0.04, release: 0.31, peakDb: -18, master: 0.5 } as const;

/** RBJ 2nd-order filter (Q = 1/sqrt 2: Butterworth) over `x`, in place */
function biquad(x: Float32Array<ArrayBuffer>, sr: number, f0: number, kind: 'hp' | 'lp') {
  const w = (2 * Math.PI * f0) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2), a0 = 1 + al;
  const b0 = (kind === 'lp' ? (1 - c) / 2 : (1 + c) / 2) / a0, b1 = (kind === 'lp' ? 1 - c : -(1 + c)) / a0, b2 = b0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
}

/** the whole sound at `sr` Hz, already at its playing level: its peak times the master gain is -18 dBFS */
export function warpWhooshSamples(sr: number, seed = 0x5eed): Float32Array<ArrayBuffer> {
  const W = WARP_WHOOSH, n = Math.round(W.dur * sr), out = new Float32Array(new ArrayBuffer(n * 4)), na = Math.round(W.attack * sr);
  let s = seed >>> 0;
  for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; out[i] = s / 2147483648 - 1; }
  biquad(out, sr, W.hp, 'hp'); biquad(out, sr, W.lp, 'lp');
  for (let i = 0; i < n; i++) { // attack: a smooth rise over 40 ms; release: a smooth fall to silence over the remaining 310 ms
    const e = i < na ? 0.5 - 0.5 * Math.cos((Math.PI * i) / na) : 0.5 + 0.5 * Math.cos((Math.PI * (i - na)) / Math.max(1, n - 1 - na));
    out[i] *= e;
  }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  const target = 10 ** (W.peakDb / 20) / W.master;
  if (peak > 0) for (let i = 0; i < n; i++) out[i] *= target / peak;
  return out;
}

/** plays it through the game's sound bus (src/audio.ts): muted and paused with everything else */
export function playWarpWhoosh(bus: { ctx: AudioContext | null; master: GainNode | null; muted: boolean }) {
  const c = bus.ctx, m = bus.master;
  if (!c || !m || bus.muted) return;
  const d = warpWhooshSamples(c.sampleRate), b = c.createBuffer(1, d.length, c.sampleRate);
  b.copyToChannel(d, 0);
  const s = c.createBufferSource(); s.buffer = b; s.connect(m); s.start();
}
