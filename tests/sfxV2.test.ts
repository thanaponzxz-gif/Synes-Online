import { describe, it, expect } from 'vitest';
import { admit, attackPlan, dodgePlan, envPoints, evenImpacts, meteorPlan, peakVoices, phaseSpans, planDuration, skillPlan, SOUND_LIST, ultimatePlan, voiceCount } from '../src/exp/sfxV2Plan.ts';
import { encodeWav, fft, levels, spectrogram } from '../src/exp/sfxV2Analyze.ts';

describe('sfx v2 envelopes', () => {
  it('every envelope is positive, increasing in time and reaches its peak', () => {
    for (const sh of ['exp', 'swell', 'pad'] as const) {
      const p = envPoints(sh, 0.07, 0.3);
      expect(p[0][1]).toBeGreaterThan(0);
      for (let i = 1; i < p.length; i++) { expect(p[i][0]).toBeGreaterThan(p[i - 1][0]); expect(p[i][1]).toBeGreaterThan(0); }
      expect(Math.max(...p.map((x) => x[1]))).toBeCloseTo(0.07);
      expect(p[p.length - 1][0]).toBeCloseTo(0.3);
    }
  });
});

describe('sfx v2 voice cap gate', () => {
  it('admits up to the cap and rejects the rest, frees voices when they end', () => {
    const a: any[] = [];
    for (let i = 0; i < 24; i++) expect(admit(a, 0, 0, 1, 1, 24)).toBe(true);
    expect(admit(a, 0, 0.5, 1.5, 1, 24)).toBe(false);
    expect(admit(a, 2, 2, 3, 1, 24)).toBe(true);
  });
  it('peakVoices counts fm voices as two and ends before starts', () => {
    expect(peakVoices([{ k: 'osc', ph: 'impact', t: 0, d: 1, f: 1, v: 1, fmR: 2 }, { k: 'osc', ph: 'impact', t: 1, d: 1, f: 1, v: 1 }])).toBe(2);
  });
});

describe('sfx v2 plans', () => {
  it('combo hits 1-2-3 are distinct and hit 3 is the heaviest', () => {
    const [a, b, c] = [0, 1, 2].map((s) => attackPlan(s));
    const key = (vs: any[]) => vs.map((v) => v.f).join(',');
    expect(new Set([key(a), key(b), key(c)]).size).toBe(3);
    const top = (vs: any[]) => Math.max(...vs.map((v) => v.v));
    expect(top(c)).toBeGreaterThan(top(a)); expect(planDuration(c)).toBeGreaterThan(planDuration(a));
    expect(attackPlan(0, true).length).toBeGreaterThan(attackPlan(0).length); // crit adds a layer
  });
  it('perfect dodge adds a bloom over the plain dodge; skills 1/2/3 are all different', () => {
    expect(dodgePlan(true).length).toBeGreaterThan(dodgePlan(false).length);
    const k = [1, 2, 3].map((s) => JSON.stringify(skillPlan(s)));
    expect(new Set(k).size).toBe(3);
  });
  it('skill start/hit/full relate: full = start + hit shifted by the prep time', () => {
    for (const s of [1, 2, 3]) expect(skillPlan(s).length).toBe(skillPlan(s, 'start').length + skillPlan(s, 'hit').length);
  });
  it('is deterministic (seeded)', () => { expect(JSON.stringify(skillPlan(3))).toBe(JSON.stringify(skillPlan(3))); });
  it('meteor plan syncs to the impact times for any count/variant, ends the buildup at the first impact', () => {
    for (const variant of ['A', 'B', 'C'] as const) for (const n of [1, 3, 10, 30]) {
      const imp = evenImpacts(n, 0.8, 2.5), vs = meteorPlan({ impacts: imp, variant }), sp = phaseSpans(vs);
      expect(sp.buildup![1]).toBeCloseTo(imp[0], 5);
      expect(sp.impact![0]).toBeCloseTo(imp[0], 5);
      expect(sp.sustain).toBeTruthy(); expect(sp.dissipation![1]).toBeGreaterThan(imp[n - 1]);
      expect(vs.filter((v) => v.ph === 'impact' && v.fmR).length).toBe(n); // one bell per impact
      expect(vs.every((v) => v.t >= 0 && v.d > 0 && v.v > 0 && v.v < 0.2)).toBe(true);
    }
    expect(meteorPlan({ impacts: [] }).length).toBe(0);
  });
  it('impacts are light: nothing below 100 Hz in a meteor plan', () => {
    expect(meteorPlan({ impacts: evenImpacts(8) }).every((v) => v.k === 'noise' || Math.min(v.f, v.f2 ?? v.f) >= 100)).toBe(true);
  });
  it('ultimate has charge -> chord -> tail with no noise burst after the climax', () => {
    const vs = ultimatePlan(), sp = phaseSpans(vs);
    for (const ph of ['buildup', 'release', 'peak', 'impact', 'sustain', 'dissipation'] as const) expect(sp[ph]).toBeTruthy();
    expect(vs.filter((v) => v.k === 'noise' && v.t > 1.4).length).toBe(0);
    expect(planDuration(vs)).toBeGreaterThan(3);
  });
  it('every listed sound stays inside the 24-voice cap and a 300 KB mono 22.05 kHz wav, with bounded per-voice gain', () => {
    for (const s of SOUND_LIST) {
      const vs = s.plan();
      expect(peakVoices(vs), s.id).toBeLessThanOrEqual(24);
      expect((planDuration(vs) + 0.25) * 22050 * 2, s.id).toBeLessThan(300 * 1024);
      expect(vs.every((v) => v.v <= 0.15), s.id).toBe(true);
      expect(vs.reduce((n, v) => n + voiceCount(v), 0)).toBeGreaterThan(0);
    }
  });
});

describe('sfx v2 analysis helpers', () => {
  it('levels, wav header, fft peak bin', () => {
    const sr = 8000, s = new Float32Array(1024); for (let i = 0; i < s.length; i++) s[i] = 0.5 * Math.sin((2 * Math.PI * 1000 * i) / sr);
    const L = levels(s); expect(L.peak).toBeCloseTo(0.5, 2); expect(L.peakDb).toBeCloseTo(-6.02, 1); expect(L.rmsDb).toBeCloseTo(-9.03, 1);
    const w = encodeWav(s, sr); expect(String.fromCharCode(...w.subarray(0, 4))).toBe('RIFF'); expect(w.length).toBe(44 + 2048);
    const sp = spectrogram(s, 512, 256)[0]; let k = 0; for (let i = 1; i < sp.length; i++) if (sp[i] > sp[k]) k = i;
    expect(k).toBe(Math.round((1000 / sr) * 512));
    const re = new Float64Array(8), im = new Float64Array(8); re[0] = 1; fft(re, im); expect(Array.from(re).every((x) => Math.abs(x - 1) < 1e-9)).toBe(true);
  });
});
