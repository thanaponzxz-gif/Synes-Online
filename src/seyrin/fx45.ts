// DES-045 (team A, owner approved 2026-12-07): effects that read on a phone. The numbers of §2 / §3 / §5 and the drawing pieces they
// need: soft strokes and sprites cut from the one VFX atlas (src/render/fxAtlasCells.ts). Pure: no engine, no DOM, no random
// (spark directions come from a hash of the hit), so the player-VFX core (ninjaFxCore.ts) and the tests read it.
// A picture of the sim only (ADR-002): sizes are CSS px on screen at 844 x 390 (x the screen factor S), turned into metres where the
// piece is drawn; ground areas keep the sim's edge and grow inward only (§2). Every layer is normal blend; #FF7A1A / #FF3355 never.
import { uvOf, cropOf, FX_ART, type FxCell } from '../render/fxAtlasCells.ts';
import { TIER } from '../render/fxBusy.ts';
export { TIER };

export type V3 = [number, number, number];
export type C4 = [number, number, number, number];
/** a triangle sink that also takes UVs (FxBuf with an atlas); a triangle with no UV samples the white cell */
export interface UvSink {
  tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4, ua?: readonly [number, number], ub?: readonly [number, number], uc?: readonly [number, number]): void;
  /** B9 / B18: the triangles that follow are one layer of this tier (TIER, src/render/fxBusy.ts); -1 = the layer ended */
  piece?(tier: number): void;
}

/** sRGB hex -> linear rgb (what three.js Color gives for a hex under its default colour management) */
export function lin(hex: number): V3 {
  const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
/** §2 colour codes; C / W only where §3 allows them (the ult's fire core, the counter knot); rock grey / crack for the rock burst */
export const HEX = { L: 0x5cf2e6, T: 0x2bb3a3, V: 0xa78bfa, P: 0xff9ec7, H: 0xc6faf6, G: 0xffc857, C: 0xffe9a0, W: 0xfff6d8, rock: 0xaab4a2, crack: 0x45483f } as const;
export type Code = keyof typeof HEX;
export const RGB: Readonly<Record<Code, V3>> = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, lin(v)])) as Record<Code, V3>;

/** one sprite layer: cell, colour, long side of its art in CSS px at 844 x 390, life in ticks, peak alpha */
export interface Layer { cell: FxCell; c: Code; px: number; ticks: number; a: number; }
/** a few short streaks (trace_04) flying out of a point: count, width x length px, life, alpha */
export interface Streaks { c: Code; n: number; w: number; len: number; ticks: number; a: number; }

/** DES-045 §2, the Low recipe. Medium / High: the same sizes and cores, streaks x 2 and one more smoke (§2 last paragraph) */
export const R45 = {
  basic: { core: { cell: 'flare', c: 'H', px: 8, ticks: 2, a: 0.85 } as Layer, stroke: { w: 6, len: 18, ticks: 4, a: 0.8 }, sparks: { c: 'H', n: 2, w: 2, len: 8, ticks: 4, a: 0.6 } as Streaks },
  spin: { arc: { w: 6, tail: 5, a: 0.85 }, core: { cell: 'flare', c: 'H', px: 10, ticks: 2, a: 0.9 } as Layer, glow: { cell: 'flare', c: 'L', px: 24, ticks: 4, a: 0.16 } as Layer,
    sparks: { c: 'L', n: 3, w: 2, len: 10, ticks: 5, a: 0.6 } as Streaks, ring: { c: 'L' as Code, w: 3, ticks: 6, a: 0.3 } },
  knot: { slash: { c: 'L' as Code, w: 8, len: 32, ticks: 8, a: 0.9 }, core: { cell: 'flare', c: 'H', px: 12, ticks: 2, a: 0.9 } as Layer, glow: { cell: 'flare', c: 'L', px: 32, ticks: 4, a: 0.18 } as Layer,
    sparks: { c: 'L', n: 4, w: 2, len: 12, ticks: 6, a: 0.65 } as Streaks, smoke: { cell: 'smoke7', c: 'T', px: 24, ticks: 8, a: 0.12 } as Layer, tear: { cell: 'crack', c: 'T', px: 28, w: 3, ticks: 8, a: 0.25 } },
  storm: { rune: { c: 'V' as Code, w: 6, fade: 6, a: 0.8 }, star: { cell: 'star', c: 'H', px: 10, ticks: 2, a: 0.8 } as Layer, glow: { cell: 'flare', c: 'L', px: 28, ticks: 4, a: 0.16 } as Layer,
    sparks: { c: 'L', n: 2, w: 2, len: 10, ticks: 4, a: 0.5 } as Streaks, edge: { c: 'L' as Code, w: 3, a: 0.3 }, landings: 4 },
  hurt: { stroke: { cell: 'scratch', c: 'V', px: 16, ticks: 4, a: 0.7 } as Layer, core: { cell: 'flare', c: 'H', px: 6, ticks: 1, a: 0.6 } as Layer, sparks: { c: 'V', n: 2, w: 2, len: 6, ticks: 3, a: 0.5 } as Streaks },
  /** §3: under a teal line (alpha <= .35) inside the same thickness, to lift a stroke off the sand */
  under: { c: 'T' as Code, a: 0.3 },
  /** §3: inside a warning ring every layer (cores too) together stays <= .15, near a monster winding up <= .30: the cap of ONE layer,
   *  for up to 3 layers on the same pixel (1 - (1 - cap)^3 <= the rule) */
  dim: { ring: 0.15, windup: 0.3, layers: 3, windupM: 1.2 },
  /** Medium / High extras (§2) */
  rich: { sparks: 2, smoke: 1 },
  /** B1 (team A review 2026-12-09 §1, option ข): the class silhouettes, normal blend, cells of the same atlas, V / L / H only; each one
   *  replaces a recipe layer (it is not drawn over the recipe) */
  cls: {
    /** the mage's basic hit: star_09 H Ø10 .80 2t at the hit (instead of the flare core and the mark) + 2 trace_04 V 2 x 8 4t .50 */
    star: { cell: 'star', c: 'H', px: 10, ticks: 2, a: 0.8 } as Layer, starSparks: { c: 'V', n: 2, w: 2, len: 8, ticks: 4, a: 0.5 } as Streaks,
    /** the mage's skill 1: the two blades as rune petal arcs (magic_02 unwrapped) V 6 px, tail 5t, .85; the same sides, radius, pulses */
    rune: { c: 'V' as Code, w: 6, tail: 5, a: 0.85 },
    /** the mage's skill 2 instead of the slash: a standing rune petal (magic_02) V 24 x 36 px .65 8t from the hit tick; its hits get a
     *  star_09 H Ø12 .90 2t core (instead of the flare) and 2 trace_04 L 2 x 12 6t .55 (instead of 4) */
    petal: { cell: 'magic' as FxCell, c: 'V' as Code, w: 24, h: 36, ticks: 8, a: 0.65 },
    petalCore: { cell: 'star', c: 'H', px: 12, ticks: 2, a: 0.9 } as Layer, petalSparks: { c: 'L', n: 2, w: 2, len: 12, ticks: 6, a: 0.55 } as Streaks,
    /** the knight's skill 1: a wide curved blade H 8 px .85, tail 3t, thin at its tail (its ring and core as the recipe, no disc) */
    blade: { c: 'H' as Code, w: 8, tail: 3, a: 0.85 },
    /** the knight's skill 2: instead of the glow, a hexagonal shield outline H (top) to L (bottom) 18 x 22 px, line 3 px, .65 4t, standing
     *  in the air at the first hit (its slash H 8 px .9 8t and core Ø12 2t as the recipe) */
    shield: { c: 'H' as Code, c2: 'L' as Code, w: 18, h: 22, line: 3, ticks: 4, a: 0.65 },
    /** the ranger's skill 2: instead of the crescent, an arrow along the attack H (head) to L (tail) 8 px wide at its head, 32 px long,
     *  .9 8t, its tip on the sim's range; it flies the last `fly` of the way in 3 ticks (not with reduced motion) */
    arrow: { c: 'H' as Code, c2: 'L' as Code, w: 8, len: 32, ticks: 8, a: 0.9, fly: 0.35, flyTicks: 3 },
    /** B1 for the other three classes (team A 2026-12-09, REVIEW-teamA-2026-12-09-vfx-silhouettes-3-classes.md §2): these pieces REPLACE
     *  the recipe's stroke / core / glow / trace / rune of that slot (nothing unlisted is drawn: no streaks, glow, tear or extra smoke, on
     *  any tier). Colours V / L / H / T / P only, never gold (a ✦ or counter hit too). Pieces: `w` x `len` CSS px (the art's mask), `c` (and
     *  `c2` for the second of a pair), peak alpha, life in ticks from the slot's real hit tick (dust from `dustAt` ticks after it). */
    /** barbarian: a cut axe head (slash_02 with its front tip cut off, one tapered tail), flare cores, smoke_07 dust */
    axe: {
      basic: { cut: 'axe', c: 'T', w: 10, len: 30, ticks: 3, a: 0.8 } as Pc,
      basicCore: { cell: 'flare', c: 'H', px: 8, ticks: 2, a: 0.85 } as Layer, basicDust: { cell: 'smoke7', c: 'T', px: 18, ticks: 4, a: 0.12 } as Layer,
      /** skill 1: an axe head on each side of the spin from each pulse, its tail <= 160 deg */
      spin: { cut: 'axe', c: 'T', w: 10, len: 30, ticks: 3, a: 0.85 } as Pc,
      spinCore: { cell: 'flare', c: 'H', px: 10, ticks: 2, a: 0.9 } as Layer, spinDust: { cell: 'smoke7', c: 'T', px: 20, ticks: 4, a: 0.12 } as Layer,
      /** skill 2: one axe head along the cleave */
      knot: { cut: 'axe', c: 'T', w: 10, len: 32, ticks: 8, a: 0.9 } as Pc,
      knotCore: { cell: 'flare', c: 'H', px: 12, ticks: 2, a: 0.9 } as Layer, knotDust: { cell: 'smoke7', c: 'T', px: 24, ticks: 6, a: 0.12 } as Layer,
      /** skill 3: two axe heads on opposite sides of the field's line (not a full ring), from S to E then a 6 tick fade; a cut axe mark
       *  where a pulse hits (instead of the star) */
      field: { cut: 'axe', c: 'T', w: 10, len: 24, ticks: 0, a: 0.65 } as Pc, fieldHit: { cut: 'axe', c: 'H', w: 10, len: 18, ticks: 2, a: 0.8 } as Pc,
      fieldDust: { cell: 'smoke7', c: 'T', px: 18, ticks: 4, a: 0.12 } as Layer,
      /** circle_03: skill 1's pulse ring (6 ticks) and skill 3's edge (S..E) */
      ring: { c: 'L' as Code, w: 3, ticks: 6, a: 0.25 },
    },
    /** rogue: short paired crescents with a gap (slash_02), an X of two scratch_01 lines at 60 deg where a hit lands */
    twin: {
      basic: { cut: 'crescent', c: 'P', c2: 'V', w: 6, len: 18, ticks: 3, a: 0.8, gap: 6 } as Pc, basicX: { cut: 'scratch', c: 'P', c2: 'V', w: 6, len: 16, ticks: 2, a: 0.8, deg: 60 } as Pc,
      spin: { cut: 'crescent', c: 'P', c2: 'V', w: 6, len: 18, ticks: 3, a: 0.85, gap: 6 } as Pc, spinX: { cut: 'scratch', c: 'P', c2: 'V', w: 6, len: 16, ticks: 2, a: 0.85, deg: 60 } as Pc,
      /** skill 2: two crescents opening as a V of 60 deg inside the cone; its X at the hit (T+10 on the rogue's ruleset) */
      knot: { cut: 'crescent', c: 'P', c2: 'V', w: 8, len: 24, ticks: 8, a: 0.9, deg: 60 } as Pc, knotX: { cut: 'scratch', c: 'P', c2: 'V', w: 6, len: 18, ticks: 2, a: 0.9, deg: 60 } as Pc,
      field: { cut: 'crescent', c: 'P', c2: 'V', w: 6, len: 18, ticks: 0, a: 0.65, gap: 6 } as Pc, fieldX: { cut: 'scratch', c: 'P', c2: 'V', w: 6, len: 16, ticks: 2, a: 0.8, deg: 60 } as Pc,
      ring: { c: 'V' as Code, w: 3, ticks: 6, a: 0.25 },
    },
    /** rogue_hooded: short thick flat-headed strokes (trace_04 cut flat at its head): a knife crescent on the knife steps only (the kick
     *  leaves no weapon mark), a T at the point-blank shot, a pair of blunt strokes facing in on the field */
    stub: {
      basic: { cut: 'crescent', c: 'V', w: 8, len: 18, ticks: 3, a: 0.8 } as Pc, basicHit: { cut: 'stub', c: 'H', w: 8, len: 12, ticks: 2, a: 0.85 } as Pc,
      spin: { cut: 'stub', c: 'V', w: 8, len: 12, ticks: 3, a: 0.85 } as Pc, spinHit: { cut: 'stub', c: 'H', w: 8, len: 12, ticks: 2, a: 0.9 } as Pc,
      /** skill 2: a blunt bolt along the attack ending at the hit point, a cross-bar at its front end (a T, at T+14) */
      knot: { cut: 'stub', c: 'V', w: 8, len: 12, ticks: 8, a: 0.9 } as Pc, knotBar: { cut: 'stub', c: 'H', w: 6, len: 12, ticks: 2, a: 0.9 } as Pc,
      field: { cut: 'stub', c: 'V', w: 8, len: 12, ticks: 0, a: 0.65, gap: 8 } as Pc, fieldHit: { cut: 'stub', c: 'H', w: 8, len: 12, ticks: 2, a: 0.8 } as Pc,
      ring: { c: 'V' as Code, w: 3, ticks: 6, a: 0.25 },
    },
    /** dust starts this many ticks after the hit (after the core is gone) */
    dustAt: 2,
    /** at most this many hit points at once for these three classes (first ✦, then counter, then the nearest) */
    points: 4,
  },
} as const;
/** one piece of the three classes' table: a cut (CUT), w x len CSS px of the art's mask, colour(s), life, peak alpha; `gap` = the clear
 *  space between a pair's two lines (px), `deg` = the angle between two lines (X, V) */
export interface Pc { cut: CutId; c: Code; c2?: Code; w: number; len: number; ticks: number; a: number; gap?: number; deg?: number }

/** a piece cut out of an atlas cell, as an affine patch of the cell's inner square (s, t shares, t down): `o` = the point at q = 0 (the
 *  tail end) and w = 0 (the top side), `a` = the step to q = 1 (the head end), `b` = the step to w = 1 (the bottom side). `body` = the
 *  share of the w span that the art's mask (alpha >= .2) fills, so `w` px of mask is a patch `w / body` px wide. Measured on the 1024
 *  atlas (docs/design/DES-045-teamB.md r4). */
export interface Cut { cell: FxCell; o: readonly [number, number]; a: readonly [number, number]; b: readonly [number, number]; body: number }
export type CutId = 'crescent' | 'axe' | 'scratch' | 'stub';
const R2 = Math.SQRT1_2;
export const CUT: Readonly<Record<CutId, Cut>> = {
  /** slash_02 whole, tip to tip (s .18 .. .80); its open side at the top, the bulge at the bottom; the band ~.18 of the cell thick */
  crescent: { cell: 'slash', o: [0.18, 0.47], a: [0.62, 0], b: [0, 0.41], body: 0.18 / 0.41 },
  /** slash_02 from its left tip (the one tapered tail) to s .62, where it is still full thick: a cut, flat axe head */
  axe: { cell: 'slash', o: [0.18, 0.47], a: [0.44, 0], b: [0, 0.41], body: 0.18 / 0.41 },
  /** scratch_01's middle line alone (the cell holds three parallel diagonals .16 apart): .96 of its diagonal, +-.03 across (its mask is
   *  ~.04 across, the next line starts .12 away) */
  scratch: { cell: 'scratch', o: [0.5 - 0.48 * R2 - 0.03 * R2, 0.5 + 0.48 * R2 - 0.03 * R2], a: [0.96 * R2, -0.96 * R2], b: [0.06 * R2, 0.06 * R2], body: 0.04 / 0.06 },
  /** trace_04's bright body only: from its thin tail (t .83) up to a flat cut at t .44, where it is still full width (~.11); s .42 .. .57 */
  stub: { cell: 'trace', o: [0.42, 0.83], a: [0, -0.39], b: [0.15, 0], body: 0.11 / 0.15 },
};
/** the UV of a cut at (q, w) in 0..1 */
export function cutUV(k: Cut, q: number, w: number): [number, number] {
  const [u0, v0, u1, v1] = uvOf(k.cell), s = k.o[0] + k.a[0] * q + k.b[0] * w, t = k.o[1] + k.a[1] * q + k.b[1] * w;
  return [u0 + (u1 - u0) * s, v1 - (v1 - v0) * t];
}

/** B1 (three classes): a cut piece in the camera plane at `c`: its length (`len` px of the patch, tail to head) along the screen angle
 *  `rot`, its mask `thick` px across; `flip` mirrors it across its length (the bulge on the other side). One layer of tier `d.k`. */
export function cutSprite(d: Draw45, id: CutId, c: V3, len: number, thick: number, rgb: V3, a: number, rot = 0, flip = false): boolean {
  if (a <= 0.004) return false;
  const ppm = d.ppm(c[0], c[1], c[2]);
  if (!(ppm > 0)) return false;
  a = Math.min(a, d.cap(c[0], c[2]));
  if (a <= 0.004) return false;
  const K = CUT[id], m = d.S / ppm, hl = (len * m) / 2, hh = ((thick / K.body) * m) / 2, cs = Math.cos(rot), sn = Math.sin(rot);
  const X: V3 = add([d.r[0] * cs, d.r[1] * cs, d.r[2] * cs], d.u, sn), Y: V3 = add([d.u[0] * cs, d.u[1] * cs, d.u[2] * cs], d.r, -sn), C = col(rgb, a);
  const top = flip ? 1 : 0, bot = 1 - top; // w = 0 (the patch's top side) goes up on screen, unless flipped
  const p0 = add(add(c, X, -hl), Y, hh), p1 = add(add(c, X, hl), Y, hh), p2 = add(add(c, X, hl), Y, -hh), p3 = add(add(c, X, -hl), Y, -hh);
  d.sink.piece?.(d.k);
  d.sink.tri(p0, p1, p2, C, C, C, cutUV(K, 0, top), cutUV(K, 1, top), cutUV(K, 1, bot));
  d.sink.tri(p0, p2, p3, C, C, C, cutUV(K, 0, top), cutUV(K, 1, bot), cutUV(K, 0, bot));
  d.sink.piece?.(-1);
  d.n.sprites++;
  return true;
}
/** the angle on screen (camera plane, from the r axis toward u) of a world direction */
export const screenAngle = (d: Pick<Draw45, 'r' | 'u'>, v: V3) => Math.atan2(v[0] * d.u[0] + v[1] * d.u[1] + v[2] * d.u[2], v[0] * d.r[0] + v[1] * d.r[1] + v[2] * d.r[2]);
/** the per-layer alpha cap that keeps `layers` stacked layers within a total of `total` */
export const perLayer = (total: number, layers: number) => 1 - (1 - total) ** (1 / layers);

/** §5 Low feel. Hit-stop and shake belong to the player's own hits only; warnings, the boss, monsters and the sim never stop */
export const FEEL_LOW = {
  hold: { basic: 1, skill: 2, ultLast: 2, window: 12, budget: 2 },
  shake: { basic: [1, 3], skill: [2, 4], ultLast: [4, 6] },
} as const;

/** a deterministic 0..1 hash (no Math.random: the same replay draws the same picture) */
export function hash01(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const col = (c: V3, a: number): C4 => [c[0], c[1], c[2], a < 0 ? 0 : a > 1 ? 1 : a];

/** what the pieces need from the frame: the sink, the camera frame, CSS px per metre at a point (along a direction; 0 = not on
 *  screen), the screen factor S, and the alpha cap at a ground point (1, or the §3 caps by warnings / wind-ups) */
export interface Draw45 {
  sink: UvSink; r: V3; u: V3; f: V3; S: number;
  ppm(x: number, y: number, z: number, dir?: V3): number;
  cap(x: number, z: number): number;
  /** B9 / B18: the tier of the layers drawn next (TIER: shape, core, line, glow, trace, smoke); the layer budget lets the lower ones go */
  k: number;
  /** this frame's hit core at c covers a square of half size rPx (CSS px): later dust leaves it out (§7, src/render/fxBusy.ts) */
  busy?(c: V3, rPx: number): void;
  /** QA counters of this frame */
  n: { sprites: number; strokes: number };
}

/** a camera-facing (or, with `flat`, ground-lying) sprite whose art's long side is `px` CSS px (x S), centred on its art at `c`; `rot`
 *  turns it in its plane. With `pxH`, the art is `px` wide and `pxH` tall instead. Only the art's box (+ its soft edge) is drawn, not
 *  the clear cell around it (§7 fill). One layer of tier `d.k`. Returns false when the point is not on screen. */
export function sprite(d: Draw45, cell: FxCell, c: V3, px: number, rgb: V3, a: number, rot = 0, flat = false, pxH?: number): boolean {
  if (a <= 0.004) return false;
  const ppm = d.ppm(c[0], c[1], c[2]);
  if (!(ppm > 0)) return false;
  a = Math.min(a, d.cap(c[0], c[2]));
  if (a <= 0.004) return false;
  const K = cropOf(cell), A = FX_ART[cell], kx = pxH === undefined ? (px * d.S) / ppm / K.long : (px * d.S) / ppm / Math.max(1e-3, A[2] - A[0]);
  const ky = pxH === undefined ? kx : (pxH * d.S) / ppm / Math.max(1e-3, A[3] - A[1]), hw = ((K.box[2] - K.box[0]) * kx) / 2, hh = ((K.box[3] - K.box[1]) * ky) / 2;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const X: V3 = flat ? [cs, 0, sn] : add([d.r[0] * cs, d.r[1] * cs, d.r[2] * cs], d.u, sn);
  const Y: V3 = flat ? [-sn, 0, cs] : add([d.u[0] * cs, d.u[1] * cs, d.u[2] * cs], d.r, -sn);
  const [u0, v0, u1, v1] = K.uv, C = col(rgb, a);
  const p00 = add(add(c, X, -hw), Y, -hh), p10 = add(add(c, X, hw), Y, -hh), p11 = add(add(c, X, hw), Y, hh), p01 = add(add(c, X, -hw), Y, hh);
  // the art's top (image row 0) is v1 with a flipped texture: Y up on screen = top of the image
  d.sink.piece?.(d.k);
  d.sink.tri(p00, p10, p11, C, C, C, [u0, v0], [u1, v0], [u1, v1]);
  d.sink.tri(p00, p11, p01, C, C, C, [u0, v0], [u1, v1], [u0, v1]);
  d.sink.piece?.(-1);
  d.n.sprites++;
  return true;
}

/** `n` streaks (trace_04, long side along the way it flies) leaving `c` in the camera plane over their life; `seed` turns the fan */
export function streaks(d: Draw45, s: Streaks, c: V3, age: number, seed: number, n = s.n, rgb: V3 = RGB[s.c]): void {
  if (age < 0 || age >= s.ticks) return;
  const q = age / s.ticks, a = s.a * (1 - q), ppm = d.ppm(c[0], c[1], c[2]);
  if (!(ppm > 0)) return;
  const base = hash01(seed, 7) * Math.PI * 2, k0 = d.k;
  d.k = Math.max(k0, TIER.trace); // streaks are the trace tier (they go before the glow, after the smoke)
  for (let i = 0; i < n; i++) {
    const ang = base + (i / n) * Math.PI * 2 + (hash01(seed, i) - 0.5) * (Math.PI / n) * 0.8, dirS: V3 = add([d.r[0] * Math.cos(ang), d.r[1] * Math.cos(ang), d.r[2] * Math.cos(ang)], d.u, Math.sin(ang));
    const out = ((s.len * 0.9 + s.len * 1.2 * q) * d.S) / ppm; // they fly out from the core's edge over their life
    // the trace art is vertical: turn it so its long side lies along the way it flies
    sprite(d, 'trace', add(c, dirS, out), s.len, rgb, a, ang - Math.PI / 2);
  }
  d.k = k0;
}

/** the stroke cell for a line `px` wide: its edge ramp is ~1.5 px per side (§3) */
export const strokeCell = (px: number): FxCell => (px >= 9.5 ? 'stroke10' : px >= 7.5 ? 'stroke8' : 'stroke6');

/** a soft stroke through `pts` (any number >= 2). `side[i]` = the unit direction across the line at point i; the width is `px` CSS px
 *  (x S) on screen but never under `minM` metres. `inward` (one per point or null): the point is the OUTER edge and the stroke grows
 *  toward `inward[i]` (ground areas keep the sim's edge, §2). `alpha[i]` per point (taper and fade are the caller's). With `under`,
 *  a teal line (§3) goes under it first, inside the same width. `cell` defaults to the stroke cell of that width; `uSpan` = how many
 *  times the cell's u range repeats over the length (1: stretched once). `wk[i]` scales the width at point i (a blade's taper, an arrow's
 *  head); `rgbs[i]` colours point i instead of `rgb` (a gradient inside the one layer). Each line is one layer of tier `d.k`. */
export function stroke(d: Draw45, pts: readonly V3[], side: readonly V3[], px: number, rgb: V3, alpha: readonly number[],
  opt: { inward?: readonly V3[] | null; under?: boolean; cell?: FxCell; minM?: number; uRepeat?: number; uShift?: number; wk?: readonly number[]; rgbs?: readonly V3[]; cut?: CutId } = {}): void {
  const n = pts.length;
  if (n < 2) return;
  const cell = opt.cut ? CUT[opt.cut].cell : opt.cell ?? strokeCell(px), [u0, v0, u1, v1] = uvOf(cell);
  // widths and the two edges of each point
  const L: V3[] = [], Rr: V3[] = [], A: number[] = [], len: number[] = [0];
  for (let i = 0; i < n; i++) {
    const p = pts[i], sd = opt.inward?.[i] ?? side[i], ppm = d.ppm(p[0], p[1], p[2], sd);
    const w = Math.max(opt.minM ?? 0, ppm > 0 ? (px * d.S) / ppm : opt.minM ?? 0.05) * (opt.wk?.[i] ?? 1);
    if (opt.inward) { const inw = opt.inward[i]; L.push(p); Rr.push(add(p, inw, w)); }
    else { L.push(add(p, side[i], -w / 2)); Rr.push(add(p, side[i], w / 2)); }
    A.push(Math.min(alpha[i], d.cap(p[0], p[2])));
    if (i) len.push(len[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]));
  }
  const total = len[n - 1] || 1, rep = opt.uRepeat ?? 1, shift = opt.uShift ?? 0;
  // the unwrapped cells keep the smaller radius at the top of the image: an inward stroke puts its outer edge on the image's bottom
  const vL = opt.inward ? v0 : v1, vR = opt.inward ? v1 : v0;
  const K = opt.cut ? CUT[opt.cut] : null, wL = opt.inward ? 1 : 0, wR = 1 - wL; // a cut: L is its bottom side when inward (the outer edge)
  const layer = (c: V3 | null, k: number) => {
    d.sink.piece?.(d.k);
    for (let i = 0; i + 1 < n; i++) {
      if (A[i] <= 0.004 && A[i + 1] <= 0.004) continue;
      if (K) { // B1 (three classes): the cut runs once along the whole line, tail (q 0) to head (q 1)
        const qa = len[i] / total, qb = len[i + 1] / total, ca = col(c ?? opt.rgbs?.[i] ?? rgb, A[i] * k), cb = col(c ?? opt.rgbs?.[i + 1] ?? rgb, A[i + 1] * k);
        d.sink.tri(L[i], Rr[i], Rr[i + 1], ca, ca, cb, cutUV(K, qa, wL), cutUV(K, qa, wR), cutUV(K, qb, wR));
        d.sink.tri(L[i], Rr[i + 1], L[i + 1], ca, cb, cb, cutUV(K, qa, wL), cutUV(K, qb, wR), cutUV(K, qb, wL));
        continue;
      }
      let s0 = (len[i] / total) * rep + shift, s1 = (len[i + 1] / total) * rep + shift;
      if (rep !== 1 || shift) { const f = Math.floor((s0 + s1) / 2); s0 = Math.max(0, s0 - f); s1 = Math.min(1, s1 - f); } // the piece this quad is in
      const ua = u0 + (u1 - u0) * s0, ub = u0 + (u1 - u0) * s1, ca = col(c ?? opt.rgbs?.[i] ?? rgb, A[i] * k), cb = col(c ?? opt.rgbs?.[i + 1] ?? rgb, A[i + 1] * k);
      d.sink.tri(L[i], Rr[i], Rr[i + 1], ca, ca, cb, [ua, vL], [ua, vR], [ub, vR]);
      d.sink.tri(L[i], Rr[i + 1], L[i + 1], ca, cb, cb, [ua, vL], [ub, vR], [ub, vL]);
    }
  };
  if (opt.under) layer(RGB[R45.under.c], R45.under.a);
  layer(opt.rgbs ? null : rgb, 1);
  d.sink.piece?.(-1);
  d.n.strokes++;
}

/** a ring on the ground (y up) round (x, z): the sim's radius r is its OUTER edge, it grows inward `px` CSS px (§2). `cell` 'ring'
 *  (circle_03's band) or 'rune' (one sector of magic_02 repeated round it, beads kept round: each repeat ~1.6 x the width long);
 *  `turn` shifts the pattern along (the rune's slow turn; 0 with reduced motion). */
export function groundRing(d: Draw45, x: number, z: number, y: number, r: number, px: number, rgb: V3, a: number, cell: FxCell, segs: number, turn = 0): void {
  if (a <= 0.004 || r <= 0) return;
  let rep = 1;
  if (cell === 'rune') { // two quads per bead, so no quad straddles two beads
    const ppm = d.ppm(x, y, z, [1, 0, 0]), circ = 2 * Math.PI * r * (ppm > 0 ? ppm : 30);
    rep = Math.max(6, Math.min(Math.floor(segs / 2), Math.round(circ / (1.6 * px * d.S))));
    segs = rep * 2;
  }
  const pts: V3[] = [], inw: V3[] = [], al: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI * 2, cx = Math.cos(th), cz = Math.sin(th);
    pts.push([x + cx * r, y, z + cz * r]); inw.push([-cx, 0, -cz]); al.push(a);
  }
  stroke(d, pts, inw, px, rgb, al, { inward: inw, cell, uRepeat: rep, uShift: turn });
}

/** the art box of a cell (QA, tests) */
export const artOf = (c: FxCell) => FX_ART[c];
