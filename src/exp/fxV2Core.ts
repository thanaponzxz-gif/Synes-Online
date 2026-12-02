// P-AB "Prismatic Flow" v2 (`?fx=v2`, ninja ruleset only): the in-game part with no engine in it. Sim events in, triangles out.
// A picture of the sim only (ADR-002): it reads events and never answers. Places, facings, ranges, cones and moments come from
// the events and from NINJA in tuning.ts (read-only); hit pictures only on a real `hit` event (a miss shows no impact). Nothing
// changes timing, hit markers, damage or the camera: the DES-007 batch (`ninja-fx`: trail, needle, mark, damage-spark lines,
// perfect diamond, counter stroke, camera impulse) still draws on top of this one, unchanged.
// Pooling: every effect lives in a fixed array of records made once (a hit, a swing, a needle reuse the oldest free slot); the
// particles are pure functions of (record, age) (fxV2Lib.ts). So an effect starting makes no object.
// Every value marked T (team B) is "ค่าทดลอง รอทีม A".
import { NINJA } from '../../shared/data/tuning.ts';
import type { SimEvent } from '../../shared/sim/world.ts';
import { PAL, hash01, sat, easeOut, quad, mote, shard, sprite, spriteGround, spritePlane, spriteStreak, type V2Sink, type V2Cam, type RGB } from './fxV2Prims.ts';
import { LIB, emit, pulse, phaseCrossed, type Phase } from './fxV2Lib.ts';
import { kit, kitFacets } from './fxV2Kit.ts';
import {
  V2_TIERS, TIMELINES, slash, impactSpark, impactGround, aoeCharge, aoeField, lumenVortex, lotusSigil, signatureBurst, ultAura, motionStreaks, radialStreaks,
  SLASH_LIFE, SIG_LIFE, STREAK_LIFE, IMPACT_LIFE,
  type V2Tier, type SlashP, type ImpactP, type AoeP, type AoeVariant, type VortexP,
} from './fxV2Concepts.ts';

/** where an actor is drawn now: centre, top of its body, its radius; null = not on screen */
export type V2ActorAt = (id: number) => { x: number; z: number; top: number; r: number } | null;
export interface V2Player { id: number; }
export interface PhaseHook { effect: string; phase: Phase; tick: number; x: number; z: number; }

const HALF = (cosHalf: number) => Math.acos(Math.max(-1, Math.min(1, cosHalf)));
/** T: the three combo steps (DES-007 §3.4: 1 = short diagonal cut, 2 = wrist-flip back cut, 3 = heavy two-handed diagonal).
 *  The cone is the sim's (cosHalf 0.5); R = 0.72 x the step's sim range (the blade's reach, not the hit range drawn on the ground);
 *  sweep = the clip ticks the blade crosses (DES-007 answers F1: 3..5 / 3..5 / 6..9); intensity 1.0 / 1.2 / 1.5 = DES-022 §4 */
export const V2_STEPS = [
  { from: 3, to: 5, life: SLASH_LIFE, R: 0.72 * NINJA.combo.steps[0].range, dir: 1, y0: 1.45, y1: 0.6, w: 0.3, body: PAL.lumen, inner: PAL.teal, echo: null, heavy: 0, I: 1.0, arc: 'slash_a' },
  { from: 3, to: 5, life: SLASH_LIFE, R: 0.72 * NINJA.combo.steps[1].range, dir: -1, y0: 0.6, y1: 1.45, w: 0.36, body: PAL.violet, inner: PAL.deep, echo: PAL.lavender, heavy: 0, I: 1.2, arc: 'slash_b' },
  { from: 6, to: 9, life: SLASH_LIFE, R: 0.72 * NINJA.combo.steps[2].range, dir: 1, y0: 1.75, y1: 0.45, w: 0.55, body: PAL.lavender, inner: PAL.violet, echo: PAL.lumen, heavy: 1, I: 1.5, arc: 'slash_c' },
] as const;
/** T: how many hit pictures at once (DES-007 §8.4.5 gives 6 Medium / 3 Low for its spark lines; v2 keeps the same, High 8) */
const MAX_IMPACTS: Record<string, number> = { low: 3, medium: 6, high: 8 };
/** What a hit looks like, by where it came from (DES-007 §8.4.5): the spark group's px cap at S = 1 (18: combo 1 / 2, 24: combo 3, skills, ult) and
 *  life (3 / 4 ticks), its relative size, the sparks, and the ground reaction (life <= 8 ticks, size in m, crystals only on combo 3).
 *  Skill 3 and the ult have no ground crystals (DES-007 §3.4). T: team B's values, "ค่าทดลอง รอทีม A". */
interface HitLook { scale: number; sparks: number; cap: number; life: number; gLife: number; gscale: number; spikes: boolean; }
const HL = (scale: number, sparks: number, cap: 18 | 24, gLife = 0, gscale = 1, spikes = false): HitLook => ({ scale, sparks, cap, life: cap === 18 ? 3 : 4, gLife, gscale, spikes });
export const HIT_LOOKS: Readonly<Record<string, HitLook>> = {
  attack0: HL(0.9, 6, 18), attack1: HL(1.0, 8, 18), attack2: HL(0.9, 10, 24, IMPACT_LIFE, 1.0, true),
  echo_needle: HL(0.8, 5, 24), chime_storm: HL(0.6, 3, 18), resonant_knot: HL(1.0, 8, 24, IMPACT_LIFE, 1.2), lumen_loom: HL(0.9, 7, 24), lumen_loom_last: HL(1.0, 9, 24, IMPACT_LIFE, 1.3), shadow_thread: HL(0.9, 6, 24),
};

interface Swing { on: boolean; id: number; step: number; start: number; face: number; fx: number; fz: number; end: number; seed: number; P: SlashP; }
interface Hit { on: boolean; at: number; target: number; x: number; z: number; kind: number; step: number; crit: boolean; seed: number; P: ImpactP; }
interface Dodge { on: boolean; id: number; start: number; end: number; x0: number; z0: number; fx: number; fz: number; n: number; px: Float64Array; pz: Float64Array; pt: Float64Array; seed: number; }
interface Needle { on: boolean; id: number; born: number; end: number; hit: boolean; dx: number; dz: number; n: number; px: Float64Array; pz: Float64Array; pt: Float64Array; seed: number; }
const NPTS = 16;
/** DES-007 §3.4 / DES-023 V3: the ult is gone this many ticks after its last pulse (all layers), skill 3 this many after its hit */
export const ULT_LAST = SIG_LIFE;
export const KNOT_LIFE = 8;

export class FxV2Core {
  tier: V2Tier;
  /** skill 2's look (owner order item 4c): A Prismatic Meteor Rain, B Crystal Starfall, C Arcane Storm (same range / life / pulses) */
  aoe: AoeVariant = 'A';
  /** abstract motion streaks (`&streaks=1`, DES-023 V4): straight light lines behind a dodge and out of the ult, never a figure; off by default */
  streaks = false;
  /** QA only: draw just some of the layers (to measure one part of the picture alone) */
  only: 'all' | 'impact' | 'spark' | 'slash' | 'ult' = 'all';
  /** phase hooks (for audio): collected only when on */
  hooks = false;
  readonly hookQueue: PhaseHook[] = [];
  private now = 0;
  private swings: Swing[] = Array.from({ length: 4 }, () => ({ on: false, id: 0, step: 0, start: 0, face: 0, fx: 0, fz: 1, end: Infinity, seed: 0,
    P: { x: 0, z: 0, face: 0, half: HALF(NINJA.combo.cosHalf), dir: 1, R: 1, y0: 1, y1: 1, w: 0.3, sweep: 2, life: 3, heavy: 0, body: PAL.lumen, inner: PAL.teal, echo: null, seed: 0, intensity: 1 } }));
  private hitOrder: number[] = []; private hitKey = new Float64Array(12);
  private hits: Hit[] = Array.from({ length: 12 }, () => ({ on: false, at: 0, target: 0, x: 0, z: 0, kind: 0, step: 0, crit: false, seed: 0,
    P: { x: 0, y: 0, z: 0, nx: 0, nz: 1, scale: 1, sparks: 6, crit: false, finisher: false, seed: 0, tx: 0, ty: 0, tz: 0, cap: 18, life: 3, gLife: 0, gscale: 1, spikes: false } }));
  private dodges: Dodge[] = Array.from({ length: 3 }, () => ({ on: false, id: 0, start: 0, end: Infinity, x0: 0, z0: 0, fx: 0, fz: 1, n: 0, px: new Float64Array(12), pz: new Float64Array(12), pt: new Float64Array(12), seed: 0 }));
  private perfects = new Float64Array(3).fill(-1e9);
  private needles: Needle[] = Array.from({ length: 6 }, () => ({ on: false, id: 0, born: 0, end: Infinity, hit: false, dx: 0, dz: 1, n: 0, px: new Float64Array(NPTS), pz: new Float64Array(NPTS), pt: new Float64Array(NPTS), seed: 0 }));
  private needleCast = { on: false, start: 0, x: 0, z: 0, fx: 0, fz: 1 };
  private cast = { on: false, id: 0, start: 0, x: 0, z: 0 };
  private field = { on: false, id: 0, at: 0, P: { x: 0, z: 0, R: NINJA.storm.radius, life: NINJA.storm.life, waves: Array.from({ length: NINJA.storm.pulses }, (_, j) => NINJA.storm.firstPulse + NINJA.storm.every * j), perWave: 3, fall: 8, seed: 0 } as AoeP };
  private knot = { on: false, id: 0, start: 0, hit: Infinity, cancel: Infinity, x: 0, z: 0, fx: 0, fz: 1, P: { x: 0, z: 0, face: 0, half: HALF(NINJA.knot.cosHalf), dir: 1, R: 0.8 * NINJA.knot.range, y0: 1.5, y1: 0.5, w: 0.9, sweep: 3, life: SLASH_LIFE, heavy: 1, body: PAL.lavender, inner: PAL.violet, echo: PAL.lumen, seed: 0, intensity: 1.5, arc: 'slash_c' } as SlashP, V: { x: 0, z: 0, R: 1.7, life: 16, seed: 3, y: 1.4 } as VortexP };
  private loom = { on: false, id: 0, start: 0, x: 0, z: 0, fx: 0, fz: 1, end: Infinity, pulses: [Infinity, Infinity, Infinity], P: [0, 1, 2].map((i) => ({ x: 0, z: 0, face: 0, half: HALF(NINJA.loom.cosHalf), dir: i === 1 ? -1 : 1, R: 0.8 * NINJA.loom.range, y0: [1.6, 0.5, 1.4][i], y1: [0.5, 1.6, 0.4][i], w: [0.6, 0.6, 0.95][i], sweep: 2, life: SLASH_LIFE, heavy: i === 2 ? 1 : 0.5, body: [PAL.violet, PAL.lumen, PAL.lavender][i], inner: PAL.deep, echo: [PAL.lumen, PAL.violet, PAL.lumen][i], seed: 0, intensity: [1.2, 1.2, 1.5][i], arc: (['slash_a', 'slash_b', 'slash_c'] as const)[i] } as SlashP)) };
  /** blade samples (t, base xyz, tip xyz) of the current swing: a ring buffer */
  private blades = new Float64Array(24 * 7); private bladeN = 0; private bladeSwing = -1;
  private lastT = -1e9;
  /** what the last draw made (QA) */
  last = { swings: 0, hits: 0, dodges: 0, needles: 0, field: false, knot: false, loom: false, particles: 0 };
  private seedN = 1;

  constructor(tier: V2Tier = V2_TIERS.medium) { this.tier = tier; }

  reset() {
    for (const s of this.swings) s.on = false; for (const h of this.hits) h.on = false; for (const d of this.dodges) d.on = false; for (const n of this.needles) n.on = false;
    this.perfects.fill(-1e9); this.needleCast.on = false; this.cast.on = false; this.field.on = false; this.knot.on = false; this.loom.on = false; this.bladeN = 0; this.bladeSwing = -1; this.hookQueue.length = 0; this.seedN = 1;
  }
  /** the tick the next observed events belong to (events that carry no tick: hits, needle moves) */
  tick(t: number) { this.now = t; }
  /** once per sim step, after it: where the player is and whether it is dodging (the dodge's path is the way really covered) */
  player(tick: number, x: number, z: number, dodging: boolean) {
    for (const d of this.dodges) if (d.on && d.end === Infinity) {
      if (!dodging) { d.end = tick; continue; }
      if (d.n < d.px.length) { d.px[d.n] = x; d.pz[d.n] = z; d.pt[d.n] = tick; d.n++; }
    }
  }
  /** a free record of the pool, else the one that started first (no object made) */
  private slot<T extends { on: boolean }>(pool: T[], key: 'start' | 'at' | 'born'): T {
    let o = pool[0];
    for (const p of pool) { if (!p.on) return p; if ((p as unknown as Record<string, number>)[key] < (o as unknown as Record<string, number>)[key]) o = p; }
    return o;
  }
  private byId<T extends { on: boolean; id: number }>(pool: T[], id: number): T | null { for (const p of pool) if (p.on && p.id === id) return p; return null; }

  observe(events: readonly SimEvent[], playerX = 0, playerZ = 0) {
    for (const e of events) {
      switch (e.t) {
        case 'action-start': {
          this.now = Math.max(this.now, e.startTick);
          if (e.kind === 'attack') {
            for (const s of this.swings) if (s.on && s.end === Infinity) s.end = e.startTick; // the step before is over
            const s = this.slot(this.swings, 'start'), st = V2_STEPS[Math.min(2, e.step)];
            s.on = true; s.id = e.id; s.step = Math.min(2, e.step); s.start = e.startTick; s.fx = e.fx; s.fz = e.fz; s.face = Math.atan2(e.fz, e.fx); s.end = Infinity; s.seed = this.seedN++;
            Object.assign(s.P, { x: e.x, z: e.z, face: s.face, dir: st.dir, R: st.R, y0: st.y0, y1: st.y1, w: st.w, sweep: st.to - st.from, life: st.life, heavy: st.heavy, body: st.body, inner: st.inner, echo: st.echo, seed: s.seed, intensity: st.I, arc: st.arc });
            this.bladeN = 0; this.bladeSwing = e.id;
          } else if (e.kind === 'dodge') {
            const d = this.slot(this.dodges, 'start');
            d.on = true; d.id = e.id; d.start = e.startTick; d.end = Infinity; d.x0 = e.x; d.z0 = e.z; d.fx = e.fx; d.fz = e.fz; d.n = 1; d.px[0] = e.x; d.pz[0] = e.z; d.pt[0] = e.startTick; d.seed = this.seedN++;
          } else if (e.kind === 'echo_needle') Object.assign(this.needleCast, { on: true, start: e.startTick, x: e.x, z: e.z, fx: e.fx, fz: e.fz });
          else if (e.kind === 'chime_storm') Object.assign(this.cast, { on: true, id: e.id, start: e.startTick, x: e.x, z: e.z });
          else if (e.kind === 'resonant_knot') { Object.assign(this.knot, { on: true, id: e.id, start: e.startTick, hit: Infinity, cancel: Infinity, x: e.x, z: e.z, fx: e.fx, fz: e.fz }); Object.assign(this.knot.P, { x: e.x, z: e.z, face: Math.atan2(e.fz, e.fx), seed: this.seedN++ }); Object.assign(this.knot.V, { x: e.x, z: e.z }); }
          else if (e.kind === 'lumen_loom') { Object.assign(this.loom, { on: true, id: e.id, start: e.startTick, x: e.x, z: e.z, fx: e.fx, fz: e.fz, end: Infinity }); this.loom.pulses.fill(Infinity); for (const P of this.loom.P) Object.assign(P, { x: e.x, z: e.z, face: Math.atan2(e.fz, e.fx), seed: this.seedN++ }); }
          break;
        }
        case 'action-cancel':
          if (e.kind === 'attack') for (const s of this.swings) if (s.on && s.id === e.id) s.end = Math.min(s.end, e.tick);
          if (this.knot.on && this.knot.id === e.id && this.knot.hit === Infinity) this.knot.cancel = e.tick;
          if (this.loom.on && this.loom.id === e.id) this.loom.end = Math.min(this.loom.end, e.tick);
          if (this.cast.on && this.cast.id === e.id) this.cast.on = false;
          if (e.kind === 'echo_needle') this.needleCast.on = false;
          break;
        case 'attack-pulse':
          if (e.kind === 'resonant_knot' && this.knot.on && this.knot.id === e.actionId) this.knot.hit = e.tick;
          else if (e.kind === 'lumen_loom' && this.loom.on && this.loom.id === e.actionId) {
            this.loom.pulses[e.pulseIndex] = e.tick;
            if (e.pulseIndex === NINJA.loom.hits.length - 1) this.loom.end = e.tick;
          }
          break;
        case 'field-spawn': this.cast.on = false; this.field.on = true; this.field.id = e.id; this.field.at = e.tick; Object.assign(this.field.P, { x: e.x, z: e.z, R: e.r || NINJA.storm.radius, seed: this.seedN++ }); break;
        case 'field-end': if (this.field.on && this.field.id === e.id && e.reason === 'respawn') this.field.on = false; break;
        case 'hit': {
          if (!e.byPlayer || e.sourceActionKind === undefined) break;
          const kind = e.sourceActionKind;
          if (kind === 'potion' || kind === 'dodge') break;
          // one picture per real hit (a pulse may send several events for one target)
          let dup = false; for (const q of this.hits) if (q.on && q.target === e.target && q.at === this.now && q.kind === (e.sourceActionId ?? 0)) dup = true;
          if (dup) break;
          const h = this.slot(this.hits, 'at');
          const sw = kind === 'attack' ? this.byId(this.swings, e.sourceActionId ?? -1) : null, step = sw?.step ?? 0;
          const lp = kind === 'lumen_loom' && e.pulseIndex === NINJA.loom.hits.length - 1;
          const L = kind === 'attack' ? HIT_LOOKS['attack' + step] : HIT_LOOKS[lp ? 'lumen_loom_last' : kind] ?? HIT_LOOKS.shadow_thread;
          h.on = true; h.at = this.now; h.target = e.target; h.x = e.x; h.z = e.z; h.kind = e.sourceActionId ?? 0; h.step = step; h.crit = !!e.crit; h.seed = this.seedN++;
          Object.assign(h.P, { scale: L.scale, sparks: L.sparks, crit: !!e.crit, finisher: (kind === 'attack' && step === 2) || kind === 'resonant_knot' || lp, seed: h.seed, cap: L.cap, life: L.life, gLife: L.gLife, gscale: L.gscale, spikes: L.spikes });
          const l = Math.hypot(playerX - e.x, playerZ - e.z); h.P.nx = l > 1e-6 ? (playerX - e.x) / l : 0; h.P.nz = l > 1e-6 ? (playerZ - e.z) / l : 1;
          break;
        }
        case 'perfect': { let o = 0; for (let i = 1; i < 3; i++) if (this.perfects[i] < this.perfects[o]) o = i; this.perfects[o] = this.now; break; }
        case 'needle-spawn': {
          const n = this.slot(this.needles, 'born');
          n.on = true; n.id = e.id; n.born = e.tick; n.end = Infinity; n.hit = false; n.dx = e.dx; n.dz = e.dz; n.n = 1; n.px[0] = e.x; n.pz[0] = e.z; n.pt[0] = e.tick; n.seed = this.seedN++;
          this.needleCast.on = false;
          break;
        }
        case 'needle-move': { const n = this.byId(this.needles, e.id); if (n) { if (n.n >= NPTS) { n.px.copyWithin(0, 1); n.pz.copyWithin(0, 1); n.pt.copyWithin(0, 1); n.n--; } n.px[n.n] = e.x; n.pz[n.n] = e.z; n.pt[n.n] = this.now; n.n++; } break; }
        case 'needle-despawn': { const n = this.byId(this.needles, e.id); if (n) { n.end = this.now; n.hit = e.reason === 'hit' || e.reason === 'scene'; } break; }
        case 'player-down':
          for (const s of this.swings) if (s.on) s.end = Math.min(s.end, this.now);
          if (this.loom.on && this.loom.end === Infinity) this.loom.end = this.now;
          if (this.knot.on && this.knot.hit === Infinity) this.knot.cancel = Math.min(this.knot.cancel, this.now);
          this.cast.on = false; this.needleCast.on = false;
          break;
        case 'respawn': this.reset(); break;
      }
    }
  }

  /** once per rendered frame: the blade's base and tip (world) at render time t, when the body has sockets */
  blade(t: number, bx: number, by: number, bz: number, px: number, py: number, pz: number) {
    const s = this.byId(this.swings, this.bladeSwing); if (!s) return;
    const st = V2_STEPS[s.step];
    if (t < s.start + st.from - 1 || t > Math.min(s.end, s.start + st.to)) return; // the blade ribbon is recorded until the cut ends (DES-007 §3.4)
    if (this.bladeN >= 24) { this.blades.copyWithin(0, 7); this.bladeN--; }
    const o = this.bladeN * 7; this.blades[o] = t; this.blades[o + 1] = bx; this.blades[o + 2] = by; this.blades[o + 3] = bz; this.blades[o + 4] = px; this.blades[o + 5] = py; this.blades[o + 6] = pz; this.bladeN++;
  }

  private hook(effect: string, tl: string, start: number, t: number, x: number, z: number) {
    if (!this.hooks) return;
    for (const ph of phaseCrossed(TIMELINES[tl], this.lastT - start, t - start, PH)) if (this.hookQueue.length < 32) this.hookQueue.push({ effect, phase: ph, tick: start + (TIMELINES[tl][ph] ?? 0), x, z });
  }

  /** draw everything alive at render time t (sim ticks, t = world.tick - 2 + alpha) */
  draw(s: V2Sink, t: number, cam: V2Cam, at: V2ActorAt, pl: V2Player) {
    const T = this.tier, me = at(pl.id), meX = me?.x ?? 0, meZ = me?.z ?? 0, L = this.last;
    L.swings = 0; L.hits = 0; L.dodges = 0; L.needles = 0; L.field = false; L.knot = false; L.loom = false;

    // ---- ground layers first (they sit under everything else in the one batch)
    // skill 2: the charge at the caster, then the field (the chosen variant)
    if (this.cast.on && this.only === 'all') { const c = this.cast; aoeCharge(s, cam, T, c.x, c.z, t - c.start, NINJA.storm.spawnTick, c.start); if (t - c.start > NINJA.storm.end + 2) c.on = false; this.hook('skill2', 'storm', c.start, t, c.x, c.z); }
    if (this.field.on && this.only === 'all') {
      const f = this.field, age = t - f.at;
      if (age > f.P.life + 12) f.on = false;
      else { aoeField(s, cam, T, this.aoe, f.P, age); L.field = true; }
    }
    // ult: the aura while it charges, the lotus sigil under it from the cast to the end; it fades over the 8 ticks after the last pulse (or after a cancel)
    const lm = this.loom;
    if (lm.on && this.only !== 'impact' && this.only !== 'spark' && this.only !== 'slash') {
      const age = t - lm.start, fadeFrom = lm.end;
      const a = t < fadeFrom ? Math.min(1, age / 4) : 1 - sat((t - fadeFrom) / ULT_LAST);
      if (a <= 0 && t >= fadeFrom) lm.on = false;
      else {
        L.loom = true;
        lotusSigil(s, T, lm.x, lm.z, NINJA.loom.range, age * 0.02, a);
        ultAura(s, cam, T, lm.x, lm.z, age, NINJA.loom.hits[0], lm.start);
        this.hook('ult', 'ult', lm.start, t, lm.x, lm.z);
      }
    }
    // dodge: the dash streak on the ground and wind lines in the air, dust where it started; the perfect star
    for (const d of this.dodges) {
      if (!d.on) continue;
      const age = t - d.start, endAge = d.end === Infinity ? Infinity : t - d.end;
      if (endAge !== Infinity && endAge > 10) { d.on = false; continue; } // still dashing: endAge is Infinity
      L.dodges++;
      if (this.only === 'all') this.drawDodge(s, cam, T, d, age, endAge, me);
      this.hook('dodge', 'dodge', d.start, t, d.x0, d.z0);
    }
    for (let i = 0; i < 3; i++) {
      const age = t - this.perfects[i]; if (age < 0 || age > 14 || !me) continue;
      pulse(s, cam, LIB.critStar, me.x, 1.15, me.z, age, 1.1);
      pulse(s, cam, LIB.shockwave, me.x, 0.06, me.z, age, 0.9);
      emit(s, cam, T, LIB.twinkle, me.x, 0.7, me.z, 0, 0, age, 900 + i, 1.2);
      if (!s.tex && age < 6) mote(s, cam, me.x, 1.15, me.z, 0.2 * (1 - age / 6), PAL.white, 1 - age / 6, 1);
      this.hook('perfect', 'perfect', this.perfects[i], t, me.x, me.z);
    }

    // ---- skill 3 (resonant knot): the vortex gathers to the player, then the Prismatic Slash on the sim's arc. Everything is gone 8 ticks after the
    // hit (DES-007 §3.4: the cut fades in 8 ticks, no crystals on the ground); the slash itself within 3.
    const kn = this.knot;
    if (kn.on && this.only !== 'impact' && this.only !== 'spark' && this.only !== 'ult') {
      const age = t - kn.start;
      if (kn.hit === Infinity && (t >= kn.cancel || age > NINJA.knot.end + 2)) kn.on = false;
      else {
        L.knot = true;
        if (kn.hit === Infinity || t < kn.hit + 2) lumenVortex(s, cam, T, kn.V, Math.min(age, kn.hit === Infinity ? age : kn.hit - kn.start + 2));
        if (kn.hit !== Infinity) {
          const ha = t - kn.hit;
          if (ha >= KNOT_LIFE) kn.on = false;
          else {
            const P = kn.P;
            slash(s, cam, T, P, ha + P.sweep);
            pulse(s, cam, LIB.shockwave, P.x, 0.05, P.z, ha, 1.8, 1, 0, KNOT_LIFE);
            if (ha < 3) pulse(s, cam, LIB.flash, P.x + Math.cos(P.face) * 1.2, 1.0, P.z + Math.sin(P.face) * 1.2, ha, 2.2);
          }
        }
        this.hook('skill3', 'knot', kn.start, t, kn.x, kn.z);
      }
    }
    // ---- ult pulses: a slash across the sim's cone per pulse; the climax (Signature Burst) on the last. All of it is gone 8 ticks after the last pulse.
    if (lm.on && this.only !== 'impact' && this.only !== 'spark' && this.only !== 'slash') {
      for (let i = 0; i < 3; i++) {
        const pt = lm.pulses[i]; if (pt === Infinity || t < pt - 1) continue;
        slash(s, cam, T, lm.P[i], t - pt + lm.P[i].sweep);
        pulse(s, cam, LIB.shockwave, lm.x, 0.06, lm.z, t - pt, 1.4 + 0.4 * i, 1, 0, ULT_LAST);
      }
      if (lm.pulses[2] !== Infinity) {
        const la = t - lm.pulses[2];
        signatureBurst(s, cam, T, lm.x, lm.z, la, lm.start);
        if (this.streaks) radialStreaks(s, cam, T, lm.x, lm.z, la, lm.start);
      }
    }

    // ---- basic attacks: the slash (sim cone, the step's look), the blade trail, anticipation of the finisher
    if (this.only === 'all' || this.only === 'slash') for (const sw of this.swings) {
      if (!sw.on) continue;
      const st = V2_STEPS[sw.step], age = t - sw.start, cut = sw.end !== Infinity && sw.end < sw.start + st.from; // cancelled before the cut: nothing
      if (cut || age > st.to + st.life + 18) { sw.on = false; continue; }
      L.swings++;
      // the slash follows the body as drawn (the player walks a little during a combo)
      sw.P.x = me ? me.x : sw.P.x; sw.P.z = me ? me.z : sw.P.z;
      if (sw.step === 2 && age < st.from + 1) this.charge(s, cam, T, sw, age); // anticipation / buildup of the finisher
      else if (age < st.from && age >= 0 && s.tex) sprite(s, cam, 'flare_01', sw.P.x + sw.fx * 0.35, 1.15, sw.P.z + sw.fz * 0.35, 0.18 + 0.08 * age, age, PAL.white, 0.5, 1); // a glint as the blade sets
      slash(s, cam, T, sw.P, age - st.from);
      this.trail(s, cam, T, sw, st, t, age);
      this.hook('attack' + (sw.step + 1), 'attack' + (sw.step + 1), sw.start, t, sw.P.x, sw.P.z);
    }

    // ---- skill 1 (echo needle): the light gathering in the hand, the bolt (star head, comet trail), the crystal impact
    const nc = this.needleCast;
    if (nc.on) {
      const age = t - nc.start;
      if (age > NINJA.needle.releaseTick + 1) nc.on = false;
      else if (age >= 0 && this.only === 'all') {
        const hx = (me?.x ?? nc.x) + nc.fx * 0.45, hz = (me?.z ?? nc.z) + nc.fz * 0.45, k = sat(age / NINJA.needle.releaseTick);
        if (s.tex) { sprite(s, cam, 'flare_01', hx, 1.1, hz, 0.25 + 0.35 * k, age * 0.2, PAL.lavender, 0.9, 1); sprite(s, cam, 'star_07', hx, 1.1, hz, 0.2 + 0.25 * k, age * 0.15, PAL.white, k, 1); }
        else mote(s, cam, hx, 1.1, hz, 0.06 + 0.08 * k, PAL.white, 0.9, 1);
        emit(s, cam, T, X_GATHER, hx, 1.1, hz, 0, 0, age, nc.start);
        this.hook('skill1', 'needle', nc.start, t, hx, hz);
      }
    }
    for (const n of this.needles) {
      if (!n.on) continue;
      if (t > n.end + 18) { n.on = false; continue; }
      L.needles++;
      if (this.only === 'all') this.drawNeedle(s, cam, T, n, t);
    }

    // ---- hit pictures last (on top): the most important first when there are too many
    let shown = 0;
    const max = MAX_IMPACTS[T.id] ?? 6;
    if (this.only === 'all' || this.only === 'impact' || this.only === 'spark') {
      // DES-007 §8.4.5: when there are more points than the tier allows, keep the important ones: a target with the ✦ (crit / knot / the last pulse), then the one nearest the player
      const ord = this.hitOrder; ord.length = 0;
      for (let i = 0; i < this.hits.length; i++) {
        const h = this.hits[i]; if (!h.on) continue;
        const age = t - h.at; if (age > IMPACT_LIFE) { h.on = false; continue; }
        if (age < 0) continue;
        const p = at(h.target), dx = (p?.x ?? h.x) - meX, dz = (p?.z ?? h.z) - meZ;
        this.hitKey[i] = (h.crit || h.P.finisher ? 0 : 1e6) + dx * dx + dz * dz + i * 1e-6; ord.push(i);
      }
      ord.sort((a, b) => this.hitKey[a] - this.hitKey[b]);
      for (const i of ord) {
        const h = this.hits[i], age = t - h.at;
        if (shown >= max) break;
        const p = at(h.target), P = h.P;
        const cx = p?.x ?? h.x, cz = p?.z ?? h.z, R = (p?.r ?? 0.45) * 0.85, top = p?.top ?? 1.4;
        P.tx = cx; P.tz = cz; P.ty = Math.min(1.6, Math.max(0.4, top * 0.55));
        P.x = cx + P.nx * R; P.z = cz + P.nz * R; P.y = Math.min(1.0, Math.max(0.35, 0.55 * top));
        impactSpark(s, cam, T, P, age); if (this.only !== 'spark') impactGround(s, cam, T, P, age);
        shown++; L.hits++;
      }
    }
    this.lastT = t;
  }

  /** the finisher's anticipation + buildup: light gathers at the blade hand, motes converge, a faint ring tightens under the feet */
  private charge(s: V2Sink, cam: V2Cam, T: V2Tier, sw: Swing, age: number) {
    if (age < 0) return;
    const k = sat(age / V2_STEPS[2].from), hx = sw.P.x + sw.fx * 0.3 - sw.fz * 0.25, hz = sw.P.z + sw.fz * 0.3 + sw.fx * 0.25;
    if (s.tex) { sprite(s, cam, 'flare_01', hx, 1.25, hz, 0.2 + 0.4 * k, age * 0.3, PAL.lavender, 0.5 + 0.5 * k, 1); spriteGround(s, 'circle_02', sw.P.x, 0.06, sw.P.z, 1.1 - 0.5 * k, 0, PAL.lavender, 0.6 * k, 0.7); }
    emit(s, cam, T, X_GATHER, hx, 1.25, hz, 0, 0, age, sw.seed);
  }
  /** the energy trail: the blade's own samples (Seyrin's sockets) as a 3-layer ribbon, gone within 3 ticks of the cut's end (DES-007 §3.4):
   *  samples stop at the cut's end (`to`) and each fades over 3 ticks; a body with no sockets (the placeholder, the lab dummy) gets a sweep
   *  from the chest to the slash's arc instead, each piece fading 3 ticks after its own moment */
  private trail(s: V2Sink, cam: V2Cam, T: V2Tier, sw: Swing, st: (typeof V2_STEPS)[number], t: number, age: number) {
    const B = this.blades, fade = SLASH_LIFE;
    if (this.bladeSwing === sw.id && this.bladeN >= 2) {
      for (let i = 0; i + 1 < this.bladeN; i++) {
        const a = i * 7, b = a + 7, fa = sat(1 - (t - B[a]) / fade), fb = sat(1 - (t - B[b]) / fade);
        if (fa <= 0 && fb <= 0) continue;
        if (B[b] > t) break;
        this.band(s, B[a + 1], B[a + 2], B[a + 3], B[a + 4], B[a + 5], B[a + 6], B[b + 1], B[b + 2], B[b + 3], B[b + 4], B[b + 5], B[b + 6], fa, fb, st.body);
      }
      return;
    }
    // synthetic: a fan of the chest-to-arc line over the sweep window
    const P = sw.P, n = 6;
    for (let i = 0; i < n; i++) {
      const ta = st.from + ((st.to - st.from) * i) / n, tb = st.from + ((st.to - st.from) * (i + 1)) / n;
      if (age < tb) break;
      const fa = sat(1 - (age - ta) / fade), fb = sat(1 - (age - tb) / fade);
      if (fa <= 0 && fb <= 0) continue;
      const ua = i / n, ub = (i + 1) / n, tha = P.face + P.dir * (-P.half + 2 * P.half * ua), thb = P.face + P.dir * (-P.half + 2 * P.half * ub);
      const ya = P.y0 + (P.y1 - P.y0) * ua, yb = P.y0 + (P.y1 - P.y0) * ub, r0 = 0.35, r1 = P.R * 0.92;
      this.band(s, P.x + Math.cos(tha) * r0, 1.05, P.z + Math.sin(tha) * r0, P.x + Math.cos(tha) * r1, ya, P.z + Math.sin(tha) * r1,
        P.x + Math.cos(thb) * r0, 1.05, P.z + Math.sin(thb) * r0, P.x + Math.cos(thb) * r1, yb, P.z + Math.sin(thb) * r1, fa, fb, st.body);
    }
  }
  /** one piece of the blade ribbon from (base a, tip a) to (base b, tip b): soft violet body, the step's colour, a white edge at the tip */
  private band(s: V2Sink, abx: number, aby: number, abz: number, apx: number, apy: number, apz: number, bbx: number, bby: number, bbz: number, bpx: number, bpy: number, bpz: number, fa: number, fb: number, c: RGB) {
    // body: from 45 % of the blade to the tip, the step's colour (alpha), clear toward the grip
    const k = 0.45, e = 0.88;
    quad(s, abx + (apx - abx) * k, aby + (apy - aby) * k, abz + (apz - abz) * k, apx, apy, apz, bpx, bpy, bpz, bbx + (bpx - bbx) * k, bby + (bpy - bby) * k, bbz + (bpz - bbz) * k, c, 0, c, 0.75 * fa, c, 0.75 * fb, c, 0, 0.3);
    // the tip edge: white light, narrow (12 % of the blade)
    quad(s, abx + (apx - abx) * e, aby + (apy - aby) * e, abz + (apz - abz) * e, apx, apy, apz, bpx, bpy, bpz, bbx + (bpx - bbx) * e, bby + (bpy - bby) * e, bbz + (bpz - bbz) * e, PAL.white, 0.2 * fa, PAL.white, fa, PAL.white, fb, PAL.white, 0.2 * fb, 1);
  }
  private drawDodge(s: V2Sink, cam: V2Cam, T: V2Tier, d: Dodge, age: number, endAge: number, me: { x: number; z: number } | null) {
    const fadeK = endAge === Infinity ? 1 : sat(1 - endAge / 8);
    // release: dust and a small ripple where the dash began
    emit(s, cam, T, LIB.dust, d.x0, 0.1, d.z0, 0, 0, age, d.seed, 0.9);
    pulse(s, cam, LIB.shockwave, d.x0, 0.05, d.z0, age, 0.55);
    // sustain: the path on the ground (a lumen streak, Kenney trace) + geometry under it
    for (let i = 0; i + 1 < d.n; i++) {
      const x0 = d.px[i], z0 = d.pz[i], x1 = d.px[i + 1], z1 = d.pz[i + 1], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
      if (l < 1e-4) continue;
      const a = fadeK * (0.4 + 0.6 * sat(1 - (age - (d.pt[i] - d.start)) / 10)), ux = dx / l, uz = dz / l, w = 0.32;
      if (s.tex) spritePlane(s, 'trace_06', (x0 + x1) / 2, 0.05, (z0 + z1) / 2, -uz * w, 0, ux * w, ux * l * 0.6, 0, uz * l * 0.6, PAL.lumen, 0.7 * a, 0.8);
      else quad(s, x0 - uz * 0.1, 0.05, z0 + ux * 0.1, x1 - uz * 0.1, 0.05, z1 + ux * 0.1, x1 + uz * 0.1, 0.05, z1 - ux * 0.1, x0 + uz * 0.1, 0.05, z0 - ux * 0.1, PAL.lumen, 0.5 * a, PAL.lumen, 0.5 * a, PAL.lumen, 0.5 * a, PAL.lumen, 0.5 * a, 0.6);
    }
    // wind lines trailing the body while it moves (3 heights), white light
    if (me && endAge === Infinity) {
      const bx = -d.fx, bz = -d.fz;
      for (let i = 0; i < 3; i++) {
        const y = 0.45 + 0.4 * i, off = (i - 1) * 0.22, x = me.x - d.fz * off, z = me.z + d.fx * off;
        if (s.tex) spriteStreak(s, cam, 'trace_06', x + bx * 0.2, y, z + bz * 0.2, bx, 0, bz, 1.3, 0.16, PAL.hi, 0.8, 1);
        else quad(s, x, y - 0.02, z, x + bx * 1.2, y - 0.01, z + bz * 1.2, x + bx * 1.2, y + 0.01, z + bz * 1.2, x, y + 0.02, z, PAL.white, 0.7, PAL.white, 0, PAL.white, 0, PAL.white, 0.7, 1);
      }
    }
    // dissipation: motes lifting from the path
    if (d.n > 1) emit(s, cam, T, LIB.dissipate, d.px[d.n - 1], 0.1, d.pz[d.n - 1], 0, 0, age - 4, d.seed + 1, 0.6, fadeK, 4);
    // `&streaks=1`: abstract speed lines left along the path (straight lines, scattered: not a figure), each gone STREAK_LIFE ticks after it was left
    if (this.streaks && d.n > 1) {
      const dx = d.px[d.n - 1] - d.px[0], dz = d.pz[d.n - 1] - d.pz[0], l = Math.hypot(dx, dz) || 1;
      for (let j = 1; j < d.n; j += 3) motionStreaks(s, cam, T, d.px[j], d.pz[j], dx / l, dz / l, age - (d.pt[j] - d.start), d.seed + j * 13, 1);
    }
  }
  private drawNeedle(s: V2Sink, cam: V2Cam, T: V2Tier, n: Needle, t: number) {
    const y = 1.0, last = n.n - 1, alive = t <= n.end;
    // the head between the last two sim positions
    const pi = Math.max(0, last - 1), u = sat(t - (n.pt[last] - 1)), hx = n.px[pi] + (n.px[last] - n.px[pi]) * (last > 0 ? u : 1), hz = n.pz[pi] + (n.pz[last] - n.pz[pi]) * (last > 0 ? u : 1);
    // release: a launch flash and a ring at the start
    const la = t - n.born;
    if (la >= 0 && la < 6) { pulse(s, cam, LIB.flash, n.px[0], y, n.pz[0], la, 0.8); if (s.tex) sprite(s, cam, 'circle_02', n.px[0], y, n.pz[0], 0.2 + 0.5 * la / 6, 0, PAL.lavender, 1 - la / 6, 0.8); }
    // the comet trail: a textured streak + two geometric layers over the way flown (up to 2.2 m)
    const fx = hx - n.px[0], fz = hz - n.pz[0], flown = Math.hypot(fx, fz), len = Math.min(2.2, flown), tailA = alive ? 1 : sat(1 - (t - n.end) / 6);
    if (len > 0.05 && tailA > 0) {
      const ex = hx - n.dx * len, ez = hz - n.dz * len, sx = -n.dz, sz = n.dx;
      if (s.tex) spriteStreak(s, cam, 'trace_06', hx, y, hz, n.dx, 0, n.dz, len + 0.3, 0.5, PAL.lumen, 0.95 * tailA, 1);
      quad(s, hx - sx * 0.16, y, hz - sz * 0.16, hx + sx * 0.16, y, hz + sz * 0.16, ex + sx * 0.02, y, ez + sz * 0.02, ex - sx * 0.02, y, ez - sz * 0.02, PAL.violet, 0.55 * tailA, PAL.violet, 0.55 * tailA, PAL.violet, 0, PAL.violet, 0, 0);
      quad(s, hx, y - 0.06, hz, hx, y + 0.06, hz, ex, y + 0.005, ez, ex, y - 0.005, ez, PAL.white, tailA, PAL.white, tailA, PAL.lumen, 0, PAL.lumen, 0, 1);
      emit(s, cam, T, X_SHED, hx, y, hz, -n.dx, -n.dz, t - n.born, n.seed, 1, tailA);
    }
    // the head: a spinning 4-point star around a crystal spindle (its silhouette: a star, not a needle)
    if (alive) {
      shard(s, cam, hx, y, hz, n.dx, 0, n.dz, 0.42, 0.1, PAL.hi, PAL.violet, 1, 0.3);
      if (s.tex) { sprite(s, cam, 'star_07', hx, y, hz, 0.42, t * 0.35, PAL.white, 1, 1); sprite(s, cam, 'flare_01', hx, y, hz, 0.55, 0, PAL.lavender, 0.8, 1); }
      else mote(s, cam, hx, y, hz, 0.14, PAL.white, 1, 1);
    }
    // impact: a crystal star bursting where it struck (the damage picture itself comes from the hit event)
    if (!alive && n.hit) {
      const ia = t - n.end;
      if (s.tex) { pulse(s, cam, LIB.critStar, hx, y, hz, ia, 0.8); pulse(s, cam, X_RIPPLE, hx, y, hz, ia, 0.7); }
      emit(s, cam, T, LIB.crystals, hx, y, hz, 0, 0, ia, n.seed + 3, 0.6, 1, 4);
      emit(s, cam, T, LIB.smoke, hx, y - 0.3, hz, 0, 0, ia - 3, n.seed + 4, 0.5, 0.7, 2);
    }
  }
  /** one crystal spike erupting at (x,z) (skill 3's row) */
  private spike(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, seed: number, scale: number) {
    if (age < 0 || age > 18) return;
    const grow = easeOut(sat(age / 2.5)), sink = sat((age - 10) / 8), L = 1.3 * scale * grow * (1 - 0.6 * sink), a = 1 - sink;
    const lean = 0.25 * (hash01(seed, 1) - 0.5), dx = lean, dz = 0.25 * (hash01(seed, 2) - 0.5), l = Math.hypot(dx, 1, dz);
    const km = kit('shard_a');
    if (km) { const g = L * 1.6, q = L * 1.1; kitFacets(s, cam, km, x, -sink * 0.3, z, q, 0, 0, (dx / l) * g, (1 / l) * g, (dz / l) * g, 0, 0, q, PAL.hi, PAL.violet, a, 0.15); }
    else shard(s, cam, x, L * 0.32 - sink * 0.3, z, dx / l, 1 / l, dz / l, L, L * 0.26, PAL.hi, PAL.violet, a, 0.15);
    if (T.id !== 'low') shard(s, cam, x + 0.25, L * 0.2 - sink * 0.3, z + 0.1, (dx + 0.4) / l, 0.9 / l, dz / l, L * 0.6, L * 0.18, PAL.lavender, PAL.deep, a, 0.15);
    if (age < 4) pulse(s, cam, LIB.flash, x, 0.5, z, age, 0.9);
    emit(s, cam, T, LIB.dust, x, 0.08, z, 0, 0, age, seed, 0.7, 0.8, 2);
    if (T.id !== 'low' && s.tex) { const ga = sat(1 - age / 14); spriteGround(s, 'light_01', x, 0.05, z, 0.8, 0, PAL.lavender, 0.5 * ga, 1); }
  }
}
const PH: Phase[] = [];
/** motes drawn into the hand while a skill charges */
const X_GATHER = { ...LIB.dissipate, dir: 'in', shape: 'ring', radius: 0.7, speed: [0.05, 0.08], rise: 0, count: 8, spread: 5, life: [5, 7] } as const;
/** twinkles shed behind the needle */
const X_SHED = { ...LIB.twinkle, shape: 'point', dir: 'cone', cone: 0.6, speed: [0.01, 0.03], count: 8, spread: 14, life: [5, 8], size: [0.1, 0.02] } as const;
/** a ripple in the camera plane (needle impact) */
const X_RIPPLE = { ...LIB.shockwave, face: 'billboard', life: 8, size: [0.2, 0.9] } as const;
export { V2_TIERS };
