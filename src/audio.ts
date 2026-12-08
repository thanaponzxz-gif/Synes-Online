// Synthesized SFX (no audio files to download or license). Pitch/colour pairing echoes the Synes "light-song" theme.
import { warnCue } from './sound/warnCue.ts';
import { HIT_TRIM } from './exp/sfxV2Plan.ts';
import { NOISE_FALLBACK, playNoise, type NoiseId } from './sound/noiseCue.ts';
/** the curve of the master limiter over the WaveShaper's input range [-1, 1] (inputs beyond it take the end values):
 *  y = x for |x| <= 0.7, then 0.7 + 0.3 tanh((|x| - 0.7) / 0.3), so the output never passes 0.93 */
export function masterLimiterCurve(n = 4097): Float32Array<ArrayBuffer> {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); }
  return c;
}
export class Sfx {
  ctx: AudioContext | null = null; master: GainNode | null = null; muted = false;
  /** true once the real combat sounds are decoded (src/sound/realSfx.ts): the synthesized swing / hit / hurt / dodge / skill sounds then stay quiet */
  realCombat = false;
  /** which real sounds the build carries (owner 2026-12-07: /seyrin/ carries the CC0 ones only); unset = all of them */
  realIds?: ReadonlySet<string>;
  /** a synthesized sound stands down only where every real sound that replaces it is there */
  covers(...need: string[]) { return this.realCombat && (!this.realIds || need.every((id) => this.realIds!.has(id))); }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume(); return; } // (iOS: 'interrupted' after a call / lock)
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext; this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
      // master limiter (sound lane 2026-12-04): a soft clipper, exactly linear up to 0.7 (-3.1 dBFS), so no sound below that changes; above it bends toward 1 and never clips
      const lim = this.ctx.createWaveShaper(); lim.curve = masterLimiterCurve(); this.master.connect(lim); lim.connect(this.ctx.destination);
      this.warnBuffer(true); this.warnBuffer(false); // made now, at the start tap, not at the first warning
    } catch { this.ctx = null; }
  }
  private warnBufs = new Map<string, AudioBuffer>();
  /** the warning cue (core + noise head, src/sound/warnCue.ts) as one buffer, made once per context */
  private warnBuffer(heavy: boolean): AudioBuffer | null {
    const c = this.ctx; if (!c) return null;
    const key = `${c.sampleRate}:${heavy}`, hit = this.warnBufs.get(key); if (hit) return hit;
    const d = warnCue(c.sampleRate, heavy), b = c.createBuffer(1, d.length, c.sampleRate); b.getChannelData(0).set(d);
    this.warnBufs.set(key, b); return b;
  }
  setMuted(m: boolean) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
  suspend() { this.ctx?.suspend().catch(() => {}); }
  resume() { const s = this.ctx?.state as string | undefined; if (this.ctx && s !== 'running' && s !== 'closed') this.ctx.resume().catch(() => {}); } // start-flow 1e: also iOS 'interrupted'
  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slide = 0, delay = 0) {
    const c = this.ctx, m = this.master; if (!c || !m || this.muted) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(m); o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(dur: number, vol = 0.2, freq = 1200, q = 1, delay = 0) {
    const c = this.ctx, m = this.master; if (!c || !m || this.muted) return;
    const t = c.currentTime + delay, len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(m); s.start(t);
  }
  swing(step: number) { this.noise(0.12, 0.25, 2200 + step * 500, 0.8); this.tone(660 + step * 110, 0.08, 'triangle', 0.08); }
  hit(crit: boolean) { this.tone(crit ? 880 : 520, 0.12, 'square', 0.12 * HIT_TRIM, 0.5); if (crit) this.tone(1320, 0.25, 'sine', 0.12 * HIT_TRIM, 1, 0.03); }
  hurt() { this.tone(180, 0.25, 'sawtooth', 0.18, 0.5); this.noise(0.15, 0.2, 400, 1); }
  dodge() { this.noise(0.18, 0.18, 900, 0.6); }
  /** a pitchless noise sound (src/sound/noiseCue.ts) into master: the notes that are not warnings (owner 2026-12-07 "เสียงในเกมยังมีเป็นโน้ตอยู่";
   *  team A REVIEW-teamA-2026-12-08-owner-fixes §5 / §6, owner "Replace them too" 2026-12-08) */
  noiseCue(id: NoiseId, delay = 0) { playNoise(this, id, delay); }
  perfect() { this.noiseCue('perfect'); }
  /** a boss warning: one buffer source straight to master (never ducked); heavy = sawtooth 220 Hz, light = triangle 440 Hz, each with a
   *  100 ms band-noise head (team A 2026-12-08, REVIEW-teamA-2026-12-08-boss-warn-audio §2) */
  warn(heavy: boolean) {
    const c = this.ctx, m = this.master; if (!c || !m || this.muted) return;
    const b = this.warnBuffer(heavy); if (!b) return;
    const s = c.createBufferSource(); s.buffer = b; s.connect(m); s.onended = () => s.disconnect(); s.start(c.currentTime);
  }
  skill() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.12, 1, i * 0.04)); }
  /** heal / stun / gate: noise until the set's recorded sound is decoded (src/sound/noteSwap.ts then plays the file) */
  heal() { this.noiseCue(NOISE_FALLBACK.heal); }
  roar() { this.tone(90, 0.9, 'sawtooth', 0.25, 0.6); this.noise(0.8, 0.25, 300, 0.7); }
  stun() { this.noiseCue(NOISE_FALLBACK.stun); }
  gate() { this.noiseCue(NOISE_FALLBACK.gate); }
  victory() { this.noiseCue('victory'); }
  defeat() { this.noiseCue('defeat'); }
  /** the UI tap before the real click is decoded (lane.ts realReady swaps in the file) */
  tap() { this.noiseCue('click'); }
}
