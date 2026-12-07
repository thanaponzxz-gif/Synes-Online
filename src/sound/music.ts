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

// ------------------------------------------------------------------ DES-046 §4-5 music map (team A, owner approved 2026-12-07)
/** DES-046 §4: the stage-1 camp's sound zone, measured from the camp's centre (DES-044, (0, 0)): camp up to `near`, field from `far`,
 *  a smooth blend between; the distance used moves only after the player moved `hyst` from it (no flip-flop at an edge); level glides `fadeS` */
export const CAMP_ZONE = { near: 4, far: 8, hyst: 1, fadeS: 3 } as const;
/** DES-046 §5: the camp plays Peaceful Village 3 dB over the field ("leaving the camp: the same file, no restart, 3 dB down") */
export const CAMP_DB = 3;
/** DES-046 §5: on a defeat the stage's own track, 6 dB down (no celebration cue) */
export const DEFEAT_DB = -6;
/** the track the start screen (after the tap) and the loading screen play, and the stage-1 camp goes on with it (DES-046 §5) */
export const START_TRACK = 'meadow';
export interface MusicWant { id: string; db: number }
export interface MusicMoment { bossFight: boolean; victory: boolean; down: boolean; /** 0 field … 1 camp (stage 1 only, else 0) */ camp: number }
/** DES-046 §5 table: start / loading and the stage-1 camp + meadow = Peaceful Village (meadow), frost = Hidden Cavern, windleaf = Spirits
 *  Forest, every boss = Battle Theme I, a win goes back to Peaceful Village, a defeat keeps the stage's track 6 dB down */
export function musicPlan(theme: string, m: MusicMoment): MusicWant {
  if (m.victory) return { id: START_TRACK, db: 0 };
  if (m.down) return { id: theme, db: DEFEAT_DB };
  if (m.bossFight) return { id: 'boss', db: 0 };
  return { id: theme, db: theme === START_TRACK ? CAMP_DB * m.camp : 0 };
}
/** the camp weight for a distance from the camp's centre: 1 inside `near`, 0 beyond `far`, smooth between */
export function campWeight(d: number) { const k = Math.max(0, Math.min(1, (CAMP_ZONE.far - d) / (CAMP_ZONE.far - CAMP_ZONE.near))); return k * k * (3 - 2 * k); }
/** hysteresis on the distance: the value used follows the real one only once it moved `hyst` metres (or reached either end of the band) */
export function heldDistance(held: number, d: number) { return !Number.isFinite(held) || Math.abs(d - held) >= CAMP_ZONE.hyst ? d : held; }
const KEY = 'synes.music';
/** ?music=1|0 wins, else the remembered switch, else off */
export function musicWanted(search: string, stored: string | null): boolean { const q = new URLSearchParams(search).get('music'); return q === '1' ? true : q === '0' ? false : stored === '1'; }

interface Playing { ctx: BaseAudioContext; id: string; db: number; g: GainNode; srcs: Set<AudioBufferSourceNode>; next: number; lead: number; last: { src: AudioBufferSourceNode; g: GainNode } | null }
/** a second player on the same code (DES-046 §6 ambience loops): its own level / trims / fade, always on, an equal-power crossfade */
export interface LoopOpts { level: number; trimDb: Readonly<Record<string, number>>; fade: number; on: boolean; eqPower: boolean }
export class Music {
  on: boolean;
  readonly stats = { started: 0, repeats: 0, fetched: 0, bytes: 0, maxVoices: 0 };
  private bufs = new Map<string, { b: AudioBuffer; lead: number }>(); private loading = new Set<string>(); private cur: Playing | null = null;
  /** the track fading out (one at most: a second switch inside a fade cuts the older one, DES-046 §4 "at most 2 voices during a fade") */
  private fading: Playing | null = null;
  private entries: () => Record<string, MusicEntry>; private base: () => string; private fetcher: typeof fetch;
  private o: LoopOpts;
  constructor(entries: () => Record<string, MusicEntry>, base: () => string, fetcher: typeof fetch = (...a) => fetch(...a), search = typeof location !== 'undefined' ? location.search : '', opts?: Partial<LoopOpts>) {
    this.entries = entries; this.base = base; this.fetcher = fetcher;
    this.o = { level: MUSIC_LEVEL, trimDb: MUSIC_TRIM_DB, fade: MUSIC_FADE, on: false, eqPower: false, ...opts };
    let stored: string | null = null; try { stored = localStorage.getItem(KEY); } catch { /* private mode */ }
    this.on = opts?.on ?? musicWanted(search, stored);
  }
  get playing() { return this.cur?.id ?? null; }
  /** the file of this id is decoded (ready to start at once) */
  has(id: string) { return this.bufs.has(id); }
  /** QA: sources playing now (every repeat of the playing track and of the one fading out) */
  get voices() { return (this.cur?.srcs.size ?? 0) + (this.fading?.srcs.size ?? 0); }
  /** QA: the level offset (dB) the playing track is at */
  get db() { return this.cur?.db ?? 0; }
  setOn(on: boolean) { this.on = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ } }
  private level(id: string, db: number) { return this.o.level * 10 ** (((this.o.trimDb[id] ?? 0) + db) / 20); }
  /** called a few times a second while the game runs; `db`: a level offset that glides over CAMP_ZONE.fadeS without a restart (DES-046 §5) */
  update(bus: LaneBus, want: string, now: number, db = 0) {
    const e = this.on ? this.entries()[want] : undefined;
    if (!e) { this.fadeOut(now); return; }
    const ready = this.bufs.get(want);
    if (!ready) { void this.load(bus.ctx, want, e); return; } // starts on a later update once it is decoded
    if (this.cur?.id !== want) { this.fadeOut(now); this.start(bus, want, ready, e, now, db); }
    else if (Math.abs(this.cur.db - db) > 0.05) { // same file, a new level: glide there (camp <-> field), no restart
      const g = this.cur.g.gain; this.cur.db = db;
      g.cancelScheduledValues(now); g.setValueAtTime(Math.max(FLOOR, g.value), now); g.setTargetAtTime(this.level(want, db), now, CAMP_ZONE.fadeS / 3);
    }
    this.keepLooping(e, now);
    this.stats.maxVoices = Math.max(this.stats.maxVoices, this.voices);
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
  private start(bus: LaneBus, id: string, s: { b: AudioBuffer; lead: number }, e: MusicEntry, now: number, db = 0) {
    const g = bus.ctx.createGain(), lv = this.level(id, db);
    if (this.o.eqPower) { g.gain.setValueAtTime(0, now); eqRamp(g.gain, eqCurve(lv, true, 9), now, this.o.fade); }
    else { g.gain.setValueAtTime(FLOOR, now); g.gain.exponentialRampToValueAtTime(lv, now + this.o.fade); }
    g.connect(bus.amb);
    this.cur = { ctx: bus.ctx, id, db, g, srcs: new Set(), next: now + e.loopS, lead: s.lead, last: null };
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
  fadeOut(now: number, s = this.o.fade) {
    const p = this.cur; if (!p) return; this.cur = null;
    if (this.fading) this.cut(this.fading, now); // a third track never sounds: the older fade ends at once
    this.fading = p;
    const g = p.g.gain, v = Math.max(FLOOR, g.value);
    g.cancelScheduledValues(now);
    if (this.o.eqPower && s > 0.1) { g.setValueAtTime(v, now); eqRamp(g, eqCurve(v, false, 9), now, s); }
    else g.setTargetAtTime(FLOOR, now, s / 4);
    for (const src of p.srcs) { try { src.stop(src === p.last?.src ? now + s : now + 0.05); } catch { /* already stopped */ } } // a loop crossover in progress: only the newer repeat fades
    setTimeout(() => { p.g.disconnect(); if (this.fading === p) this.fading = null; }, (s + 0.5) * 1000);
  }
  private cut(p: Playing, now: number) {
    const g = p.g.gain; g.cancelScheduledValues(now); g.setValueAtTime(Math.max(FLOOR, g.value), now); g.linearRampToValueAtTime(0, now + 0.05);
    for (const src of p.srcs) { try { src.stop(now + 0.06); } catch { /* already stopped */ } }
    if (this.fading === p) this.fading = null;
  }
  /** at once (the sound switch went off) */
  stop(now: number) { this.fadeOut(now, 0.05); }
}

/** an equal-power fade (DES-046 §4): sin from 0 up to `level`, or cos from `level` down to 0, `n` points */
export function eqCurve(level: number, up: boolean, n = 32): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = i / (n - 1); out[i] = level * (up ? Math.sin((k * Math.PI) / 2) : Math.cos((k * Math.PI) / 2)); }
  return out;
}
/** the curve as linear ramps (setValueCurveAtTime throws when it overlaps another event; ramps cancel cleanly) */
function eqRamp(p: AudioParam, c: Float32Array, at: number, dur: number) { for (let i = 1; i < c.length; i++) p.linearRampToValueAtTime(c[i], at + (dur * i) / (c.length - 1)); }
