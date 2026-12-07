// Real combat sounds (owner 2026-12-05): which sim event plays which sound, the synthesized tones they replace, the ?sfx=synth switch,
// loading (nothing before the files are fetched, nothing in a build without them), and the player on a fake AudioContext
// (ducked side of the lane bus, every node disconnected when the sound ends, the cap).
import { describe, expect, it } from 'vitest';
import { CueMapper, RealSfx, REAL_IDS, REAL_CAP, REAL_FALLBACK, realWanted, soundCredit, CLASS_VOICE, voiceOf, type Cue } from '../src/sound/realSfx.ts';
import { Sfx } from '../src/audio.ts';
import { laneBus } from '../src/sound/laneEngine.ts';
import { ninjaTones, REAL_REPLACES, realReplaces } from '../src/seyrin/ninjaSfx.ts';
import spec from '../tools/sfx/real-sfx-spec.json';

const ids = (cs: Cue[]) => cs.map((c) => c.id);
const start = (id: number, kind: string, step = 0) => ({ t: 'action-start', id, kind, step, startTick: 0, x: 0, z: 0, fx: 0, fz: -1 }) as any;
const pulse = (actionId: number, kind: string, pulseIndex: number) => ({ t: 'attack-pulse', actionId, kind, pulseIndex, tick: 0, x: 0, z: -2, fx: 0, fz: -1 }) as any;
const hit = (src: number, o: Record<string, unknown> = {}) => ({ t: 'hit', target: 9, amount: 10, x: 0, z: -2, crit: false, byPlayer: true, sourceActionId: src, pulseIndex: 0, ...o }) as any;

describe('cue mapping (sim event -> real sound)', () => {
  it('a combo: a swing per step (pitched per step), a hit per blow, the third step heavy; a counter adds the metal ring', () => {
    const m = new CueMapper();
    expect(ids(m.map([start(1, 'attack', 0)], 'knight', 1))).toEqual(['swing']);
    expect(ids(m.map([hit(1)], 'knight', 2))).toEqual(['hit']);
    const s3 = m.map([start(3, 'attack', 2)], 'knight', 3); expect(s3[0].rate).toBe(0.9);
    expect(ids(m.map([hit(3)], 'knight', 4))).toEqual(['hit_heavy']);
    expect(ids(m.map([start(4, 'attack', 0)], 'knight', 5))).toEqual(['swing']);
    expect(ids(m.map([hit(4, { counterApplied: true })], 'knight', 6))).toEqual(['hit', 'counter']);
  });
  it('one sound per blow however many enemies it hits', () => {
    const m = new CueMapper(); m.map([start(1, 'attack', 0)], null, 1);
    expect(ids(m.map([hit(1, { target: 5 }), hit(1, { target: 6 }), hit(1, { target: 7 })], null, 2))).toEqual(['hit']);
  });
  it('skills: spin per pulse, the knot slam (its hits add nothing), the storm circle, storm hits thinned to one per 0.1 s', () => {
    const m = new CueMapper();
    m.map([start(10, 'spin_slash'), start(11, 'resonant_knot'), start(12, 'chime_storm')], 'knight', 1);
    expect(ids(m.map([pulse(10, 'spin_slash', 0)], 'knight', 2))).toEqual(['spin']);
    expect(ids(m.map([pulse(11, 'resonant_knot', 0), hit(11)], 'knight', 3))).toEqual(['slam']);
    expect(ids(m.map([{ t: 'field-spawn', id: 1, actionId: 12, tick: 4, x: 0, z: 0, r: 4.5 } as any], 'knight', 4))).toEqual(['storm']);
    expect(ids(m.map([hit(12, { pulseIndex: 0 })], 'knight', 20))).toEqual(['hit']);
    expect(ids(m.map([hit(12, { pulseIndex: 1 })], 'knight', 21))).toEqual([]); // 1 tick later
    expect(ids(m.map([hit(12, { pulseIndex: 2 })], 'knight', 24))).toEqual(['hit']);
  });
  it('the ult: fire rushing down at its start (falling pitch), three impacts, the last the heaviest with the fire burning on', () => {
    const m = new CueMapper();
    const s = m.map([start(20, 'lumen_loom')], 'knight', 100);
    expect(ids(s)).toEqual(['fire_down']); expect(s[0].rateTo!).toBeLessThan(s[0].rate!);
    const w1 = m.map([pulse(20, 'lumen_loom', 0)], 'knight', 106), w2 = m.map([pulse(20, 'lumen_loom', 1)], 'knight', 112), w3 = m.map([pulse(20, 'lumen_loom', 2)], 'knight', 118);
    expect(ids(w1)).toEqual(['ult_hit']); expect(ids(w2)).toEqual(['ult_hit']); expect(ids(w3)).toEqual(['ult_final', 'fire_tail']);
    expect(w2[0].gain).toBeGreaterThan(w1[0].gain); expect(w3[1].delay).toBeGreaterThan(0);
    expect(ids(m.map([hit(20, { pulseIndex: 2 })], 'knight', 118))).toEqual([]); // the impact covers the blow
  });
  it('the mage: no blade swing, a bolt when it leaves the hand (pitched by step), its landing is a hit', () => {
    const m = new CueMapper();
    expect(ids(m.map([start(1, 'attack', 1)], 'mage', 1))).toEqual([]);
    const b = m.map([{ t: 'needle-spawn', id: 3, actionId: 1, tick: 1, x: 0, z: 0, dx: 0, dz: -1, bolt: true, step: 2 } as any], 'mage', 1);
    expect(ids(b)).toEqual(['bolt']); expect(b[0].rate).toBe(0.9);
    expect(ids(m.map([hit(1)], 'mage', 9))).toEqual(['hit']);
  });
  it('the player hit: one sound per 3 ticks; the dodge: a short high whoosh; respawn forgets heard blows', () => {
    const m = new CueMapper(), hurt = { t: 'hit', target: 1, amount: 5, x: 0, z: 0, crit: false, byPlayer: false } as any;
    expect(ids(m.map([hurt, hurt], null, 10))).toEqual(['hurt']); expect(ids(m.map([hurt], null, 11))).toEqual([]); expect(ids(m.map([hurt], null, 13))).toEqual(['hurt']);
    const d = m.map([{ t: 'dodge' } as any], null, 14); expect(ids(d)).toEqual(['swing']); expect(d[0].rate!).toBeGreaterThan(1.2);
  });
  it('the older rulesets: swing / hit without a source / skill-hit slots', () => {
    const m = new CueMapper();
    expect(ids(m.map([{ t: 'swing', step: 1 } as any, { t: 'hit', target: 3, amount: 9, x: 0, z: 0, crit: true, byPlayer: true } as any], null, 1))).toEqual(['swing', 'hit_heavy']);
    expect(ids(m.map([{ t: 'skill-hit', slot: 2, x: 0, z: 0, dx: 0, dz: 1, hits: 1 } as any], null, 2))).toEqual(['slam']);
  });
  it('warnings, wind-ups, perfect dodges and marks make no real sound (they keep their own)', () => {
    const m = new CueMapper();
    expect(m.map([{ t: 'telegraph', id: 1 } as any, { t: 'mob-tell', id: 2, tick: 1, hit: 12, dx: 0, dz: 1 } as any, { t: 'perfect', x: 0, z: 0 } as any, { t: 'mark-consume', target: 3, tick: 1, actionId: 1 } as any], null, 1)).toEqual([]);
  });
});

describe('per class', () => {
  it('the ranger: a bow shot per step (no blade swing), arrows landing, a two-arrow scatter on skill 2 whose hits still sound', () => {
    const m = new CueMapper();
    expect(ids(m.map([start(1, 'attack', 0)], 'ranger', 1))).toEqual([]);
    expect(ids(m.map([{ t: 'needle-spawn', id: 3, actionId: 1, tick: 1, x: 0, z: 0, dx: 0, dz: -1, bolt: true, step: 0 } as any], 'ranger', 1))).toEqual(['bow']);
    expect(ids(m.map([hit(1)], 'ranger', 5))).toEqual(['arrow']);
    m.map([start(2, 'resonant_knot')], 'ranger', 6);
    expect(ids(m.map([pulse(2, 'resonant_knot', 0)], 'ranger', 10))).toEqual(['bow', 'bow']);
    expect(ids(m.map([hit(2)], 'ranger', 10))).toEqual(['arrow']);
  });
  it('the barbarian: a lower, heavier swing, every blow heavy, the crystal split = slam + glass', () => {
    const m = new CueMapper(), s = m.map([start(1, 'attack', 0)], 'barbarian', 1);
    expect(s[0].rate).toBeCloseTo(0.85); expect(ids(m.map([hit(1)], 'barbarian', 2))).toEqual(['hit_heavy']);
    m.map([start(2, 'resonant_knot')], 'barbarian', 3);
    expect(ids(m.map([pulse(2, 'resonant_knot', 0), hit(2)], 'barbarian', 7))).toEqual(['slam', 'glass']);
  });
  it('the rogue: quick light swings and dagger hits, a double cut on skill 2', () => {
    const m = new CueMapper(), s = m.map([start(1, 'attack', 1)], 'rogue', 1);
    expect(s[0].rate!).toBeGreaterThan(1.25); expect(ids(m.map([hit(1)], 'rogue', 2))).toEqual(['hit_light']);
    m.map([start(2, 'resonant_knot')], 'rogue', 3);
    const k = m.map([pulse(2, 'resonant_knot', 0)], 'rogue', 6); expect(ids(k)).toEqual(['swing', 'swing']); expect(k[1].delay).toBeGreaterThan(0);
  });
  it('every class has a voice; unknown looks fall back to the knight', () => {
    for (const c of ['knight', 'barbarian', 'rogue', 'rogue_hooded', 'ranger', 'mage']) expect(CLASS_VOICE[c]).toBeTruthy();
    expect(voiceOf('somebody')).toBe(CLASS_VOICE.knight); expect(voiceOf(null)).toBe(CLASS_VOICE.knight);
  });
});

describe('the synthesized sounds they replace', () => {
  it('with the real sounds in, ninja hit / bolt / spin / ult tones are gone; the monster wind-up, the mark and the perfect chime stay', () => {
    const ev = [start(50, 'attack', 0), hit(50), { t: 'mob-tell', id: 2, tick: 1, hit: 12, dx: 0, dz: 1 } as any, { t: 'perfect', x: 0, z: 0 } as any, pulse(51, 'spin_slash', 0), pulse(52, 'lumen_loom', 1), { t: 'mark-consume', target: 3, tick: 1, actionId: 1 } as any];
    const all = ninjaTones(ev), kept = ninjaTones([start(60, 'attack', 0), hit(60), ...ev.slice(2)], REAL_REPLACES);
    expect(all.length).toBeGreaterThan(kept.length);
    expect(kept.map((t) => t.hz).sort()).toEqual([1174.66, 330, 660, 660, 880].sort()); // wind-up 330 + 660, perfect 1174.66, mark 660 + 880
  });
  it('?sfx=synth and ?sfx=v1 keep the old sounds', () => { expect(realWanted('?sfx=synth')).toBe(false); expect(realWanted('?sfx=v1')).toBe(false); expect(realWanted('')).toBe(true); expect(realWanted('?stage=2')).toBe(true); });
  it('the spec names every sound the game asks for, each cut short and inside the pack', () => {
    expect(spec.sounds.map((s) => s.id).sort()).toEqual([...REAL_IDS].sort());
    for (const s of spec.sounds as { start?: number; end?: number; src?: string; variants?: string[]; pack: string }[]) {
      if (s.end !== undefined) { expect(s.end).toBeGreaterThan(s.start ?? 0); expect(s.end - (s.start ?? 0)).toBeLessThanOrEqual(1.7); }
      for (const f of s.variants ?? [s.src!]) expect(f).toMatch(/\.(wav|ogg)$/);
      expect(Object.keys(spec.packs)).toContain(s.pack);
    }
    for (const m of spec.music) expect(['meadow', 'frost', 'windleaf', 'boss']).toContain(m.id);
  });
});

// ---------------------------------------------------------------- loading and playing (fake fetch, fake AudioContext)
class P { value = 0; ev: unknown[][] = []; setValueAtTime(...a: number[]) { this.ev.push(['set', ...a]); } linearRampToValueAtTime(...a: number[]) { this.ev.push(['lin', ...a]); } exponentialRampToValueAtTime(...a: number[]) { this.ev.push(['exp', ...a]); } setTargetAtTime(...a: number[]) { this.ev.push(['target', ...a]); } cancelScheduledValues() {} }
class N { outs = new Set<unknown>(); ctx: Fake; constructor(c: Fake) { this.ctx = c; c.nodes.push(this); } connect(n: unknown) { this.outs.add(n); return n; } disconnect() { this.outs.clear(); } }
class Fake {
  currentTime = 0; sampleRate = 8000; state = 'running'; nodes: N[] = []; srcs: any[] = []; destination = {};
  createGain() { const n = new N(this) as any; n.gain = new P(); n.gain.value = 1; return n; }
  createBiquadFilter() { const n = new N(this) as any; n.frequency = new P(); n.Q = new P(); n.gain = new P(); return n; }
  createDynamicsCompressor() { const n = new N(this) as any; for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new P(); return n; }
  createWaveShaper() { return new N(this) as any; }
  createStereoPanner() { const n = new N(this) as any; n.pan = new P(); return n; }
  createBuffer(_c: number, len: number) { const d = new Float32Array(len); return { getChannelData: () => d }; }
  createBufferSource() { const n = new N(this) as any; n.playbackRate = new P(); n.start = (t: number, off: number) => { n.t = t; n.off = off; this.srcs.push(n); }; n.stop = () => {}; return n; }
  async decodeAudioData() { const d = new Float32Array(800); d.fill(0.5, 40); return { duration: 0.1, sampleRate: 8000, getChannelData: () => d }; }
  endAll() { for (const s of this.srcs) s.onended?.(); }
}
const fakeFetch = (files: Record<string, unknown>) => (async (url: string) => {
  const k = url.split('/').pop()!; if (!(k in files)) return { ok: false, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0) };
  return { ok: true, json: async () => files[k], arrayBuffer: async () => new ArrayBuffer(16) };
}) as unknown as typeof fetch;
const manifest = { version: 'real-v02', sounds: { ...Object.fromEntries(REAL_IDS.map((id) => [id, { file: `${id}.m4a` }])), hit: { files: ['hit_0.m4a', 'hit_1.m4a', 'hit_2.m4a'] } } };
const allFiles = { 'manifest.json': manifest, ...Object.fromEntries(REAL_IDS.map((id) => [`${id}.m4a`, 1])), 'hit_0.m4a': 1, 'hit_1.m4a': 1, 'hit_2.m4a': 1 };

describe('RealSfx loading and playing', () => {
  it('a build without the files (no manifest) = none: nothing to play, the synth sounds stay', async () => {
    const r = new RealSfx(); expect(await r.fetchAll('./sfx/', fakeFetch({}))).toBe(false); expect(r.state).toBe('none');
  });
  it('fetch first (no decode, no context needed), decode at the first tap, skipping the encoder lead', async () => {
    const r = new RealSfx(); expect(await r.fetchAll('./sfx/', fakeFetch(allFiles))).toBe(true); expect(r.state).toBe('fetched');
    const c = new Fake(); expect(await r.decode(c as unknown as BaseAudioContext)).toBe(true); expect(r.state).toBe('ready');
    const bus = laneBus(c as unknown as BaseAudioContext, c.createGain());
    expect(r.play(bus, { id: 'hit', gain: 1 }, 0)).toBe(true);
    expect(c.srcs[0].off).toBeCloseTo(40 / 8000); // the 40 silent samples in front are skipped
  });
  it('every node a sound makes is disconnected when it ends; it goes into the ducked real input', async () => {
    const r = new RealSfx(); await r.fetchAll('./sfx/', fakeFetch(allFiles)); const c = new Fake(); await r.decode(c as unknown as BaseAudioContext);
    const bus = laneBus(c as unknown as BaseAudioContext, c.createGain()), before = c.nodes.length;
    r.play(bus, { id: 'fire_down', gain: 1, rate: 1.15, rateTo: 0.8 }, 0, 0.4); r.play(bus, { id: 'ult_final', gain: 1 }, 0.2);
    const made = c.nodes.slice(before); expect(made.some((n) => n.outs.has(bus.real))).toBe(true);
    expect(r.stats.live).toBe(2); c.endAll(); expect(r.stats.live).toBe(0); expect(bus.stats.liveNodes).toBe(0);
    for (const n of made) expect(n.outs.size).toBe(0);
  });
  it('variants are played in turn (repeated hits differ)', async () => {
    const r = new RealSfx(); await r.fetchAll('./sfx/', fakeFetch(allFiles)); const c = new Fake(); await r.decode(c as unknown as BaseAudioContext);
    expect(r.variants('hit')).toBe(3); expect(r.variants('slam')).toBe(1);
    const bus = laneBus(c as unknown as BaseAudioContext, c.createGain()), used: unknown[] = [];
    for (let i = 0; i < 4; i++) { r.play(bus, { id: 'hit', gain: 1 }, i); used.push(c.srcs.at(-1).buffer); }
    expect(used[0]).not.toBe(used[1]); expect(used[1]).not.toBe(used[2]); expect(used[3]).toBe(used[0]);
  });
  it('the cap: past REAL_CAP sounds at once the rest are dropped', async () => {
    const r = new RealSfx(); await r.fetchAll('./sfx/', fakeFetch(allFiles)); const c = new Fake(); await r.decode(c as unknown as BaseAudioContext);
    const bus = laneBus(c as unknown as BaseAudioContext, c.createGain());
    for (let i = 0; i < REAL_CAP + 6; i++) r.play(bus, { id: 'hit', gain: 1 }, 0);
    expect(r.stats.played).toBe(REAL_CAP); expect(r.stats.dropped).toBe(6);
  });
});

// owner 2026-12-07: the public /seyrin/ carries only the CC0 sounds (Kenney hits / ring / glass / click, HydroGene music); the Ovani
// ones stay out of the public repo. A sound the build lacks keeps its synthesized one; the arrow hit borrows the light hit.
describe('a build with some of the real sounds (CC0 only)', () => {
  const CC0 = ['hit', 'hit_heavy', 'hit_light', 'counter', 'glass', 'ui_tap'];
  const cc0Manifest = { version: 'real-v02-cc0', packs: { kenney: 'Kenney (CC0)', hydrogene: 'HydroGene (CC0)' }, sounds: Object.fromEntries(CC0.map((id) => [id, { file: `${id}.m4a` }])) };
  const cc0Files = { 'manifest.json': cc0Manifest, ...Object.fromEntries(CC0.map((id) => [`${id}.m4a`, 1])) };
  it('carries just those sounds and knows its packs', async () => {
    const r = new RealSfx(); await r.fetchAll('./sfx/', fakeFetch(cc0Files)); await r.decode(new Fake() as unknown as BaseAudioContext);
    expect([...r.ids()].sort()).toEqual([...CC0].sort()); expect(r.packs).toEqual(['kenney', 'hydrogene']);
  });
  it('the synthesized swing / hurt / dodge / skill sounds stay; only the hit stands down', () => {
    const s = new Sfx(); expect(s.covers('hit')).toBe(false); // nothing decoded yet
    s.realCombat = true; s.realIds = new Set(CC0);
    expect(s.covers('hit')).toBe(true); expect(s.covers('swing')).toBe(false); expect(s.covers('hurt')).toBe(false);
    expect(s.covers('spin', 'slam', 'storm')).toBe(false);
    s.realIds = undefined; expect(s.covers('swing')).toBe(true); expect(s.covers('spin', 'slam', 'storm')).toBe(true); // every sound carried
  });
  it('the ninja tones: the hit tone stands down, the bolt / spin / ult tones stay', () => {
    expect([...realReplaces(new Set(CC0))]).toEqual(['hit']);
    expect(realReplaces(undefined)).toBe(REAL_REPLACES);
    expect([...realReplaces(new Set(REAL_IDS))].sort()).toEqual([...REAL_REPLACES].sort());
  });
  it("the ranger's arrow hit borrows the light hit; a missing swing stays silent (its synth plays instead)", async () => {
    const r = new RealSfx(); await r.fetchAll('./sfx/', fakeFetch(cc0Files)); const c = new Fake(); await r.decode(c as unknown as BaseAudioContext);
    const bus = laneBus(c as unknown as BaseAudioContext, c.createGain());
    expect(r.play(bus, { id: 'arrow', gain: 1 }, 0)).toBe(true); expect(REAL_FALLBACK.arrow).toBe('hit_light');
    expect(r.play(bus, { id: 'swing', gain: 1 }, 0)).toBe(false);
  });
  it('the credits name only the packs the build carries', () => {
    expect(soundCredit(['kenney', 'hydrogene'])).not.toContain('Ovani');
    expect(soundCredit(['kenney', 'hydrogene'])).toContain('Kenney'); expect(soundCredit(['kenney', 'hydrogene'])).toContain('HydroGene');
    expect(soundCredit(['ovani', 'kenney', 'hydrogene'])).toContain('Ovani Sound');
    expect(soundCredit([])).toBe('เสียงอื่นสังเคราะห์สดด้วย Web Audio');
  });
});
