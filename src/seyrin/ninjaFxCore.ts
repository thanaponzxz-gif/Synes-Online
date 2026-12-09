// Player VFX of `ninja-roam-1` (DES-007 §3.4), the part with no engine in it: sim events in, coloured triangles out.
// A picture of the sim only (ADR-002): it reads events and never answers. Every moment comes from an event's own tick and
// every range / angle / width from NINJA in tuning.ts, so the picture cannot drift from what the sim judged.
// Time t is in sim ticks as in animPlan.ts: t = T shows the state after sim step T (the renderer draws t = world.tick - 2 + alpha).
// Sizes the design does not give (FX below, marked "team B, temporary") are questions for team A in DES-009 §10.15.
// All of it goes into ONE batch (ninjaFx.ts): +1 draw call on Medium and on Low, inside the §3.4 ceiling of +5 / +3.
import { NINJA } from '../../shared/data/tuning.ts';
import type { SimEvent } from '../../shared/sim/world.ts';
import { LOOKS, type FxLook, type Hue } from '../exp/kaykitFx.ts';
import { R45, RGB, TIER, sprite, streaks, stroke, groundRing, hash01, cutSprite, screenAngle, CUT, type Draw45, type Layer, type Pc, type Code } from './fx45.ts';

export type V3 = [number, number, number];
export type C4 = [number, number, number, number];
/** a triangle sink; the UVs (DES-045 atlas) are optional: a sink without an atlas ignores them */
export interface FxSink {
  tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4, ua?: readonly [number, number], ub?: readonly [number, number], uc?: readonly [number, number]): void;
  /** DES-045 B9 / B18: the triangles that follow are one layer of this tier (-1 = it ended); a recording sink (LayerRecorder) uses it */
  piece?(tier: number): void;
}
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
 *  screen factor S of DES-008, and whether the viewer asked for reduced motion; `cap(x, z)` (DES-045 §3): the alpha cap of one effect
 *  layer at a ground point: 1, or less inside a warning / near a monster winding up */
export interface FxScreen { pxPerM(x: number, y: number, z: number, dir?: V3): number; S: number; reduced?: boolean; cap?(x: number, z: number): number; busy?(x: number, y: number, z: number, rPx: number): void; rockNear?(x: number, z: number, t: number): boolean; }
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
/** a gradient inside one layer (linear rgb): a at 0, b at 1 */
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

interface Arc { x: number; z: number; fx: number; fz: number; }
/** a real hit of the player's (`kind`, its pulse, the combo step, the group = one action's pulse: DES-045 draws glow / streaks once per group) */
type Cls3 = 'axe' | 'twin' | 'stub';
interface HitPt { key: string; group: string; kind: string; pulse: number; step: number; counter: boolean; target: number; x: number; z: number; dx: number; dz: number; inside: boolean; at: number; big: boolean; gold: boolean; pri: number }

export class NinjaFxCore {
  /** the sim tick the events being observed belong to (for the events that do not carry one) */
  private now = 0;
  private combo: { start: number; last: number; step: number } | null = null;
  /** b / p: grip and far end of the right-hand weapon; b2 / p2: the left-hand one, for a look with two trails */
  private samples: { t: number; b: V3; p: V3; b2?: V3; p2?: V3 }[] = [];
  private needles = new Map<number, { x0: number; z0: number; x1: number; z1: number; dx: number; dz: number; at: number; born: number; until: number; bolt?: boolean }>();
  private marks: { target: number; from: number; until: number; broke: boolean; pos: V3 | null }[] = [];
  private segs: { x0: number; z0: number; x1: number; z1: number; at: number }[] = [];
  private knot: (Arc & { id: number; start: number; hit: number; gold: boolean; cancel: number; hits: number }) | null = null;
  private loom: (Arc & { id: number; pulses: number[]; end: number }) | null = null;
  private spin: (Arc & { id: number; start: number; pulses: number[]; end: number }) | null = null;
  private steps = new Map<number, number>();
  private dots: { target: number; x: number; z: number; at: number }[] = [];
  /** a real hit of the player's (`kind`, its pulse, the combo step, the group = one action's pulse: DES-045 draws glow / streaks once per group) */
  private sparks: HitPt[] = [];
  /** DES-045: monsters' hits on the player, the chime-storm fields (by the action that made them) */
  private hurts: { at: number; target: number }[] = [];
  private fields = new Map<number, { x: number; z: number; r: number; start: number; end: number }>();
  /** DES-045 (team A, owner approved 2026-12-07): the soft layered look from the VFX atlas (ninjaFx.ts turns it on; `?fx45=0` = the
   *  picture before). Off: every line below draws exactly as before */
  fx45 = false;
  /** DES-045 §5: the picture clock of the player's own pose, strokes and sparks (a Low hit-stop holds it); the identity otherwise */
  held: (t: number) => number = (t) => t;
  /** DES-045 QA: sprite quads and strokes of the last draw */
  n45 = { sprites: 0, strokes: 0 };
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
  /** DES-045 §6: a skill stroke in the class's own hue (mage violet, rogue blossom, barbarian teal, knight lumen-white); Seyrin keeps
   *  the recipe's colour `dflt` */
  private classHue(dflt: V3): V3 { return this.look === LOOKS.seyrin ? dflt : this.hue(this.look.s45.edge.hue); }
  /** Low tier: one shadow line, the mark's dots do not spread */
  low: boolean;
  constructor(pal: FxPal, low: boolean) { this.pal = pal; this.low = low; }

  reset() {
    this.combo = null; this.samples.length = 0; this.needles.clear(); this.marks.length = 0; this.segs.length = 0; this.knot = null; this.loom = null; this.spin = null;
    this.steps.clear(); this.dots.length = 0; this.sparks.length = 0; this.perfects.length = 0; this.groove.length = 0; this.pl = null;
    this.hurts.length = 0; this.fields.clear();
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
          if (e.kind === 'resonant_knot') this.knot = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, hit: Infinity, gold: false, cancel: Infinity, hits: 0 };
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
          if (!e.byPlayer) { // DES-045 §2: a monster's blow on the player, drawn from the tick its damage happened, never before
            if (this.fx45 && e.amount > 0) { this.hurts.push({ at: this.now, target: e.target }); if (this.hurts.length > 4) this.hurts.shift(); }
            break;
          }
          if (e.sourceActionKind === undefined) break;
          const kind = e.sourceActionKind, goldHit = kind === 'resonant_knot' && !!e.targetStunnedAtHit;
          if (goldHit && this.knot && this.knot.id === e.sourceActionId) this.knot.gold = true;
          if (kind === 'resonant_knot' && this.knot && this.knot.id === e.sourceActionId) this.knot.hits++;
          if (kind === 'echo_needle') { this.dots.push({ target: e.target, x: e.x, z: e.z, at: this.now }); break; } // F2: the needle's own dot, no generic spark
          if (kind !== 'attack' && kind !== 'shadow_thread' && kind !== 'resonant_knot' && kind !== 'lumen_loom' && kind !== 'spin_slash' && !(this.fx45 && kind === 'chime_storm')) break;
          const key = `${e.sourceActionId}:${e.pulseIndex}:${e.target}`;
          if (this.sparks.some((k) => k.key === key)) break; // one point per real hit, whatever else the pulse sent
          const px = this.pl?.x ?? e.x, pz = this.pl?.z ?? e.z, l = Math.hypot(px - e.x, pz - e.z);
          const step = this.steps.get(e.sourceActionId!) ?? 0, big = kind !== 'attack' || step === 2;
          // which points stay when there are too many (§8.4.5): a ✦ target hit by the knot, a counter hit, then the nearest, then the id
          this.sparks.push({ key, group: `${e.sourceActionId}:${e.pulseIndex}`, kind, pulse: e.pulseIndex ?? 0, step, counter: !!e.counterApplied,
            target: e.target, x: e.x, z: e.z, dx: l > 1e-6 ? (px - e.x) / l : 0, dz: l > 1e-6 ? (pz - e.z) / l : 1, inside: l <= 1e-6, at: this.now, big, gold: goldHit,
            pri: (goldHit ? 0 : e.counterApplied ? 1e3 : 2e3) + Math.min(999, l * 10) + e.target * 1e-6 });
          break;
        }
        case 'field-spawn': if (this.fx45) { this.fields.set(e.actionId, { x: e.x, z: e.z, r: e.r, start: e.tick, end: Infinity }); if (this.fields.size > 4) this.fields.delete(this.fields.keys().next().value!); } break;
        case 'field-end': for (const f of this.fields.values()) if (f.end === Infinity && f.start <= e.tick) { f.end = e.tick; break; } break;
        case 'perfect': this.perfects.push(this.now); break;
        case 'needle-spawn':
          if (e.bolt && !this.fx45) break; // DES-031: the mage's bolt has its own picture (src/exp/mageBolt.ts), no needle body; DES-045 §6 draws it here
          this.needles.set(e.id, { x0: e.x, z0: e.z, x1: e.x, z1: e.z, dx: e.dx, dz: e.dz, at: e.tick, born: e.tick, until: Infinity, bolt: !!e.bolt });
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
    const sink: FxSink = { tri: (a, b, c, ca, cb, cc, ua, ub, uc) => { if (toNotes && notes) { notes.sink.tri(a, b, c, ca, cb, cc); noteTris++; } else main.tri(a, b, c, ca, cb, cc, ua, ub, uc); }, piece: (k) => main.piece?.(k) };
    const S1 = screen?.S ?? 1;
    // DES-045: the layered look (needs the screen: every size is CSS px); th = the clock of the player's own pieces (a Low hit-stop holds it)
    this.n45 = { sprites: 0, strokes: 0 }; this.reduced45 = !!screen?.reduced;
    const d45: Draw45 | null = this.fx45 && screen ? { sink, r: cam.r, u: cam.u, f: cam.f, S: S1, ppm: (x, y, z, dir) => screen.pxPerM(x, y, z, dir), cap: (x, z) => screen.cap?.(x, z) ?? 1, busy: (c, r) => screen.busy?.(c[0], c[1], c[2], r * S1), k: 0, n: this.n45 } : null;
    const th = d45 ? this.held(t) : t;
    if (d45) this.ground45(d45, t, th, screen!);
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
    // DES-045 §6: the class's tail (ticks) and the player's own clock (a hit-stop holds the swing)
    const E45 = this.look.s45.edge, tFade = d45 ? E45.tail : FX.trail.fadeTicks, tt = d45 ? th : t;
    while (S.length && tt - S[0].t >= tFade && (S.length < 2 || tt - S[1].t >= tFade)) S.shift();
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1];
      if (b.t > tt || this.quiet) break;
      const peak = this.low ? FX.trail.alphaLow : FX.trail.alpha, fa = fade(tt - a.t, tFade) * peak, fb = fade(tt - b.t, tFade) * peak;
      if (fa <= 0 && fb <= 0) continue;
      band(a.b, a.p, b.b, b.p, fa, fb);
      if (TL.two && a.b2 && a.p2 && b.b2 && b.p2) band(a.b2, a.p2, b.b2, b.p2, fa, fb);
    }
    // DES-045 §3 / §6: the swing's edge as a soft line of the class's width along the weapon's far end, a teal line under it; the
    // tail end fades out (the newest end is the brightest)
    if (d45 && !this.quiet && S.length >= 2) {
      const edge = (pick: (s: (typeof S)[number]) => [V3, V3] | null) => {
        const pts: V3[] = [], sides: V3[] = [], al: number[] = [];
        for (const s of S) {
          if (s.t > tt) break;
          const g = pick(s); if (!g) continue;
          const [base, tip] = g, dir = unit([tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]]);
          if (!dir) continue;
          pts.push(span(base, tip, TL.reach)); sides.push(dir); al.push(fade(tt - s.t, tFade) * 0.85);
        }
        if (pts.length >= 2) stroke(d45, pts, sides, E45.px, this.hue(E45.hue), al, { under: true });
      };
      edge((s) => [s.b, s.p]);
      if (TL.two) edge((s) => (s.b2 && s.p2 ? [s.b2, s.p2] : null));
    }

    // ---- needles (the look: the head's colour and length; the width shown stays the sim's radius)
    const shot = this.hue(this.look.shot.head), shotLen = this.look.shot.len;
    for (const [id, n] of this.needles) {
      if (t >= n.until) { this.needles.delete(id); continue; }
      if (t < n.born) continue;
      const k = Math.min(1, Math.max(0, t - (n.at - 1))), N = FX.needle;
      const c: V3 = [n.x0 + (n.x1 - n.x0) * k, N.y, n.z0 + (n.z1 - n.z0) * k], d: V3 = [n.dx, 0, n.dz];
      const side = unit(cross(d, cam.f)) ?? cam.r, A = N.alpha;
      if (n.bolt) { if (d45) this.bolt45(d45, n, c, d, side, t); continue; } // DES-045 §6: the ranged basic attack's bolt (orb / arrow)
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
    type Spark = HitPt;
    // DES-045: a hit's layers last as long as its longest layer; the player's own hits run on the player's clock (th), the field's on t
    const life45 = (k: Spark) => (k.kind === 'resonant_knot' ? R45.knot.smoke.ticks : k.kind === 'spin_slash' ? R45.spin.sparks.ticks : k.kind === 'chime_storm' ? R45.storm.glow.ticks : k.kind === 'attack' ? R45.basic.stroke.ticks : k.kind === 'lumen_loom' ? R45.spin.core.ticks : 0);
    const C3 = this.cls3(), lifeC = (k: Spark) => (C3 && life45(k) ? this.life3(C3, k.kind) : life45(k));
    const lifeOf = (k: Spark) => (d45 && life45(k) ? lifeC(k) : k.big ? SP.big.ticks : SP.small.ticks);
    const tOf = (k: Spark) => (d45 && k.kind !== 'chime_storm' ? th : t);
    for (let i = this.sparks.length - 1; i >= 0; i--) if (tOf(this.sparks[i]) - this.sparks[i].at >= lifeOf(this.sparks[i])) this.sparks.splice(i, 1);
    const shown = this.sparks.filter((k) => tOf(k) >= k.at).sort((a, b) => a.pri - b.pri).slice(0, Math.min(this.low ? SP.pointsLow : SP.points, d45 && C3 ? R45.cls.points : Infinity));
    const diag = unit(add(cam.r, cam.u))!, across = unit(add(cam.r, cam.u, -1))!, xMark = this.look.spark === 'cross';
    const groups = new Set<string>();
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
      if (d45 && life45(k)) { // DES-045 §2: the hit's layers
        const first = !groups.has(k.group); groups.add(k.group);
        if (C3) this.hit3(d45, C3, k, c, tOf(k) - k.at, first, diag); else this.hit45(d45, k, c, tOf(k) - k.at, first, diag, across);
        this.last.sparks++;
        continue;
      }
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
      if (d45 && th >= kn.hit) { // DES-045 §2: the cut as a soft 8 px line on the sim's arc (outer edge = the range), 8 ticks; gold rims on a ✦ hit
        const a = fade(th - kn.hit, K.fadeTicks);
        if (a <= 0) this.knot = null;
        else {
          const KS = R45.knot.slash, sil = this.look.s45.sil?.knot, C3 = this.cls3();
          if (C3) this.knot3(d45, C3, kn, R, th - kn.hit); // B1 (three classes): the slot's own pieces, no gold rim
          else if (sil === 'petal') this.petal45(d45, kn, R, th - kn.hit); // B1: the mage's standing rune petal instead of the slash
          else if (sil === 'arrow') this.arrow45(d45, kn, R, th - kn.hit); // B1: the ranger's arrow instead of the crescent
          else {
            this.arc45(d45, kn, R, cosH, K.y0, K.y1, KS.w, this.classHue(RGB[KS.c]), a * KS.a, K.segs, false); // no teal under-line: it is the 5th layer over a hit; §6: the class's hue
            if (kn.gold) for (const g of [-K.rimGap, K.rimGap]) this.arc45(d45, kn, R + g, cosH, K.y0 + g, K.y1 + g, 3, gold, a * K.alpha, K.segs, false);
          }
        }
      } else if (t >= kn.hit && !d45) {
        const a = fade(t - kn.hit, K.fadeTicks);
        if (a <= 0) this.knot = null;
        else {
          arc(kn, R - K.edgeW * SQ / 2, cosH, K.y0, K.y1, K.edgeW, lumen, a * K.alpha, K.segs);
          if (kn.gold) for (const g of [-K.rimGap, K.rimGap]) arc(kn, R - K.edgeW * SQ / 2 + g, cosH, K.y0 + g, K.y1 + g, K.rimW, gold, a * K.alpha, K.segs);
        }
      } else if (t >= kn.hit) { /* held: the cut shows when the player's clock reaches it */ } else if (t >= kn.cancel || t > kn.start + NINJA.knot.end) this.knot = null; // cancelled, or the hit never came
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
        if (d45) { // DES-045 §2: two soft blade arcs on the sim's radius, each its newest 5 ticks of path (the tail fades), the class's width
          const A2 = R45.spin.arc, tq = Math.min(th, sp.end), w = (NINJA.spin.end > 0 ? (SPN.turns * Math.PI * 2) / NINJA.spin.end : 0);
          const head = ((tq - sp.start) / NINJA.spin.end) * SPN.turns * Math.PI * 2 + Math.acos(SPN.cosHalf), face = Math.atan2(sp.fz, sp.fx);
          // B1: the mage's blades are rune petal arcs (magic_02 unwrapped, beads kept round), the knight's a wide blade thin at its tail
          const sil = this.look.s45.sil?.spin, CS = R45.cls, tailT = sil === 'rune' ? CS.rune.tail : sil === 'blade' ? CS.blade.tail : A2.tail, peak = sil === 'rune' ? CS.rune.a : sil === 'blade' ? CS.blade.a : A2.a;
          const tail = Math.min((160 * Math.PI) / 180, w * Math.min(tailT, Math.max(1, tq - sp.start + 1))), aa = (th < sp.end ? Math.min(1, (th - sp.start) / 2) : fade(th - sp.end, SPN.fadeTicks)) * peak;
          const px = sil === 'rune' ? CS.rune.w : sil === 'blade' ? CS.blade.w : Math.max(A2.w, this.look.s45.edge.px), hue = sil === 'rune' ? RGB[CS.rune.c] : sil === 'blade' ? RGB[CS.blade.c] : this.classHue(white); // §6: the class's hue
          let n = 12, rep = 1;
          if (sil === 'rune') { const ppm = d45.ppm(sp.x, SPN.y, sp.z); rep = Math.max(1, Math.round((tail * R * (ppm > 0 ? ppm : 30)) / (1.6 * px * d45.S))); n = Math.min(24, Math.max(4, rep * 2)); }
          const C3 = this.cls3();
          if (C3) this.spin3(d45, C3, sp, th, face + head); // B1 (three classes): pieces from each pulse only (no spin drawn before a hit)
          else if (aa > 0) for (const k of [0, Math.PI]) {
            const pts: V3[] = [], inw: V3[] = [], al: number[] = [], wk: number[] = [];
            for (let i = 0; i <= n; i++) {
              const q = i / n, an = face + k + head - tail * (1 - q), dx = Math.cos(an), dz = Math.sin(an);
              pts.push([sp.x + dx * R, SPN.y, sp.z + dz * R]); inw.push([-dx, 0, -dz]); al.push(aa * Math.min(1, q / 0.75) * Math.min(1, (1 - q) / 0.08 + 0.4));
              wk.push(q < 0.85 ? 0.35 + (0.65 * q) / 0.85 : 1 - ((q - 0.85) / 0.15) * 0.45);
            }
            if (sil === 'rune') stroke(d45, pts, inw, px, hue, al, { inward: inw, cell: 'rune', uRepeat: rep });
            else if (sil === 'blade') stroke(d45, pts, inw, px, hue, al, { inward: inw, under: true, wk });
            else stroke(d45, pts, inw, px, hue, al, { inward: inw, under: true });
          }
        } else if (a > 0) for (const k of [1, -1]) {
          const o: Arc = { x: sp.x, z: sp.z, fx: k * (sp.fx * c - sp.fz * s), fz: k * (sp.fx * s + sp.fz * c) };
          arc(o, R - SPN.w * SQ / 2, SPN.cosHalf, SPN.y, SPN.y, SPN.w, white, a * SPN.alpha, SPN.segs);
          arc(o, R + SPN.rimGap, SPN.cosHalf, SPN.y, SPN.y, SPN.rimW, lumen, a * SPN.alpha, SPN.segs);
        }
        if (!d45) for (const pt of sp.pulses) { // DES-045: the pulse ring is a soft ground line (ground45)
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
    // ---- DES-045 §2: a monster's blow on the player: a violet scratch, a small flash, two streaks (the real clock: the player was hit)
    if (d45) {
      const H2 = R45.hurt;
      for (let i = this.hurts.length - 1; i >= 0; i--) {
        const h = this.hurts[i], age = t - h.at;
        if (age >= H2.stroke.ticks) { this.hurts.splice(i, 1); continue; }
        if (age < 0 || !pl || h.target !== pl.id) continue;
        const p = at(h.target);
        if (!p) continue;
        const c = add([p.x, Math.min(SP.hMax, Math.max(SP.hMin, SP.hK * p.top)), p.z], cam.f, -0.4), seed = h.at * 13 + h.target;
        const lay = (L: Layer, rot = 0) => { if (age < L.ticks) sprite(d45, L.cell, c, L.px, RGB[L.c], L.a * (1 - age / L.ticks), rot); };
        lay(H2.stroke, (hash01(seed, 3) - 0.5) * 1.2); lay(H2.core);
        streaks(d45, H2.sparks, c, age, seed, this.sparkN(H2.sparks.n, !!screen?.reduced));
      }
    }
    this.last.notes = noteTris;
  }

  /** DES-045 §2 / §5: how many streaks a layer draws: x 2 on Medium / High, halved with reduced motion (never 0) */
  private sparkN(n: number, reduced: boolean) { return Math.max(1, Math.ceil(n * (this.low ? 1 : R45.rich.sparks) * (reduced ? 0.5 : 1))); }

  /** DES-045 §2: the ground pieces, drawn first in the batch (under everything else of it): skill 1's pulse ring, skill 2's tear and
   *  smoke, skill 3's field edge and rune ring. Every ring keeps the sim's radius as its outer edge */
  private ground45(d: Draw45, t: number, th: number, screen: FxScreen) {
    const C3 = this.cls3(), sp = this.quiet ? null : this.spin, RG = C3 ? R45.cls[C3].ring : R45.spin.ring;
    if (sp) for (const pt of sp.pulses) {
      const age = th - pt;
      if (age >= 0 && age < RG.ticks) { d.k = TIER.line; groundRing(d, sp.x, sp.z, 0.07, NINJA.spin.radius, RG.w, RGB[RG.c], RG.a * (1 - age / RG.ticks), 'ring', 48); d.k = TIER.shape; }
    }
    const kn = this.quiet ? null : this.knot, KN = R45.knot;
    if (kn && kn.hit !== Infinity) {
      const age = th - kn.hit, R = NINJA.knot.range;
      // a rock / ice burst on the cut throws its own dust and crack there: the knot's smoke and tear give way to it (§7, smoke first)
      // B1: the mage's standing petal is the cut's own shape: no tear / smoke under it
      const rock = !!screen.rockNear?.(kn.x + kn.fx * R * 0.55, kn.z + kn.fz * R * 0.55, kn.hit) || this.look.s45.sil?.knot === 'petal';
      if (!C3 && !rock && age >= 0 && age < KN.tear.ticks) { // B1 (three classes): no tear or smoke (not in their table) // the tear lies along the facing inside the cone; the smoke stands over the cut
        d.k = TIER.line;
        sprite(d, KN.tear.cell, [kn.x + kn.fx * R * 0.55, 0.04, kn.z + kn.fz * R * 0.55], KN.tear.px, RGB[KN.tear.c], KN.tear.a * (1 - age / KN.tear.ticks), Math.atan2(-kn.fx, kn.fz), true);
        const smokes = this.low ? 1 : 1 + R45.rich.smoke;
        for (let i = 0; i < smokes; i++) {
          const k = i === 0 ? 0.6 : 0.35, rise = 0.15 * (age / KN.smoke.ticks);
          d.k = TIER.smoke;
          sprite(d, KN.smoke.cell, [kn.x + kn.fx * R * k, 0.5 + rise, kn.z + kn.fz * R * k], KN.smoke.px, RGB[KN.smoke.c], KN.smoke.a * (1 - age / KN.smoke.ticks), i * 1.3);
        }
        d.k = TIER.shape;
      }
    }
    const ST = R45.storm;
    for (const [id, f] of this.fields) {
      const out = f.end === Infinity ? 1 : fade(t - f.end, ST.rune.fade);
      if (out <= 0) { this.fields.delete(id); continue; }
      if (t < f.start) continue;
      const a = out * Math.min(1, (t - f.start + 1) / 3), ppm = d.ppm(f.x, 0.07, f.z, [1, 0, 0]), edgeM = ppm > 0 ? (ST.edge.w * d.S) / ppm : 0.1;
      d.k = TIER.line; // the field's lines give way where a pixel is full (a hit core or a silhouette is there)
      const EG = C3 ? R45.cls[C3].ring : ST.edge;
      groundRing(d, f.x, f.z, 0.07, f.r, EG.w, RGB[EG.c], EG.a * a, 'ring', 64);
      if (C3) this.field3(d, C3, f, a, edgeM); // B1 (three classes): the class's pieces instead of the rune ring, still (no turn)
      else groundRing(d, f.x, f.z, 0.075, f.r - edgeM, 8, RGB[ST.rune.c], ST.rune.a * a, 'rune', 96, screen.reduced ? 0 : t * 0.01);
      d.k = TIER.shape;
    }
  }

  /** DES-045 §2: the layers of one real hit of the player's at its point `c`, `age` ticks after it; `first` = the first hit of its pulse
   *  (the pulse's glow and streaks go there once) */
  private hit45(d: Draw45, k: HitPt, c: V3, age: number, first: boolean, diag: V3, across: V3) {
    const reduced = this.reduced45, seed = k.target * 131 + k.at * 7 + k.pulse, sil = this.look.s45.sil, CS = R45.cls;
    /** one sprite layer of tier `tier` (a hit core by default: it always draws) */
    const lay = (L: Layer, rgb: V3 = RGB[L.c], tier: number = TIER.core, rot = 0, px = L.px, at: V3 = c) => {
      if (age >= 0 && age < L.ticks) { d.k = tier; sprite(d, L.cell, at, px, rgb, L.a * (1 - age / L.ticks), rot); d.k = TIER.shape; }
    };
    if (k.kind === 'attack') {
      const B = R45.basic, S5 = this.look.s45, hue = this.hue(S5.edge.hue), noMark = !!this.look.trail.skip?.includes(k.step);
      if (sil?.basic === 'star') { // B1: the mage's star where the blow lands (instead of the flare core and the mark), two violet traces
        lay(CS.star); if (age < CS.starSparks.ticks) d.busy?.(c, CS.starSparks.len * 2.1 + 4);
        streaks(d, CS.starSparks, c, age, seed, this.sparkN(CS.starSparks.n, reduced));
        return;
      }
      lay(B.core); if (age < Math.max(B.stroke.ticks, B.sparks.ticks)) d.busy?.(c, Math.max(B.stroke.len / 2, B.sparks.len * 2.1) + 4);
      if (!noMark && age < B.stroke.ticks) {
        const a = B.stroke.a * (1 - age / B.stroke.ticks), rot = [0.6, -0.6, 0][k.step] ?? 0, thick = Math.max(1, S5.edge.px / B.stroke.w), len = B.stroke.len * thick;
        const ppm = d.ppm(c[0], c[1], c[2]), off = ppm > 0 ? (4 * d.S) / ppm : 0.06;
        if (S5.hit === 'pair') { sprite(d, 'slash', add(c, across, off), len, hue, a, rot); sprite(d, 'slash', add(c, across, -off), len * 0.75, this.hue(S5.edge.accent ?? 'violet'), a, rot); }
        else if (S5.hit === 'slash') sprite(d, 'slash', c, len, hue, a, rot);
        else if (S5.hit === 'cross') { sprite(d, 'scratch', c, len, hue, a, 0); sprite(d, 'scratch', c, len, this.hue(S5.edge.accent ?? 'violet'), a, Math.PI / 2); }
        else if (S5.hit === 'trace') sprite(d, 'trace', c, S5.trace?.len ?? 12, hue, a, -Math.PI / 4);
        else sprite(d, 'star', c, 10, hue, a, 0);
      }
      const n = this.sparkN(B.sparks.n, reduced);
      if (S5.dust && n > 1) { // DES-045 §6: the barbarian's dust takes one of the streaks
        streaks(d, B.sparks, c, age, seed, n - 1);
        if (age < B.stroke.ticks) { d.k = TIER.smoke; sprite(d, 'smoke7', add(c, diag, -0.1), 14, RGB.T, 0.3 * (1 - age / B.stroke.ticks), seed); d.k = TIER.shape; }
      } else streaks(d, B.sparks, c, age, seed, n);
    } else if (k.kind === 'spin_slash') {
      const SP = R45.spin;
      lay(SP.core); if (first && age < Math.max(SP.glow.ticks, SP.sparks.ticks)) d.busy?.(c, Math.max(SP.glow.px / 2, SP.sparks.len * 2.1) + 4);
      if (first) { lay(SP.glow, RGB[SP.glow.c], TIER.glow); streaks(d, SP.sparks, c, age, seed, this.sparkN(SP.sparks.n, reduced)); }
    } else if (k.kind === 'resonant_knot') {
      const KN = R45.knot, petal = sil?.knot === 'petal', core = petal ? CS.petalCore : KN.core, sparks = petal ? CS.petalSparks : KN.sparks;
      lay(core, k.counter || k.gold ? RGB.C : RGB[core.c]); // §3: the counter on a staggered enemy gets the white-gold core
      if (first && age < Math.max(KN.glow.ticks, sparks.ticks)) d.busy?.(c, Math.max(KN.glow.px / 2, sparks.len * 2.1) + 4); // while its glow or streaks show, dust leaves this spot (§7)
      if (first) {
        if (sil?.knot === 'shield') this.shield45(d, c, age); // B1: the knight's shield stands where the glow was
        else lay(KN.glow, RGB[KN.glow.c], TIER.glow);
        streaks(d, sparks, c, age, seed, this.sparkN(sparks.n, reduced));
      }
    } else if (k.kind === 'lumen_loom') { // the fire ult draws the blows and their cores (B18: no second core over its own); the older ult gets the small core
      if (!this.noUlt) lay(R45.spin.core);
    } else if (k.kind === 'chime_storm') {
      const ST = R45.storm;
      lay(ST.star); if (first && age < Math.max(ST.glow.ticks, ST.sparks.ticks)) d.busy?.(c, Math.max(ST.glow.px / 2, ST.sparks.len * 2.1) + 4);
      if (first) { lay(ST.glow, RGB[ST.glow.c], TIER.glow); streaks(d, ST.sparks, c, age, seed, this.sparkN(ST.sparks.n, reduced)); }
    }
  }
  /** B1 (team A 2026-12-09, the three other classes): the look's slot set, or null */
  private cls3(): Cls3 | null { return this.look.s45.sil?.cls ?? null; }
  /** how long one hit point of these classes lives (its longest piece; dust from dustAt) */
  private life3(c: Cls3, kind: string): number {
    const T = R45.cls, D = T.dustAt;
    if (c === 'axe') { const A = T.axe; return kind === 'attack' ? Math.max(A.basic.ticks, D + A.basicDust.ticks) : kind === 'spin_slash' ? D + A.spinDust.ticks : kind === 'resonant_knot' ? D + A.knotDust.ticks : kind === 'chime_storm' ? D + A.fieldDust.ticks : R45.spin.core.ticks; }
    if (c === 'twin') { const W = T.twin; return kind === 'attack' ? Math.max(W.basic.ticks, W.basicX.ticks) : kind === 'spin_slash' ? W.spinX.ticks : kind === 'resonant_knot' ? W.knotX.ticks : kind === 'chime_storm' ? W.fieldX.ticks : R45.spin.core.ticks; }
    const H = T.stub; return kind === 'attack' ? Math.max(H.basic.ticks, H.basicHit.ticks) : kind === 'spin_slash' ? H.spinHit.ticks : kind === 'resonant_knot' ? H.knot.ticks : kind === 'chime_storm' ? H.fieldHit.ticks : R45.spin.core.ticks;
  }
  /** one cut piece at `at` (screen angle `rot`, tail to head), its life counted from `from` ticks after the hit */
  private put3(d: Draw45, P: Pc, at: V3, age: number, rot: number, tier: number, c: Code = P.c, flip = false, from = 0) {
    const a = age - from;
    if (a < 0 || a >= P.ticks) return;
    d.k = tier; cutSprite(d, P.cut, at, P.len, P.w, RGB[c], P.a * (1 - a / P.ticks), rot, flip); d.k = TIER.shape;
  }
  /** B1 (three classes): the layers of one real hit at `c`, `age` ticks after it: the table's marks replace the recipe's core / streaks /
   *  glow (a miss has none of them; its strokes and field still draw). `first` = the pulse's first point (its dust, the hooded's bolt) */
  private hit3(d: Draw45, C3: Cls3, k: HitPt, c: V3, age: number, first: boolean, diag: V3) {
    const T = R45.cls, inn = screenAngle(d, [-k.dx, 0, -k.dz]), across = inn + Math.PI / 2, m = (px: number) => { const p = d.ppm(c[0], c[1], c[2]); return p > 0 ? (px * d.S) / p : 0; };
    const lay = (L: Layer, from = 0, tier: number = TIER.core, at: V3 = c) => { const a = age - from; if (a >= 0 && a < L.ticks) { d.k = tier; sprite(d, L.cell, at, L.px, RGB[L.c], L.a * (1 - a / L.ticks)); d.k = TIER.shape; } };
    const busy = (P: { ticks: number }, r: number) => { if (age >= 0 && age < P.ticks) d.busy?.(c, r); };
    /** an X of two lines `deg` apart, centred on the way the blow came in (c then c2) */
    const xMark = (P: Pc) => { const h = ((P.deg ?? 60) * Math.PI) / 360; this.put3(d, P, c, age, inn + h, TIER.core); this.put3(d, P, c, age, inn - h, TIER.core, P.c2 ?? P.c); busy(P, P.len / 2 + 2); };
    /** a short stroke across the way the blow came in */
    const across3 = (P: Pc) => { this.put3(d, P, c, age, across, TIER.core); busy(P, P.len / 2 + 2); };
    /** the swing's crescent(s) at the hit, lying across the way in, the bulge toward the target; odd combo steps swing the other way */
    const swing = (P: Pc, pair: boolean) => {
      const odd = k.step % 2 === 1, rot = odd ? inn - Math.PI / 2 : inn + Math.PI / 2;
      if (!pair) { this.put3(d, P, c, age, rot, TIER.shape, P.c, odd); return; }
      const off = m((P.w + (P.gap ?? 0)) / 2), Y = add([d.u[0] * Math.cos(rot), d.u[1] * Math.cos(rot), d.u[2] * Math.cos(rot)], d.r, -Math.sin(rot));
      this.put3(d, P, add(c, Y, off), age, rot, TIER.shape, P.c, odd); this.put3(d, P, add(c, Y, -off), age, rot, TIER.shape, P.c2 ?? P.c, odd);
    };
    const dust = (L: Layer) => { if (first) lay(L, T.dustAt, TIER.smoke, add(c, diag, -0.1)); };
    if (k.kind === 'lumen_loom') { if (!this.noUlt) lay(R45.spin.core); return; }
    if (C3 === 'axe') {
      const A = T.axe;
      if (k.kind === 'attack') { swing(A.basic, false); lay(A.basicCore); busy(A.basicCore, A.basicCore.px / 2 + 4); dust(A.basicDust); }
      else if (k.kind === 'spin_slash') { lay(A.spinCore); busy(A.spinCore, A.spinCore.px / 2 + 4); dust(A.spinDust); }
      else if (k.kind === 'resonant_knot') { lay(A.knotCore); busy(A.knotCore, A.knotCore.px / 2 + 4); dust(A.knotDust); } // no gold or white-gold, a ✦ / counter too
      else if (k.kind === 'chime_storm') { across3(A.fieldHit); dust(A.fieldDust); }
    } else if (C3 === 'twin') {
      const W = T.twin;
      if (k.kind === 'attack') { swing(W.basic, true); xMark(W.basicX); }
      else if (k.kind === 'spin_slash') xMark(W.spinX);
      else if (k.kind === 'resonant_knot') xMark(W.knotX);
      else if (k.kind === 'chime_storm') xMark(W.fieldX);
    } else {
      const H = T.stub;
      if (k.kind === 'attack') { if (!this.look.trail.skip?.includes(k.step)) swing(H.basic, false); across3(H.basicHit); } // the kick: no weapon mark
      else if (k.kind === 'spin_slash') across3(H.spinHit);
      else if (k.kind === 'resonant_knot') { // the point-blank shot: the bolt ends at the first point, a cross-bar at its front (a T)
        if (first) { const X = add([d.r[0] * Math.cos(inn), d.r[1] * Math.cos(inn), d.r[2] * Math.cos(inn)], d.u, Math.sin(inn)); this.put3(d, H.knot, add(c, X, -m(H.knot.len) / 2), age, inn, TIER.shape); }
        across3(H.knotBar);
      } else if (k.kind === 'chime_storm') across3(H.fieldHit);
    }
  }
  /** B1 (three classes): skill 2's stroke from the sim's hit tick (a miss too): the barbarian's axe head along the cleave, the rogue's V of
   *  two crescents, the hooded's bolt along the facing when nothing was hit (a hit draws it at the point, hit3). Inside the cone, tips short
   *  of its range. */
  private knot3(d: Draw45, C3: Cls3, kn: Arc & { hits: number }, R: number, age: number) {
    const y = (FX.knot.y0 + FX.knot.y1) / 2, fd: V3 = [kn.fx, 0, kn.fz], f = screenAngle(d, fd), on = (k: number): V3 => [kn.x + kn.fx * R * k, y, kn.z + kn.fz * R * k];
    const vec = (a: number): V3 => add([d.r[0] * Math.cos(a), d.r[1] * Math.cos(a), d.r[2] * Math.cos(a)], d.u, Math.sin(a));
    const mAt = (p: V3, px: number) => { const q = d.ppm(p[0], p[1], p[2]); return q > 0 ? (px * d.S) / q : 0; };
    if (C3 === 'axe') {
      const P = R45.cls.axe.knot, half = mAt(on(0.55), P.len / 2), c = on(Math.max(0.3, Math.min(0.55, (R - half) / R)));
      this.put3(d, P, c, age, f, TIER.shape);
    } else if (C3 === 'twin') { // the V's point toward the player, its two crescents opening 60 deg toward the range, the bulges outward
      const P = R45.cls.twin.knot, h = ((P.deg ?? 60) * Math.PI) / 360, v = on(0.3), half = mAt(v, P.len / 2);
      this.put3(d, P, add(v, vec(f + h), half), age, f + h, TIER.shape, P.c, true);
      this.put3(d, P, add(v, vec(f - h), half), age, f - h, TIER.shape, P.c2 ?? P.c, false);
    } else if (kn.hits === 0) {
      const P = R45.cls.stub.knot, head = on(0.85);
      this.put3(d, P, add(head, vec(f), -mAt(head, P.len) / 2), age, f, TIER.shape);
    }
  }
  /** B1 (three classes): skill 1's pieces on the spin's line, on both sides, each from a pulse for its life (`at` = the head's angle now):
   *  the axe head, the rogue's two crescents (outer P, inner V, a gap between), the hooded's flat-headed stroke along the way round */
  private spin3(d: Draw45, C3: Cls3, sp: Arc & { pulses: number[] }, th: number, at: number) {
    const P = R45.cls[C3].spin, R = NINJA.spin.radius, y = FX.spin.y, ppm = d.ppm(sp.x, y, sp.z, [1, 0, 0]);
    if (!(ppm > 0)) return;
    const m = d.S / ppm, span = Math.min((160 * Math.PI) / 180, (P.len * m) / R), K = CUT[P.cut];
    for (const pt of sp.pulses) {
      const age = th - pt;
      if (age < 0 || age >= P.ticks) continue;
      const a = P.a * (1 - age / P.ticks);
      for (const side of [0, Math.PI]) {
        const line = (r: number, c: Code) => {
          const pts: V3[] = [], inw: V3[] = [], al: number[] = [];
          for (let i = 0; i <= 6; i++) { const an = at + side - span * (1 - i / 6), dx = Math.cos(an), dz = Math.sin(an); pts.push([sp.x + dx * r, y, sp.z + dz * r]); inw.push([-dx, 0, -dz]); al.push(a); }
          d.k = TIER.shape; stroke(d, pts, inw, P.w / K.body, RGB[c], al, { inward: inw, cut: P.cut });
        };
        line(R, P.c);
        if (P.gap !== undefined) line(R - (P.w + P.gap) * m, P.c2 ?? P.c);
      }
    }
  }
  /** B1 (three classes): skill 3's pieces on the field's line from S to E (then the field's fade), still: the barbarian's two axe heads and
   *  the rogue's two crescent pairs on opposite sides, the hooded's one pair of blunt strokes facing in. Lines: they give way per segment
   *  where the pixels are full. */
  private field3(d: Draw45, C3: Cls3, f: { x: number; z: number; r: number }, fa: number, edgeM: number) {
    const P = R45.cls[C3].field, y = 0.075, r0 = f.r - edgeM, ppm = d.ppm(f.x, y, f.z, [1, 0, 0]), K = CUT[P.cut], a = P.a * fa;
    if (!(ppm > 0) || a <= 0.004 || r0 <= 0) return;
    const m = d.S / ppm;
    d.k = TIER.line;
    if (C3 === 'stub') { // one pair at the far side, heads toward the middle, side by side along the line
      const th = -Math.PI / 2, ox = Math.cos(th), oz = Math.sin(th), tan: V3 = [-oz, 0, ox], sep = ((P.w + (P.gap ?? 0)) / 2) * m;
      for (const j of [-1, 1]) {
        const p0: V3 = [f.x + ox * r0 + tan[0] * sep * j, y, f.z + oz * r0 + tan[2] * sep * j], p1 = add(p0, [-ox, 0, -oz], P.len * m);
        stroke(d, [p0, p1], [tan, tan], P.w / K.body, RGB[P.c], [a, a], { cut: P.cut });
      }
    } else {
      const span = (P.len * m) / r0;
      for (const th of [0, Math.PI]) {
        const line = (r: number, c: Code) => {
          const pts: V3[] = [], inw: V3[] = [], al: number[] = [];
          for (let i = 0; i <= 6; i++) { const an = th - span / 2 + (span * i) / 6, dx = Math.cos(an), dz = Math.sin(an); pts.push([f.x + dx * r, y, f.z + dz * r]); inw.push([-dx, 0, -dz]); al.push(a); }
          stroke(d, pts, inw, P.w / K.body, RGB[c], al, { inward: inw, cut: P.cut });
        };
        line(r0, P.c);
        if (P.gap !== undefined) line(r0 - (P.w + P.gap) * m, P.c2 ?? P.c);
      }
    }
    d.k = TIER.shape;
  }

  /** reduced motion as the last draw saw it */
  private reduced45 = false;

  /** DES-045: the sim's arc of an area attack (range R across +-acos(cosHalf), rising y0 -> y1) as a soft stroke whose OUTER edge is R and
   *  that grows inward `px` CSS px; the start end (the tail) fades over its first quarter */
  private arc45(d: Draw45, o: Arc, R: number, cosHalf: number, y0: number, y1: number, px: number, rgb: V3, a: number, segs: number, under: boolean) {
    if (a <= 0) return;
    const sinHalf = Math.sqrt(1 - cosHalf * cosHalf), sx = o.fz, sz = -o.fx, pts: V3[] = [], inw: V3[] = [], al: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const k = i / segs, s = (2 * k - 1) * sinHalf;
      let dx = o.fx * cosHalf + sx * s, dz = o.fz * cosHalf + sz * s;
      const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      pts.push([o.x + dx * R, y0 + (y1 - y0) * k, o.z + dz * R]); inw.push([-dx, 0, -dz]);
      al.push(a * Math.min(1, k / 0.25) * Math.min(1, (1 - k) / 0.06 + 0.3));
    }
    stroke(d, pts, inw, px, rgb, al, { inward: inw, under });
  }

  /** B1 (team A review 2026-12-09 §1): the mage's skill 2, a standing rune petal (magic_02, 24 x 36 px) in the middle of the cut, its foot
   *  on the ground, from the sim's hit tick (instead of the slash) */
  private petal45(d: Draw45, kn: Arc, R: number, age: number) {
    const P = R45.cls.petal;
    if (age < 0 || age >= P.ticks) return;
    const gx = kn.x + kn.fx * R * 0.55, gz = kn.z + kn.fz * R * 0.55, ppm = d.ppm(gx, 0.05, gz);
    if (!(ppm > 0)) return;
    const c = add([gx, 0.05, gz], d.u, (P.h * d.S) / ppm / 2);
    d.k = TIER.shape; sprite(d, P.cell, c, P.w, RGB[P.c], P.a * (1 - age / P.ticks), 0, false, P.h);
    d.busy?.(c, P.h / 2 + 2);
  }
  /** B1: the ranger's skill 2, an arrow along the attack (L at its tail, H at its head), its tip on the sim's range; it flies the last
   *  stretch in over 3 ticks (not with reduced motion), then fades (instead of the crescent) */
  private arrow45(d: Draw45, kn: Arc, R: number, age: number) {
    const A = R45.cls.arrow;
    if (age < 0 || age >= A.ticks) return;
    const fd: V3 = [kn.fx, 0, kn.fz], y = (FX.knot.y0 + FX.knot.y1) / 2, e = this.reduced45 ? 1 : 1 - (1 - Math.min(1, age / A.flyTicks)) ** 2, tipD = R * (1 - A.fly * (1 - e));
    const tip: V3 = [kn.x + kn.fx * tipD, y, kn.z + kn.fz * tipD], ppmF = d.ppm(tip[0], tip[1], tip[2], fd);
    if (!(ppmF > 0)) return;
    const len = Math.min(R * 0.8, (A.len * d.S) / ppmF), side = unit(cross(fd, d.f)) ?? d.r, a = A.a * (1 - age / A.ticks);
    // tail .. shaft .. the head's base (full width) .. its tip
    const SS = [0, 0.3, 0.66, 0.68, 1], WK = [0.35, 0.45, 0.5, 1, 0.08], AK = [0, 0.8, 1, 1, 1], pts: V3[] = [], sides: V3[] = [], al: number[] = [], cols: V3[] = [];
    for (let i = 0; i < SS.length; i++) { pts.push(add(tip, fd, -len * (1 - SS[i]))); sides.push(side); al.push(a * AK[i]); cols.push(mix(RGB[A.c2], RGB[A.c], SS[i])); }
    d.k = TIER.shape; stroke(d, pts, sides, A.w, RGB[A.c], al, { wk: WK, rgbs: cols });
  }
  /** B1: the knight's skill 2, a hexagonal shield outline (18 x 22 px, line 3 px) standing in the air at the first hit, H at its top to L at
   *  its foot, instead of the glow */
  private shield45(d: Draw45, c: V3, age: number) {
    const H = R45.cls.shield;
    if (age < 0 || age >= H.ticks) return;
    const ppm = d.ppm(c[0], c[1], c[2]);
    if (!(ppm > 0)) return;
    const m = d.S / ppm, hx = (H.w / 2) * m, hy = (H.h / 2) * m, a = H.a * (1 - age / H.ticks);
    const pts: V3[] = [], inw: V3[] = [], al: number[] = [], cols: V3[] = [];
    for (const [x, y] of [[0, 1], [1, 0.5], [1, -0.5], [0, -1], [-1, -0.5], [-1, 0.5], [0, 1]]) {
      const p = add(add(c, d.r, x * hx), d.u, y * hy);
      pts.push(p); inw.push(unit([c[0] - p[0], c[1] - p[1], c[2] - p[2]]) ?? d.u); al.push(a); cols.push(mix(RGB[H.c2], RGB[H.c], (y + 1) / 2));
    }
    d.k = TIER.shape; stroke(d, pts, inw, H.line * 1.155, RGB[H.c], al, { inward: inw, rgbs: cols }); // 1.155: the corner's miter keeps 3 px across each side
  }

  /** DES-045 §6: a ranged class's bolt: an orb (flare + a turning magic_02) or an arrow (trace_04 along its way), a soft tail behind */
  private bolt45(d: Draw45, n: { x0: number; z0: number; x1: number; z1: number; at: number; born: number }, c: V3, dir: V3, side: V3, t: number) {
    const B = this.look.s45.bolt ?? { kind: 'orb' as const, hue: 'violet' as Hue, tail: 6 }, hue = this.hue(B.hue);
    const step = Math.hypot(n.x1 - n.x0, n.z1 - n.z0), flown = Math.max(0, t - n.born) * step, tail = Math.min(flown, step * B.tail);
    if (tail > 0.05) {
      const pts: V3[] = [], sides: V3[] = [], al: number[] = [];
      for (let i = 0; i <= 6; i++) { const q = i / 6; pts.push(add(c, dir, -tail * (1 - q))); sides.push(side); al.push(0.7 * q); }
      stroke(d, pts, sides, 4, hue, al);
    }
    if (B.kind === 'orb') {
      sprite(d, 'flare', c, 14, hue, 0.9);
      sprite(d, 'magic', c, 12, this.hue('lumen'), 0.6, this.reduced45 ? 0 : t * 0.25);
    } else {
      // the arrow along its way on screen: the trace art is vertical, so turn it by the way's angle in the camera plane minus 90 deg
      const sx = dir[0] * d.r[0] + dir[1] * d.r[1] + dir[2] * d.r[2], sy = dir[0] * d.u[0] + dir[1] * d.u[1] + dir[2] * d.u[2];
      sprite(d, 'trace', c, 16, hue, 0.95, Math.atan2(sy, sx) - Math.PI / 2);
    }
  }
}
