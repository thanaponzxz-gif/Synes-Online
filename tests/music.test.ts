// Optional stage music (owner 2026-12-05 via PM): off by default, the switch and ?music=, fetched only when on, the boss track in the
// boss fight, each repeat crossed over the previous one, faded out when switched off, into the ducked ambience side.
import { describe, expect, it } from 'vitest';
import { Music, MUSIC_LEVEL, MUSIC_TRIM_DB, musicFor, musicWanted } from '../src/sound/music.ts';
import { laneBus } from '../src/sound/laneEngine.ts';

class P { value = 0; ev: unknown[][] = []; setValueAtTime(...a: number[]) { this.ev.push(['set', ...a]); } linearRampToValueAtTime(...a: number[]) { this.ev.push(['lin', ...a]); } exponentialRampToValueAtTime(...a: number[]) { this.ev.push(['exp', ...a]); } setTargetAtTime(...a: number[]) { this.ev.push(['target', ...a]); } cancelScheduledValues(...a: number[]) { this.ev.push(['cancel', ...a]); } }
class N { outs = new Set<unknown>(); connect(n: unknown) { this.outs.add(n); return n; } disconnect() { this.outs.clear(); } }
class Fake {
  currentTime = 0; sampleRate = 8000; state = 'running'; destination = {}; srcs: any[] = []; decoded = 0;
  createGain() { const n = new N() as any; n.gain = new P(); n.gain.value = 1; return n; }
  createBiquadFilter() { const n = new N() as any; n.frequency = new P(); n.Q = new P(); n.gain = new P(); return n; }
  createDynamicsCompressor() { const n = new N() as any; for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new P(); return n; }
  createWaveShaper() { return new N() as any; }
  createBuffer(_c: number, len: number) { const d = new Float32Array(len); return { getChannelData: () => d }; }
  createBufferSource() { const n = new N() as any; n.start = (t: number, off: number) => { n.t = t; n.off = off; this.srcs.push(n); }; n.stop = (t: number) => { n.stopAt = t; }; return n; }
  async decodeAudioData() { this.decoded++; const d = new Float32Array(8000); d.fill(0.3, 80); return { duration: 62, sampleRate: 8000, getChannelData: () => d }; }
}
const entries = { meadow: { file: 'music_meadow.m4a', loopS: 60, xfadeS: 2 }, boss: { file: 'music_boss.m4a', loopS: 59.2, xfadeS: 2 } };
const fetched: string[] = [];
const fetcher = (async (u: string) => { fetched.push(u); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; }) as unknown as typeof fetch;
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('stage music', () => {
  it('off by default; the remembered switch or ?music= turns it on', () => {
    expect(musicWanted('', null)).toBe(false); expect(musicWanted('', '1')).toBe(true); expect(musicWanted('?music=0', '1')).toBe(false); expect(musicWanted('?music=1', null)).toBe(true);
    expect(musicFor('frost', false)).toBe('frost'); expect(musicFor('frost', true)).toBe('boss');
  });
  it('switched off: nothing is fetched or played', async () => {
    const c = new Fake(), bus = laneBus(c as unknown as BaseAudioContext, c.createGain()), m = new Music(() => entries, () => './sfx/', fetcher, '');
    fetched.length = 0; m.update(bus, 'meadow', 0); await flush(); expect(fetched).toEqual([]); expect(c.srcs).toEqual([]);
  });
  it('on: the stage track is fetched, then starts into the ambience side and fades in to its level', async () => {
    const c = new Fake(), bus = laneBus(c as unknown as BaseAudioContext, c.createGain()), m = new Music(() => entries, () => './sfx/', fetcher, '?music=1');
    fetched.length = 0; m.update(bus, 'meadow', 0); await flush(); await flush();
    expect(fetched).toEqual(['./sfx/music_meadow.m4a']); expect(c.srcs).toHaveLength(0);
    m.update(bus, 'meadow', 0.2); expect(m.playing).toBe('meadow'); expect(c.srcs).toHaveLength(1); expect(c.srcs[0].off).toBeCloseTo(80 / 8000);
    const trackGain = [...(c.srcs[0].outs as Set<any>)][0], track = [...trackGain.outs][0] as any;
    expect(track.outs.has(bus.amb)).toBe(true); expect(track.gain.ev).toContainEqual(['exp', MUSIC_LEVEL * 10 ** (MUSIC_TRIM_DB.meadow / 20), 0.2 + 2.5]);
  });
  it('every repeat starts one loop later and crosses over the previous one; the boss fight crossfades to the boss track', async () => {
    const c = new Fake(), bus = laneBus(c as unknown as BaseAudioContext, c.createGain()), m = new Music(() => entries, () => './sfx/', fetcher, '?music=1');
    m.update(bus, 'meadow', 0); await flush(); await flush(); m.update(bus, 'meadow', 0);
    m.update(bus, 'meadow', 30); expect(c.srcs).toHaveLength(1); // not yet
    m.update(bus, 'meadow', 59.3); expect(c.srcs).toHaveLength(2); expect(c.srcs[1].t).toBeCloseTo(60); expect(c.srcs[0].stopAt).toBeCloseTo(62.05);
    expect(m.stats.repeats).toBe(1);
    m.update(bus, 'boss', 70); await flush(); await flush(); m.update(bus, 'boss', 70.2);
    expect(m.playing).toBe('boss'); expect(c.srcs.at(-1).t).toBeCloseTo(70.2); expect(c.srcs[1].stopAt).toBeCloseTo(72.7);
  });
  it('switching it off fades the track out and stops its sources', async () => {
    const c = new Fake(), bus = laneBus(c as unknown as BaseAudioContext, c.createGain()), m = new Music(() => entries, () => './sfx/', fetcher, '?music=1');
    m.update(bus, 'meadow', 0); await flush(); await flush(); m.update(bus, 'meadow', 1);
    m.setOn(false); m.update(bus, 'meadow', 5); expect(m.playing).toBeNull(); expect(c.srcs[0].stopAt).toBeCloseTo(7.5);
  });
});
