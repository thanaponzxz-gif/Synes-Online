// DES-008 damage numbers: the DOM-free core. Timing curves (§4), merge / caps / priority (§5) and placement against protected
// screen areas (§6, v2: four patterns, the side lanes searched for free y intervals once, at spawn).
// DES-047 (team A, owner "Approve DES-047" 2026-12-07) replaces that placement for the damage numbers and the gold total: one column
// above the head (anchor A from a cached body envelope), a straight rise, hits merged within 3 ticks, ≤ 2 small numbers per target and
// ≤ 5 number labels on screen. The four patterns stay for the status words and heals only. The DOM layer (floaters.ts)
// measures glyphs, gathers the protected rects every frame and paints; everything here is plain arithmetic on CSS px and a UI clock
// in ms, so it can be unit-tested without a browser. No Math.random (§4.2).

/** 'total' / 'part' (DES-040 §4, owner "Use team picks" 2026-12-04): the gold-amber sum of one skill press, and the smaller numbers of a
 *  press that has one */
export type FKind = 'damage' | 'bonus' | 'hurt' | 'heal' | 'perfect' | 'stagger' | 'interrupt' | 'early' | 'total' | 'part';
export type FQuality = 'medium' | 'low';
/** k: optional name of a protected area (QA: which kind of area refused or retired a label) */
export interface Rect { l: number; t: number; r: number; b: number; k?: string; id?: number }

export const NUMERIC: Record<FKind, boolean> = { damage: true, bonus: true, hurt: true, heal: true, perfect: false, stagger: false, interrupt: false, early: false, total: true, part: true };
/** §5.2: most important first (DES-040: the total after the player's own status words, its small numbers last) */
export const PRIORITY: readonly FKind[] = ['hurt', 'perfect', 'total', 'early', 'heal', 'stagger', 'interrupt', 'bonus', 'damage', 'part'];
export const RANK = Object.fromEntries(PRIORITY.map((k, i) => [k, i])) as Record<FKind, number>;

export interface FStyle {
  size: number; weight: number; lineH: number;
  /** gradient top/middle/bottom (numbers) or one solid colour (status words) */
  fill: readonly [string, string, string] | string;
  outer: readonly [number, string]; inner: readonly [number, string] | null;
  /** life in ms: Medium, Low, prefers-reduced-motion */
  life: number; lifeLow: number; lifeReduced: number;
  text?: string;
}
/** §3.1 at 844x390 (S = 1) */
export const STYLE: Record<FKind, FStyle> = {
  // DES-047 §4/§7: the column kinds (damage, bonus = crit, hurt, part) are 24 / 30 / 24 / 24 CSS px, outer ink 4 / inner 1, life 500 ms
  damage: { size: 24, weight: 900, lineH: 1, fill: ['#F8FCFF', '#DDD5FF', '#A78BFA'], outer: [4, '#231D42'], inner: [1, '#F7F5FF'], life: 500, lifeLow: 500, lifeReduced: 500 },
  bonus: { size: 30, weight: 900, lineH: 1, fill: ['#FFF3B0', '#FFC857', '#FFC857'], outer: [4, '#231D42'], inner: [1, '#FFF9E8'], life: 500, lifeLow: 500, lifeReduced: 500 },
  hurt: { size: 24, weight: 900, lineH: 1, fill: ['#FFE8F4', '#FFC7E2', '#FF9EC7'], outer: [4, '#30213F'], inner: [1, '#FFF5FB'], life: 500, lifeLow: 500, lifeReduced: 500 },
  heal: { size: 28, weight: 900, lineH: 1, fill: ['#E8FFF5', '#A5F3D2', '#2BB3A3'], outer: [7, '#18363B'], inner: [2, '#F3FFF9'], life: 750, lifeLow: 700, lifeReduced: 600 },
  perfect: { size: 24, weight: 800, lineH: 1.3, fill: '#5CF2E6', outer: [3, '#182B3C'], inner: null, life: 900, lifeLow: 900, lifeReduced: 900, text: 'จับจังหวะได้' },
  stagger: { size: 22, weight: 800, lineH: 1.3, fill: '#D7C8FF', outer: [3, '#231D42'], inner: null, life: 900, lifeLow: 900, lifeReduced: 900, text: 'เสียหลัก' },
  interrupt: { size: 22, weight: 800, lineH: 1.3, fill: '#C6FAF6', outer: [3, '#182B3C'], inner: null, life: 800, lifeLow: 800, lifeReduced: 800, text: 'ขัดจังหวะ!' },
  early: { size: 22, weight: 800, lineH: 1.3, fill: '#FF9EC7', outer: [2, '#231D42'], inner: null, life: 1300, lifeLow: 1300, lifeReduced: 1300, text: 'หลบเร็วไป' },
  // DES-040 §4: gold-amber (owner picked it over orange: the warnings keep #FF7A1A), bigger and warmer than the bonus; life = hold + fade
  // after its last number (extended on every number)
  total: { size: 48, weight: 900, lineH: 1, fill: ['#FFF3B0', '#FFD36B', '#FFB02E'], outer: [9, '#3A2308'], inner: [3, '#FFF9E8'], life: 950, lifeLow: 950, lifeReduced: 950 },
  part: { size: 24, weight: 900, lineH: 1, fill: ['#F8FCFF', '#DDD5FF', '#A78BFA'], outer: [4, '#231D42'], inner: [1, '#F7F5FF'], life: 500, lifeLow: 500, lifeReduced: 500 },
};
/** DES-040 §4 (team meeting 2026-12-04): the total holds `hold` ms after its last number then fades over `fade`; pops `pop` ms (1.15 -> 1)
 *  on every number; sits `lift` px (x S) higher than a normal number. Skill presses of these kinds get one; the ult always, others from
 *  their 2nd number; the combo and its bolts never. */
export const TOTAL = { hold: 700, fade: 250, pop: 120, lift: 80, from: ['spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom'], always: 'lumen_loom' } as const;
/** U+2212 minus for damage taken, plain + for heals (§2) */
export function labelText(kind: FKind, total: number) {
  if (!NUMERIC[kind]) return STYLE[kind].text!;
  return kind === 'hurt' ? `−${total}` : kind === 'heal' ? `+${total}` : String(total); // total / part: the plain number
}

export const CAPS = {
  medium: { total: 12, num: 8, status: 2, actorNum: 2, actorStatus: 1, merge: 120, sparks: true, peakMax: Infinity, path: 1 },
  low: { total: 8, num: 6, status: 2, actorNum: 1, actorStatus: 1, merge: 160, sparks: false, peakMax: 1.1, path: 0.75 },
} as const;
/** a label is safe from cap replacement for this long (§5.2) */
export const MIN_READ = 180;
/** §10.3 "seen": painted at this opacity or more, without a gap, for MIN_READ ms */
export const READ_OPACITY = 0.8;
export const STATUS_DEDUP = 180;
export const SPARK = { life: 160, gap: 180, max: 2 } as const;
export const FADE_IN = 40;

export function lifeMs(kind: FKind, q: FQuality, reduced: boolean) {
  const s = STYLE[kind]; return reduced ? s.lifeReduced : q === 'low' ? s.lifeLow : s.life;
}

// ---------------------------------------------------------------- §4.1 scale and opacity
/** [start scale, peak, ms at peak, ms back at 1] */
const POP: Record<FKind, readonly [number, number, number, number] | null> = {
  damage: [0.72, 1.14, 80, 150], heal: [0.72, 1.14, 80, 150], bonus: [0.68, 1.18, 90, 170], hurt: [0.8, 1.1, 70, 140],
  perfect: [0.94, 1.04, 80, 150], stagger: [0.94, 1.04, 80, 150], interrupt: [0.94, 1.04, 80, 150], early: null,
  total: [1.1, 1.1, 0, 120], part: [0.72, 1.14, 80, 150], // DES-047 §6: the total pops 1.10 -> 1
};
const eOut = (v: number) => 1 - (1 - v) ** 3;
const eInOut = (v: number) => 3 * v * v - 2 * v * v * v;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function peakScale(kind: FKind, q: FQuality, reduced: boolean) {
  const p = POP[kind]; if (reduced || !p) return 1;
  return Math.min(p[1], CAPS[q].peakMax);
}
export function scaleAt(kind: FKind, age: number, q: FQuality, reduced: boolean) {
  const p = POP[kind]; if (reduced || !p) return 1;
  const peak = Math.min(p[1], CAPS[q].peakMax);
  if (age <= 0) return p[0];
  if (age < p[2]) return p[0] + (peak - p[0]) * eOut(age / p[2]);
  if (age < p[3]) return peak + (1 - peak) * eInOut((age - p[2]) / (p[3] - p[2]));
  return 1;
}
/** the scale a label is painted at: a total pops on every new number (from its last one), the others from their birth */
export function scaleOf(l: { kind: FKind; born: number; popAt: number }, clock: number, q: FQuality, reduced: boolean) {
  if (l.kind !== 'total') return scaleAt(l.kind, Math.max(0, clock - l.born), q, reduced);
  if (reduced) return 1;
  const pk = peakScale('total', q, reduced), a = Math.max(0, clock - l.popAt);
  return a < TOTAL.pop ? pk + (1 - pk) * eInOut(a / TOTAL.pop) : 1;
}
export function opacityAt(kind: FKind, age: number, life: number, reduced: boolean) {
  if (age >= life) return 0;
  if (kind === 'total') return Math.min(age < FADE_IN ? clamp01(age / FADE_IN) : 1, clamp01((life - age) / TOTAL.fade)); // full until its hold ends
  const hold = reduced ? 0.8 : kind === 'early' ? 0.85 : 0.7;
  const u = age / life;
  const inA = age < FADE_IN ? clamp01(age / FADE_IN) : 1;
  const outA = u <= hold ? 1 : clamp01((1 - u) / (1 - hold));
  return Math.min(inA, outA);
}

// ---------------------------------------------------------------- §4.2 path
const PATH: Record<FKind, readonly number[]> = { // P0..P3 as x,y pairs; x is multiplied by the side sign s
  damage: [0, 0, 18, -30, 28, -42, 32, -20], bonus: [0, 0, 24, -44, 34, -58, 38, -30], hurt: [0, 0, 0, -12, 12, -20, 16, -8],
  heal: [0, 0, 0, -14, 0, -28, 0, -36], perfect: [0, 0, 0, -6, 0, -12, 0, -14], stagger: [0, 0, 0, -6, 0, -12, 0, -14],
  interrupt: [0, 0, 0, -6, 0, -12, 0, -14], early: [0, 0, 0, -2, 0, -4, 0, -6],
  total: [0, 0, 0, -2, 0, -4, 0, -6], part: [0, 0, 12, -20, 18, -28, 20, -14],
};
/** the four control points in screen px (x right, y down), already scaled by S and the Low path factor */
export function pathPoints(kind: FKind, s: 1 | -1, S: number, q: FQuality, reduced: boolean, out = new Array<number>(8)) {
  const P = PATH[kind], k = reduced ? 0 : S * (NUMERIC[kind] ? CAPS[q].path : 1);
  for (let i = 0; i < 8; i += 2) { out[i] = P[i] * s * k; out[i + 1] = P[i + 1] * k; }
  return out;
}
export function bezier(p: readonly number[], u: number, out: { x: number; y: number }) {
  const a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
  out.x = a * p[0] + b * p[2] + c * p[4] + d * p[6]; out.y = a * p[1] + b * p[3] + c * p[5] + d * p[7];
  return out;
}

// ---------------------------------------------------------------- §6 geometry
export const hits = (a: Rect, b: Rect) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
export const grow = (a: Rect, d: number): Rect => ({ l: a.l - d, t: a.t - d, r: a.r + d, b: a.b + d });
export function overlapArea(a: Rect, b: Rect) { return Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)); }

/** measured glyph box at scale 1 (already includes S, stroke and shadow); badge = the "รวม N" tag (0 when none) */
export interface GlyphBox { w: number; h: number; badgeW: number; badgeH: number; size: number }
/** spark bars relative to the glyph's top-right corner: centre x/y and half extents of the rotated 3x9 / 3x6 bars, rise 4 */
const SPARK_EXT = { l: 4 - 2.8, r: 10 + 2.44, t: -1 - 4.75 - 4, b: 3 + 3.33 };

/** Reserved rect R in wrapper-local px (origin = the path start P0, which is the glyph centre at spawn) for the whole life (§6.2):
 *  glyph at peak scale + badge + sparks, padded 8·S, then swept over the path's control-point hull (which contains the curve). */
export function localR(box: GlyphBox, peak: number, path: readonly number[], spark: boolean, S: number): Rect {
  const hw = (box.w * peak) / 2, hh = (box.h * peak) / 2;
  let l = -hw, r = hw, t = -hh, b = hh;
  if (box.badgeW > 0) { r = hw + (5 * S + box.badgeW) * peak; b = Math.max(b, hh); t = Math.min(t, hh - box.badgeH * peak); }
  if (spark) { const gx = box.w / 2, gy = -box.h / 2; l = Math.min(l, gx + SPARK_EXT.l * S); r = Math.max(r, gx + SPARK_EXT.r * S); t = Math.min(t, gy + SPARK_EXT.t * S); b = Math.max(b, gy + SPARK_EXT.b * S); }
  const pad = 8 * S;
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (let i = 0; i < 8; i += 2) { minX = Math.min(minX, path[i]); maxX = Math.max(maxX, path[i]); minY = Math.min(minY, path[i + 1]); maxY = Math.max(maxY, path[i + 1]); }
  return { l: l - pad + minX, r: r + pad + maxX, t: t - pad + minY, b: b + pad + maxY };
}
/** spark bar centres relative to the glyph centre (for painting) */
export function sparkSpots(box: GlyphBox, S: number) {
  const gx = box.w / 2, gy = -box.h / 2;
  return { ax: gx + 4 * S, ay: gy - 1 * S, bx: gx + 10 * S, by: gy + 3 * S };
}

// ---------------------------------------------------------------- §6.2 (v2) the four patterns
export type Place = 'above' | 'right' | 'left' | 'below';
const ODD: readonly Place[] = ['above', 'right', 'left', 'below'], EVEN: readonly Place[] = ['above', 'left', 'right', 'below'];
/** try order for the actor's n-th label (1-based) */
export const placeOrder = (n: number) => (n % 2 === 1 ? ODD : EVEN);
/** px at S = 1: gap g to the body, safe-view inset, spawn rounding margin ε, farthest R centre from the nearest point of the body, and
 *  the y room a side spot keeps from both ends of its free interval when there is room (§6.2 step 5, v3) */
export const LAYOUT = { gap: 10, edge: 8, eps: 0.5, near: 128, inset: 7.5 } as const;
/** float tolerance: boxes that only touch do not overlap */
const TOL = 1e-6;

/** middle of the part of the body inside the safe view: the y a side lane prefers at spawn and follows afterwards */
export const bodyMidY = (a: Rect, safe: Rect) => (Math.max(a.t, safe.t) + Math.min(a.b, safe.b)) / 2;

/** centre of a w x h R in pattern `place` around body rect `a` (not grown); side lanes sit `dy` from the visible-body middle */
function placeCentre(place: Place, a: Rect, safe: Rect, w: number, h: number, dy: number, S: number, out: { x: number; y: number }) {
  const g = LAYOUT.gap * S;
  if (place === 'right' || place === 'left') {
    out.x = place === 'right' ? a.r + g + w / 2 : a.l - g - w / 2;
    out.y = bodyMidY(a, safe) + dy;
  } else { // dy: a lift (DES-040 total), 0 for every other label
    out.x = (a.l + a.r) / 2;
    out.y = (place === 'above' ? a.t - g - h / 2 : a.b + g + h / 2) + dy;
  }
  return out;
}

/** Steps 1–3 of the side search: the lane's centre x and the centre-y range that keeps all of R in the safe view and its centre
 *  within 128·S of the body; or why this side has no lane. */
function sideLane(place: 'right' | 'left', a: Rect, w: number, h: number, safe: Rect, S: number): { x: number; lo: number; hi: number } | 'edge' | 'far' | 'noheight' {
  const e = LAYOUT.eps * S, m = LAYOUT.edge * S, near = LAYOUT.near * S;
  const x = placeCentre(place, a, safe, w, h, 0, S, { x: 0, y: 0 }).x;
  if (x - w / 2 - e < safe.l + m - TOL || x + w / 2 + e > safe.r - m + TOL) return 'edge'; // x is never clamped back over the body
  const dx = LAYOUT.gap * S + w / 2;
  if (dx > near + TOL) return 'far';
  const v = Math.sqrt(Math.max(0, near * near - dx * dx));
  const lo = Math.max(safe.t + m + h / 2 + e, a.t - v), hi = Math.min(safe.b - m - h / 2 - e, a.b + v);
  return lo > hi + TOL ? 'noheight' : { x, lo, hi: Math.max(lo, hi) };
}

/** Steps 4–5: every area sharing width with the lane's column forbids the open centre range (area.t − hh, area.b + hh); a range that only
 *  touches stays free. Every free interval [L, U] left in [lo, hi] (single points too) offers `want` clamped into [L + d, U − d] with
 *  d = min(inset, (U − L)/2) — the middle when it is narrow. The offer nearest `want` wins, a tie takes the smaller y. */
function nearestFree(colL: number, colR: number, hh: number, lo: number, hi: number, want: number, inset: number, lists: readonly (readonly Rect[])[], cutBy: Set<string>): number | null {
  const ranges: [number, number][] = [];
  for (const list of lists) for (const p of list) {
    if (!(p.l < colR - TOL && p.r > colL + TOL)) continue;
    const from = p.t - hh, to = p.b + hh;
    if (to <= lo + TOL || from >= hi - TOL) continue;
    ranges.push([from, to]); cutBy.add(p.k ?? '?');
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let best: number | null = null, start = lo;
  const take = (L: number, end: number) => {
    if (L > end + TOL) return;
    const U = Math.max(L, end), d = Math.min(inset, (U - L) / 2);
    const y = Math.min(Math.max(want, L + d), U - d);
    if (best === null || Math.abs(y - want) < Math.abs(best - want) - TOL) best = y; // pieces come in rising y: a tie keeps the smaller
  };
  for (const [from, to] of ranges) { take(start, Math.min(from, hi)); if (to > start) start = to; }
  take(start, hi);
  return best;
}

/** side pattern at spawn: the chosen centre y, or why this side has no room */
function seekSide(place: 'right' | 'left', a: Rect, w: number, h: number, geo: Geo, others: readonly Rect[]): number | string {
  const lane = sideLane(place, a, w, h, geo.safe, geo.S);
  if (typeof lane === 'string') return lane;
  const e = LAYOUT.eps * geo.S, cut = new Set<string>();
  const y = nearestFree(lane.x - w / 2 - e, lane.x + w / 2 + e, h / 2 + e, lane.lo, lane.hi, bodyMidY(a, geo.safe), LAYOUT.inset * geo.S, [geo.prot, others], cut);
  return y ?? `full(${[...cut].sort().join('+')})`;
}

/** why R (placed with its centre at c) may not be here, or null. eps: the spawn-only rounding margin of §6.2 (0 for the per-frame check) */
function refusal(r: Rect, c: { x: number; y: number }, a: Rect, geo: Geo, others: readonly Rect[], eps: number): string | null {
  const S = geo.S, m = LAYOUT.edge * S, g = grow(r, eps - TOL);
  if (g.l < geo.safe.l + m - 2 * TOL || g.r > geo.safe.r - m + 2 * TOL || g.t < geo.safe.t + m - 2 * TOL || g.b > geo.safe.b - m + 2 * TOL) return 'edge';
  if (Math.hypot(Math.max(a.l - c.x, 0, c.x - a.r), Math.max(a.t - c.y, 0, c.y - a.b)) > LAYOUT.near * S + TOL) return 'far';
  for (const p of geo.prot) if (hits(g, p)) return 'prot:' + (p.k ?? '?');
  for (const o of others) if (hits(g, o)) return 'label';
  return null;
}

// ---------------------------------------------------------------- DES-047 the number column (damage numbers + the gold total)
/** the kinds DES-047 places in the column above a head; the others (status words, heals) keep the DES-008 patterns */
export const COLUMN: Record<FKind, boolean> = { damage: true, bonus: true, part: true, hurt: true, total: true, heal: false, perfect: false, stagger: false, interrupt: false, early: false };
/** a number of a player attack on a target (≤ 3 on screen); 'bonus' = crit / counter */
export const isAttack = (k: FKind) => k === 'damage' || k === 'bonus' || k === 'part';
/** DES-047 values in CSS px / ms (never x S or DPR, §7): A sits `gap` above the envelope top; rows `rowMin` apart centre to centre (or half
 *  the two boxes + `rowPad`), shifted up over `rowMs`; the column may lift 24 or 48; numbers rise `rise` over `life` (opacity 1 to `hold`,
 *  then fade); hits merge within `merge` (3 ticks); checks pad the box `pad`, keep `edge` inside the safe view; the total sits
 *  `totalOffset` above the default bottom row; a replaced / waiting label needs `minRead` of real paint. */
export const COL = {
  gap: 10, rowMin: 42, rowPad: 8, rowMs: 80, lifts: [0, 24, 48] as readonly number[], rise: 18, life: 500, hold: 350, merge: 100,
  pad: 4, edge: 8, totalOffset: 80, rows: 2, caps: { attack: 3, hurt: 1, total: 1 }, minRead: 180, badge: 12, badgeGap: 4,
  /** total size: landscape / portrait, and the smallest a landscape total may shrink to when it does not fit */
  totalSize: [48, 44] as const, totalMin: 44,
} as const;
const easeOut = (v: number) => 1 - (1 - v) ** 3;
/** px risen at this age: 18 px over 500 ms ease-out (0 with reduced motion) */
export function colRise(age: number, reduced: boolean) { return reduced ? 0 : COL.rise * easeOut(clamp01(age / COL.life)); }
/** opacity 1 from the first frame, held to 350 ms, then a linear fade to 0 at 500 ms (all qualities, reduced motion too) */
export function colOpacity(age: number) { return age >= COL.life ? 0 : age <= COL.hold ? 1 : clamp01((COL.life - age) / (COL.life - COL.hold)); }
/** the opacity a label is painted at (column numbers, the total, or the DES-008 curve) */
export function paintOpacity(l: { kind: FKind; life: number }, age: number, reduced: boolean) {
  return COLUMN[l.kind] && l.kind !== 'total' ? colOpacity(age) : opacityAt(l.kind, age, l.life, reduced);
}
/** centre-to-centre distance of two stacked rows (§2) */
export const rowGap = (hUpper: number, hLower: number) => Math.max(COL.rowMin, (hUpper + hLower) / 2 + COL.rowPad);
/** how far above the bottom row an upper label's box bottom sits so that its centre is rowGap above the lower label's centre */
export const rowOffset = (hUpper: number, hLower: number) => rowGap(hUpper, hLower) + hLower / 2 - hUpper / 2;
/** §3 merge group: (target, sourceActionId, normal / crit); a hit with no action id merges with its own target + kind only */
export const mergeKey = (e: { actor: number; src?: number; kind: FKind }) => `${e.actor}|${e.src ?? 'x'}|${e.kind === 'bonus' ? 'c' : e.kind === 'hurt' ? 'h' : 'n'}`;
/** inside [T, T + 3 ticks): the window is fixed at the first hit (0.01 ms tolerance for tick × 1000/30 rounding) */
export const inMergeWindow = (born: number, at: number) => at - born < COL.merge - 0.01;
/** the paint rect of a label whose number glyph is centred at x and whose box bottom is at y (the "รวม N" badge hangs right) */
export function colRect(box: GlyphBox, x: number, bottom: number, scale = 1): Rect {
  const hw = (box.w * scale) / 2, h = box.h * scale;
  return { l: x - hw, r: x + hw + (box.badgeW > 0 ? (COL.badgeGap + box.badgeW) * scale : 0), t: bottom - h, b: bottom };
}
/** DES-047 r2 §2: the oldest label that has been fully readable (every glyph unmasked, opacity ≥ 0.8) for 180 ms in a row (ties: tick,
 *  then actor id, then the order it was made); a label not yet read that way is never cut to make room */
export function oldestRead(list: readonly Label[], clock: number): Label | null {
  void clock;
  let best: Label | null = null;
  for (const l of list) {
    if (!l.readable) continue;
    if (!best || l.born < best.born || (l.born === best.born && (l.actor < best.actor || (l.actor === best.actor && l.uid < best.uid)))) best = l;
  }
  return best;
}
/** inner rects to hide from a painted rect (masks): overlapping ones are merged into their bounding box, so an even-odd clip never shows
 *  a part twice-hidden; everything in the paint rect's own coordinates is the caller's business */
export function mergeMasks(list: Rect[]): Rect[] {
  const out = list.map((r) => ({ l: r.l, t: r.t, r: r.r, b: r.b }));
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < out.length && !changed; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j];
      if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) { out[i] = { l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) }; out.splice(j, 1); changed = true; break; }
    }
  }
  return out;
}

// ---------------------------------------------------------------- the book of live labels
export interface FIn {
  kind: FKind; actor: number; amount: number; /** world distance to the player (tie-break) */ dist: number; /** event index in the tick */ order: number;
  /** DES-040 §4, a player hit: the skill press it came from (sourceActionId) and its kind, the enemy its total sits over (the lock at the
   *  press) and the player (where the total goes when that enemy is not on screen) */
  src?: number; srcKind?: string; anchor?: number; self?: number;
}
export interface Label {
  uid: number; kind: FKind; actor: number; total: number; count: number; text: string;
  born: number; life: number; seq: number; s: 1 | -1; place: Place; spark: boolean;
  box: GlyphBox; local: Rect; screen: Rect; ax: number; ay: number; lastActor: Rect | null; alive: boolean;
  /** frame fixed at spawn: the R size the pattern centre is computed with, the wrapper start (P0) relative to that centre, and for the
   *  side patterns the offset from the visible-body middle. A merge (wider text) or the end of the sparks changes `local` but never
   *  moves the words: R is re-checked around the same start point. */
  fw: number; fh: number; ox: number; oy: number; dy: number;
  /** §10.3 counters: painted at all / painted at ≥ 0.8 for 180 ms; `since` = clock of the first frame of the current such run (−1 none) */
  painted: boolean; readable: boolean; since: number; paintedAt: number;
  /** clock of the first frame that painted it with opacity > 0 (−1 none): the 180 ms before it may be replaced count from here (§5.2) */
  shownAt: number;
  /** DES-040 §4: the skill press this number belongs to; a total pops again from `popAt` on every number */
  src?: number; popAt: number;
  /** DES-047: the column it sits in (its target, the player, or the total's actor; −1 = a DES-008 pattern label), the column's lift, its
   *  row offset above the bottom row (rowFrom → rowTo over 80 ms from rowAt, never back down), this frame's mask rects (screen px:
   *  bodies / HUD / bars that moved over it) and whether it is held unpainted this frame (a warning too close to project) */
  col: number; lift: number; rowFrom: number; rowTo: number; rowAt: number; mask: Rect[]; hide: boolean;
  /** DES-047 r2 §3: the hit group this label stands for was counted in N (an on-screen target): 'attack' or 'hurt' */
  inN?: R2Side;
}
export type R2Side = 'attack' | 'hurt';
/** DES-047 r2 §3 acceptance counters for one side (attack numbers / player hurt): N = hit groups that should make a label (the [T,T+3)
 *  window, target on screen in the safe area, before room/quota checks); each group ends once: accepted, or dropped with one final reason.
 *  An accepted label never drawn (masked / held all its life) is also one drop ('unseen'). done/readable/ringCut: accepted labels that
 *  have ended; readable = every glyph unmasked at opacity ≥ 0.8 for 180 ms in a row. */
export interface R2Count { N: number; accepted: number; drop: Record<string, number>; done: number; readable: number; ringCut: number; unseen: number }
const zeroR2 = (): R2Count => ({ N: 0, accepted: 0, drop: {}, done: 0, readable: 0, ringCut: 0, unseen: 0 });
/** DES-040 §4: one skill press's running sum, the enemy it sits over, and its label once shown */
interface Total {
  src: number; sum: number; count: number; anchor: number; self: number; always: boolean; lastAt: number; label: Label | null;
  /** DES-047 §6: cut by a warning or its target left the screen: shown again (latest sum, a fresh hold) after 180 ms of a safe spot,
   *  over the player when `toPlayer`; `safeSince` = clock its spot was first found safe (−1 none) */
  reshow: boolean; toPlayer: boolean; safeSince: number;
  /** it has been on screen once (a press that already showed its total does not hold the queue for younger presses) */
  shown: boolean;
}
/** what the DOM layer supplies for one placement / frame */
export interface Geo {
  S: number;
  /** safe viewport (CSS px) */
  safe: Rect;
  /** protected areas already grown by their own margins (warnings 8·S, bodies 6·S, bars 4·S, HUD 8·S) */
  prot: readonly Rect[];
  /** body rect of an actor: 0 = drawn and on screen (out filled), 1 = no longer drawn (dead/faded), 2 = off screen or behind the camera */
  actor(id: number, out: Rect): 0 | 1 | 2;
  /** glyph box for this text; null when it cannot fit the width limit even at the minimum size (§3.3) */
  box(kind: FKind, text: string, count: number): GlyphBox | null;
  /** DES-047 §2: the top centre of an actor's cached body envelope (no ✦, VFX, swinging cloth or hit pop) on screen, same states as
   *  actor(); without it the top centre of the body rect is used */
  anchor?(id: number, out: { x: number; y: number }): 0 | 1 | 2;
}

/** counters kept per kind and in total. A "group" asking for a new label ends as created, dropCap or dropPlace; a created label ends
 *  as retiredLife, retiredSafety, replaced or cleared. created ≠ shown: see painted / readable. */
export interface KindStats {
  created: number; painted: number; readable: number; merged: number; deduped: number; dropCap: number; dropPlace: number;
  replaced: number; retiredSafety: number; retiredLife: number; cleared: number;
  /** events whose life had already run out when the frame that could first show them came: never made into labels (§14.3) */
  expired: number;
  /** of the above: left without a single painted frame / retired for safety before it was readable */
  retiredUnpainted: number; safetyUnread: number;
}
const zeroKind = (): KindStats => ({ created: 0, painted: 0, readable: 0, merged: 0, deduped: 0, dropCap: 0, dropPlace: 0, replaced: 0, retiredSafety: 0, retiredLife: 0, cleared: 0, expired: 0, retiredUnpainted: 0, safetyUnread: 0 });
export interface FStats extends KindStats {
  invalid: number;
  /** drops: how often each pattern was refused for each reason */
  why: Record<string, number>;
  /** safety retirements of live labels by reason */
  retireWhy: Record<string, number>;
  /** cleared labels by reason: run (new world), retry, result-screen, quality, motion */
  clearWhy: Record<string, number>;
  byKind: Partial<Record<FKind, KindStats>>;
  /** DES-047 §8 / r2 §3: column numbers (not totals) by the lift they started at, counted at their first drawn pixel ('0' = at A) */
  lift: Record<string, number>;
  /** DES-047 §8: column labels cut by a warning, painted frames with a mask, frames held unpainted */
  ringCut: number; maskedFrames: number; heldFrames: number;
  /** DES-047 r2 §3 acceptance counters, attack numbers and player hurt apart */
  r2: Record<R2Side, R2Count>;
}
export const zeroStats = (): FStats => ({ ...zeroKind(), invalid: 0, why: {}, retireWhy: {}, clearWhy: {}, byKind: {}, lift: {}, ringCut: 0, maskedFrames: 0, heldFrames: 0, r2: { attack: zeroR2(), hurt: zeroR2() } });
/** DES-047 r2 §3: one final drop reason per group, from a refusal string ('48:prot:hud#boss' → 'hud') */
export function dropReason(why: string): string {
  const w = why.replace(/^\d+:/, '');
  if (w === 'label') return 'label';
  if (w === 'edge') return 'edge';
  if (w === 'prot:warn' || w === 'prot:warn-near') return 'ring';
  if (w === 'prot:bar') return 'bar';
  if (w === 'prot:star') return 'mark';
  if (w.startsWith('prot:hud') || w.startsWith('prot:#') || w.startsWith('prot:.')) return 'hud';
  return w.startsWith('prot:') ? w.slice(5) : w;
}

/** QA: the geometry of one placement attempt, so a checker that shares no code with this file can decide whether a legal spot existed */
export interface Attempt {
  t: number; kind: FKind; actor: number; n: number; S: number; safe: Rect; a: Rect | null;
  /** R size without the sparks (the smallest layout tried) */
  w: number; h: number;
  /** protected areas (grown by their margins) + live labels (grown by 6·S) */
  blocks: Rect[];
  result: Place | 'col' | 'cap' | 'offscreen' | 'gone' | 'tooWide' | 'none' | 'expired';
  /** DES-047: the lift a column label was made at */
  lift?: number;
  /** the R that was accepted, and the id of the label made from it */
  R: Rect | null;
  uid?: number;
  why: string[];
}

export type Cause = 'life' | 'safety' | 'replaced' | 'clear';

export class FloatBook {
  q: FQuality = 'medium';
  reduced = false;
  /** the picture clock in ms: set by the host from the run's tick + alpha (§14.3, §14.7); never runs backwards within a run */
  clock = 0;
  private prevClock = 0;
  labels: Label[] = [];
  stats: FStats = zeroStats();
  /** QA: the last 40 labels dropped for lack of room (actor rect on screen, R size, the refusal of each pattern) */
  dropLog: { t: number; kind: FKind; actor: number; a: Rect; R: { w: number; h: number }; why: string[] }[] = [];
  /** QA only (null in the game): every column hit as it comes (picture ms, target, action id, kind, merged into an open label or not) */
  hitLog: { t: number; actor: number; src: number | null; kind: FKind; merged: boolean }[] | null = null;
  /** QA: called for every placement attempt when set (off in normal play) */
  onAttempt: ((a: Attempt) => void) | null = null;
  /** called when a label leaves (life over, safety, replaced, cleared) so the DOM layer can return its element to the pool */
  onRetire: (l: Label, cause: Cause, why: string) => void = () => {};
  private uid = 0;
  private seq = new Map<number, number>();
  private lastSpark = new Map<number, number>();
  private tmpA: Rect = { l: 0, t: 0, r: 0, b: 0 };
  private pt = { x: 0, y: 0 };
  /** DES-040 §4: running sums per skill press (sourceActionId), shown or waiting for room */
  private totals = new Map<number, Total>();
  /** DES-047: columns with live labels: the lift locked when the column started, and this frame's anchor A (x, envelope top − 10) */
  private cols = new Map<number, { lift: number; x: number; y: number; off: boolean }>(); // off: its owner is off screen this frame (r2 §4: drawing paused)
  /** DES-047 §3: merge groups by mergeKey: the time of their first hit and their label (null = that group was not shown) */
  private groups = new Map<string, { born: number; label: Label | null }>();
  /** DES-047 §6: the last anchor seen on screen per actor (a target that dies keeps its spot) */
  private lastA = new Map<number, { x: number; y: number }>();
  private tmpP = { x: 0, y: 0 };

  /** move the clock forward to `ms` (an earlier or equal time leaves it where it is) */
  setClock(ms: number) { if (ms > this.clock) { this.prevClock = this.clock; this.clock = ms; } }
  advance(ms: number) { if (ms > 0) this.setClock(this.clock + ms); }
  /** a new run starts its own clock (call after clear) */
  resync(ms: number) { this.clock = this.prevClock = ms; }
  /** visual age of a label: 0 until the clock reaches its event time (§14.7) */
  age(l: Label) { return Math.max(0, this.clock - l.born); }
  clear(why = 'clear') {
    for (const l of this.labels) { if (l.alive) this.stats.clearWhy[why] = (this.stats.clearWhy[why] ?? 0) + 1; this.retire(l, 'clear', why); }
    this.labels = []; this.seq.clear(); this.lastSpark.clear(); this.totals.clear(); this.cols.clear(); this.groups.clear(); this.lastA.clear();
  }
  sparksLive(at = this.clock) { let n = 0; for (const l of this.labels) if (l.alive && l.spark && at - l.born < SPARK.life) n++; return n; }

  private count(key: keyof KindStats, kind: FKind) { this.stats[key]++; (this.stats.byKind[kind] ??= zeroKind())[key]++; }
  private retire(l: Label, cause: Cause, why = '') {
    if (!l.alive) return;
    l.alive = false;
    if (cause === 'life') this.count('retiredLife', l.kind);
    else if (cause === 'replaced') this.count('replaced', l.kind);
    else if (cause === 'clear') this.count('cleared', l.kind);
    else {
      this.count('retiredSafety', l.kind);
      if (!l.readable) this.count('safetyUnread', l.kind);
      this.stats.retireWhy[why] = (this.stats.retireWhy[why] ?? 0) + 1;
    }
    if (!l.painted) this.count('retiredUnpainted', l.kind);
    if (l.inN && cause !== 'clear') { // DES-047 r2 §3: an accepted label has ended
      const s = this.stats.r2[l.inN];
      s.done++;
      if (l.shownAt < 0) { s.unseen++; s.drop.unseen = (s.drop.unseen ?? 0) + 1; } // never one drawn pixel: counted as a drop too
      if (cause === 'safety' && why === 'warn') s.ringCut++;
      else if (l.readable) s.readable++;
    }
    this.onRetire(l, cause, why);
  }
  private compact() {
    this.labels = this.labels.filter((l) => l.alive);
    for (const id of this.cols.keys()) if (!this.labels.some((l) => l.col === id)) this.cols.delete(id); // an empty column unlocks its lift
  }
  private expire() {
    for (const l of this.labels) if (this.clock - l.born >= l.life) this.retire(l, 'life');
    for (const [k, g] of this.groups) if (this.clock - g.born >= COL.merge + 1000) this.groups.delete(k);
    this.compact();
  }

  /** The DOM layer calls this right after painting a label, with the opacity it set (§10.3 painted / readable ≥ 180 ms).
   *  cover (DES-047 r2 §3): 0 = no mask on it, 1 = part of it masked, 2 = all of it masked (no pixel drawn). Readable needs every glyph
   *  unmasked; a fully masked frame is not a drawn frame. */
  notePaint(l: Label, opacity: number, cover: 0 | 1 | 2 = 0) {
    if (!l.alive || !(opacity > 0) || cover === 2) { l.since = -1; return; }
    if (l.shownAt < 0) {
      l.shownAt = this.clock;
      if (l.col >= 0 && l.kind !== 'total') this.stats.lift[l.lift] = (this.stats.lift[l.lift] ?? 0) + 1; // DES-047 §8: started at A or lifted
    }
    if (!l.painted) { l.painted = true; this.count('painted', l.kind); }
    // a gap = the clock stepped past a frame in which this label was not painted
    const gap = l.paintedAt !== this.clock && l.paintedAt !== this.prevClock;
    l.paintedAt = this.clock;
    if (opacity < READ_OPACITY - TOL || cover > 0) { l.since = -1; return; }
    if (l.since < 0 || gap) l.since = this.clock;
    if (!l.readable && this.clock - l.since >= MIN_READ - TOL) { l.readable = true; this.count('readable', l.kind); }
  }

  /** One sim tick's worth of events, handled as a batch in importance order (§5.2). `at`: the picture-clock time the events happened
   *  (their tick), when they are placed later with the geometry of the frame about to be painted; it is their birth time and drives
   *  merge / dedup / sparks. An event whose life already ran out is counted as expired, not made into a label (§14.3). */
  ingest(batch: readonly FIn[], geo: Geo, at = this.clock) {
    this.expire();
    // DES-040 §4: a player hit of a skill press adds to that press's total (every real hit once, shown or not: DES-047 §3); once the
    // press has a total its numbers are the small ones (same size from the first hit: no shrink in flight)
    const touched = new Set<Total>();
    const marked = batch.map((e): FIn => {
      if (e.src === undefined || !(TOTAL.from as readonly string[]).includes(e.srcKind ?? '') || (e.kind !== 'damage' && e.kind !== 'bonus')) return e;
      if (!Number.isFinite(e.amount) || e.amount <= 0 || !Number.isInteger(e.amount)) return e;
      let T = this.totals.get(e.src);
      if (!T) { T = { src: e.src, sum: 0, count: 0, anchor: e.anchor ?? e.actor, self: e.self ?? e.actor, always: e.srcKind === TOTAL.always, lastAt: at, label: null, reshow: false, toPlayer: false, safeSince: -1, shown: false }; this.totals.set(e.src, T); }
      T.sum += e.amount; T.count++; T.lastAt = Math.max(T.lastAt, at); touched.add(T);
      return e.kind === 'damage' && (T.always || T.count >= 2) ? { ...e, kind: 'part' } : e;
    });
    const list = marked.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.dist - b.dist || a.actor - b.actor || a.order - b.order);
    for (const e of list) {
      if (COLUMN[e.kind]) { this.colIngest(e, geo, at); continue; } // DES-047: damage numbers go to the column
      if (NUMERIC[e.kind]) {
        if (!Number.isFinite(e.amount) || e.amount < 0 || !Number.isInteger(e.amount)) { this.stats.invalid++; continue; }
        if (e.amount === 0) continue;
        const g = this.labels.find((l) => l.alive && l.actor === e.actor && l.kind === e.kind && at - l.born <= CAPS[this.q].merge);
        if (g) {
          g.total += e.amount; g.count++; g.text = labelText(g.kind, g.total); this.count('merged', g.kind);
          const nb = geo.box(g.kind, g.text, g.count);
          if (!nb) { this.retire(g, 'safety', 'tooWide'); this.compact(); continue; } // §3.3: no longer fits, never abbreviated
          g.box = nb; this.relocal(g, geo.S); continue;
        }
      } else if (this.labels.some((l) => l.alive && l.actor === e.actor && l.kind === e.kind && at - l.born < STATUS_DEDUP)) { this.count('deduped', e.kind); continue; }
      if (this.clock - at >= lifeMs(e.kind, this.q, this.reduced) - TOL) { // too late to be seen: not made, not queued for later
        this.count('expired', e.kind);
        this.onAttempt?.({ t: at, kind: e.kind, actor: e.actor, n: 0, S: geo.S, safe: { ...geo.safe }, a: null, w: 0, h: 0, blocks: [], result: 'expired', R: null, why: [] });
        continue;
      }
      this.spawn(e, geo, at);
    }
    for (const T of [...touched].sort((a, b) => a.src - b.src)) if (T.always || T.count >= 2) this.showTotal(T, geo, at);
  }

  // ---------------------------------------------------------------- DES-047 column
  /** the anchor A of an actor this frame: 0 = on screen (out filled, the last spot remembered), else its state */
  private anchorOf(geo: Geo, id: number, out: { x: number; y: number }): 0 | 1 | 2 {
    let st: 0 | 1 | 2;
    if (geo.anchor) st = geo.anchor(id, out);
    else { st = geo.actor(id, this.tmpA); if (st === 0) { out.x = (this.tmpA.l + this.tmpA.r) / 2; out.y = this.tmpA.t; } }
    if (st === 0) { out.y -= COL.gap; this.lastA.set(id, { x: out.x, y: out.y }); }
    else if (st === 2) this.lastA.delete(id); // off screen: a later death there gives no last spot
    return st;
  }
  /** why a rect (already padded) may not start here: the safe view edge, a protected area, another label, or null.
   *  DES-047 r2 §1-2: bodies (+6, every actor, the player too) never pick the level or drop a number: they only mask it from its first
   *  frame. The target's own ✦ (+4) only masks too; another actor's ✦, HP bars (+4), HUD (+8), warnings and the safe edge still refuse. */
  private colRefusal(r: Rect, geo: Geo, others: readonly Rect[], actor = -1): string | null {
    const m = COL.edge;
    if (r.l < geo.safe.l + m - TOL || r.r > geo.safe.r - m + TOL || r.t < geo.safe.t + m - TOL || r.b > geo.safe.b - m + TOL) return 'edge';
    for (const p of geo.prot) if (hits(r, p)) {
      if (p.k === 'body' || p.k === 'player') continue;
      if (p.k === 'star' && p.id === actor) continue;
      return 'prot:' + (p.k ?? '?');
    }
    for (const o of others) if (hits(r, o)) return 'label';
    return null;
  }
  /** a label's rect from now to the end of its rise (the whole path still ahead), at row offset `row` and lift `lift`, padded by `pad` */
  private sweep(l: Label, A: { x: number; y: number }, lift: number, row: number, pad: number): Rect {
    const age = this.age(l), y0 = A.y - lift - row - colRise(age, this.reduced), y1 = A.y - lift - row - colRise(COL.life, this.reduced);
    const a = colRect(l.box, A.x, y0), b = colRect(l.box, A.x, y1);
    return { l: Math.min(a.l, b.l) - pad, r: Math.max(a.r, b.r) + pad, t: Math.min(a.t, b.t) - pad, b: Math.max(a.b, b.b) + pad };
  }
  private rowAt(l: Label, t = this.clock) { return l.rowFrom + (l.rowTo - l.rowFrom) * easeOut(clamp01((t - l.rowAt) / COL.rowMs)); }
  /** the rect another label keeps clear for the rest of its life (its painted rect for a total), padded */
  private keepOut(l: Label, pad: number): Rect {
    if (l.col < 0) return grow(l.screen, pad);
    const c = this.cols.get(l.col);
    if (!c) return grow(l.screen, pad);
    if (l.kind === 'total') { const pk = peakScale('total', this.q, this.reduced), cy = c.y - l.oy; return grow(colRect(l.box, c.x, cy + (l.box.h * pk) / 2, pk), pad); } // at its pop size
    return this.sweep(l, c, c.lift, Math.max(l.rowTo, this.rowAt(l)), pad);
  }
  /** a target with a total over it (live or waiting to show) keeps one small-number row (§2) */
  private reserved(actor: number) {
    for (const l of this.labels) if (l.alive && l.kind === 'total' && l.col === actor) return true;
    for (const T of this.totals.values()) if (!(T.label?.alive) && (T.always || T.count >= 2) && !T.toPlayer && T.anchor === actor) return true;
    return false;
  }

  private colIngest(e: FIn, geo: Geo, at: number) {
    if (!Number.isFinite(e.amount) || e.amount < 0 || !Number.isInteger(e.amount)) { this.stats.invalid++; return; }
    if (e.amount === 0) return;
    const key = mergeKey(e), g = this.groups.get(key);
    this.hitLog?.push({ t: at, actor: e.actor, src: e.src ?? null, kind: e.kind, merged: !!g && inMergeWindow(g.born, at) });
    if (g && inMergeWindow(g.born, at)) { // §3: the same label counts up (no new life, no pop); "รวม N" from the 2nd hit
      this.count('merged', e.kind);
      const l = g.label;
      if (l?.alive) { l.total += e.amount; l.count++; l.text = labelText(l.kind, l.total); const nb = geo.box(l.kind, l.text, l.count); if (nb) l.box = nb; }
      return;
    }
    if (this.clock - at >= COL.life - TOL) {
      this.count('expired', e.kind);
      this.onAttempt?.({ t: at, kind: e.kind, actor: e.actor, n: 0, S: geo.S, safe: { ...geo.safe }, a: null, w: 0, h: 0, blocks: [], result: 'expired', R: null, why: [] });
      return;
    }
    this.groups.set(key, { born: at, label: this.colSpawn(e, geo, at) });
  }

  /** §2/§3/§5: a new small number at the bottom of its target's column, or nothing (no queue) */
  private colSpawn(e: FIn, geo: Geo, at: number): Label | null {
    const report = (result: Attempt['result'], extra: Partial<Attempt> = {}) => this.onAttempt?.({ t: at, kind: e.kind, actor: e.actor, n: 0, S: geo.S, safe: { ...geo.safe }, a: null, w: 0, h: 0, blocks: [], result, R: null, why: [], ...extra });
    // r2 §3: N counts this hit group when its target is on screen with A inside the safe area, before any room / quota check
    const side: R2Side = isAttack(e.kind) ? 'attack' : 'hurt', r2 = this.stats.r2[side];
    const st = this.anchorOf(geo, e.actor, this.tmpP);
    const A = { x: this.tmpP.x, y: this.tmpP.y };
    const inN = st === 0 && A.x >= geo.safe.l && A.x <= geo.safe.r && A.y >= geo.safe.t && A.y <= geo.safe.b;
    if (inN) r2.N++;
    const fin = (reason: string) => { if (inN) r2.drop[reason] = (r2.drop[reason] ?? 0) + 1; }; // one final reason per group
    const drop = (key: 'dropCap' | 'dropPlace', why: string) => { fin(key === 'dropCap' ? (why === 'rows' ? 'rows' : 'cap') : dropReason(why)); this.count(key, e.kind); this.stats.why[why] = (this.stats.why[why] ?? 0) + 1; report(key === 'dropCap' ? 'cap' : why === 'offscreen' || why === 'gone' || why === 'tooWide' ? why as Attempt['result'] : 'none', { why: [why] }); return null; };
    const live = this.labels.filter((l) => l.alive);
    // caps: this column's rows (2, or 1 under a total; more than that = wait for them to end), then the screen (attack 3, hurt 1)
    const rows = live.filter((l) => l.col === e.actor && l.kind !== 'total');
    const rowCap = this.reserved(e.actor) ? 1 : COL.rows;
    if (rows.length > rowCap) return drop('dropCap', 'rows');
    let victim: Label | null = null;
    if (rows.length === rowCap) { victim = oldestRead(rows, this.clock); if (!victim) return drop('dropCap', 'rows'); }
    const attack = isAttack(e.kind), pool = live.filter((l) => (attack ? isAttack(l.kind) : l.kind === 'hurt') && l !== victim);
    if (pool.length >= (attack ? COL.caps.attack : COL.caps.hurt)) {
      if (victim) return drop('dropCap', 'screen'); // one replacement per number at most
      victim = oldestRead(pool, this.clock); if (!victim) return drop('dropCap', 'screen');
    }
    if (st !== 0) return drop('dropPlace', st === 2 ? 'offscreen' : 'gone');
    const text = labelText(e.kind, e.amount), box = geo.box(e.kind, text, 1);
    if (!box) return drop('dropPlace', 'tooWide');
    const stay = rows.filter((l) => l !== victim); // ≤ 1: it moves up one row
    const others = live.filter((l) => l !== victim && !stay.includes(l)).map((l) => this.keepOut(l, COL.pad));
    const col = this.cols.get(e.actor), why: string[] = [];
    const probe = { box, born: at } as Label;
    for (const lift of col ? [col.lift] : COL.lifts) {
      // the new number's whole rise, then every row that moves up, at this lift and this x only (§5)
      const own = this.sweep({ ...probe, born: this.clock } as Label, A, lift, 0, COL.pad);
      let bad = this.colRefusal(own, geo, others, e.actor);
      for (const u of stay) if (!bad) {
        const to = Math.max(u.rowTo, rowOffset(u.box.h, box.h));
        const r = this.sweep(u, A, lift, to, COL.pad); bad = this.colRefusal(r, geo, others, e.actor);
      }
      if (bad) { why.push(`${lift}:${bad}`); continue; }
      if (victim) { this.retire(victim, 'replaced'); this.compact(); }
      for (const u of stay) { u.rowFrom = this.rowAt(u, at); u.rowTo = Math.max(u.rowTo, rowOffset(u.box.h, box.h)); u.rowAt = at; }
      if (!this.cols.has(e.actor)) this.cols.set(e.actor, { lift, x: A.x, y: A.y, off: false });
      const r = colRect(box, A.x, A.y - lift);
      const made: Label = { uid: ++this.uid, kind: e.kind, actor: e.actor, total: e.amount, count: 1, text, born: at, life: COL.life, seq: 0, s: 1, place: 'above', spark: false,
        box, local: { l: 0, t: 0, r: 0, b: 0 }, screen: r, ax: A.x, ay: (r.t + r.b) / 2, lastActor: null, alive: true, fw: 0, fh: 0, ox: 0, oy: 0, dy: 0,
        painted: false, readable: false, since: -1, paintedAt: -1, shownAt: -1, src: e.src, popAt: at,
        col: e.actor, lift, rowFrom: 0, rowTo: 0, rowAt: at, mask: [], hide: false, inN: inN ? side : undefined };
      this.labels.push(made);
      this.count('created', e.kind);
      if (inN) r2.accepted++;
      for (const w of why) this.stats.why['lifted ' + w] = (this.stats.why['lifted ' + w] ?? 0) + 1; // QA: what kept a shown number off A
      report('col', { R: { ...own }, uid: made.uid, lift, w: box.w, h: box.h, why: [...why] });
      return made;
    }
    fin(dropReason(why[why.length - 1] ?? 'none')); // the reason at the last level tried
    this.count('dropPlace', e.kind);
    for (const w of why) this.stats.why[w] = (this.stats.why[w] ?? 0) + 1;
    this.dropLog.push({ t: at, kind: e.kind, actor: e.actor, a: { l: A.x, t: A.y, r: A.x, b: A.y }, R: { w: box.w, h: box.h }, why: [...why] });
    if (this.dropLog.length > 40) this.dropLog.shift();
    report('none', { why: [...why] });
    return null;
  }

  /** DES-040 §4 + DES-047 §6: the total of a press: update the live label (count up, pop, hold again), or show it when there is room */
  private showTotal(T: Total, geo: Geo, at: number) {
    const L = T.label && T.label.alive ? T.label : null, text = labelText('total', T.sum);
    if (L) {
      if (L.total !== T.sum) { L.total = T.sum; L.text = text; L.popAt = Math.max(L.popAt, at); const nb = geo.box('total', text, 1); if (nb) L.box = nb; }
      L.life = Math.max(L.life, T.lastAt - L.born + TOTAL.hold + TOTAL.fade);
      return;
    }
    this.placeTotal(T, geo, at); // DES-047 §6: a waiting total keeps its sum and shows (with a fresh 700/250) when its turn comes
  }
  /** §3/§6: ≤ 1 total on screen (older presses first); over the locked target, its last spot if it died on screen, else over the player;
   *  80 px above the default bottom row, at the column's lift; it waits (keeping its sum) rather than take another label's slot */
  private placeTotal(T: Total, geo: Geo, at: number) {
    if (this.labels.some((l) => l.alive && l.kind === 'total')) return;
    for (const U of this.totals.values()) if (U !== T && U.src < T.src && !(U.label?.alive) && (U.always || U.count >= 2) && !U.shown) return; // older presses first
    let actor = T.toPlayer ? T.self : T.anchor;
    let st = this.anchorOf(geo, actor, this.tmpP);
    if (st === 1 && !T.toPlayer && this.lastA.has(actor)) { const p = this.lastA.get(actor)!; this.tmpP.x = p.x; this.tmpP.y = p.y; st = 0; } // died on screen: its last spot
    if (st !== 0 && actor !== T.self) { actor = T.self; st = this.anchorOf(geo, actor, this.tmpP); } // no lock / gone / off screen
    if (st !== 0) { T.safeSince = -1; return; }
    const A = { x: this.tmpP.x, y: this.tmpP.y };
    const box = geo.box('total', labelText('total', T.sum), 1), def = geo.box('damage', '0', 1);
    if (!box || !def) return;
    const col = this.cols.get(actor), others = this.labels.filter((l) => l.alive).map((l) => this.keepOut(l, COL.pad));
    const pk = peakScale('total', this.q, this.reduced);
    let lift = -1;
    for (const L of col ? [col.lift] : COL.lifts) {
      const cy = A.y - L - def.h / 2 - COL.totalOffset, r = colRect(box, A.x, cy + (box.h * pk) / 2, pk);
      if (!this.colRefusal(grow(r, COL.pad), geo, others, actor)) { lift = L; break; } // r2: bodies / its actor's own ✦ only mask a total too
    }
    if (lift < 0) { T.safeSince = -1; return; }
    if (T.reshow) { // §6: after a cut, 180 ms of a safe spot first
      if (T.safeSince < 0) T.safeSince = this.clock;
      if (this.clock - T.safeSince < COL.minRead - TOL) return;
    }
    const born = T.reshow ? this.clock : at;
    const cy = A.y - lift - def.h / 2 - COL.totalOffset, r = colRect(box, A.x, cy + box.h / 2);
    if (!this.cols.has(actor)) this.cols.set(actor, { lift, x: A.x, y: A.y, off: false });
    const made: Label = { uid: ++this.uid, kind: 'total', actor, total: T.sum, count: 1, text: labelText('total', T.sum), born, life: (T.reshow ? 0 : Math.max(0, T.lastAt - born)) + TOTAL.hold + TOTAL.fade,
      seq: 0, s: 1, place: 'above', spark: false, box, local: { l: 0, t: 0, r: 0, b: 0 }, screen: r, ax: A.x, ay: cy, lastActor: null, alive: true,
      fw: 0, fh: 0, ox: 0, oy: A.y - cy, dy: 0, painted: false, readable: false, since: -1, paintedAt: -1, shownAt: -1, src: T.src, popAt: born,
      col: actor, lift, rowFrom: 0, rowTo: 0, rowAt: born, mask: [], hide: false };
    this.labels.push(made); this.count('created', 'total');
    T.label = made; T.reshow = false; T.safeSince = -1; T.shown = true;
    this.onAttempt?.({ t: born, kind: 'total', actor, n: 1, S: geo.S, safe: { ...geo.safe }, a: null, w: box.w, h: box.h, blocks: [], result: 'col', R: { ...r }, uid: made.uid, lift, why: [] });
  }

  private relocal(l: Label, S: number) {
    l.local = localR(l.box, peakScale(l.kind, this.q, this.reduced), pathPoints(l.kind, l.s, S, this.q, this.reduced), l.spark && this.clock - l.born < SPARK.life, S);
  }

  /** DES-008 patterns (status words + heals only now): the old caps, counted over those labels alone */
  private victimFor(e: FIn): { need: boolean; victim: Label | null } {
    const c = CAPS[this.q];
    const live = this.labels.filter((l) => l.alive && !COLUMN[l.kind]);
    const actorFull = live.filter((l) => l.actor === e.actor).length >= (NUMERIC[e.kind] ? c.actorNum : c.actorStatus);
    const subFull = live.length >= c.status; // DES-047 §3: ≤ 2 of these on screen
    const pool = actorFull ? live.filter((l) => l.actor === e.actor) : subFull ? live : null;
    if (!pool) return { need: false, victim: null };
    // only a label that has had 180 ms on screen since its first real paint: an old event time from the queue does not count
    const ok = pool.filter((l) => RANK[l.kind] > RANK[e.kind] && l.shownAt >= 0 && this.clock - l.shownAt >= MIN_READ - TOL).sort((a, b) => a.born - b.born || a.uid - b.uid);
    return { need: true, victim: ok[0] ?? null };
  }

  /** a DES-008 pattern label (status word / heal): it returns the label made (or null) */
  private spawn(e: FIn, geo: Geo, at: number): Label | null {
    const S = geo.S, { need, victim } = this.victimFor(e);
    const n = (this.seq.get(e.actor) ?? 0) + 1;
    const report = (result: Attempt['result'], extra: Partial<Attempt> = {}) => this.onAttempt?.({ t: at, kind: e.kind, actor: e.actor, n, S, safe: { ...geo.safe }, a: null, w: 0, h: 0, blocks: [], result, R: null, why: [], ...extra });
    if (need && !victim) { this.count('dropCap', e.kind); report('cap'); return null; }
    const st = geo.actor(e.actor, this.tmpA);
    const refuse = (result: 'offscreen' | 'gone' | 'tooWide') => { this.count('dropPlace', e.kind); this.stats.why[result] = (this.stats.why[result] ?? 0) + 1; report(result); return null; };
    if (st !== 0) return refuse(st === 2 ? 'offscreen' : 'gone'); // not on screen: no label, never clamped to the edge
    const text = labelText(e.kind, e.amount);
    const box = geo.box(e.kind, text, 1);
    if (!box) return refuse('tooWide');
    const a = this.tmpA;
    const s: 1 | -1 = n % 2 === 1 ? 1 : -1;
    const wantSpark = CAPS[this.q].sparks && !this.reduced && (e.kind === 'bonus' || e.kind === 'perfect')
      && this.sparksLive(at) < SPARK.max && at - (this.lastSpark.get(e.actor) ?? -1e9) >= SPARK.gap;
    const others = this.labels.filter((l) => l.alive && l !== victim).map((l) => { const o = this.keepOut(l, 6 * S); o.k = 'label'; return o; });
    const path = pathPoints(e.kind, s, S, this.q, this.reduced), peak = peakScale(e.kind, this.q, this.reduced);
    const why: string[] = [];
    const bare = localR(box, peak, path, false, S);
    const snapshot = () => ({ a: { ...a }, w: bare.r - bare.l, h: bare.b - bare.t, blocks: [...geo.prot, ...others].map((p) => ({ ...p })), why: [...why] });
    for (const spark of wantSpark ? [true, false] : [false]) {
      why.length = 0;
      const local = spark ? localR(box, peak, path, true, S) : bare;
      const fw = local.r - local.l, fh = local.b - local.t, ox = -(local.l + local.r) / 2, oy = -(local.t + local.b) / 2;
      for (const place of placeOrder(n)) {
        let dy = 0;
        if (place === 'right' || place === 'left') { // search the lane once, now
          const y = seekSide(place, a, fw, fh, geo, others);
          if (typeof y === 'string') { why.push(`${place}:${y}`); continue; }
          dy = y - bodyMidY(a, geo.safe);
        }
        const c = placeCentre(place, a, geo.safe, fw, fh, dy, S, this.pt);
        const ax = c.x + ox, ay = c.y + oy;
        const screen: Rect = { l: ax + local.l, r: ax + local.r, t: ay + local.t, b: ay + local.b };
        const bad = refusal(screen, c, a, geo, others, LAYOUT.eps * S);
        if (bad) { why.push(`${place}:${bad}`); continue; }
        if (victim) { this.retire(victim, 'replaced'); this.compact(); }
        this.seq.set(e.actor, n);
        if (spark) this.lastSpark.set(e.actor, at);
        const made: Label = { uid: ++this.uid, kind: e.kind, actor: e.actor, total: e.amount, count: 1, text, born: at, life: lifeMs(e.kind, this.q, this.reduced),
          seq: n, s, place, spark, box, local, screen, ax, ay, lastActor: { ...a }, alive: true, fw, fh, ox, oy, dy,
          painted: false, readable: false, since: -1, paintedAt: -1, shownAt: -1, src: e.src, popAt: at,
          col: -1, lift: 0, rowFrom: 0, rowTo: 0, rowAt: at, mask: [], hide: false };
        this.labels.push(made);
        this.count('created', e.kind);
        if (this.onAttempt) report(place, { ...snapshot(), R: { ...screen }, uid: this.uid });
        return made;
      }
    }
    this.count('dropPlace', e.kind); // §6.2 no pattern passes: drop it, no queue, no other spot
    for (const w of why) this.stats.why[w] = (this.stats.why[w] ?? 0) + 1;
    this.dropLog.push({ t: at, kind: e.kind, actor: e.actor, a: { l: a.l, t: a.t, r: a.r, b: a.b }, R: { w: bare.r - bare.l, h: bare.b - bare.t }, why: [...why] });
    if (this.dropLog.length > 40) this.dropLog.shift();
    if (this.onAttempt) report('none', snapshot());
    return null;
  }

  /** Every frame before paint. DES-047 column labels follow their anchor (straight up, rows never back down) and are cut only by a
   *  warning (0 px of any ring covered); bodies / HUD / bars that move over them only mask those pixels. A waiting total tries again.
   *  DES-008 pattern labels (status words, heals) keep their pattern and are retired when their R meets a protected area or a label. */
  frame(geo: Geo) {
    this.expire();
    // columns: this frame's anchor. A target that died on screen keeps its last spot; one off screen pauses the drawing of its numbers
    // (their life runs on) and they follow its current A at the same lift when it comes back (DES-047 r2 §4)
    for (const [id, c] of this.cols) {
      const st = this.anchorOf(geo, id, this.tmpP);
      c.off = st === 2;
      if (st === 0) { c.x = this.tmpP.x; c.y = this.tmpP.y; }
      else if (st === 2) for (const l of this.labels) if (l.alive && l.kind === 'total' && l.col === id) { // §6: a total whose target left the screen: shown again over the player
        const T = l.src !== undefined ? this.totals.get(l.src) : undefined;
        if (T) { T.reshow = true; T.toPlayer = true; T.safeSince = -1; T.label = null; }
        this.retire(l, 'safety', 'offscreen');
      }
    }
    const near = geo.prot.some((p) => p.k === 'warn-near');
    const accepted: Rect[] = [];
    for (const l of this.labels) {
      if (!l.alive || l.col < 0) continue;
      const c = this.cols.get(l.col); if (!c) continue;
      let r: Rect;
      if (l.kind === 'total') {
        const sc = scaleOf(l, this.clock, this.q, this.reduced), cy = c.y - l.oy; // its centre keeps lift + default row/2 + 80 above A
        r = colRect(l.box, c.x, cy + (l.box.h * sc) / 2, sc);
        l.ax = c.x; l.ay = cy;
      } else {
        const bottom = c.y - l.lift - this.rowAt(l) - colRise(this.age(l), this.reduced);
        r = colRect(l.box, c.x, bottom);
        l.ax = c.x; l.ay = (r.t + r.b) / 2;
        if (c.off) { l.hide = true; l.mask = []; continue; } // r2 §4: owner off screen: not drawn this frame, its life runs on
      }
      l.hide = near;
      const warn = !near && geo.prot.find((p) => p.k === 'warn' && hits(r, p));
      if (warn) { // §5: the one cut in flight: the label ends now (a total keeps its sum and comes back later)
        this.stats.ringCut++;
        if (l.kind === 'total' && l.src !== undefined) { const T = this.totals.get(l.src); if (T) { T.reshow = true; T.safeSince = -1; T.label = null; } }
        this.retire(l, 'safety', 'warn'); continue;
      }
      l.mask = near ? [] : mergeMasks(geo.prot.filter((p) => p.k !== 'warn' && hits(r, p)).map((p) => ({ l: Math.max(p.l, r.l), t: Math.max(p.t, r.t), r: Math.min(p.r, r.r), b: Math.min(p.b, r.b) })));
      l.screen = r; // the painted rect this frame (keepOut() gives the rest of the path to other labels)
      accepted.push(grow(r, 6 * geo.S));
    }
    this.compact();
    // DES-040 §4: a total still waiting for room tries again (older presses first); an old one is forgotten
    for (const [src, T] of [...this.totals].sort((a, b) => a[0] - b[0])) {
      const live = T.label?.alive === true;
      if (!live && T.shown && !T.reshow) { this.totals.delete(src); continue; } // shown and ended: done (a later hit starts no new total)
      if (!live && this.clock - T.lastAt > TOTAL.hold + TOTAL.fade + 1000 && !T.reshow) { this.totals.delete(src); continue; }
      if (!live && T.reshow && this.clock - T.lastAt > TOTAL.hold + TOTAL.fade + 3000) { this.totals.delete(src); continue; }
      if (!live && (T.always || T.count >= 2)) this.showTotal(T, geo, this.clock);
    }
    // DES-008 pattern labels
    const order = this.labels.filter((l) => l.col < 0).sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.born - b.born || a.uid - b.uid);
    for (const l of order) {
      if (l.spark && this.clock - l.born >= SPARK.life) { l.spark = false; this.relocal(l, geo.S); } // sparks gone: R shrinks back
      const st = geo.actor(l.actor, this.tmpA);
      let a: Rect | null = null;
      if (st === 0) { a = this.tmpA; l.lastActor = { ...a }; }
      else if (st === 1) a = l.lastActor; // dead and removed: stay at the last spot until the life ends
      if (!a) { this.retire(l, 'safety', 'offscreen'); continue; }
      const c = placeCentre(l.place, a, geo.safe, l.fw, l.fh, l.dy, geo.S, this.pt);
      const ax = c.x + l.ox, ay = c.y + l.oy;
      const screen: Rect = { l: ax + l.local.l, r: ax + l.local.r, t: ay + l.local.t, b: ay + l.local.b };
      const bad = refusal(screen, c, a, geo, accepted, 0);
      if (bad) { this.retire(l, 'safety', bad); continue; }
      l.screen = screen; l.ax = ax; l.ay = ay;
      accepted.push(grow(screen, 6 * geo.S));
    }
    this.compact();
  }
}
