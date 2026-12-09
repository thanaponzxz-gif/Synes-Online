// render-synth-notes.mjs: offline WAV renders of the synthesized tones the game still plays next to the real CC0 sounds
// (owner 2026-12-07 "เสียงในเกมยังมีเป็นโน้ตอยู่"; the list comes from tools/qa/note-audit.mjs on a real-v03-cc0 build).
//   node tools/sfx/render-synth-notes.mjs <outDir>
// Pure Node (no browser): the same numbers as src/audio.ts (tone / noise: exponential attack 10 ms and decay, the frequency slide,
// master 0.5 and the limiter that is linear below 0.7) and src/seyrin/ninjaSfx.ts playTones (triangle, gain 0.12, 5 ms attack, 30 ms
// release). Oscillators here are naive (not band-limited like Web Audio's), so square / saw are a little brighter: for listening only.
// Writes <outDir>/<name>.wav (mono 44.1 kHz 16-bit) and nothing into the repo.
import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; if (!out) { console.error('usage: node tools/sfx/render-synth-notes.mjs <outDir>'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const SR = 44100, MASTER = 0.5;
const wave = { sine: (p) => Math.sin(2 * Math.PI * p), triangle: (p) => 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5), square: (p) => ((p % 1) < 0.5 ? 1 : -1), sawtooth: (p) => 2 * (p % 1) - 1 };
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
function buf(sec) { return new Float32Array(Math.ceil(sec * SR)); }
/** audio.ts tone(freq, dur, type, vol, slide, delay) */
function tone(b, freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0) {
  const n0 = Math.round(delay * SR), n = Math.round(dur * SR); let ph = 0;
  for (let i = 0; i < n && n0 + i < b.length; i++) {
    const t = i / SR, f = slide ? freq * Math.pow(Math.max(30, freq * slide) / freq, t / dur) : freq; ph += f / SR;
    const g = t < 0.01 ? 0.0001 * Math.pow(vol / 0.0001, t / 0.01) : vol * Math.pow(0.0001 / vol, (t - 0.01) / Math.max(1e-3, dur - 0.01));
    b[n0 + i] += wave[type](ph) * g;
  }
}
/** audio.ts noise(dur, vol, freq, q, delay): white noise fading linearly, RBJ band-pass */
function noise(b, dur, vol = 0.2, freq = 1200, q = 1, delay = 0) {
  const n0 = Math.round(delay * SR), n = Math.round(dur * SR), w0 = 2 * Math.PI * freq / SR, al = Math.sin(w0) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n && n0 + i < b.length; i++) { const x = rnd() * (1 - i / n), y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; b[n0 + i] += y * vol; }
}
/** ninjaSfx.ts playTones: triangle, 0.12, linear 5 ms up / 30 ms down inside the tone's length */
function ntone(b, hz, ms, delayMs = 0) {
  const n0 = Math.round(delayMs / 1000 * SR), len = ms / 1000, up = Math.min(0.005, len / 2), down = Math.min(0.03, len - up); let ph = 0;
  for (let i = 0; i < len * SR && n0 + i < b.length; i++) { const t = i / SR; ph += hz / SR; const g = 0.12 * (t < up ? t / up : t > len - down ? Math.max(0, (len - t) / down) : 1); b[n0 + i] += wave.triangle(ph) * g; }
}
const SOUNDS = {
  // kept on purpose (ADR-028 (4), design: not to be changed by team B) — rendered so team A hears the whole set
  'keep_warn_light': (b) => tone(b, 440, 0.35, 'triangle', 0.09, 1.5),
  'keep_warn_heavy': (b) => tone(b, 220, 0.35, 'sawtooth', 0.09, 1.6),
  'keep_mob_tell_330_660': (b) => { ntone(b, 330, 100); ntone(b, 660, 66, 400); },
  'keep_boss_roar': (b) => { tone(b, 90, 0.9, 'sawtooth', 0.25, 0.6); noise(b, 0.8, 0.25, 300, 0.7); },
  // non-warning tones (candidates for CC0 replacements)
  'perfect_dodge_chime_1175': (b) => ntone(b, 1174.66, 100),
  'mark_chime_660_880': (b) => { ntone(b, 660, 40); ntone(b, 880, 40, 60); },
  'victory_7_notes': (b) => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(b, f, 0.4, 'triangle', 0.16, 1, i * 0.11)),
  'defeat_4_notes': (b) => [392, 349, 294, 262].forEach((f, i) => tone(b, f, 0.5, 'triangle', 0.14, 1, i * 0.18)),
  'heal_potion_3_notes': (b) => [784, 988, 1175].forEach((f, i) => tone(b, f, 0.35, 'sine', 0.1, 1, i * 0.08)),
  'stun_1400_square': (b) => { tone(b, 1400, 0.15, 'square', 0.1, 0.4); noise(b, 0.4, 0.3, 600, 0.5); },
  'gate_392_sine': (b) => tone(b, 392, 0.6, 'sine', 0.15, 1.5),
};
function wav(file, b) {
  const pcm = Buffer.alloc(b.length * 2);
  for (let i = 0; i < b.length; i++) { const x = b[i] * MASTER, a = Math.abs(x), y = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y)) * 32767), i * 2); }
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}
for (const [name, f] of Object.entries(SOUNDS)) { const b = buf(2.0); f(b); let end = b.length; while (end > 0 && Math.abs(b[end - 1]) < 1e-4) end--; wav(path.join(out, `${name}.wav`), b.subarray(0, Math.min(b.length, end + Math.round(0.05 * SR)))); }
console.log(`wrote ${Object.keys(SOUNDS).length} renders to ${out}`);
