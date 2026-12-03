import { describe, it, expect } from 'vitest';
import { stunPlan, STUN_SOUND, METEOR_A_IMPACT_TICKS, meteorAPlan, admit, attackPlan, bossPlan, DEFAULT_METEOR_VARIANT, dodgePlan, envPoints, evenImpacts, gainFor, isBossHook, meteorPlan, MIXES, mixFromQuery, PLAYER_GAIN, peakVoices, phaseSpans, planDuration, reverbFromQuery, REVERB_SECONDS, skillPlan, SOUND_LIST, ULT_CLIMAX_T, ultimatePlan, voiceCount } from '../src/exp/sfxV2Plan.ts';
import { bandEnergy, encodeWav, fft, levels, spectrogram, warnClarity } from '../src/exp/sfxV2Analyze.ts';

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


describe('REQ-020 r2 S1 warn-first levels', () => {
  it('only the competing player sounds are turned down; every other sound keeps round-1 gain', () => {
    for (const id of Object.keys(PLAYER_GAIN)) { expect(SOUND_LIST.some((x) => x.id === id), id).toBe(true); expect(PLAYER_GAIN[id]).toBeLessThan(1); expect(PLAYER_GAIN[id]).toBeGreaterThan(0.2); }
    for (const s of SOUND_LIST) {
      const raw = s.raw(), now = s.plan(), g = PLAYER_GAIN[s.id] ?? 1;
      expect(now.length).toBe(raw.length); now.forEach((v, i) => expect(v.v).toBeCloseTo(raw[i].v * g, 12));
    }
    for (const id of ['atk3', 'crit1', 'crit3', 'skill1', 'skill3', 'ultimate', 'meteorA']) expect(PLAYER_GAIN[id], id).toBeDefined();
    expect(gainFor('atk3', false)).toBe(1); expect(gainFor('atk3', true)).toBe(PLAYER_GAIN.atk3);
  });
  it('warn mix and reverb flags parse; defaults are warnmix 0 and the long reverb (S5: default unchanged)', () => {
    expect(mixFromQuery('').id).toBe('0'); expect(mixFromQuery('?warnmix=1').duckDepth).toBeCloseTo(0.35); expect(mixFromQuery('?warnmix=2').carveDb).toBe(-8);
    expect(mixFromQuery('?warnmix=r1').reduce).toBe(false); expect(mixFromQuery('?warnmix=zzz').id).toBe('0'); expect(MIXES['0'].duckDepth).toBeCloseTo(0.55);
    expect(reverbFromQuery('')).toBe('long'); expect(reverbFromQuery('?reverb=short')).toBe('short'); expect(reverbFromQuery('?reverb=dry')).toBe('dry'); expect(reverbFromQuery('?reverb=x')).toBe('long');
    expect(REVERB_SECONDS.long).toBe(1.3); expect(REVERB_SECONDS.short).toBeLessThan(REVERB_SECONDS.long); expect(REVERB_SECONDS.dry).toBe(0);
  });
  it('round-1 duck depth is -5.19 dB; the deeper mix is -9.1 dB', () => { expect(20 * Math.log10(MIXES['0'].duckDepth)).toBeCloseTo(-5.19, 1); expect(20 * Math.log10(MIXES['1'].duckDepth)).toBeCloseTo(-9.1, 0); });
});

describe('REQ-020 r2 S3 meteor A default', () => {
  it('no variant means A; B and C are still different plans', () => {
    expect(DEFAULT_METEOR_VARIANT).toBe('A');
    const imp = evenImpacts(8);
    expect(JSON.stringify(meteorPlan({ impacts: imp }))).toBe(JSON.stringify(meteorPlan({ impacts: imp, variant: 'A' })));
    const k = ['A', 'B', 'C'].map((v) => JSON.stringify(meteorPlan({ impacts: imp, variant: v as any }))); expect(new Set(k).size).toBe(3);
  });
});

describe('REQ-020 r2 S2 measurement helpers', () => {
  it('bandEnergy finds a 500 Hz tone in 400-700 Hz and not in 1-2 kHz; warnClarity sign follows the levels', () => {
    const sr = 8000, mk = (f: number, a: number) => { const s = new Float32Array(4096); for (let i = 0; i < s.length; i++) s[i] = a * Math.sin((2 * Math.PI * f * i) / sr); return s; };
    const t = mk(500, 0.5);
    expect(bandEnergy(t, sr, 400, 700)).toBeGreaterThan(1000 * bandEnergy(t, sr, 1000, 2000));
    const loud = warnClarity(mk(500, 0.2), mk(500, 0.05), sr, 400, 700, 0, 4096), quiet = warnClarity(mk(500, 0.05), mk(500, 0.2), sr, 400, 700, 0, 4096);
    expect(loud.ratioDb).toBeCloseTo(12.04, 0); expect(quiet.ratioDb).toBeCloseTo(-12.04, 0); expect(loud.worstFrameDb).toBeGreaterThan(10);
  });
});

describe('REQ-020 r2 S4 presentation hooks (synthetic events)', () => {
  it('ultimate plan parts: charge before the chord, climax from t=0, together they are the full plan', () => {
    const full = ultimatePlan(), ch = ultimatePlan('charge'), cl = ultimatePlan('climax');
    expect(ch.length + cl.length).toBe(full.length); expect(ch.every((v) => v.t < ULT_CLIMAX_T)).toBe(true); expect(cl.every((v) => v.t >= 0)).toBe(true);
    expect(phaseSpans(cl).peak![0]).toBeCloseTo(0, 5); expect(cl.some((v) => v.k === 'noise')).toBe(false);
  });
  it('boss plans exist for every mapped hook and stay light; unknown names are not hooks', () => {
    for (const h of ['onIntroStart', 'onIntroPeak', 'onPhaseShift', 'onVictoryStart', 'onVictoryPeak'] as const) { const vs = bossPlan(h); expect(isBossHook(h)).toBe(true); expect(vs.length).toBeGreaterThan(0); expect(vs.every((v) => v.t >= 0 && v.d > 0 && v.v <= 0.1), h).toBe(true); expect(peakVoices(vs)).toBeLessThanOrEqual(24); }
    expect(isBossHook('onStunStart')).toBe(true); expect(isBossHook(3)).toBe(false);
  });
  const mk = async () => {
    const { SfxV2 } = await import('../src/exp/sfxV2.ts'), { ctx } = fakeCtx(), target = new EventTarget(), v = new SfxV2({ ctx, master: ctx.createGain(), muted: false }, target);
    const fx = (effect: string, phase: string, extra: any = {}) => target.dispatchEvent(new CustomEvent('synes-fx-phase', { detail: { effect, phase, tick: 1, x: 0, z: 0, ...extra } }));
    const bh = (hook: any) => target.dispatchEvent(new CustomEvent('synes-bossfx-hook', { detail: { hook, t: 0 } }));
    return { v, ctx, fx, bh, target };
  };
  it('ult: first charge phase plays the charge once, the climax phase plays the chord once; repeats within 3 s are ignored', async () => {
    const { v, ctx, fx } = await mk();
    fx('ult', 'anticipation'); expect(v.stats.hooks).toBe(1); const s1 = v.stats.scheduled; expect(s1).toBeGreaterThan(0);
    fx('ult', 'buildup'); expect(v.stats.hooks).toBe(1);
    fx('ult', 'peak'); expect(v.stats.hooks).toBe(2); expect(v.stats.scheduled).toBeGreaterThan(s1);
    fx('ult', 'impact'); expect(v.stats.hooks).toBe(2);
    ctx.currentTime = 10; fx('ult', 'anticipation'); expect(v.stats.hooks).toBe(3); // next cast
  });
  it('guessed meteor aliases and sim-voiced effects are ignored safely', async () => {
    const { v, fx, bh, target } = await mk();
    fx('meteor', 'anticipation'); fx('storm', 'buildup');
    fx('attack3', 'impact'); fx('skill2', 'anticipation'); fx('dodge', 'release');
    expect(v.stats.hooks).toBe(0); expect(v.stats.scheduled).toBe(0); expect(v.stats.hookIgnored).toBe(5);
    expect(() => { target.dispatchEvent(new CustomEvent('synes-fx-phase', { detail: null })); target.dispatchEvent(new CustomEvent('synes-fx-phase', { detail: { effect: 3 } })); bh(undefined); bh('onStunStart'); }).not.toThrow();
  });
  it('boss hooks play their sound; dispose stops listening', async () => {
    const { v, bh, fx } = await mk();
    for (const h of ['onIntroStart', 'onIntroPeak', 'onPhaseShift', 'onVictoryStart', 'onVictoryPeak']) bh(h);
    expect(v.stats.hooks).toBe(5); v.dispose(); bh('onIntroStart'); fx('ult', 'anticipation'); expect(v.stats.hooks).toBe(5);
  });
  it('hooks are silent before the audio context exists', async () => {
    const { SfxV2 } = await import('../src/exp/sfxV2.ts'), target = new EventTarget(), v = new SfxV2({ ctx: null, master: null, muted: false }, target);
    expect(() => target.dispatchEvent(new CustomEvent('synes-bossfx-hook', { detail: { hook: 'onIntroStart', t: 0 } }))).not.toThrow(); expect(v.stats.scheduled).toBe(0);
  });
});

describe('REQ-020 r2 S5 reverb modes / S1 duck variants (fake WebAudio)', () => {
  it('dry has no Convolver; short and long do; the mode can be switched at runtime', async () => {
    const { makeBus } = await import('../src/exp/sfxV2.ts');
    for (const [mode, n] of [['dry', 0], ['short', 1], ['long', 1]] as const) {
      const { ctx } = fakeCtx(); let conv = 0; const orig = ctx.createConvolver; ctx.createConvolver = () => { conv++; return orig(); };
      const bus = makeBus(ctx, ctx.createGain(), { reverb: mode, mix: MIXES['0'] }); expect(conv, mode).toBe(n); expect(bus.reverb).toBe(mode);
      bus.setReverb('dry'); bus.setReverb('short'); expect(conv, mode + ' switch').toBe(n + 1); expect(bus.reverb).toBe('short');
    }
  });
  it('mix 1 ducks to x0.35 for the whole telegraph, mix 2 also carves -8 dB and releases both', async () => {
    const { makeBus, applyDuck, TRIM } = await import('../src/exp/sfxV2.ts');
    for (const id of ['0', '1', '2']) {
      const { ctx } = fakeCtx(), bus = makeBus(ctx, ctx.createGain(), { mix: MIXES[id], reverb: 'dry' }), log: any[] = [], log2: any[] = [];
      const rec = (p: any, l: any[]) => { const o = p.setTargetAtTime; p.setTargetAtTime = (...a: any[]) => { l.push(a); return o(...a); }; };
      rec(bus.out.gain, log); if (bus.carve) rec(bus.carve.gain, log2);
      applyDuck(bus, 1, 1500);
      expect(log[0][0]).toBeCloseTo(TRIM * MIXES[id].duckDepth); expect(log[1][0]).toBeCloseTo(TRIM); expect(log[1][1]).toBeCloseTo(2.5);
      if (id === '2') { expect(bus.carve).toBeTruthy(); expect(log2[0][0]).toBe(-8); expect(log2[1][0]).toBe(0); expect(log2[1][1]).toBeCloseTo(2.5); } else expect(bus.carve).toBeNull();
    }
  });
});

describe('DES-024 plans',()=>{
 it('pins seven major visual landing ticks from VFX 6aec838',()=>{
   expect(METEOR_A_IMPACT_TICKS).toEqual([28,37,46,55,64,73,82]);
   expect([...new Set(meteorAPlan().filter(v=>v.ph==='impact').map(v=>Math.round(v.t*30)))]).toEqual([...METEOR_A_IMPACT_TICKS]);
 });
 it('stun is a short dry shiver and crack, under the cap even beside meteor',()=>{
   const vs=stunPlan();expect(bossPlan('onStunStart')).toEqual(vs);
   expect(planDuration(vs)+0.03).toBeLessThanOrEqual(0.6);
   expect(vs.every(v=>!v.send)).toBe(true);
   expect(vs.filter(v=>v.k==='osc').every(v=>v.f>=STUN_SOUND.shiverHz[0])).toBe(true);
   expect(peakVoices([...meteorAPlan(),...vs])).toBeLessThanOrEqual(24);
 });
});
