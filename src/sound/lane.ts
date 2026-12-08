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
import { swapNoteSounds, type NoteHost } from './noteSwap.ts';
import {
  bedTargets, bossHits, combine, distGain, fieldHits, panOf, pillarHits, playerHits, rockGlassGain, rockPlan, SPRINKLE_PLAN, sprinkleRate, stageGeo, STORM_ROCK_GAIN, themeFor, wallHits,
  type BedTargets, type RockHit, type StageGeo, type TeleFact, type Theme,
} from './lanePlan.ts';
import { Bed, duckLane, laneBus, playPlan, type LaneBus } from './laneEngine.ts';
import { CueMapper, RealSfx, realWanted, soundCredit } from './realSfx.ts';
import { Music, musicFor } from './music.ts';

export interface Host { ctx: AudioContext | null; master: GainNode | null; muted: boolean; /** set here once the real combat sounds are decoded */ realCombat?: boolean; /** which real sounds the build carries */ realIds?: ReadonlySet<string>; /** the UI tap (Sfx.tap): the real click replaces it */ tap?: () => void }
/** offline: QA renders only (an OfflineAudioContext stepped with suspend(t) reads 'suspended' while the lane schedules) */
export interface LaneOpts { look: () => string | null; camYaw: () => number; rock?: boolean; amb?: boolean; offline?: boolean; /** the real combat sounds (realSfx.ts); default: unless ?sfx=synth */ real?: boolean }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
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
  constructor(host: Host, o: LaneOpts) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
    this.host = host; this.o = { rock: q.get('rocksfx') !== '0', amb: q.get('amb') !== '0', offline: false, real: realWanted(q.toString()), ...o };
    if (!this.o.real) this.real.state = 'none';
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

  /** a new world: its stage decides the bed; boss warnings of the old world are forgotten */
  onRun(w: World) {
    this.teles.clear(); this.steps = 0; this.seed = (w.seed >>> 0) || 1; this.rnd = mulberry32(this.seed); this.next = {};
    const theme = themeFor(w.ruleset);
    if (this.bed && this.bed.theme !== theme) { this.bed.stop(); this.bed = null; }
    this.theme = theme; this.geo = stageGeo(w.level, theme);
  }

  afterStep(w: World, evts: readonly SimEvent[]) {
    const hits: RockHit[] = [], boss = w.boss; let bossHit = false, bossEvt = false, warnMs = 0, storm = 0;
    for (const e of evts) {
      if (e.t === 'attack-pulse') { const h = playerHits(this.o.look(), e); hits.push(...h); if (e.kind === 'chime_storm') storm += h.length; }
      else if (e.t === 'field-spawn') { const h = fieldHits(this.o.look(), e.x, e.z); hits.push(...h); storm += h.length; }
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
    if (warnMs) { duckLane(bus, warnMs, now, w.bossStarted && boss.alive && !w.victory); this.qa.ducks++; }
    if (this.o.rock && hits.length) this.rock(bus, w, hits, bossHit, now, storm === hits.length ? STORM_ROCK_GAIN : 1);
    if (this.o.amb && this.geo && (bossEvt || this.steps % BED_EVERY === 1)) this.ambience(bus, w, now, bossEvt);
    if (this.real.state === 'ready' && (bossEvt || this.steps % BED_EVERY === 1)) this.music.update(bus, musicFor(this.theme, w.bossStarted && w.boss.alive && !w.victory), now);
  }

  /** the real sounds are in: the synthesized combat sounds stand down (main.ts / ninjaFx.ts read host.realCombat), the credits say whose */
  private realReady() {
    this.host.realIds = this.real.ids(); this.host.realCombat = true;
    const p = typeof document !== 'undefined' ? document.getElementById('credit-sound') : null;
    if (p) p.textContent = soundCredit(this.real.packs);
    // the UI tap: the real click (Kenney Interface, CC0) instead of the synthesized one
    const prev = this.host.tap?.bind(this.host);
    if (prev && this.real.has('ui_tap')) this.host.tap = () => { const c = this.host.ctx, b = this.bus(); if (!c || !b || this.host.muted || !this.real.play(b, { id: 'ui_tap', gain: 1 }, c.currentTime)) prev(); };
    swapNoteSounds(this.host as Host & NoteHost, this.real, () => this.bus()); // the drink / gate / stun: the set's files (team A owner-fixes §5)
  }
  private playReal(bus: LaneBus, w: World, evts: readonly SimEvent[], now: number) {
    const p = w.player, yaw = this.o.camYaw();
    for (const cue of this.cues.map(evts, this.o.look(), w.tick)) {
      const dx = (cue.x ?? p.x) - p.x, dz = (cue.z ?? p.z) - p.z;
      this.real.play(bus, cue, now + 0.005, cue.x === undefined ? 0 : panOf(dx, dz, yaw) * 0.6, distGain(Math.hypot(dx, dz)));
    }
  }

  /** gain: STORM_ROCK_GAIN when every hit of this step is skill 3's (the storm) */
  private rock(bus: LaneBus, w: World, hits: RockHit[], boss: boolean, now: number, gain = 1) {
    const im = combine(hits, this.theme === 'frost', boss); if (!im) return;
    if (!im.chunks ? now - this.lastDust < 0.12 : now - this.lastRock < 0.045) return; // storm pulses: one dust sound per 120 ms at most
    if (im.chunks) this.lastRock = now; else this.lastDust = now;
    const p = w.player, dx = im.x - p.x, dz = im.z - p.z;
    playPlan(bus, 'fx', rockPlan(im, w.tick), now + 0.005, { gain: gain * distGain(Math.hypot(dx, dz)), pan: panOf(dx, dz, this.o.camYaw()), tag: 'rock' });
    const glass = rockGlassGain(im); // the recorded glass of a crystal / ice break (team A owner-fixes §5 row 1); no file = no glass
    if (glass > 0 && this.real.state === 'ready') this.real.play(bus, { id: 'rock_glass', gain: glass * gain }, now + 0.005, panOf(dx, dz, this.o.camYaw()) * 0.6, distGain(Math.hypot(dx, dz)));
    if (!im.chunks) this.qa.dust++; else { this.qa.rocks++; if (im.size > 0.75) this.qa.rockBig++; }
  }

  private ambience(bus: LaneBus, w: World, now: number, quick: boolean) {
    if (!this.bed) { this.bed = new Bed(bus, this.theme); this.bed.start(now); }
    const t = bedTargets(this.theme, this.geo!, { x: w.player.x, z: w.player.z }, { started: w.bossStarted, phase: w.phase, alive: w.boss.alive, victory: w.victory });
    this.bed.set(t, now, quick ? 0.35 : 0.6); this.last = t;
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
  report() { const b = this.host.ctx ? this.bus() : null; return { theme: this.theme, bed: !!this.bed?.running, bedSources: this.bed?.sourceCount ?? 0, targets: this.last, stats: b ? { ...b.stats, active: b.active.length } : null, qa: this.qa, real: { state: this.real.state, version: this.real.version, ...this.real.stats, combat: !!this.host.realCombat } }; }
}
