// The synthesized notes that are not warnings, replaced (owner 2026-12-07 "เสียงในเกมยังมีเป็นโน้ตอยู่"; team A
// docs/design/REVIEW-teamA-2026-12-08-owner-fixes.md §5 / §6, owner "Replace them too" 2026-12-08): the pitchless noise sounds
// (shape, level, determinism), no oscillator on any of these paths, the recorded drink / gate / stun swapped in once a set carries
// them, and the real-v05-cc0 spec (CC0 files, team A's lengths, fades, start levels and the 2-5 kHz carve).
import { describe, expect, it } from 'vitest';
import { GAME_MASTER, NOISE, NOISE_CARVE, NOISE_FALLBACK, NOISE_OUT_PEAK_DB, NOISE_PEAK, noiseBuffer, type NoiseId } from '../src/sound/noiseCue.ts';
import { swapNoteSounds, NOTE_SWAP_IDS } from '../src/sound/noteSwap.ts';
import { Sfx } from '../src/audio.ts';
import { SfxV2 } from '../src/exp/sfxV2.ts';
import { playTones, ninjaTones } from '../src/seyrin/ninjaSfx.ts';
import { NOTE_IDS, REAL_IDS, REAL_LEVEL } from '../src/sound/realSfx.ts';
import { bandEnergy } from '../src/exp/sfxV2Analyze.ts';
import { deriveSpec, notCc0, usedPacks, type Spec } from '../tools/sfx/spec.mjs';
import spec from '../tools/sfx/real-sfx-spec.json';
import cc0Spec from '../tools/sfx/real-sfx-spec-cc0.json';
import cc0V04 from '../tools/sfx/real-sfx-spec-cc0-v04.json';
import cc0V05 from '../tools/sfx/real-sfx-spec-cc0-v05.json';

const SR = 44100, ids = Object.keys(NOISE) as NoiseId[];
const dB = (x: number) => 20 * Math.log10(x);

describe('the noise sounds (src/sound/noiseCue.ts)', () => {
  it("team A's numbers: lengths, attack + release, filters", () => {
    expect(NOISE.click).toMatchObject({ dur: 0.025, attack: 0.002, hp: 600, lp: 1800 }); // §5 #11
    expect(NOISE.whoosh).toMatchObject({ dur: 0.07, attack: 0.005, release: 0.065, bp: 800 }); // §5 #12
    expect(NOISE.victory).toMatchObject({ dur: 0.45, attack: 0.03, release: 0.42, hp: 250, lp: 1600 }); // §6
    expect(NOISE.defeat).toMatchObject({ dur: 0.35, attack: 0.02, release: 0.33, hp: 150, lp: 700 });
    expect(NOISE.perfect).toMatchObject({ dur: 0.08, hp: 500, lp: 1600 });
    expect(NOISE.mark).toMatchObject({ dur: 0.06, hp: 300, lp: 1200 });
    for (const id of ids) expect(NOISE[id].attack + NOISE[id].release, id).toBeCloseTo(NOISE[id].dur, 9);
  });
  it('same samples every time; the length is the sound; silent at both ends; peak -18 dBFS at the game output (§5)', () => {
    expect(dB(NOISE_PEAK * GAME_MASTER)).toBeCloseTo(NOISE_OUT_PEAK_DB, 6); expect(NOISE_OUT_PEAK_DB).toBeLessThanOrEqual(-18);
    for (const id of ids) {
      const a = noiseBuffer(SR, id), b = noiseBuffer(SR, id);
      expect(a, id).toEqual(b); expect(a.length).toBe(Math.round(NOISE[id].dur * SR));
      expect(Math.max(...a.map(Math.abs)), id).toBeCloseTo(NOISE_PEAK, 6);
      expect(Math.abs(a[0])).toBe(0); expect(Math.abs(a[a.length - 1])).toBe(0); // -0 counts as silent
    }
  });
  it("the energy sits in the band team A gave, and under a tenth of it in the warnings' 2-5 kHz (4th-order filters + the §5 carve)", () => {
    expect(NOISE_CARVE).toEqual({ hz: 3200, db: -6, q: 0.8 });
    for (const id of ids) {
      const S = NOISE[id] as { hp?: number; lp?: number; bp?: number }, d = noiseBuffer(SR, id), lo = S.hp ?? S.bp! / 2, hi = S.lp ?? S.bp! * 2;
      const all = bandEnergy(d, SR, 20, 20000);
      expect(bandEnergy(d, SR, lo, hi) / all, id).toBeGreaterThan(0.7);
      expect(bandEnergy(d, SR, 2000, 5000) / all, id).toBeLessThan(0.1);
    }
  });
  it('no pitch: within the band no single frequency stands 12 dB over its neighbours (a note would)', () => {
    for (const id of ['victory', 'defeat'] as NoiseId[]) {
      const d = noiseBuffer(SR, id), S = NOISE[id] as { hp: number; lp: number }, step = 50, e: number[] = [];
      for (let f = S.hp; f + step <= S.lp; f += step) e.push(bandEnergy(d, SR, f, f + step));
      const sorted = [...e].sort((x, y) => x - y), median = sorted[Math.floor(sorted.length / 2)];
      expect(10 * Math.log10(Math.max(...e) / median), id).toBeLessThan(12);
    }
  });
  it('fallbacks: the drink -> whoosh, the stun -> dry hit, the gate -> low wind', () => { expect(NOISE_FALLBACK).toEqual({ heal: 'whoosh', stun: 'mark', gate: 'defeat' }); });
});

// ---------------------------------------------------------------- a fake AudioContext that counts what is made
function fakeCtx() {
  const made = { osc: 0, buf: 0, startAt: [] as number[] };
  const node = () => ({ connect() { return this; }, disconnect() {}, gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } });
  const ctx = {
    currentTime: 1, sampleRate: SR, state: 'running',
    createOscillator() { made.osc++; return { ...node(), type: 'sine', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, start() {}, stop() {} }; },
    createGain: node,
    createBuffer(_ch: number, n: number, sr: number) { const d = new Float32Array(n); return { length: n, sampleRate: sr, duration: n / sr, getChannelData: () => d }; },
    createBufferSource() { made.buf++; return { ...node(), buffer: null as unknown, onended: null as unknown, start(t: number) { made.startAt.push(t); } }; },
    createBiquadFilter() { return { ...node(), frequency: { value: 0 }, Q: { value: 0 }, type: '' }; },
  };
  return { ctx: ctx as unknown as AudioContext, made };
}
const sfxOn = () => { const { ctx, made } = fakeCtx(), s = new Sfx(); s.ctx = ctx; s.master = ctx.createGain(); return { s, made }; };

describe('no oscillator on these paths (one buffer source each)', () => {
  it('Sfx: perfect, heal, stun, gate, victory, defeat, tap', () => {
    for (const k of ['perfect', 'heal', 'stun', 'gate', 'victory', 'defeat', 'tap'] as const) {
      const { s, made } = sfxOn(); s[k](); expect(made.osc, k).toBe(0); expect(made.buf, k).toBe(1);
    }
  });
  it('muted: nothing at all', () => { const { s, made } = sfxOn(); s.setMuted(true); s.heal(); s.victory(); expect(made.buf + made.osc).toBe(0); });
  it('SfxV2 (the default player): the tap and the perfect dodge', () => {
    for (const k of ['tap', 'perfect'] as const) { const { s, made } = sfxOn(), v2 = new SfxV2(s, null); v2[k](); expect(made.osc, k).toBe(0); expect(made.buf, k).toBe(1); }
  });
  it('the ninja tones: needle / mark / perfect play noise; the monster wind-up is still a tone (DES-034, kept)', () => {
    const { s, made } = sfxOn();
    playTones(s, ninjaTones([{ t: 'needle-spawn', id: 1, actionId: 1, tick: 5, x: 0, z: 0, dx: 0, dz: 1 }, { t: 'perfect', x: 0, z: 0, dodgeId: 3 }, { t: 'mark-consume', target: 4, tick: 9, actionId: 2 }] as any));
    expect(made.osc).toBe(0); expect(made.buf).toBe(3);
    playTones(s, ninjaTones([{ t: 'mob-tell', id: 2, tick: 1, hit: 12, dx: 0, dz: 1 } as any])); expect(made.osc).toBe(2);
  });
  it('the warning is untouched: one buffer source, no oscillator (team A boss-warn j17)', () => { const { s, made } = sfxOn(); s.warn(true); expect(made.osc).toBe(0); expect(made.buf).toBe(1); });
});

describe('the recorded drink / gate / stun (src/sound/noteSwap.ts)', () => {
  it('only the ids the set carries are swapped; a refused play falls back to the noise', () => {
    const calls: string[] = [], host = { ctx: { currentTime: 2 } as AudioContext, muted: false, heal: () => calls.push('noise heal'), gate: () => calls.push('noise gate'), stun: () => calls.push('noise stun') };
    let ok = true; const real = { has: (id: string) => id !== 'gate', play: (_b: unknown, cue: { id: string }) => { calls.push('file ' + cue.id); return ok; } };
    expect(swapNoteSounds(host, real as any, () => ({}) as any)).toEqual(['heal', 'stun']);
    host.heal(); host.gate(); host.stun(); expect(calls).toEqual(['file heal', 'noise gate', 'file stun']);
    ok = false; calls.length = 0; host.heal(); expect(calls).toEqual(['file heal', 'noise heal']);
    host.muted = true; calls.length = 0; host.stun(); expect(calls).toEqual(['noise stun']); // the noise itself stays silent when muted (Sfx)
  });
  it('the ids and their levels', () => {
    expect([...NOTE_SWAP_IDS]).toEqual(['heal', 'gate', 'stun']); expect([...NOTE_IDS]).toEqual(['rock_glass', 'heal', 'gate', 'stun']);
    for (const id of NOTE_IDS) { expect(REAL_LEVEL[id]).toBe(1); expect((REAL_IDS as readonly string[]).includes(id)).toBe(false); }
  });
});

describe('the CC0 set real-v05-cc0 (v04 + the note replacements)', () => {
  const v03 = deriveSpec(cc0Spec as Spec, spec as Spec), v04 = deriveSpec(cc0V04 as unknown as Spec, v03), v05 = deriveSpec(cc0V05 as unknown as Spec, v04);
  const want = { rock_glass: ['Kenney_Impact_Sounds/Audio/impactMining_002.ogg', 0.22, 0.04, -6], heal: ['400_Sounds_Pack/Other/drink_slurp.wav', 0.35, 0.03, -6], gate: ['400_Sounds_Pack/Materials/stone_push_long.wav', 0.6, 0.06, -9], stun: ['400_Sounds_Pack/Materials/metal_blunt_tap.wav', 0.12, 0.03, -9] } as const;
  it('v04 plus four sounds, CC0 packs only; nothing of v04 changes', () => {
    expect(v05.version).toBe('real-v05-cc0');
    expect(v05.sounds.map((s) => s.id).sort()).toEqual([...REAL_IDS, ...NOTE_IDS].sort());
    expect(usedPacks(v05).sort()).toEqual(['ci400', 'hydrogene', 'kenney']); expect(notCc0(v05)).toEqual([]);
    for (const s of v04.sounds) expect(v05.sounds.find((x) => x.id === s.id)).toEqual(s);
  });
  it("team A's file, cut, fade, start level and the 2-5 kHz carve per sound (owner-fixes §5)", () => {
    for (const [id, [src, end, fade, db]] of Object.entries(want)) {
      const s = v05.sounds.find((x) => x.id === id)!;
      expect(s.src, id).toBe(src); expect((s.end ?? 0) - (s.start ?? 0), id).toBeLessThanOrEqual(end); expect(s.fadeOut, id).toBe(fade);
      expect(s.playDb, id).toBe(db); expect(s.eq, id).toEqual([[3200, -6, 0.8]]);
      expect(s.pack, id).toBe(src.startsWith('Kenney') ? 'kenney' : 'ci400');
    }
  });
});
