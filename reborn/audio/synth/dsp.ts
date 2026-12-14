// Pure sample-buffer helpers. No Math.random, no Date: noise comes from a seeded PRNG.
export const SAMPLE_RATE = 44100;
const TAU = Math.PI * 2;

/** mulberry32: small deterministic PRNG, returns floats in [0,1). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buffer(seconds: number, sr = SAMPLE_RATE): Float32Array {
  return new Float32Array(Math.round(seconds * sr));
}

/** Linear fade in/out over `ms` so the first and last samples are exactly 0. */
export function fadeEdges(buf: Float32Array, ms: number, sr = SAMPLE_RATE): void {
  const n = Math.max(2, Math.round((ms / 1000) * sr));
  for (let i = 0; i < n && i < buf.length; i++) {
    const g = i / n;
    buf[i] *= g;
    buf[buf.length - 1 - i] *= g;
  }
  buf[0] = 0;
  buf[buf.length - 1] = 0;
}

/** Scale so the absolute peak equals `dbfs` (default -3 dBFS). */
export function normalize(buf: Float32Array, dbfs = -3): Float32Array {
  let p = 0;
  for (let i = 0; i < buf.length; i++) p = Math.max(p, Math.abs(buf[i]));
  if (p === 0) return buf;
  const g = Math.pow(10, dbfs / 20) / p;
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
}

export function peakDbfs(buf: Float32Array): number {
  let p = 0;
  for (let i = 0; i < buf.length; i++) p = Math.max(p, Math.abs(buf[i]));
  return p === 0 ? -Infinity : 20 * Math.log10(p);
}

/** Add a decaying sine partial into buf. */
export function addPartial(buf: Float32Array, startS: number, freq: number, amp: number, decayS: number, sr = SAMPLE_RATE): void {
  const s0 = Math.round(startS * sr);
  for (let i = s0; i < buf.length; i++) {
    const t = (i - s0) / sr;
    const env = Math.exp(-t / decayS);
    if (env < 1e-4) break;
    buf[i] += amp * env * Math.sin(TAU * freq * t);
  }
}

/** One-pole low-pass state helper. */
export function lowpassCoef(cutoffHz: number, sr = SAMPLE_RATE): number {
  return 1 - Math.exp((-TAU * cutoffHz) / sr);
}

/** Encode mono float samples as 16-bit PCM WAV bytes. */
export function encodeWav(buf: Float32Array, sr = SAMPLE_RATE): Uint8Array {
  const out = new Uint8Array(44 + buf.length * 2);
  const dv = new DataView(out.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + buf.length * 2, true); w(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  w(36, 'data'); dv.setUint32(40, buf.length * 2, true);
  for (let i = 0; i < buf.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, buf[i])) * 32767, true);
  return out;
}
