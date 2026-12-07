// Optional stage music (owner 2026-12-05 via PM: a quiet bed under the ambience; HydroGene "28 High Quality 16-bit RPG Music", CC0).
// OFF by default: the switch "เพลงประกอบ (ทดลอง)" in the pause menu (remembered), ?music=1 / ?music=0 for QA. A track is fetched
// only when the music is on and its stage (or the boss fight) needs it, so nothing slows the loading screen and no data is spent
// while it is off. It plays into the lane bus's ambience side: ducked (x0.3) and warn-band cut under every warning, like the bed.
// Each file carries `xfadeS` seconds past its loop: every repeat starts `loopS` after the last and the two cross over those seconds,
// so a few ms of decoder offset never clicks. Stage <-> boss: a 2.5 s crossfade.
import type { LaneBus } from './laneEngine.ts';
import type { MusicEntry } from './realSfx.ts';

/** music level into the ambience side (tuned on the offline renders: under the bed, docs/qa/sfx-real) */
export const MUSIC_LEVEL = 0.02;
/** per-track trim (dB) so every track sits ~3 dB under its stage's bed (renders 2026-12-05: meadow was 8.5 dB under, frost level with it) */
export const MUSIC_TRIM_DB: Readonly<Record<string, number>> = { meadow: 5, windleaf: 4, frost: -2.5, boss: 3.5 };
export const MUSIC_FADE = 2.5;
const FLOOR = 0.0001;
/** which track: the boss fight's, else the stage theme's (meadow / frost / windleaf) */
export const musicFor = (theme: string, bossFight: boolean) => (bossFight ? 'boss' : theme);
const KEY = 'synes.music';
/** ?music=1|0 wins, else the remembered switch, else off */
export function musicWanted(search: string, stored: string | null): boolean { const q = new URLSearchParams(search).get('music'); return q === '1' ? true : q === '0' ? false : stored === '1'; }

interface Playing { ctx: BaseAudioContext; id: string; g: GainNode; srcs: Set<AudioBufferSourceNode>; next: number; lead: number; last: { src: AudioBufferSourceNode; g: GainNode } | null }
export class Music {
  on: boolean;
  readonly stats = { started: 0, repeats: 0, fetched: 0, bytes: 0 };
  private bufs = new Map<string, { b: AudioBuffer; lead: number }>(); private loading = new Set<string>(); private cur: Playing | null = null;
  private entries: () => Record<string, MusicEntry>; private base: () => string; private fetcher: typeof fetch;
  constructor(entries: () => Record<string, MusicEntry>, base: () => string, fetcher: typeof fetch = (...a) => fetch(...a), search = typeof location !== 'undefined' ? location.search : '') {
    this.entries = entries; this.base = base; this.fetcher = fetcher;
    let stored: string | null = null; try { stored = localStorage.getItem(KEY); } catch { /* private mode */ }
    this.on = musicWanted(search, stored);
  }
  get playing() { return this.cur?.id ?? null; }
  setOn(on: boolean) { this.on = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ } }
  /** called a few times a second while the game runs */
  update(bus: LaneBus, want: string, now: number) {
    const e = this.on ? this.entries()[want] : undefined;
    if (!e) { this.fadeOut(now); return; }
    const ready = this.bufs.get(want);
    if (!ready) { void this.load(bus.ctx, want, e); return; } // starts on a later update once it is decoded
    if (this.cur?.id !== want) { this.fadeOut(now); this.start(bus, want, ready, e, now); }
    this.keepLooping(e, now);
  }
  private async load(ctx: BaseAudioContext, id: string, e: MusicEntry) {
    if (this.loading.has(id)) return; this.loading.add(id);
    try {
      const a = await (await this.fetcher(this.base() + e.file)).arrayBuffer(); this.stats.fetched++; this.stats.bytes += a.byteLength;
      const b = await ctx.decodeAudioData(a), d = b.getChannelData(0);
      let lead = 0; const cap = Math.min(d.length, Math.floor(b.sampleRate * 0.05)); while (lead < cap && Math.abs(d[lead]) < 1e-3) lead++;
      this.bufs.set(id, { b, lead: lead / b.sampleRate });
    } catch { /* no file / cannot decode: stays silent */ }
  }
  private start(bus: LaneBus, id: string, s: { b: AudioBuffer; lead: number }, e: MusicEntry, now: number) {
    const g = bus.ctx.createGain(), lv = MUSIC_LEVEL * 10 ** ((MUSIC_TRIM_DB[id] ?? 0) / 20);
    g.gain.setValueAtTime(FLOOR, now); g.gain.exponentialRampToValueAtTime(lv, now + MUSIC_FADE); g.connect(bus.amb);
    this.cur = { ctx: bus.ctx, id, g, srcs: new Set(), next: now + e.loopS, lead: s.lead, last: null };
    this.cur.last = this.voice(s.b, now, 1); this.stats.started++;
  }
  /** one repeat: its own gain (for the crossover), into the track's gain; disconnected when it ends */
  private voice(b: AudioBuffer, at: number, from: number) {
    const p = this.cur!, ctx = p.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; g.gain.value = from; src.connect(g); g.connect(p.g); p.srcs.add(src);
    src.onended = () => { src.disconnect(); g.disconnect(); p.srcs.delete(src); };
    src.start(at, p.lead); return { src, g };
  }
  private keepLooping(e: MusicEntry, now: number) {
    const p = this.cur; if (!p || now < p.next - 1) return; // schedule each repeat ~1 s ahead
    const b = this.bufs.get(p.id)!.b, at = p.next, x = Math.max(0.05, e.xfadeS);
    const old = p.last; if (old) { old.g.gain.setValueAtTime(1, at); old.g.gain.linearRampToValueAtTime(0, at + x); old.src.stop(at + x + 0.05); }
    const nw = this.voice(b, at, 0); nw.g.gain.setValueAtTime(0, at); nw.g.gain.linearRampToValueAtTime(1, at + x);
    p.last = nw; p.next = at + e.loopS; this.stats.repeats++;
  }
  /** fade the playing track out and let go of it */
  fadeOut(now: number, s = MUSIC_FADE) {
    const p = this.cur; if (!p) return; this.cur = null;
    p.g.gain.cancelScheduledValues(now); p.g.gain.setTargetAtTime(FLOOR, now, s / 4);
    for (const src of p.srcs) { try { src.stop(now + s); } catch { /* already stopped */ } }
    setTimeout(() => p.g.disconnect(), (s + 0.5) * 1000);
  }
  /** at once (the sound switch went off) */
  stop(now: number) { this.fadeOut(now, 0.05); }
}
