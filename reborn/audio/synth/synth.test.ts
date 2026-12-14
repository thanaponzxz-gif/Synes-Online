import { describe, expect, it } from 'vitest';
import { encodeWav, makeRng, peakDbfs, SAMPLE_RATE } from './dsp.ts';
import { SYNTH_CUES, wind } from './recipes.ts';

// expected length range in seconds per cue
const LEN: Record<string, [number, number]> = {
  bell_plaza: [3, 4], mage_bell_melody: [2, 3], ui_route_found: [1, 2], dodge_warp: [0.3, 0.4],
  amb_plaza: [7, 9], amb_windmill: [7, 9], ui_tap: [0.1, 0.15], ui_confirm: [0.3, 0.5], ui_cancel: [0.2, 0.3],
};

describe('synth recipes', () => {
  for (const [id, make] of Object.entries(SYNTH_CUES)) {
    describe(id, () => {
      const b = make();
      it('length in range', () => {
        const s = b.length / SAMPLE_RATE;
        expect(s).toBeGreaterThanOrEqual(LEN[id][0]);
        expect(s).toBeLessThanOrEqual(LEN[id][1]);
      });
      it('peak under -1 dBFS and not silent', () => {
        const p = peakDbfs(b);
        expect(p).toBeLessThan(-1);
        expect(p).toBeGreaterThan(-20);
      });
      it('no clicks: first and last samples near zero', () => {
        expect(Math.abs(b[0])).toBeLessThan(0.001);
        expect(Math.abs(b[b.length - 1])).toBeLessThan(0.001);
      });
      it('no clicks: tail has decayed (last 1 ms < 0.02), onset ramps (first step < 0.05)', () => {
        // a cut-off decay with only the final sample zeroed would pass the endpoint check above
        let tail = 0;
        for (let i = b.length - 44; i < b.length; i++) tail = Math.max(tail, Math.abs(b[i]));
        expect(tail).toBeLessThan(0.02);
        expect(Math.abs(b[1] - b[0])).toBeLessThan(0.05);
      });
      it('no NaN/Infinity', () => {
        for (let i = 0; i < b.length; i++) if (!Number.isFinite(b[i])) throw new Error('bad sample at ' + i);
      });
      it('deterministic: second render is identical', () => {
        const c = make();
        expect(c.length).toBe(b.length);
        for (let i = 0; i < b.length; i++) if (c[i] !== b[i]) throw new Error('differs at ' + i);
      });
    });
  }
  it('different wind seeds differ', () => {
    expect(wind(1)[5000]).not.toBe(wind(2)[5000]);
  });
  it('PRNG is seeded and in [0,1)', () => {
    const a = makeRng(5), b = makeRng(5);
    for (let i = 0; i < 100; i++) { const x = a(); expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
  });
  it('WAV encoder writes a valid header', () => {
    const w = encodeWav(new Float32Array(100));
    expect(String.fromCharCode(...w.slice(0, 4))).toBe('RIFF');
    expect(w.length).toBe(44 + 200);
  });
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
describe('synth sources stay deterministic', () => {
  for (const f of ['dsp.ts', 'recipes.ts']) {
    it(`${f} has no Math.random or Date`, () => {
      const src = readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8').replace(/\/\/.*$/gm, '');
      expect(src).not.toMatch(/Math\.random|\bDate\b/);
    });
  }
});
