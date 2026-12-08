// The boss warning cue (team A 2026-12-08, docs/design/REVIEW-teamA-2026-12-08-boss-warn-audio.md §2): the old core + a 100 ms band-noise
// head in ONE buffer, the head's level set per warn type, the same samples every time, played as one source straight to master.
import { describe, expect, it } from 'vitest';
import { WARN_CORE, WARN_HEAD, headGain, warnCore, warnCue, warnHeadRaw } from '../src/sound/warnCue.ts';
import { bandEnergy } from '../src/exp/sfxV2Analyze.ts';
import { Sfx } from '../src/audio.ts';

const SR = 44100, dB = (e: number) => 10 * Math.log10(e);
describe('warning cue: core + noise head', () => {
  for (const heavy of [true, false]) {
    const name = heavy ? 'heavy' : 'light';
    it(`${name}: 0.35 s, same samples every time, the core at the old level and envelope`, () => {
      const a = warnCue(SR, heavy), b = warnCue(SR, heavy), core = warnCore(SR, heavy);
      expect(a.length).toBe(Math.round(WARN_CORE.dur * SR)); expect(a).toEqual(b);
      const pk = core.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      expect(pk).toBeGreaterThan(WARN_CORE.vol * 0.8); expect(pk).toBeLessThanOrEqual(WARN_CORE.vol + 1e-6);
      expect(Math.abs(core[core.length - 1])).toBeLessThan(0.001); // faded out at the end, as the old envelope
    });
    it(`${name}: the head's 2-5 kHz over its 100 ms sits 6 dB under the core's 200-700 Hz, and is gone after 100 ms`, () => {
      const core = warnCore(SR, heavy), raw = warnHeadRaw(SR, core.length), g = headGain(core, raw, SR), cue = warnCue(SR, heavy), b = Math.round(0.1 * SR);
      const head = raw.map((v) => v * g);
      expect(dB(bandEnergy(head, SR, 2000, 5000, 0, b)) - dB(bandEnergy(core, SR, 200, 700, 0, b))).toBeCloseTo(WARN_HEAD.belowCoreDb, 2);
      for (let i = b; i < cue.length; i++) expect(cue[i]).toBe(core[i]); // after the head: exactly the old core
      expect(Math.abs(raw[0])).toBeLessThan(1e-6); // starts from silence (3 ms ramp), with the core at 0 ms
    });
  }
  it('heavy and light stay apart: heavy sits in 200-400 Hz, light in 400-700 Hz', () => {
    const h = warnCore(SR, true), l = warnCore(SR, false), n = h.length;
    expect(dB(bandEnergy(h, SR, 200, 400, 0, n))).toBeGreaterThan(dB(bandEnergy(l, SR, 200, 400, 0, n)) + 10);
    expect(dB(bandEnergy(l, SR, 400, 700, 0, n))).toBeGreaterThan(dB(bandEnergy(h, SR, 400, 700, 0, n)));
  });
  it('Sfx.warn: one buffer source straight to master, the buffer made once per context', () => {
    const made: string[] = [], conn: unknown[] = [];
    const ctx = { sampleRate: SR, currentTime: 2, createBuffer: (_c: number, len: number) => { made.push('buffer'); const d = new Float32Array(len); return { getChannelData: () => d }; },
      createBufferSource: () => { made.push('source'); return { buffer: null, connect: (n: unknown) => conn.push(n), start: () => made.push('start'), disconnect() {} }; },
      createOscillator: () => { made.push('osc'); throw new Error('no oscillator'); } };
    const s = new Sfx(); s.ctx = ctx as unknown as AudioContext; s.master = { tag: 'master' } as unknown as GainNode;
    s.warn(true); s.warn(true); s.warn(false);
    expect(made.filter((x) => x === 'source').length).toBe(3); expect(made.filter((x) => x === 'buffer').length).toBe(2); expect(made).not.toContain('osc');
    expect(conn.every((n) => n === s.master)).toBe(true);
  });
});
