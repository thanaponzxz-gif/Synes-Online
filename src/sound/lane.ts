// Sound lane in the game (owner 2026-12-04): rock / crystal / ice shatter sounds where ground blows land, and the stage's ambience bed.
// main.ts makes one SoundLane on the Sfx host and calls onRun (new world) and afterStep (after every sim step). It only reads the
// world: no sim change, no picture change. ?rocksfx=0 = no shatter sounds, ?amb=0 = no ambience.
// What fires a shatter sound: the same sim facts the rock VFX lane (lane/rock-vfx, src/render/rockBurstFx.ts) bursts on: an attack
// pulse of a ground-hitting skill, the knight's field spawn, a boss warning that really ran out (there before the step, gone after,
// its timer used up), a pillar the boss broke, and the boss stopping short (wall). All bursts of one step make one sound.
// Starts only after the first tap (the context is made by sfx.unlock), stops with the pause (sfx.suspend suspends the context),
// follows the sound switch (muted: the bed is stopped, nothing is scheduled), and ducks under every telegraph.
import type { SimEvent, World } from '../../shared/sim/world.ts';
import { TICK } from '../../shared/data/tuning.ts';
import { mulberry32 } from '../exp/sfxV2Plan.ts';
import {
  bedTargets, bossHits, combine, distGain, fieldHits, panOf, pillarHits, playerHits, rockPlan, SPRINKLE_PLAN, sprinkleRate, stageGeo, themeFor, wallHits,
  type BedTargets, type RockHit, type StageGeo, type TeleFact, type Theme,
} from './lanePlan.ts';
import { Bed, duckLane, laneBus, playPlan, type LaneBus } from './laneEngine.ts';
import { CueMapper, RealSfx, realWanted, soundCredit } from './realSfx.ts';
import { Music, musicPlan, campWeight, heldDistance, CAMP_ZONE, START_TRACK, type MusicWant } from './music.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { ultBlow } from '../render/ultBeat.ts';

export interface Host { ctx: AudioContext | null; master: GainNode | null; muted: boolean; /** set here once the real combat sounds are decoded */ realCombat?: boolean; /** which real sounds the build carries */ realIds?: ReadonlySet<string>; /** the UI tap (Sfx.tap): the real click replaces it */ tap?: () => void }
/** offline: QA renders only (an OfflineAudioContext stepped with suspend(t) reads 'suspended' while the lane schedules) */
export interface LaneOpts { look: () => string | null; camYaw: () => number; rock?: boolean; amb?: boolean; offline?: boolean; /** the real combat sounds (realSfx.ts); default: unless ?sfx=synth */ real?: boolean }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ------------------------------------------------------------------ DES-046 §4 / §6 ambience additions (CC0 400 Sounds Pack, ci.itch.io)
/** the added loops: ids in the manifest's music section (lazy, one file at a time), only in builds whose SYNES_SFX_DIR carries them
 *  (C:/SYNES_ASSETS/sfx/real-v03-cc0-amb); without them the bed is exactly as before */
export const AMB_LOOPS = { wind: 'amb_wind', stream: 'amb_stream', pot: 'amb_pot' } as const;
/** loop level into the ambience side (each file is peak-normalised like the music); trims per loop, set on the offline renders */
export const AMB_LEVEL = 0.05;
/** amb_wind +6: the offline render (docs/qa/evening-2026-12-07/audio.json, field, 2026-12-07) had the field 6.1 dB under the bed it
 *  replaces (-55.95 vs -49.86 dBFS), so the loop takes the synthesized wind's level; stream: not rendered yet (0); pot: an addition in the camp */
export const AMB_TRIM_DB: Readonly<Record<string, number>> = { amb_wind: 6, amb_stream: 0, amb_pot: 0 };
/** the camp pot (forest.ts puts it at (0.5, 0.45)): heard within 4 m of it (DES-046 §6) */
export const POT = { x: 0.5, z: 0.45, r: 4 } as const;
/** the light lumen touch once on coming back into the camp: the Kenney glass hit already mapped for the game (DES-046 §6) */
export const CAMP_CHIME = { id: 'glass', gain: 0.15 } as const; // team A review 2026-12-08: .35 -> .15 (0 if it still sounds like breaking glass)
/** team A review 2026-12-09 B3: silent (0) until the owner has heard .15 on an Android / iPhone speaker at 50 %; `?campchime=1` = the
 *  trial build's .15 (once on coming back into the camp; mute / pause / duck as before) */
export const campChimeGain = (search: string): number => (new URLSearchParams(search).get('campchime') === '1' ? CAMP_CHIME.gain : 0);
/** the one added loop for where the player is (DES-046 §4: at most one loop + one one-shot; §6: water only where water is) */
export function ambPick(theme: string, s: { boss: boolean; atPot: boolean; nearStream: boolean }): string | null {
  if (s.boss) return null; // the camp / field loops stop once the boss fight starts (the bed's tension takes over)
  if (s.atPot) return AMB_LOOPS.pot;
  if (theme === 'windleaf' && s.nearStream) return AMB_LOOPS.stream;
  return AMB_LOOPS.wind;
}
/** the stream loop starts at this much of the bed's water target and stops under the lower one (no flip-flop) */
const STREAM_ON = 0.3, STREAM_OFF = 0.18;
/** a live tick for the music / loops between sim steps (start screen, loading, result card) */
const TICK_MS = 250;
/** the bed is re-aimed every this many sim steps (5 Hz), and at once on a boss event */
const BED_EVERY = 6;

export class SoundLane {
  readonly o: Required<LaneOpts>;
  theme: Theme = 'meadow'; geo: StageGeo | null = null; bed: Bed | null = null; last: BedTargets | null = null;
  /** QA: what the lane did (shatter sounds by size, sprinkles by kind, ducks) */
  qa = { rocks: 0, rockBig: 0, dust: 0, sprinkles: {} as Record<string, number>, ducks: 0, skippedPaused: 0 };
  private host: Host; private teles = new Map<number, { left: number; fact: TeleFact }>();
  private steps = 0; private seed = 1; private rnd = mulberry32(1); private next: Record<string, number> = {};
  private lastRock = -9; private lastDust = -9;
  /** the real combat sounds (owner 2026-12-05): files only in builds made with SYNES_SFX_DIR */
  readonly real = new RealSfx(); private cues = new CueMapper();
  /** optional stage music (off by default; the pause-menu switch), from the same manifest */
  readonly music = new Music(() => this.real.music, () => this.real.base);
  /** DES-046 §6: the added ambience loop (one at a time, equal-power 3 s crossfades); always on when the build has the files */
  readonly amb = new Music(() => this.real.music, () => this.real.base, undefined, '', { level: AMB_LEVEL, trimDb: AMB_TRIM_DB, fade: CAMP_ZONE.fadeS, on: true, eqPower: true });
  /** DES-046 §5: what the music should play now (the start tap sets the start track; every sim step after that) */
  private want: MusicWant = { id: START_TRACK, db: 0 }; private wantAmb: string | null = null;
  private campHeld = Infinity; private potHeld = Infinity; private chimeArmed = false; private nearStream = false;
  /** B3: the camp chime's gain (0 = not played) */
  private chimeGain = 0;
  private ticker: ReturnType<typeof setInterval> | null = null;
  constructor(host: Host, o: LaneOpts) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
    this.host = host; this.o = { rock: q.get('rocksfx') !== '0', amb: q.get('amb') !== '0', offline: false, real: realWanted(q.toString()), ...o };
    if (!this.o.real) this.real.state = 'none';
    this.chimeGain = campChimeGain(q.toString());
  }
  /** fetch the real sounds' files (main.ts calls it once the start button is ready, so nothing slows the loading screen) */
  prefetch(base = './sfx/') { if (this.o.real) void this.real.fetchAll(base).then((ok) => { if (ok) this.musicSwitch(); }); }
  /** the build has music: show the pause-menu switch (index.html #row-music) and follow it */
  private musicSwitch() {
    if (typeof document === 'undefined' || !Object.keys(this.real.music).length) return;
    const row = document.getElementById('row-music'), chk = document.getElementById('chk-music') as HTMLInputElement | null;
    if (!row || !chk) return;
    row.hidden = false; chk.checked = this.music.on;
    chk.addEventListener('change', () => this.music.setOn(chk.checked));
  }
  private bus(): LaneBus | null { const c = this.host.ctx, m = this.host.master; return c && m ? laneBus(c, m) : null; }
  /** DES-046 §5: the start tap (a user gesture): the start / loading screen plays the start track if the music is on; the stage-1 camp
   *  goes on with the same file (no restart). Called by main.ts right after sfx.unlock(). */
  startMusic() { this.want = { id: START_TRACK, db: 0 }; this.ensureTick(); this.soundTick(); }
  private ensureTick() { if (!this.ticker && !this.o.offline && typeof setInterval !== 'undefined') this.ticker = setInterval(() => this.soundTick(), TICK_MS); }
  /** keep the music and the added loop where they should be (also between sim steps: loads finish, the result card, the loading screen) */
  private soundTick() {
    const c = this.host.ctx, bus = this.bus(); if (!c || !bus) return;
    if (this.host.muted) { this.music.stop(c.currentTime); this.amb.stop(c.currentTime); return; } // the sound switch: nothing plays
    if (c.state !== 'running' && !this.o.offline) return; // paused / tab away (sfx.suspend): picks up where it was on resume
    if (!Object.keys(this.real.music).length) return; // this build carries no music / loops
    const now = c.currentTime;
    this.music.update(bus, this.want.id, now, this.want.db);
    const amb = this.o.amb && this.wantAmb && (!this.o.offline || this.amb.has(this.wantAmb)) ? this.wantAmb : null; // offline QA renders: only loops loaded ahead (deterministic)
    if (amb) this.amb.update(bus, amb, now); else this.amb.fadeOut(now);
  }

  /** a new world: its stage decides the bed; boss warnings of the old world are forgotten */
  onRun(w: World) {
    this.teles.clear(); this.steps = 0; this.seed = (w.seed >>> 0) || 1; this.rnd = mulberry32(this.seed); this.next = {};
    const theme = themeFor(w.ruleset);
    if (this.bed && this.bed.theme !== theme) { this.bed.stop(); this.bed = null; }
    this.theme = theme; this.geo = stageGeo(w.level, theme);
    this.campHeld = Infinity; this.potHeld = Infinity; this.chimeArmed = false; this.nearStream = false;
  }
  /** DES-046 §4: the stage-1 camp (DES-044, a 'camp' circle at (0, 0) of the ninja meadow level): its centre, else null */
  private camp(w: World) { if (w.level.id !== NINJA_LEVEL.id) return null; const s = w.level.walkable.find((x) => x.id === 'camp'); return s?.type === 'circle' ? s : null; }
  /** DES-046 §4-6: the music cue + level and the added loop for this moment, and the camp chime (needs the real sounds decoded) */
  private plan(w: World, bus: LaneBus, now: number) {
    const camp = this.camp(w), p = w.player, boss = w.bossStarted && w.boss.alive && !w.victory;
    if (camp) {
      this.campHeld = heldDistance(this.campHeld, Math.hypot(p.x - camp.x, p.z - camp.z));
      this.potHeld = heldDistance(this.potHeld, Math.hypot(p.x - POT.x, p.z - POT.z));
      if (this.campHeld >= CAMP_ZONE.far) this.chimeArmed = true; // out in the field: the next walk back in gets the chime
      else if (this.chimeArmed && this.campHeld <= CAMP_ZONE.near && !w.bossStarted && this.real.state === 'ready' && !this.host.muted) {
        this.chimeArmed = false; if (this.chimeGain > 0) this.real.play(bus, { id: CAMP_CHIME.id, gain: this.chimeGain }, now + 0.01);
      }
    }
    const water = this.last?.water ?? 0; this.nearStream = this.nearStream ? water > STREAM_OFF : water >= STREAM_ON;
    this.want = musicPlan(this.theme, { bossFight: boss, victory: w.victory, down: !!w.ps?.down, camp: camp && !w.bossStarted ? campWeight(this.campHeld) : 0 });
    this.wantAmb = w.victory ? null : ambPick(this.theme, { boss: w.bossStarted && !w.victory, atPot: !!camp && !w.bossStarted && this.potHeld <= POT.r, nearStream: this.nearStream });
  }

  afterStep(w: World, evts: readonly SimEvent[]) {
    const hits: RockHit[] = [], boss = w.boss; let bossHit = false, bossEvt = false, warnMs = 0;
    for (const e of evts) {
      if (e.t === 'attack-pulse') hits.push(...playerHits(this.o.look(), e.beats === undefined ? e : { ...e, pulseIndex: ultBlow(e.pulseIndex, e.beats) }));
      else if (e.t === 'field-spawn') hits.push(...fieldHits(this.o.look(), e.x, e.z));
      else if (e.t === 'pillar-break') { const p = w.pillars[e.i]; if (p) { hits.push(...pillarHits(p.x, p.z)); bossHit = true; } }
      else if (e.t === 'stun' && e.id === boss.id && !e.long) { hits.push(...wallHits(boss.x, boss.z, boss.fx, boss.fz, boss.r)); bossHit = true; }
      else if (e.t === 'telegraph') { const t = w.tele.find((x) => x.id === e.id); if (t) warnMs = Math.max(warnMs, 380, t.t * 1000); }
      else if (e.t === 'respawn') this.teles.clear();
      if (e.t === 'boss-start' || e.t === 'boss-phase' || e.t === 'victory' || e.t === 'respawn') bossEvt = true;
    }
    // boss blows that landed: there before this step, gone after it, timer used up (the rule of src/boss/bossClock.ts)
    const seen = new Set<number>();
    for (const t of w.tele) { if (t.owner !== boss.id) continue; seen.add(t.id); this.teles.set(t.id, { left: t.t, fact: { atk: t.atk.id, x: t.x, z: t.z, r: t.r, ri: t.ri } }); }
    for (const [id, tr] of this.teles) {
      if (seen.has(id)) continue; this.teles.delete(id);
      if (tr.left - TICK <= 1e-9 && boss.alive) { const b = bossHits(tr.fact, boss.r); if (b.length) { hits.push(...b); bossHit = true; } }
    }
    this.steps++;
    const c = this.host.ctx, bus = this.bus();
    if (!c || !bus) return; // before the first tap
    if (this.host.muted) { if (this.bed) { this.bed.stop(c.currentTime, 0.05); this.bed = null; } this.music.stop(c.currentTime); return; }
    if (this.real.state === 'fetched') void this.real.decode(c).then((ok) => { if (ok) this.realReady(); }); // the first tap made the context
    if (c.state !== 'running' && !this.o.offline) { this.qa.skippedPaused++; return; } // paused (suspended): nothing is scheduled
    const now = c.currentTime;
    if (this.real.state === 'ready') this.playReal(bus, w, evts, now);
    if (warnMs) { duckLane(bus, warnMs, now); this.qa.ducks++; }
    if (this.o.rock && hits.length) this.rock(bus, w, hits, bossHit, now);
    if (this.o.amb && this.geo && (bossEvt || this.steps % BED_EVERY === 1)) this.ambience(bus, w, now, bossEvt);
    if (bossEvt || this.steps % BED_EVERY === 1) { this.plan(w, bus, now); this.ensureTick(); if (this.real.state === 'ready') this.soundTick(); }
  }

  /** the real sounds are in: the synthesized combat sounds stand down (main.ts / ninjaFx.ts read host.realCombat), the credits say whose */
  private realReady() {
    this.host.realIds = this.real.ids(); this.host.realCombat = true;
    const p = typeof document !== 'undefined' ? document.getElementById('credit-sound') : null;
    if (p) p.textContent = soundCredit(this.real.packs);
    // the UI tap: the real click (Kenney Interface, CC0) instead of the synthesized one
    const prev = this.host.tap?.bind(this.host);
    if (prev && this.real.has('ui_tap')) this.host.tap = () => { const c = this.host.ctx, b = this.bus(); if (!c || !b || this.host.muted || !this.real.play(b, { id: 'ui_tap', gain: 1 }, c.currentTime)) prev(); };
  }
  private playReal(bus: LaneBus, w: World, evts: readonly SimEvent[], now: number) {
    const p = w.player, yaw = this.o.camYaw();
    for (const cue of this.cues.map(evts, this.o.look(), w.tick)) {
      const dx = (cue.x ?? p.x) - p.x, dz = (cue.z ?? p.z) - p.z;
      this.real.play(bus, cue, now + 0.005, cue.x === undefined ? 0 : panOf(dx, dz, yaw) * 0.6, distGain(Math.hypot(dx, dz)));
    }
  }

  private rock(bus: LaneBus, w: World, hits: RockHit[], boss: boolean, now: number) {
    const im = combine(hits, this.theme === 'frost', boss); if (!im) return;
    if (!im.chunks ? now - this.lastDust < 0.12 : now - this.lastRock < 0.045) return; // storm pulses: one dust sound per 120 ms at most
    if (im.chunks) this.lastRock = now; else this.lastDust = now;
    const p = w.player, dx = im.x - p.x, dz = im.z - p.z;
    playPlan(bus, 'fx', rockPlan(im, w.tick), now + 0.005, { gain: distGain(Math.hypot(dx, dz)), pan: panOf(dx, dz, this.o.camYaw()), tag: 'rock' });
    if (!im.chunks) this.qa.dust++; else { this.qa.rocks++; if (im.size > 0.75) this.qa.rockBig++; }
  }

  private ambience(bus: LaneBus, w: World, now: number, quick: boolean) {
    if (!this.bed) { this.bed = new Bed(bus, this.theme); this.bed.start(now); }
    const t = bedTargets(this.theme, this.geo!, { x: w.player.x, z: w.player.z }, { started: w.bossStarted, phase: w.phase, alive: w.boss.alive, victory: w.victory });
    this.last = t;
    // DES-046 §6: a real loop that is playing stands in for its bed layer (the voice count stays), so the synthesized one steps back
    const real = this.amb.playing, bed = { ...t, wind: real === AMB_LOOPS.wind ? 0 : t.wind, water: real === AMB_LOOPS.stream ? 0 : t.water };
    this.bed.set(bed, now, quick ? 0.35 : 0.6);
    for (const s of this.bed.spec.sprinkles) {
      const rate = sprinkleRate(s.kind, t, !!s.calm), gap = () => lerp(s.gap[0], s.gap[1], this.rnd()) / Math.max(0.15, rate);
      if (this.next[s.kind] === undefined) this.next[s.kind] = now + gap();
      if (rate < 0.02) { this.next[s.kind] = Math.max(this.next[s.kind], now + s.gap[0]); continue; }
      if (now < this.next[s.kind]) continue;
      this.next[s.kind] = now + gap();
      const r = playPlan(bus, 'amb', SPRINKLE_PLAN[s.kind](this.rnd, s.level), now + 0.02, { pan: lerp(-0.6, 0.6, this.rnd()), tag: s.kind });
      if (r.scheduled) this.qa.sprinkles[s.kind] = (this.qa.sprinkles[s.kind] ?? 0) + 1;
    }
  }

  /** QA: the lane's live numbers */
  report() { const b = this.host.ctx ? this.bus() : null; return { theme: this.theme, bed: !!this.bed?.running, bedSources: this.bed?.sourceCount ?? 0, targets: this.last, stats: b ? { ...b.stats, active: b.active.length } : null, qa: this.qa, real: { state: this.real.state, version: this.real.version, ...this.real.stats, combat: !!this.host.realCombat },
    music: { on: this.music.on, want: this.want, playing: this.music.playing, db: this.music.db, voices: this.music.voices, ...this.music.stats },
    amb: { want: this.wantAmb, playing: this.amb.playing, voices: this.amb.voices, ...this.amb.stats }, camp: { d: this.campHeld, pot: this.potHeld, armed: this.chimeArmed } }; }
}
