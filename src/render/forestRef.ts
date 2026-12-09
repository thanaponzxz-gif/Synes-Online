// forest-ref-A (team A's answer to the owner's "what does the real game lack next to my forest reference?", 2026-12-09:
// docs/design/REVIEW-teamA-2026-12-09-art-gap-vs-reference.md). Team B (Claude) only wires team A's values in; nothing here is a design
// choice. Render only: the sim never reads any of this. Opt-in, cumulative: `?forestref=1..4` (nothing = the picture as before).
//   1 = A1  scene colours of the stage-1 meadow tone (hemi, sun colour / intensity, one sun offset, grass, path)
//   2 = A2  + the ring palette of the player's own rings (par.3 of the review); the warning rings are NOT touched
//   3 = A3  + fog colour #9DBDB4 22/60 (both tiers) and the Medium grade (sat 1.04, contrast 1.10, warm [1.015,1,.985]; bloom as before)
//   4 = A4  + the portrait vignette: Low = one CSS radial overlay above the canvas and under the HUD (0 WebGL passes / draws),
//           Medium = the same falloff inside the grade pass that already exists (the old vignette formula is off there)
// Level order follows the review's par.4 table (fog and grade belong to A3, not A1).
// Not stacked with the evening preset (DES-046, `?evening=1`): when that flag is present this one is off (review par.5).
// Parked (review par.2: "no tint slot, park the row"): the bush / leaf tints #79BA4B / #43834B / #2D5941. The foliage colours come from
// textures times a per-instance multiplier (envArt.instanceTint, forest.tint), there is no hex slot; adding one would mean a shader.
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

/** A1 + A3 (review par.2 table). sRGB hex; intensities are the multipliers of the existing lights. */
export const FR_SCENE = {
  hemiSky: 0xd4e8e2, hemiGround: 0x52734e, hemiI: { low: 1.55, medium: 1.5 },
  sun: 0xfff0d2, sunI: 2.1,
  /** the one source of the field sun's offset from the look point (the review's [8,18,6]) */
  sunOffset: [8, 18, 6] as readonly [number, number, number],
  grassA: 0x71b64c, grassB: 0x43834b, path: 0xe2cb9b, pathEdge: 0xaa9670,
} as const;
/** A3: the field fog (the near / far distances are the review's 22 / 60) */
export const FR_FOG = { color: 0x9dbdb4, near: 22, far: 60 } as const;
/** A3: the Medium grade (display space) */
export const FR_GRADE = { sat: 1.04, contrast: 1.1, warm: [1.015, 1, 0.985] as [number, number, number] } as const;
/** A4: the vignette (review par.2, "ที่ใช้งานจริงบน portrait"). Centre and radii as fractions of the screen (y from the top), colour,
 *  stops [position along the ellipse radius, alpha]; beyond the last stop the last alpha holds. */
export const FR_VIG = {
  color: 0x071c16, center: [0.5, 0.55] as [number, number], radius: [0.7, 0.65] as [number, number],
  stops: [[0, 0], [0.55, 0], [0.82, 0.06], [1, 0.12]] as [number, number][],
  /** the vignette is 0 at once while a warning ring is on screen and is back to full within this many seconds after */
  backS: 0.15,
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
/** the same vignette as one CSS background (Low): `radial-gradient(ellipse 70% 65% at 50% 55%, ...)` */
export function vigCss(): string {
  const c = FR_VIG.color, rgb = `${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}`, [rx, ry] = FR_VIG.radius, [cx, cy] = FR_VIG.center;
  const pc = (x: number) => +(x * 100).toFixed(2); // whole percents without float dust (55.00000000000001)
  return `radial-gradient(ellipse ${pc(rx)}% ${pc(ry)}% at ${pc(cx)}% ${pc(cy)}%, ${FR_VIG.stops.map(([p, a]) => `rgba(${rgb}, ${a}) ${pc(p)}%`).join(', ')})`;
}

/** A1/A3 on a tone: only the stage-1 meadow tone (dewlight, after the env / v2 steps, which keep its id prefix); every other tone is returned
 *  unchanged. Exposure is not touched (the net ~.9975 of the field stays as it is; it is not multiplied again). */
export function forestRefTone(t: Tone, level: ForestRefLevel, tier: Tier): Tone {
  if (level < 1 || !t.id.startsWith('dewlight')) return t;
  const S = FR_SCENE, out: Tone = { ...t, hemiSky: S.hemiSky, hemiGround: S.hemiGround, hemiI: tier === 'low' ? S.hemiI.low : S.hemiI.medium, sun: S.sun, sunI: S.sunI, grassA: S.grassA, grassB: S.grassB, path: S.path, pathEdge: S.pathEdge };
  if (level >= 3) { out.fog = FR_FOG.color; out.fogNear = FR_FOG.near; out.fogFar = FR_FOG.far; }
  return out;
}

// ------------------------------------------------------------------ A2: the ring palette (review par.3)
export type RingRole = 'player' | 'target' | 'edge' | 'fill' | 'pattern' | 'violet' | 'violetFill' | 'gold' | 'heal' | 'healFill';
/** colour (sRGB hex), peak alpha and line width in CSS px (fills have no width) per role: the review's table, Low = Medium */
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
export type FrHue = 'lumen' | 'hi' | 'violet' | 'teal' | 'blossom' | 'orchid' | 'gold';
/** a stroke thinner than this (world m, the layered batch's own half-width) is a pattern line, wider ones are an area edge */
export const EDGE_MIN_W = 0.09;
/** which role one stroke of the layered VFX takes, from its hue, its original half-width and its height (par.3: one 2 px edge per real
 *  area, inner patterns 1 px teal at .18, violet only as its own edge, gold only as a faint decoration, nothing in the air but a pattern) */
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
export function spriteCap(tex: string, gold: boolean): { cap: number; teal: boolean } | null {
  if (tex === 'circle_03') return gold ? { cap: FR_RINGS.gold.a, teal: false } : { cap: FR_RINGS.edge.a, teal: false };
  if (tex === 'magic_03') return { cap: FR_RINGS.pattern.a, teal: true };
  if (tex === 'star_06') return { cap: FR_RINGS.gold.a, teal: false };
  return null;
}

/** world metres per CSS px at the look point: the lines of the palette are drawn as that many CSS px whatever the camera, the viewport
 *  or the drawing-buffer ratio (the lines are sized from the CSS height, so a device pixel ratio or a lowered render scale never
 *  changes the width a person sees) */
export function mPerCssPx(distToTarget: number, fovDeg: number, cssHeight: number): number {
  return (2 * distToTarget * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, cssHeight);
}

/** the live values the other modules read each frame (View.fr): the level, the metres a CSS px covers now, and whether the palette is on */
export interface ForestRefLive { level: ForestRefLevel; mPerPx: number }
export const ringsOn = (f: ForestRefLive) => f.level >= 2;

// ------------------------------------------------------------------ A4: the vignette's gate and the Low overlay
/** 0 at once when a warning is on screen, back to 1 over FR_VIG.backS after; `field` (1 in the meadow, 0 in the boss arena) scales it */
export class VigGate {
  k = 1;
  update(dt: number, warnOnScreen: boolean): number {
    if (warnOnScreen) this.k = 0; else this.k = Math.min(1, this.k + dt / FR_VIG.backS);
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
