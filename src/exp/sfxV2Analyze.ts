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
