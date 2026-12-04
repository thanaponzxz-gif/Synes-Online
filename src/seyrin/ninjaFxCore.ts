// Player VFX of `ninja-roam-1` (DES-007 §3.4), the part with no engine in it: sim events in, coloured triangles out.
// A picture of the sim only (ADR-002): it reads events and never answers. Every moment comes from an event's own tick and
// every range / angle / width from NINJA in tuning.ts, so the picture cannot drift from what the sim judged.
// Time t is in sim ticks as in animPlan.ts: t = T shows the state after sim step T (the renderer draws t = world.tick - 2 + alpha).
// Sizes the design does not give (FX below, marked "team B, temporary") are questions for team A in DES-009 §10.15.
// All of it goes into ONE batch (ninjaFx.ts): +1 draw call on Medium and on Low, inside the §3.4 ceiling of +5 / +3.
import { NINJA } from '../../shared/data/tuning.ts';
import type { SimEvent } from '../../shared/sim/world.ts';
import { LOOKS, type FxLook, type Hue } from '../exp/kaykitFx.ts';

export type V3 = [number, number, number];
export type C4 = [number, number, number, number];
export interface FxSink { tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4): void; }
/** the camera's right / up / forward unit vectors (world) */
export interface FxCam { r: V3; u: V3; f: V3; }
export interface FxPal { lumen: V3; violet: V3; gold: V3; /** #C6FAF6, the bright line of a damage spark (§8.4.5) */ white: V3;
  /** the other hues of the characters' looks (DES-021 §4.2); missing = lumen / violet */ teal?: V3; blossom?: V3; orchid?: V3; }
/** where an actor is drawn now (interpolated) and the height of its top; null = not on screen. Optional, for the place of a damage
 *  spark (answers round 2, item 6): `box` = the world bounds of the pose shown [minX, maxX, minZ, maxZ], `r` = the sim radius of the
 *  target, `fx, fz` = the way it faces */
export type ActorAt = (id: number) => { x: number; z: number; top: number; r?: number; box?: readonly [number, number, number, number]; fx?: number; fz?: number } | null;
/** the player as drawn now, and what the sim says about the counter (read-only) */
export interface FxPlayer { id: number; fx: number; fz: number; counterReady: boolean; down: boolean; }
/** CSS px that one metre along `dir` (default: the camera's right) covers on screen at a world point (0 = not on screen), the
 *  screen factor S of DES-008, and whether the viewer asked for reduced motion */
export interface FxScreen { pxPerM(x: number, y: number, z: number, dir?: V3): number; S: number; reduced?: boolean; }
/** DES-010 §11.2 item 2: the few annotations that must stay readable when the faded crab is in front of them go to a second sink
 *  (drawn without depth test, under the warnings). `player`: the player is hidden by a fading actor; `mark(id)`: that target is fading */
export interface FxNotes { sink: FxSink; player: boolean; mark(target: number): boolean; }

export const FX = {
  /** team A (DES-007 answers F1): collected only over clip ticks 3..5 / 3..5 / 6..9 of the three steps (a clip tick is a sim tick
   *  after the start), gone within 3 ticks, peak alpha 0.70 Medium / 0.55 Low */
  trail: { fadeTicks: 3, alpha: 0.7, alphaLow: 0.55, maxSamples: 48, window: [[3, 5], [3, 5], [6, 9]] as readonly (readonly [number, number])[] },
  /** F2: half width 0.12 (the sim's radius) / half length 0.30 m, centre 1.00 m up, alpha 0.95, tail over the two moves really flown
   *  but never past 1.00 m. A needle that really did damage leaves a diamond 0.08 x 0.08 m for 3 ticks, 0.80 -> 0 */
  needle: { halfWidth: NINJA.needle.radius, halfLen: 0.3, y: 1.0, tailM: Math.min(1.0, NINJA.needle.stepM * 2), alpha: 0.95, dot: 0.08, dotTicks: 3, dotAlpha: 0.8 },
  /** F3: three still strokes 0.07 x 0.30 m, 0.15 m apart, their lower edge 0.30 m above the top of the target as shown; when eaten,
   *  three lumen dots 0.08 m across for 4 ticks, moving apart sideways up to 0.30 m on Medium, staying put on Low */
  mark: { breakTicks: 4, strokeW: 0.07, strokeH: 0.3, gap: 0.15, lift: 0.3, alpha: 0.95, dot: 0.08, spread: 0.3 },
  /** design: two parallel violet lines (Low one), lumen edge at the pulse, fades in 6 ticks. The lines sit on the sim's corridor
   *  edges (halfWidth). team B, temporary: line widths, heights, alpha; each piece fades from its own pulse tick */
  shadow: { fadeTicks: 6, lineW: 0.05, y: 0.06, edgeW: 0.07, edgeY: 0.6, alpha: 0.8 },
  /** design: lumen threads gather into one diagonal edge, gold rim only on a ✦ hit, fades in 8 ticks. The edge is the sim's arc
   *  (range, cone). team B, temporary: thread count, how far apart they start, widths, the heights of the diagonal */
  /** spin slash (DES-025; team B, temporary): two blade arcs that go round the player `turns` times in the action's 18 ticks, a
   *  lumen-white band with a lumen rim on the sim's radius, and a thin ring that opens on each of the two hit ticks. Nothing on the
   *  ground is filled, and none of it is orange or red */
  spin: { turns: 2, cosHalf: 0.34, y: 0.95, w: 0.42, rimW: 0.07, rimGap: 0.1, alpha: 0.9, segs: 10, fadeTicks: 5, ringW: 0.09, ringY: 0.14, ringTicks: 7, ringAlpha: 0.8 },
  knot: { fadeTicks: 8, threads: 4, spreadM: 0.9, threadW: 0.035, edgeW: 0.16, rimW: 0.05, rimGap: 0.14, y0: 0.45, y1: 1.35, threadAlpha: 0.55, alpha: 0.95, segs: 10 },
  /** design: thin violet ribbon + lumen edge per pulse (9/15/21), fades 8 ticks after the last. The edge is the sim's arc.
   *  team B, temporary: widths (the third is twice as wide, as its damage is), the diagonal of each pulse, alphas; no debris yet (0 <= 8) */
  /** dodge groove (answers round 2, item 9): Medium only and not with reduced motion; along the way really dodged, 0.06 m up, 6 ticks
   *  per piece; a violet band 0.45 -> 0 and a lumen core half as wide 0.80 -> 0. Width min(0.18, max(0.10, 2 S / ppm), 4 S / ppm) m */
  groove: { w: 0.10, wMax: 0.18, minPx: 2, maxPx: 4, y: 0.06, outerAlpha: 0.45, coreAlpha: 0.8, ticks: 6 },
  /** F8 perfect: lumen diamond 0.28 x 0.28 m, 1.60 m above the player's root, 0.90 -> 0 in 6 ticks; it does not move or grow */
  perfect: { size: 0.28, y: 1.6, alpha: 0.9, ticks: 6 },
  /** F8 counter ready: lumen stroke 0.24 x 0.035 m, alpha 0.80, 1.10 m above the root and 0.12 m in front, while the sim has it */
  counter: { w: 0.24, h: 0.035, y: 1.1, front: 0.12, alpha: 0.8 },
  /** DES-007 §8.4.5 damage spark with the sizes of the round-2 answers (items 6 and 9): two parallel lines (long / short) 0.05 m apart,
   *  the short one shifted 0.03 m along; alpha 0.85 -> 0 evenly. Combo 1-2: 0.24 / 0.14 m for 4 ticks, the pair at least 6 S and at
   *  most 18 S CSS px on screen (the long line never over 0.40 m); combo 3, melee skills, ult: 0.32 / 0.18 m for 5 ticks, 8 S..24 S px
   *  (0.55 m). Line width min(0.08, max(0.04, 1.5 S / ppm), 2.5 S / ppm) m. Height 0.55 x the target's shown height within 0.35..1.0 m,
   *  0.02 m outside the side facing the player. Medium: up to 3 thin pieces per point (0.05 x 0.015 m, from 0.04 m out, + 0.14 u,
   *  shrinking to nothing, alpha <= 0.60 (1 - u)), dropped when they would leave the px cap; 6 points at once. Low: the long line
   *  only, 3 points */
  spark: { w: 0.04, wMinPx: 1.5, wMaxPx: 2.5, wCap: 0.08, alpha: 0.85,
    small: { len: [0.24, 0.14], ticks: 4, minPx: 6, px: 18, lenCap: 0.4 }, big: { len: [0.32, 0.18], ticks: 5, minPx: 8, px: 24, lenCap: 0.55 },
    hK: 0.55, hMin: 0.35, hMax: 1.0, points: 6, pointsLow: 3, bits: 3, gap: 0.05, shift: 0.03,
    bit: { len: 0.05, w: 0.015, start: 0.04, travel: 0.14, alpha: 0.6 }, bodyR: 0.45, skin: 0.02 },
  loom: { fadeTicks: 8, edgeW: 0.1, ribbonW: 0.2, ribbonGap: 0.2, ribbonAlpha: 0.5, alpha: 0.95, y: [[0.5, 1.3], [1.3, 0.5], [0.9, 0.9]] as [number, number][], segs: 12 },
} as const;

const HIT = NINJA.combo.steps.map((s) => s.hit);
const SQ = Math.SQRT1_2;
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 | null => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : null; };
const fade = (age: number, ticks: number) => (age < 0 ? 0 : Math.max(0, 1 - age / ticks));

interface Arc { x: number; z: number; fx: number; fz: number; }

export class NinjaFxCore {
  /** the sim tick the events being observed belong to (for the events that do not carry one) */
  private now = 0;
  private combo: { start: number; last: number; step: number } | null = null;
  /** b / p: grip and far end of the right-hand weapon; b2 / p2: the left-hand one, for a look with two trails */
  private samples: { t: number; b: V3; p: V3; b2?: V3; p2?: V3 }[] = [];
  private needles = new Map<number, { x0: number; z0: number; x1: number; z1: number; dx: number; dz: number; at: number; born: number; until: number }>();
  private marks: { target: number; from: number; until: number; broke: boolean; pos: V3 | null }[] = [];
  private segs: { x0: number; z0: number; x1: number; z1: number; at: number }[] = [];
  private knot: (Arc & { id: number; start: number; hit: number; gold: boolean; cancel: number }) | null = null;
  private loom: (Arc & { id: number; pulses: number[]; end: number }) | null = null;
  private spin: (Arc & { id: number; start: number; pulses: number[]; end: number }) | null = null;
  private steps = new Map<number, number>();
  private dots: { target: number; x: number; z: number; at: number }[] = [];
  private sparks: { key: string; target: number; x: number; z: number; dx: number; dz: number; inside: boolean; at: number; big: boolean; gold: boolean; pri: number }[] = [];
  private perfects: number[] = [];
  private groove: { x0: number; z0: number; x1: number; z1: number; at: number }[] = [];
  private pl: { x: number; z: number } | null = null;
  /** what the last draw made (QA) */
  last = { sparks: 0, bits: 0, dots: 0, groove: 0, perfect: 0, counter: 0, notes: 0 };

  private pal: FxPal;
  /** the character's look (DES-021 §4.2, kaykitFx.ts), set before each draw; Seyrin's by default */
  look: FxLook = LOOKS.seyrin;
  /** another module draws this body's skill pictures (kaykitFx.ts GRAND_LOOKS): the trail, knot, spin and ult are left out here */
  quiet = false;
  /** DES-040 §1: the red fire ult (src/render/fireUltFx.ts) draws this body's ult: the ribbons are left out here */
  noUlt = false;
  private hue(h: Hue): V3 {
    const P = this.pal;
    return h === 'lumen' ? P.lumen : h === 'hi' ? P.white : h === 'violet' ? P.violet : h === 'gold' ? P.gold : h === 'teal' ? P.teal ?? P.lumen : h === 'blossom' ? P.blossom ?? P.violet : P.orchid ?? P.violet;
  }
  /** Low tier: one shadow line, the mark's dots do not spread */
  low: boolean;
  constructor(pal: FxPal, low: boolean) { this.pal = pal; this.low = low; }

  reset() {
    this.combo = null; this.samples.length = 0; this.needles.clear(); this.marks.length = 0; this.segs.length = 0; this.knot = null; this.loom = null; this.spin = null;
    this.steps.clear(); this.dots.length = 0; this.sparks.length = 0; this.perfects.length = 0; this.groove.length = 0; this.pl = null;
  }
  /** once per sim step, before `observe`: where the player is after the step and whether the step was part of a dodge. A piece
   *  of groove is only the way really covered (nothing where the dash was blocked) */
  player(tick: number, x: number, z: number, dodging: boolean) {
    const p = this.pl;
    if (p && dodging && Math.hypot(x - p.x, z - p.z) > 1e-6) this.groove.push({ x0: p.x, z0: p.z, x1: x, z1: z, at: tick });
    while (this.groove.length && tick - this.groove[0].at > FX.groove.ticks + 2) this.groove.shift();
    this.pl = { x, z };
  }
  /** call with the tick just stepped before `observe` (needle moves and removals carry no tick of their own) */
  tick(t: number) { this.now = t; }

  observe(events: readonly SimEvent[]) {
    for (const e of events) {
      switch (e.t) {
        case 'action-start':
          this.now = Math.max(this.now, e.startTick);
          this.combo = e.kind === 'attack' ? { start: e.startTick + (FX.trail.window[e.step] ?? [0, HIT[e.step]])[0], last: e.startTick + (FX.trail.window[e.step] ?? [0, HIT[e.step]])[1], step: e.step } : null;
          if (e.kind === 'attack') { this.steps.set(e.id, e.step); if (this.steps.size > 8) this.steps.delete(this.steps.keys().next().value!); }
          if (e.kind === 'resonant_knot') this.knot = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, hit: Infinity, gold: false, cancel: Infinity };
          if (e.kind === 'lumen_loom') this.loom = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, pulses: [], end: Infinity };
          if (e.kind === 'spin_slash') this.spin = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, pulses: [], end: e.startTick + NINJA.spin.end };
          break;
        case 'action-cancel':
          if (this.combo && e.kind === 'attack') this.combo.last = Math.min(this.combo.last, e.tick);
          if (this.knot && this.knot.id === e.id && this.knot.hit === Infinity) this.knot.cancel = e.tick;
          if (this.loom && this.loom.id === e.id) this.loom.end = Math.min(this.loom.end, e.tick);
          if (this.spin && this.spin.id === e.id) this.spin.end = Math.min(this.spin.end, e.tick);
          break;
        case 'attack-pulse':
          if (e.kind === 'shadow_thread' && e.ex !== undefined && e.ez !== undefined) {
            if (Math.hypot(e.ex - e.x, e.ez - e.z) > 1e-6) this.segs.push({ x0: e.x, z0: e.z, x1: e.ex, z1: e.ez, at: e.tick });
          } else if (e.kind === 'resonant_knot' && this.knot && this.knot.id === e.actionId) this.knot.hit = e.tick;
          else if (e.kind === 'spin_slash' && this.spin && this.spin.id === e.actionId) this.spin.pulses.push(e.tick);
          else if (e.kind === 'lumen_loom' && this.loom && this.loom.id === e.actionId) {
            this.loom.pulses[e.pulseIndex] = e.tick;
            if (e.pulseIndex === NINJA.loom.hits.length - 1) this.loom.end = e.tick;
          }
          break;
        case 'hit': {
          if (!e.byPlayer || e.sourceActionKind === undefined) break;
          const kind = e.sourceActionKind, goldHit = kind === 'resonant_knot' && !!e.targetStunnedAtHit;
          if (goldHit && this.knot && this.knot.id === e.sourceActionId) this.knot.gold = true;
          if (kind === 'echo_needle') { this.dots.push({ target: e.target, x: e.x, z: e.z, at: this.now }); break; } // F2: the needle's own dot, no generic spark
          if (kind !== 'attack' && kind !== 'shadow_thread' && kind !== 'resonant_knot' && kind !== 'lumen_loom' && kind !== 'spin_slash') break;
          const key = `${e.sourceActionId}:${e.pulseIndex}:${e.target}`;
          if (this.sparks.some((k) => k.key === key)) break; // one point per real hit, whatever else the pulse sent
          const px = this.pl?.x ?? e.x, pz = this.pl?.z ?? e.z, l = Math.hypot(px - e.x, pz - e.z);
          const big = kind !== 'attack' || this.steps.get(e.sourceActionId!) === 2;
          // which points stay when there are too many (§8.4.5): a ✦ target hit by the knot, a counter hit, then the nearest, then the id
          this.sparks.push({ key, target: e.target, x: e.x, z: e.z, dx: l > 1e-6 ? (px - e.x) / l : 0, dz: l > 1e-6 ? (pz - e.z) / l : 1, inside: l <= 1e-6, at: this.now, big, gold: goldHit,
            pri: (goldHit ? 0 : e.counterApplied ? 1e3 : 2e3) + Math.min(999, l * 10) + e.target * 1e-6 });
          break;
        }
        case 'perfect': this.perfects.push(this.now); break;
        case 'needle-spawn':
          if (e.bolt) break; // DES-031: the mage's bolt has its own picture (src/exp/mageBolt.ts), no needle body
          this.needles.set(e.id, { x0: e.x, z0: e.z, x1: e.x, z1: e.z, dx: e.dx, dz: e.dz, at: e.tick, born: e.tick, until: Infinity });
          break;
        case 'needle-move': { const n = this.needles.get(e.id); if (n) { n.x0 = n.x1; n.z0 = n.z1; n.x1 = e.x; n.z1 = e.z; n.at = this.now; } break; }
        case 'needle-despawn': { const n = this.needles.get(e.id); if (n) n.until = this.now; break; }
        case 'mark-set':
          for (const m of this.marks) if (m.until === Infinity) m.until = e.tick; // a refresh: the same strokes go on
          this.marks.push({ target: e.target, from: e.tick, until: Infinity, broke: false, pos: null });
          break;
        case 'mark-expire': case 'mark-consume':
          for (const m of this.marks) if (m.target === e.target && m.until === Infinity) { m.until = e.tick; m.broke = e.t === 'mark-consume'; }
          break;
        case 'player-down':
          if (this.loom && this.loom.end === Infinity) this.loom.end = this.now;
          if (this.spin) this.spin.end = Math.min(this.spin.end, this.now);
          if (this.knot && this.knot.hit === Infinity) this.knot.cancel = Math.min(this.knot.cancel, this.now);
          if (this.combo) this.combo.last = Math.min(this.combo.last, this.now);
          break;
        case 'respawn': this.reset(); break;
      }
    }
  }

  /** once per rendered frame: where the blade is at render time t (world positions of socket_blade_base / socket_blade_tip), and
   *  where the left-hand weapon is when the body has one (a look with two trails draws it) */
  blade(t: number, base: V3, tip: V3, base2?: V3, tip2?: V3) {
    const c = this.combo;
    if (!c || t < c.start || t > c.last || this.look.trail.skip?.includes(c.step)) return;
    if (this.samples.length >= FX.trail.maxSamples) this.samples.shift();
    this.samples.push(base2 && tip2 ? { t, b: [...base], p: [...tip], b2: [...base2], p2: [...tip2] } : { t, b: [...base], p: [...tip] });
  }

  draw(main: FxSink, t: number, cam: FxCam, at: ActorAt, pl?: FxPlayer, screen?: FxScreen, notes?: FxNotes) {
    const { lumen, violet, gold } = this.pal;
    /** where the next shapes go: the depth-tested batch, or the annotation sink */
    let toNotes = false, noteTris = 0;
    const sink: FxSink = { tri: (a, b, c, ca, cb, cc) => { if (toNotes && notes) { notes.sink.tri(a, b, c, ca, cb, cc); noteTris++; } else main.tri(a, b, c, ca, cb, cc); } };
    const S1 = screen?.S ?? 1;
    /** a size in metres that has a floor and a ceiling in CSS px (and a world cap that wins over the floor); ppm <= 0: the base size */
    const fit = (base: number, minPx: number, maxPx: number, cap: number, ppm: number) => (ppm > 0 ? Math.min(cap, Math.max(base, (minPx * S1) / ppm), (maxPx * S1) / ppm) : base);
    const col = (c: V3, a: number): C4 => [c[0], c[1], c[2], a < 0 ? 0 : a > 1 ? 1 : a];
    const quad = (a: V3, b: V3, c: V3, d: V3, ca: C4, cb: C4, cc: C4, cd: C4) => { sink.tri(a, b, c, ca, cb, cc); sink.tri(a, c, d, ca, cc, cd); };
    /** a ribbon from A to B, `w` wide along the unit vector `side` */
    const ribbon = (A: V3, B: V3, side: V3, w: number, c: V3, aA: number, aB: number) =>
      quad(add(A, side, -w / 2), add(A, side, w / 2), add(B, side, w / 2), add(B, side, -w / 2), col(c, aA), col(c, aA), col(c, aB), col(c, aB));
    /** the sim's arc of an area attack: radius R across +-acos(cosHalf), rising from y0 (left) to y1 (right); width half outward, half up */
    const arc = (o: Arc, R: number, cosHalf: number, y0: number, y1: number, w: number, c: V3, a: number, segs: number) => {
      if (a <= 0) return;
      const sinHalf = Math.sqrt(1 - cosHalf * cosHalf), sx = o.fz, sz = -o.fx;
      // points of the chord's arc without trig calls per frame beyond one sqrt each: slerp by normalising the lerp of the two ends
      let prev: V3 | null = null, prevSide: V3 = [0, 1, 0], prevA = 0;
      for (let i = 0; i <= segs; i++) {
        const k = i / segs, s = (2 * k - 1) * sinHalf;
        let dx = o.fx * cosHalf + sx * s, dz = o.fz * cosHalf + sz * s;
        const l = Math.hypot(dx, dz); dx /= l; dz /= l;
        const p: V3 = [o.x + dx * R, y0 + (y1 - y0) * k, o.z + dz * R], side: V3 = [dx * SQ, SQ, dz * SQ];
        const ends = Math.min(1, 4 * k, 4 * (1 - k)) * a; // the ends taper off
        if (prev) quad(add(prev, prevSide, -w / 2), add(prev, prevSide, w / 2), add(p, side, w / 2), add(p, side, -w / 2), col(c, prevA), col(c, prevA), col(c, ends), col(c, ends));
        prev = p; prevSide = side; prevA = ends;
      }
    };

    // ---- combo trail (the look: its colour, the part of the weapon it spans, a rim, a second weapon; Seyrin: lumen, grip to tip)
    const S = this.samples, TL = this.look.trail, tc = this.hue(TL.hue), rim = TL.rim ? this.hue(TL.rim) : null, RIM = 0.08;
    const span = (b: V3, p: V3, k: number): V3 => (k === 0 ? b : k === 1 ? p : [b[0] + (p[0] - b[0]) * k, b[1] + (p[1] - b[1]) * k, b[2] + (p[2] - b[2]) * k]);
    const band = (ab: V3, ap: V3, bb: V3, bp: V3, fa: number, fb: number) => {
      // bright at the edge (tip), clear at the base
      const a1 = span(ab, ap, TL.reach), b1 = span(bb, bp, TL.reach);
      quad(span(ab, ap, TL.from), a1, b1, span(bb, bp, TL.from), col(tc, 0), col(tc, fa), col(tc, fb), col(tc, 0));
      if (rim) quad(a1, span(ab, ap, TL.reach + RIM), span(bb, bp, TL.reach + RIM), b1, col(rim, fa), col(rim, fa * 0.6), col(rim, fb * 0.6), col(rim, fb));
    };
    while (S.length && t - S[0].t >= FX.trail.fadeTicks && (S.length < 2 || t - S[1].t >= FX.trail.fadeTicks)) S.shift();
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1];
      if (b.t > t || this.quiet) break;
      const peak = this.low ? FX.trail.alphaLow : FX.trail.alpha, fa = fade(t - a.t, FX.trail.fadeTicks) * peak, fb = fade(t - b.t, FX.trail.fadeTicks) * peak;
      if (fa <= 0 && fb <= 0) continue;
      band(a.b, a.p, b.b, b.p, fa, fb);
      if (TL.two && a.b2 && a.p2 && b.b2 && b.p2) band(a.b2, a.p2, b.b2, b.p2, fa, fb);
    }

    // ---- needles (the look: the head's colour and length; the width shown stays the sim's radius)
    const shot = this.hue(this.look.shot.head), shotLen = this.look.shot.len;
    for (const [id, n] of this.needles) {
      if (t >= n.until) { this.needles.delete(id); continue; }
      if (t < n.born) continue;
      const k = Math.min(1, Math.max(0, t - (n.at - 1))), N = FX.needle;
      const c: V3 = [n.x0 + (n.x1 - n.x0) * k, N.y, n.z0 + (n.z1 - n.z0) * k], d: V3 = [n.dx, 0, n.dz];
      const side = unit(cross(d, cam.f)) ?? cam.r, A = N.alpha;
      const head = add(c, d, N.halfLen * shotLen), back = add(c, d, -N.halfLen * shotLen), l = add(c, side, N.halfWidth), r = add(c, side, -N.halfWidth);
      sink.tri(head, l, r, col(shot, A), col(shot, A), col(shot, A));
      sink.tri(back, r, l, col(shot, A), col(shot, A), col(shot, A));
      const flown = Math.hypot(c[0] - n.x0, c[2] - n.z0) + (n.at - 1 - n.born) * NINJA.needle.stepM, tail = Math.min(N.tailM, Math.max(0, flown));
      if (tail > 0.01) sink.tri(add(back, side, N.halfWidth * 0.5), add(back, side, -N.halfWidth * 0.5), add(back, d, -tail), col(shot, A * 0.5), col(shot, A * 0.5), col(shot, 0));
    }

    // ---- sound mark: three strokes, then the dots when it is eaten
    const M = FX.mark;
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      if (t < m.from) continue;
      if (t < m.until) {
        const p = at(m.target);
        if (!p) continue;
        m.pos = [p.x, p.top + M.lift, p.z];
        toNotes = !!notes?.mark(m.target);
        for (let j = -1; j <= 1; j++) {
          const c = add(m.pos, cam.r, j * M.gap);
          ribbon(c, add(c, cam.u, M.strokeH), cam.r, M.strokeW, violet, M.alpha, M.alpha);
        }
        toNotes = false;
        continue;
      }
      const age = t - m.until;
      if (!m.broke || age >= M.breakTicks) { this.marks.splice(i, 1); continue; }
      const p = at(m.target), o: V3 | null = m.pos ?? (p && [p.x, p.top + M.lift, p.z]);
      if (!o) continue;
      const q = age / M.breakTicks, a = (1 - q) * M.alpha, out = this.low ? 0 : q * M.spread;
      for (let j = -1; j <= 1; j++) {
        const c = add(add(o, cam.r, j * (M.gap + out)), cam.u, M.strokeH / 2), h = M.dot / 2;
        const C = col(lumen, a);
        quad(add(c, cam.u, h), add(c, cam.r, h), add(c, cam.u, -h), add(c, cam.r, -h), C, C, C, C);
      }
    }

    const diamond = (c: V3, half: number, cl: V3, a: number) => { const C = col(cl, a); quad(add(c, cam.u, half), add(c, cam.r, half), add(c, cam.u, -half), add(c, cam.r, -half), C, C, C, C); };
    this.last = { sparks: 0, bits: 0, dots: 0, groove: 0, perfect: 0, counter: 0, notes: 0 };

    // ---- F2: the dot of a needle that really did damage
    const N2 = FX.needle;
    for (let i = this.dots.length - 1; i >= 0; i--) {
      const d = this.dots[i], age = t - d.at;
      if (age >= N2.dotTicks) { this.dots.splice(i, 1); continue; }
      if (age < 0) continue;
      const p = at(d.target);
      diamond([d.x, p ? Math.min(N2.y, p.top) : N2.y, d.z], N2.dot / 2, shot, N2.dotAlpha * (1 - age / N2.dotTicks)); this.last.dots++;
    }

    // ---- §8.4.5 damage sparks: only for a real hit of a melee step, a skill or the ult
    const SP = FX.spark;
    for (let i = this.sparks.length - 1; i >= 0; i--) if (t - this.sparks[i].at >= (this.sparks[i].big ? SP.big.ticks : SP.small.ticks)) this.sparks.splice(i, 1);
    const shown = this.sparks.filter((k) => t >= k.at).sort((a, b) => a.pri - b.pri).slice(0, this.low ? SP.pointsLow : SP.points);
    const diag = unit(add(cam.r, cam.u))!, across = unit(add(cam.r, cam.u, -1))!, xMark = this.look.spark === 'cross';
    for (const k of shown) {
      const G = k.big ? SP.big : SP.small, age = t - k.at, u = age / G.ticks, a = SP.alpha * (1 - u), p = at(k.target);
      const y = Math.min(SP.hMax, Math.max(SP.hMin, SP.hK * (p?.top ?? 1)));
      // the side of the target that faces the player (as it stood at the hit); a player inside the target: the side opposite its facing
      const cx = p?.x ?? k.x, cz = p?.z ?? k.z;
      const nx = k.inside ? -(p?.fx ?? 0) : k.dx, nz = k.inside ? -(p?.fz ?? -1) : k.dz;
      let R: number = p?.r ?? SP.bodyR;
      if (p?.box) { // how far the shown bounds reach from the centre that way, never past the sim radius
        const tx = nx > 1e-9 ? (p.box[1] - cx) / nx : nx < -1e-9 ? (p.box[0] - cx) / nx : Infinity, tz = nz > 1e-9 ? (p.box[3] - cz) / nz : nz < -1e-9 ? (p.box[2] - cz) / nz : Infinity;
        const ray = Math.max(0, Math.min(tx, tz));
        if (Number.isFinite(ray)) R = p.r !== undefined ? Math.min(ray, p.r) : ray;
      }
      const c: V3 = [cx + nx * (R + SP.skin), y, cz + nz * (R + SP.skin)];
      const ppm = screen ? screen.pxPerM(c[0], c[1], c[2]) : -1;
      if (screen && !(ppm > 0)) continue; // not on screen: no picture (never pulled to the edge)
      // one scale for the pair, its gap and its shift: up to the px floor (the long line capped in metres), then down to the px cap, which always wins
      const E = Math.hypot(G.len[0], SP.gap);
      let sc = 1;
      if (ppm > 0) {
        if (E * ppm < G.minPx * S1) sc = Math.min((G.minPx * S1) / (E * ppm), G.lenCap / G.len[0]);
        if (E * sc * ppm > G.px * S1) sc = (G.px * S1) / (E * ppm);
      }
      const w = fit(SP.w, SP.wMinPx, SP.wMaxPx, SP.wCap, ppm);
      const line = (len: number, off: number, shift: number, cl: V3) => {
        const m = add(add(c, across, off * sc), diag, shift * sc);
        ribbon(add(m, diag, (-len / 2) * sc), add(m, diag, (len / 2) * sc), across, w, cl, a, a);
      };
      line(G.len[0], 0, 0, this.pal.white);
      // a look with crossing strokes (DES-021 §4.2): the second line as long as the first, across it through the same point (Low too)
      if (xMark) ribbon(add(c, across, (-G.len[0] / 2) * sc), add(c, across, (G.len[0] / 2) * sc), diag, w, k.gold ? gold : violet, a, a);
      if (!this.low) {
        if (!xMark) line(G.len[1], SP.gap, SP.shift, k.gold ? gold : violet);
        const B = SP.bit;
        for (let j = 0; j < SP.bits; j++) { // thin pieces flying off along three fixed ways in the camera plane
          const dir = j === 0 ? diag : j === 1 ? across : unit(add(diag, across, -1))!, side = j === 0 ? across : j === 1 ? diag : unit(add(diag, across))!;
          const from = (B.start + B.travel * u) * sc, len = B.len * sc * (1 - u), half = (B.w * sc * (1 - u)) / 2;
          if (ppm > 0 && (from + len + (E * sc) / 2) * ppm > G.px * S1 + 1e-9) continue; // it would leave the cap of this point: dropped first
          const o = add(c, dir, from), ba = Math.min(a, B.alpha * (1 - u)), C = col(lumen, ba);
          sink.tri(add(o, dir, len), add(o, side, half), add(o, side, -half), C, C, C); this.last.bits++;
        }
      }
      this.last.sparks++;
    }

    // ---- the dodge groove (Medium, not with reduced motion), the perfect diamond, the counter-ready stroke
    const GR = FX.groove;
    if (!this.low && !screen?.reduced) for (const g of this.groove) {
      const q = fade(t - g.at, GR.ticks);
      if (q <= 0 || t < g.at - 1) continue;
      const d = unit([g.x1 - g.x0, 0, g.z1 - g.z0]);
      if (!d) continue;
      const side: V3 = [d[2], 0, -d[0]];
      const ppm = screen ? screen.pxPerM((g.x0 + g.x1) / 2, GR.y, (g.z0 + g.z1) / 2, side) : -1;
      if (screen && !(ppm > 0)) continue;
      const W = fit(GR.w, GR.minPx, GR.maxPx, GR.wMax, ppm), A: V3 = [g.x0, GR.y, g.z0], B: V3 = [g.x1, GR.y, g.z1];
      ribbon(A, B, side, W, violet, GR.outerAlpha * q, GR.outerAlpha * q);
      ribbon(A, B, side, W / 2, lumen, GR.coreAlpha * q, GR.coreAlpha * q);
      this.last.groove++;
    }
    const me = pl ? at(pl.id) : null;
    toNotes = !!notes?.player;
    const PF = FX.perfect;
    for (let i = this.perfects.length - 1; i >= 0; i--) {
      const age = t - this.perfects[i];
      if (age >= PF.ticks) { this.perfects.splice(i, 1); continue; }
      if (age < 0 || !me) continue;
      diamond([me.x, PF.y, me.z], PF.size / 2, lumen, PF.alpha * (1 - age / PF.ticks)); this.last.perfect++;
    }
    const CT = FX.counter;
    if (pl && me && pl.counterReady && !pl.down) {
      const c: V3 = [me.x + pl.fx * CT.front, CT.y, me.z + pl.fz * CT.front];
      ribbon(add(c, cam.r, -CT.w / 2), add(c, cam.r, CT.w / 2), cam.u, CT.h, lumen, CT.alpha, CT.alpha); this.last.counter++;
    }
    toNotes = false;

    // ---- shadow-thread step: the walked pieces
    const SH = FX.shadow, hw = NINJA.shadow.halfWidth;
    while (this.segs.length && t - this.segs[0].at >= SH.fadeTicks) this.segs.shift();
    for (const s of this.segs) {
      const a = fade(t - s.at, SH.fadeTicks) * SH.alpha;
      if (a <= 0) continue;
      const d = unit([s.x1 - s.x0, 0, s.z1 - s.z0])!, side: V3 = [d[2], 0, -d[0]];
      const A: V3 = [s.x0, SH.y, s.z0], B: V3 = [s.x1, SH.y, s.z1];
      if (this.low) ribbon(A, B, side, SH.lineW, violet, a, a);
      else for (const k of [-hw, hw]) ribbon(add(A, side, k), add(B, side, k), side, SH.lineW, violet, a, a);
      ribbon([s.x0, SH.edgeY, s.z0], [s.x1, SH.edgeY, s.z1], side, SH.edgeW, lumen, a, a);
    }

    // ---- resonant knot: threads gather during the prep, one edge at the hit
    const K = FX.knot, kn = this.quiet ? null : this.knot;
    if (this.quiet) { this.knot = null; this.spin = null; this.loom = null; }
    if (kn && t >= kn.start) {
      const R = NINJA.knot.range, cosH = NINJA.knot.cosHalf;
      if (t >= kn.hit) {
        const a = fade(t - kn.hit, K.fadeTicks);
        if (a <= 0) this.knot = null;
        else {
          arc(kn, R - K.edgeW * SQ / 2, cosH, K.y0, K.y1, K.edgeW, lumen, a * K.alpha, K.segs);
          if (kn.gold) for (const g of [-K.rimGap, K.rimGap]) arc(kn, R - K.edgeW * SQ / 2 + g, cosH, K.y0 + g, K.y1 + g, K.rimW, gold, a * K.alpha, K.segs);
        }
      } else if (t >= kn.cancel || t > kn.start + NINJA.knot.end) this.knot = null; // cancelled, or the hit never came
      else {
        const q = Math.min(1, (t - kn.start) / NINJA.knot.hit);
        for (let i = 0; i < K.threads; i++) arc(kn, R - (1 - q) * K.spreadM * ((i + 1) / K.threads), cosH, K.y0, K.y1, K.threadW, lumen, q * K.threadAlpha, K.segs);
      }
    }

    // ---- spin slash: two arcs going round, a ring on each hit tick
    const SPN = FX.spin, sp = this.spin;
    if (sp && t >= sp.start) {
      const R = NINJA.spin.radius, a = t < sp.end ? Math.min(1, (t - sp.start) / 2) : fade(t - sp.end, SPN.fadeTicks);
      if (a <= 0 && sp.pulses.every((pt) => t - pt >= SPN.ringTicks)) this.spin = null;
      else {
        const white = this.hue('hi'), ang = ((Math.min(t, sp.end) - sp.start) / NINJA.spin.end) * SPN.turns * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
        if (a > 0) for (const k of [1, -1]) {
          const o: Arc = { x: sp.x, z: sp.z, fx: k * (sp.fx * c - sp.fz * s), fz: k * (sp.fx * s + sp.fz * c) };
          arc(o, R - SPN.w * SQ / 2, SPN.cosHalf, SPN.y, SPN.y, SPN.w, white, a * SPN.alpha, SPN.segs);
          arc(o, R + SPN.rimGap, SPN.cosHalf, SPN.y, SPN.y, SPN.rimW, lumen, a * SPN.alpha, SPN.segs);
        }
        for (const pt of sp.pulses) {
          const q = (t - pt) / SPN.ringTicks;
          if (q < 0 || q >= 1) continue;
          for (const [fx, fz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) arc({ x: sp.x, z: sp.z, fx, fz }, R * (0.7 + 0.3 * q), 0.7, SPN.ringY, SPN.ringY, SPN.ringW, lumen, (1 - q) * SPN.ringAlpha, 5);
        }
      }
    }

    // ---- the ult: one ribbon + edge per pulse the sim made, all fading together after the last
    const L = FX.loom, lm = this.loom;
    if (lm && this.noUlt) this.loom = null;
    else if (lm) {
      const a = t < lm.end ? 1 : fade(t - lm.end, L.fadeTicks);
      if (a <= 0) this.loom = null;
      else {
        const R = NINJA.loom.range, cosH = NINJA.loom.cosHalf;
        lm.pulses.forEach((pt, i) => {
          if (pt === undefined || t < pt || pt > lm.end) return;
          const heavy = NINJA.loom.dmg[i] / NINJA.loom.dmg[0], [y0, y1] = L.y[i] ?? L.y[0], w = L.edgeW * heavy;
          arc(lm, R - w * SQ / 2, cosH, y0, y1, w, lumen, a * L.alpha, L.segs);
          arc(lm, R - L.ribbonGap - w, cosH, y0, y1, L.ribbonW * heavy, violet, a * L.ribbonAlpha, L.segs);
        });
      }
    }
    this.last.notes = noteTris;
  }
}
