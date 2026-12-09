// forest-ref-A (team A's answer to the owner's "what does the real game lack next to my forest reference?", 2026-12-09).
// Round 1: docs/design/REVIEW-teamA-2026-12-09-art-gap-vs-reference.md. ROUND 2 (this file): docs/design/REVIEW-teamA-2026-12-09-forestref-r2.md,
// written from the REAL B0 (after the env + look v2 overrides: hemi #A9C4E8 / 1.24, sun 3.0, fog #C9E8F6 34 / 60, exposure .9975).
// Team B (Claude) only wires team A's values in; nothing here is a design choice. Render only: the sim never reads any of this.
// Opt-in, cumulative: `?forestref=1..4` (nothing = the picture as before). Field forest of stage 1 only (the dewlight tone); the boss arena keeps its
// own atmosphere (the weights below are scaled by 1 - arena weight) and the evening preset (`?evening=1`) switches this off, never stacks with it.
//   1 = A1  lights + materials: hemi #A9C4E8 / #35543D at .78 (Low) / .72 (Medium), sun #FFF0D2 at 3.2 from [12,14,5], grass #68AD42 / #2C643D,
//           path #F0D9AA / #A38E69. Fog is still B0's. Exposure is not touched (net .9975, written once by the view). Medium keeps B0's grade and bloom.
//   2 = A2  + the ring palette of the player's own rings (round 1, par.3) + the decor trims while a warning is on screen (below). Warning rings untouched.
//   3 = A3  + fog #9BB8AD 40 / 60 and nothing else (the owner trial set once it passes the targets)
//   4 = A4  + the portrait vignette: Low = one CSS radial overlay above the canvas and under the HUD (0 WebGL passes / draws), Medium = the same
//           falloff inside the grade pass that already exists (the old vignette formula is off there). Both are 0 from the first frame a warning
//           is on screen; back after .30 s over .25 s of render time.
// QA only (so one lock session can sweep the tuning steps team A allows): `&frhemid=-0.08` adds to both hemi intensities, `&frsun=3.4` sets the sun.
// Parked (round 1 par.2, kept in round 2: "if there is no tint slot, park the row"): the bush / leaf tints. The foliage colours are textures times a
// per-instance multiplier (envArt.instanceTint, forest.tint), there is no hex slot; adding one would mean a shader.
// The warning colours #FF7A1A / #FF3355 never appear in this file (tests/forestRef.test.ts checks every colour against them).
import type { Tier } from './quality.ts';
import type { Tone } from './tones.ts';

export type ForestRefLevel = 0 | 1 | 2 | 3 | 4;

/** `?forestref=1..4` (cumulative). Off when the evening preset is on: the two presets are never added together. */
export function forestRefFromQuery(q: URLSearchParams): ForestRefLevel {
  const ev = (q.get('evening') ?? '').toLowerCase();
  if (ev !== '' && ev !== '0' && ev !== 'off') return 0;
  const v = Number(q.get('forestref'));
  return v === 1 || v === 2 || v === 3 || v === 4 ? v : 0;
}
/** QA overrides for the tuning sweep (team A's allowed steps: hemi -.08 at a time, sun 3.40). Absent = the round-2 values. */
export interface ForestRefOverrides { hemiDelta: number; sunI: number | null }
export function forestRefOverrides(q: URLSearchParams): ForestRefOverrides {
  const d = Number(q.get('frhemid')), s = Number(q.get('frsun'));
  return { hemiDelta: q.has('frhemid') && Number.isFinite(d) ? d : 0, sunI: q.has('frsun') && Number.isFinite(s) && s > 0 ? s : null };
}

/** A1 (round 2, par.1 table). sRGB hex; intensities are what the renderer must hold after every override. */
export const FR_SCENE = {
  hemiSky: 0xa9c4e8, hemiGround: 0x35543d, hemiI: { low: 0.78, medium: 0.72 },
  sun: 0xfff0d2, sunI: 3.2,
  /** the one source of the field sun's offset from the look point ([12,14,5] = 47.1 deg up, 67.4 deg from +z toward +x; it is also B0's) */
  sunOffset: [12, 14, 5] as readonly [number, number, number],
  grassA: 0x68ad42, grassB: 0x2c643d, path: 0xf0d9aa, pathEdge: 0xa38e69,
} as const;
/** A3: the field fog (near 40 is B0's 34 pushed back; far is B0's) */
export const FR_FOG = { color: 0x9bb8ad, near: 40, far: 60 } as const;
/** A4: the vignette (round 2 par.2). Centre and radii as fractions of the screen (y from the top), colour, stops [position along the ellipse
 *  radius, alpha]; beyond the last stop the last alpha holds. It is 0 from the first frame a warning is on screen, waits `holdS` after the last
 *  one is gone and is back to full `backS` later. */
export const FR_VIG = {
  color: 0x071c16, center: [0.5, 0.55] as [number, number], radius: [0.55, 0.6] as [number, number],
  stops: [[0, 0], [0.5, 0], [0.82, 0.12], [1, 0.24]] as [number, number][],
  holdS: 0.3, backS: 0.25,
} as const;

/** the alpha of the vignette at the ellipse parameter t (0 centre, 1 the ellipse edge): the stops above, linear, held beyond the last */
export function vigAlpha(t: number): number {
  const S = FR_VIG.stops;
  if (t <= S[0][0]) return S[0][1];
  for (let i = 1; i < S.length; i++) if (t <= S[i][0]) { const [t0, a0] = S[i - 1], [t1, a1] = S[i]; return a0 + ((a1 - a0) * (t - t0)) / (t1 - t0); }
  return S[S.length - 1][1];
}
/** the same falloff as a GLSL function `float frVig(float t)` for the grade pass (Medium), made from the stops above so the two tiers agree */
export function vigGlsl(): string {
  const S = FR_VIG.stops, f = (x: number) => { const r = +x.toFixed(4); return Number.isInteger(r) ? `${r}.0` : String(r); };
  let s = `float frVig(float t) {\n  if (t <= ${f(S[0][0])}) return ${f(S[0][1])};\n`;
  for (let i = 1; i < S.length; i++) s += `  if (t <= ${f(S[i][0])}) return mix(${f(S[i - 1][1])}, ${f(S[i][1])}, (t - ${f(S[i - 1][0])}) / ${f(S[i][0] - S[i - 1][0])});\n`;
  return s + `  return ${f(S[S.length - 1][1])};\n}\n`;
}
/** the same vignette as one CSS background (Low): `radial-gradient(ellipse 55% 60% at 50% 55%, ...)` */
export function vigCss(): string {
  const c = FR_VIG.color, rgb = `${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}`, [rx, ry] = FR_VIG.radius, [cx, cy] = FR_VIG.center;
  const pc = (x: number) => +(x * 100).toFixed(2); // whole percents without float dust (55.00000000000001)
  return `radial-gradient(ellipse ${pc(rx)}% ${pc(ry)}% at ${pc(cx)}% ${pc(cy)}%, ${FR_VIG.stops.map(([p, a]) => `rgba(${rgb}, ${a}) ${pc(p)}%`).join(', ')})`;
}

/** A1 / A3 on a tone: only the stage-1 meadow tone (dewlight, after the env / v2 steps, which keep its id prefix); every other tone is returned
 *  unchanged. Exposure is not touched (the net .9975 of the field is not multiplied again). */
export function forestRefTone(t: Tone, level: ForestRefLevel, tier: Tier, ov: ForestRefOverrides = { hemiDelta: 0, sunI: null }): Tone {
  if (level < 1 || !t.id.startsWith('dewlight')) return t;
  const S = FR_SCENE, hemi = (tier === 'low' ? S.hemiI.low : S.hemiI.medium) + ov.hemiDelta;
  const out: Tone = { ...t, hemiSky: S.hemiSky, hemiGround: S.hemiGround, hemiI: Math.max(0, +hemi.toFixed(4)), sun: S.sun, sunI: ov.sunI ?? S.sunI, grassA: S.grassA, grassB: S.grassB, path: S.path, pathEdge: S.pathEdge };
  if (level >= 3) { out.fog = FR_FOG.color; out.fogNear = FR_FOG.near; out.fogFar = FR_FOG.far; }
  return out;
}

// ------------------------------------------------------------------ A2: the ring palette (round 1 par.3) + the decor trims (round 2 par.3)
export type RingRole = 'player' | 'target' | 'edge' | 'fill' | 'pattern' | 'violet' | 'violetFill' | 'gold' | 'heal' | 'healFill';
/** colour (sRGB hex), peak alpha and line width in CSS px (fills have no width) per role: round 1's table, Low = Medium */
export const FR_RINGS: Readonly<Record<RingRole, { hex: number; a: number; px: number }>> = {
  player: { hex: 0x5cf2e6, a: 0.9, px: 2 },
  target: { hex: 0xffc857, a: 0.8, px: 2 },
  edge: { hex: 0x5cf2e6, a: 0.65, px: 2 },
  fill: { hex: 0x2bb3a3, a: 0.035, px: 0 },
  pattern: { hex: 0x2bb3a3, a: 0.18, px: 1 },
  violet: { hex: 0xa78bfa, a: 0.55, px: 2 },
  violetFill: { hex: 0xa78bfa, a: 0.025, px: 0 },
  gold: { hex: 0xffc857, a: 0.25, px: 1 },
  heal: { hex: 0xff9ec7, a: 0.55, px: 2 },
  healFill: { hex: 0xff9ec7, a: 0.025, px: 0 },
};
/** while a warning is on screen only the decoration is thinned (pattern .18 -> .08, teal fill .035 -> .015, violet / blossom fill .025 -> .010,
 *  gold decoration .25 -> .10); the real area edges, the player's ring and the target ring keep their alpha. Warning rings are never touched. */
export const FR_TRIM: Readonly<Partial<Record<RingRole, number>>> = { pattern: 0.08, fill: 0.015, violetFill: 0.01, healFill: 0.01, gold: 0.1 };
/** the peak alpha of a role, thinned while `trim` (a warning is on screen) */
export const ringAlpha = (role: RingRole, trim: boolean): number => (trim ? FR_TRIM[role] ?? FR_RINGS[role].a : FR_RINGS[role].a);
export type FrHue = 'lumen' | 'hi' | 'violet' | 'teal' | 'blossom' | 'orchid' | 'gold';
/** a stroke thinner than this (world m, the layered batch's own half-width) is a pattern line, wider ones are an area edge */
export const EDGE_MIN_W = 0.09;
/** which role one stroke of the layered VFX takes, from its hue, its original half-width and its height (par.3: one 2 px edge per real
 *  area, inner patterns 1 px teal, violet only as its own edge, gold only as a faint decoration, nothing in the air but a pattern) */
export function strokeRole(hue: FrHue | null, w: number, y: number): RingRole {
  if (hue === 'gold') return 'gold';
  if (y > 0.5) return 'pattern'; // a halo up in the air carries no play information
  if (hue === 'blossom') return 'heal';
  if (hue === 'lumen') return w >= EDGE_MIN_W ? 'edge' : 'pattern';
  if (hue === 'violet') return w >= EDGE_MIN_W ? 'violet' : 'pattern';
  return 'pattern'; // teal, lumen-white, orchid and anything unknown
}
/** the fill that goes with a soft disc of this hue */
export function fillRole(hue: FrHue | null): RingRole { return hue === 'violet' ? 'violetFill' : hue === 'blossom' ? 'healFill' : 'fill'; }

/** a layer of the knight's sprite pool (knightSprites.ts): the opacity cap its picture takes, or null = not a ring, untouched */
export function spriteCap(tex: string, gold: boolean, trim = false): { cap: number; teal: boolean } | null {
  if (tex === 'circle_03') return gold ? { cap: ringAlpha('gold', trim), teal: false } : { cap: FR_RINGS.edge.a, teal: false };
  if (tex === 'magic_03') return { cap: ringAlpha('pattern', trim), teal: true };
  if (tex === 'star_06') return { cap: ringAlpha('gold', trim), teal: false };
  return null;
}

/** world metres per CSS px at the look point: the lines of the palette are drawn as that many CSS px whatever the camera, the viewport
 *  or the drawing-buffer ratio (the lines are sized from the CSS height, so a device pixel ratio or a lowered render scale never
 *  changes the width a person sees) */
export function mPerCssPx(distToTarget: number, fovDeg: number, cssHeight: number): number {
  return (2 * distToTarget * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, cssHeight);
}

/** the live values the other modules read each frame (View.fr): the level, the metres a CSS px covers now, and whether the decor is thinned
 *  (a warning is on screen, or was within `FR_VIG.holdS`) */
export interface ForestRefLive { level: ForestRefLevel; mPerPx: number; trim: boolean }
export const ringsOn = (f: ForestRefLive) => f.level >= 2;

// ------------------------------------------------------------------ the warning gate (A2 trims, A4 vignette) and the Low overlay
/** `trim` = a warning is on screen or was within `holdS`; `k` (the vignette's weight) = 0 from the first warning frame, 0 during `holdS`, then back
 *  to 1 over `backS`. Time is render time (the frame's dt). */
export class WarnGate {
  k = 1; trim = false; private since = 1e9;
  update(dt: number, warnOnScreen: boolean): number {
    if (warnOnScreen) this.since = 0; else this.since += dt;
    this.trim = this.since < FR_VIG.holdS;
    this.k = this.since < FR_VIG.holdS ? 0 : Math.min(1, (this.since - FR_VIG.holdS) / FR_VIG.backS);
    return this.k;
  }
}

/** Low: one fixed div between the canvas and the HUD, a CSS radial gradient, pointer-events none (0 WebGL passes, 0 draws) */
export class VigOverlay {
  private el: HTMLDivElement | null = null; private shown = -1; private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; }
  /** `k` 0..1 = the overlay's opacity (field weight x warning gate); the element is made on first use and hidden at 0 */
  set(k: number) {
    if (!this.el) {
      if (k <= 0) return;
      const d = document.createElement('div');
      d.id = 'forestref-vignette'; d.setAttribute('aria-hidden', 'true');
      d.style.cssText = `position:fixed;inset:0;pointer-events:none;background:${vigCss()};opacity:0;`;
      this.canvas.insertAdjacentElement('afterend', d); this.el = d;
    }
    const v = Math.round(k * 1000) / 1000;
    if (v === this.shown) return;
    this.shown = v; this.el.style.opacity = String(v);
  }
  dispose() { this.el?.remove(); this.el = null; this.shown = -1; }
}
