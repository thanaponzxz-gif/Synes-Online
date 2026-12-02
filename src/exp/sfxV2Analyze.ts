// Pure helpers for the SFX v2 QA evidence: level metrics, WAV encoding, FFT/spectrogram (no DOM, so they are unit-testable).
export const toDb = (x: number) => (x > 1e-9 ? 20 * Math.log10(x) : -180);

export function levels(s: Float32Array): { peak: number; rms: number; peakDb: number; rmsDb: number } {
  let peak = 0, sum = 0;
  for (let i = 0; i < s.length; i++) { const a = Math.abs(s[i]); if (a > peak) peak = a; sum += s[i] * s[i]; }
  const rms = s.length ? Math.sqrt(sum / s.length) : 0;
  return { peak, rms, peakDb: toDb(peak), rmsDb: toDb(rms) };
}

/** 16-bit mono PCM WAV */
export function encodeWav(s: Float32Array, sr: number): Uint8Array {
  const out = new Uint8Array(44 + s.length * 2), dv = new DataView(out.buffer);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + s.length * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, s.length * 2, true);
  for (let i = 0; i < s.length; i++) dv.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s[i])) * 32767), true);
  return out;
}

/** in-place radix-2 FFT; re/im length must be a power of two */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

/** magnitude in dB per frame: rows = frames, cols = win/2 bins (Hann window) */
export function spectrogram(s: Float32Array, win = 512, hop = 256): Float32Array[] {
  const rows: Float32Array[] = [], re = new Float64Array(win), im = new Float64Array(win);
  for (let p = 0; p + win <= s.length || p === 0; p += hop) {
    for (let i = 0; i < win; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (win - 1)); re[i] = (s[p + i] ?? 0) * w; im[i] = 0; }
    fft(re, im);
    const row = new Float32Array(win / 2); for (let k = 0; k < win / 2; k++) row[k] = toDb(Math.hypot(re[k], im[k]) / (win / 4));
    rows.push(row);
    if (p + win >= s.length) break;
  }
  return rows;
}

/** energy of s[a..b) (sample indices) between lo and hi Hz, from one Hann-windowed FFT (zero-padded to a power of two) */
export function bandEnergy(s: Float32Array, sr: number, lo: number, hi: number, a = 0, b = s.length): number {
  a = Math.max(0, Math.floor(a)); b = Math.min(s.length, Math.floor(b)); const len = b - a; if (len < 8) return 0;
  let n = 1; while (n < len) n <<= 1; const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < len; i++) re[i] = s[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1)));
  fft(re, im); let e = 0; const k0 = Math.max(1, Math.floor((lo / sr) * n)), k1 = Math.min(n / 2 - 1, Math.ceil((hi / sr) * n));
  for (let k = k0; k <= k1; k++) e += re[k] * re[k] + im[k] * im[k];
  return e / n;
}

export interface Clarity { warnDb: number; playerDb: number; ratioDb: number; worstFrameDb: number; wholeBandDb: number; }
/** How much the warn stands out over the (possibly ducked) player sound while the warn sounds: energy in the warn's own band [lo, hi] Hz,
 *  warn minus player, in dB (positive = warn louder than the player sound in that band). worstFrameDb = the lowest 46 ms frame inside the warn window.
 *  wholeBandDb = the same ratio over the full spectrum. A sound-level measure only; it does not replace human listening. */
export function warnClarity(warn: Float32Array, player: Float32Array, sr: number, lo: number, hi: number, a: number, b: number): Clarity {
  const db = (x: number) => 10 * Math.log10(Math.max(x, 1e-18)), W = bandEnergy(warn, sr, lo, hi, a, b), P = bandEnergy(player, sr, lo, hi, a, b);
  const fr = Math.max(256, 1 << Math.round(Math.log2(sr * 0.046))); let worst = Infinity;
  for (let p = Math.floor(a); p + fr <= b; p += fr >> 1) worst = Math.min(worst, db(bandEnergy(warn, sr, lo, hi, p, p + fr)) - db(bandEnergy(player, sr, lo, hi, p, p + fr)));
  return { warnDb: db(W), playerDb: db(P), ratioDb: db(W) - db(P), worstFrameDb: Number.isFinite(worst) ? worst : db(W) - db(P), wholeBandDb: db(bandEnergy(warn, sr, 20, sr / 2 - 1, a, b)) - db(bandEnergy(player, sr, 20, sr / 2 - 1, a, b)) };
}
/** mix of equal-length buffers (the warn goes straight to master, so mix = warn + v2 exactly) */
export function sumBuffers(a: Float32Array, b: Float32Array): Float32Array { const n = Math.max(a.length, b.length), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (a[i] ?? 0) + (b[i] ?? 0); return o; }
export function peakIndex(s: Float32Array): number { let k = 0, m = 0; for (let i = 0; i < s.length; i++) { const a = Math.abs(s[i]); if (a > m) { m = a; k = i; } } return k; }
