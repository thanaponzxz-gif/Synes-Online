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

describe('QA-F regressions', () => {
  it('cap is enforced over the whole interval (QA counterexample: 24 on [1,2] then 1 on [0,1.5])', () => {
    const a: any[] = [];
    for (let i = 0; i < 24; i++) expect(admit(a, 0, 1, 2, 1, 24)).toBe(true);
    expect(admit(a, 0, 0, 1.5, 1, 24)).toBe(false);
    expect(admit(a, 0, 0, 1, 1, 24)).toBe(true); // ends exactly where the 24 start
  });
  it('cap holds for a long run of random voices (never more than 24 alive at any start)', () => {
    const a: any[] = [], ok: any[] = []; let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) { const s = r() * 5, e = s + 0.05 + r() * 2; if (admit(a, 0, s, e, 1 + (r() < 0.3 ? 1 : 0), 24)) ok.push({ s, e }); }
    for (const x of ok) expect(ok.filter((y: any) => y.s <= x.s && y.e > x.s).length).toBeLessThanOrEqual(24);
  });
  it('meteor with first impact at 0 / 0.1 s: no negative start, 1/5/12 impacts, variants A/B/C', () => {
    for (const variant of ['A', 'B', 'C'] as const) for (const n of [1, 5, 12]) for (const first of [0, 0.1]) {
      const imp = Array.from({ length: n }, (_, i) => first + i * 0.2), vs = meteorPlan({ impacts: imp, variant });
      expect(vs.every((v) => v.t >= 0 && v.d > 0), `${variant}${n}@${first}`).toBe(true);
      expect(phaseSpans(vs).impact![0]).toBeCloseTo(first, 5);
      expect(vs.filter((v) => v.ph === 'impact' && v.fmR).length).toBe(n);
    }
  });
});

// fake WebAudio: AudioParam methods throw on negative times like the real RangeError; gain params are recorded
function fakeCtx() {
  const gains: any[] = [];
  const param = (log?: any[]) => {
    const chk = (t: number) => { if (t < 0) throw new RangeError('negative time'); };
    const f = (n: string) => (...a: any[]) => { if (n !== 'cancelScheduledValues') chk(a[a.length - 1] ?? a[1]); log?.push([n, ...a]); };
    return { value: 0, setValueAtTime: f('set'), exponentialRampToValueAtTime: f('exp'), linearRampToValueAtTime: f('lin'), setTargetAtTime: f('target'), cancelScheduledValues: f('cancelScheduledValues') };
  };
  const node = (): any => ({ connect() {}, disconnect() {}, start(t: number) { if (t < 0) throw new RangeError('neg'); }, stop(t: number) { if (t < 0) throw new RangeError('neg'); }, gain: param(), frequency: param(), Q: param(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, buffer: null });
  const ctx: any = { currentTime: 0, sampleRate: 8000,
    createGain: () => { const n = node(), log: any[] = []; n.gain = param(log); n.log = log; gains.push(n); return n; },
    createOscillator: node, createBufferSource: node, createBiquadFilter: node, createConvolver: node, createDynamicsCompressor: node, createWaveShaper: node,
    createBuffer: (c: number, l: number) => ({ getChannelData: () => new Float32Array(l) }) };
  return { ctx, gains };
}

describe('QA-F regressions (runtime, fake WebAudio)', () => {
  it('duck holds for the telegraph length, then releases; overlapping telegraphs hold until the latest', async () => {
    const { SfxV2, TRIM } = await import('../src/exp/sfxV2.ts');
    const { ctx, gains } = fakeCtx(), v = new SfxV2({ ctx, master: ctx.createGain(), muted: false });
    v.duck(1500); // a 1.5 s telegraph
    const out = gains.find((g) => g.log.some((l: any) => l[0] === 'target'))!;
    const tg = out.log.filter((l: any) => l[0] === 'target');
    expect(tg[0][1]).toBeCloseTo(TRIM * 0.55); expect(tg[0][3]).toBe(0.02);
    expect(tg[1][1]).toBeCloseTo(TRIM); expect(tg[1][2]).toBeCloseTo(1.5); // release starts only after 1.5 s
    ctx.currentTime = 0.5; out.log.length = 0; v.duck(380); // shorter telegraph overlaps: must not release before t=1.5
    expect(out.log.filter((l: any) => l[0] === 'target')[1][2]).toBeCloseTo(1.5);
  });
  it('v2.meteor() with impacts at 0 and 0.1 s does not throw (1/5/12 impacts, A/B/C)', async () => {
    const { SfxV2 } = await import('../src/exp/sfxV2.ts');
    for (const variant of ['A', 'B', 'C'] as const) for (const n of [1, 5, 12]) for (const first of [0, 0.1]) {
      const { ctx } = fakeCtx(), v = new SfxV2({ ctx, master: ctx.createGain(), muted: false });
      expect(() => v.meteor({ impacts: Array.from({ length: n }, (_, i) => first + i * 0.15), variant }), `${variant}${n}@${first}`).not.toThrow();
      expect(v.stats.scheduled).toBeGreaterThan(0);
    }
  });
});
