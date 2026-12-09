// exp/vfx-layered (REQ-016, owner 2026-11-29 "ต่อๆไม่รอทีมเอ"): layered "Prismatic Windleaf" VFX for Seyrin's skills, style 1 of the
// VFX research (meshes + shapes only, no texture file, no third-party asset). Opt-in: `?vfx3d=1`, ninja ruleset only, default off.
// It adds layers ON TOP of the DES-007 VFX (ninjaFx.ts); nothing of that is changed or removed.
// A picture of the sim only (ADR-002): it reads events and never answers. Places, facings, ranges, cones and moments come from the
// events and from NINJA in tuning.ts. Every size / count / time / alpha below is team B's temporary choice (REQ-016, for team A).
//   resonant_knot  -> "Prismatic Wind Slash": gather ring + orbiting leaves (prep), layered crescent on the sim's arc, leaf burst, ground ring
//   lumen_loom     -> "Astral Bloom": ground sigil of the sim's range, a shock ring + crystal petals in the sim's cone per pulse, a beam on the last
//   shadow_thread  -> "Petalstep": a soft streak on each walked piece and petals that lift from it (no button casts it since 2026-11-30)
//   chime_storm    -> "Chime Tempest" (skill 2 since owner 2026-11-30, after a fire-rain concept recoloured to Synes): gather ring
//                     while casting, the circle grows to the sim's radius, a turning rune ring, a halo above, crystal rain landing
//                     on each pulse with a wave ring, then it fades. Everything on the ground is lumen / violet / lumen-white so it never reads as a warning (gold looked
//                     like the orange warning ring next to it in the 2026-11-30 check); blossom only on the crystals in the air.
// ONE pre-allocated batch (normal alpha blending: additive light washed out on the bright sand and grass of the meadow) = +1 draw call (DES-007 §3.4 ceiling +5 / +3, ninjaFx uses 1). renderOrder 4 with depth test: under the
// DES-007 VFX (5) and under every telegraph (10, no depth test), so a warning always draws over it (ADR-005).
// Low tier: rings / arcs / sigil / beam only, no particles, no soft ground glows. Reduced motion: no particles and no growing rings.
// Colours: lumen, violet, teal, lumen-white and orchid (the stage-1 cool palette of vfxstyle.ts). #FF7A1A / #FF3355 never.
import { Color } from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import { FxBuf, Facing, star } from '../render/vfxskill.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { NINJA } from '../../shared/data/tuning.ts';
import { LOOKS, lookOf, grandLook, fireUltLook, ground, type FxLook, type Hue } from './kaykitFx.ts';
import { FR_RINGS, ringAlpha, strokeRole, fillRole, type FrHue, type RingRole } from '../render/forestRef.ts';

type V3 = [number, number, number];
type C4 = [number, number, number, number];
const rgb = (hex: number): V3 => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const C: Record<Hue, V3> = { lumen: rgb(0x5cf2e6), violet: rgb(0xa78bfa), teal: rgb(0x2bb3a3), hi: rgb(0xc6faf6), orchid: rgb(0xd395e2), gold: rgb(0xffc857), blossom: rgb(0xff9ec7) };
const PRISM: V3[] = [C.lumen, C.violet, C.orchid, C.hi, C.violet, C.lumen];
const prism = (k: number): V3 => { const x = (((k % 1) + 1) % 1) * (PRISM.length - 1), i = Math.floor(x), f = x - i, a = PRISM[i], b = PRISM[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
/** GAIN: team B, temporary, alpha boost so the layers read on the bright meadow */
const GAIN = 1.5;
const col = (c: V3, a: number): C4 => [c[0], c[1], c[2], Math.max(0, Math.min(0.95, a * GAIN))];
const H = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const sat = (x: number) => Math.min(1, Math.max(0, x));
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const eo = (x: number) => 1 - (1 - x) ** 3;
const TAU = Math.PI * 2;

/** team B, temporary (REQ-016): the look of each layer */
// v02 (owner "Tune it more first"): every stroke ~1.5-2x thicker, a darker teal under-layer and a soft ground glow under the big
// shapes, because at the real camera distance the v01 hairlines vanished on the pale sand.
export const LFX = {
  /** owner 2026-12-01 "ขยายเพดาน" (was 2600): field + knot + ult + needle all at once ask for ~3,900 on Medium, so at 2600 the
   *  layers drawn last (the field's rain, the needle) were cut. Still one batch, one draw call; only the part written is uploaded */
  maxTris: 4400, // 4000 until DES-035: the faster ult (pulses 6 / 12 / 18) overlaps the knot and the field more in the worst case
  knot: { gather: { r0: 1.5, r1: 0.55, w: 0.1, alpha: 0.7 }, leaves: 10, arcLife: 14, sweep: 3, core: { w: 0.5, y0: 0.55, y1: 1.45 }, wind: { w: 0.8, gap: 0.36, alpha: 0.7 },
    burst: 16, burstLife: 16, burstSpeed: 3.2, leafLen: [0.3, 0.18], ringLife: 11, ringW: 0.14, flashLife: 7, flashAlpha: 0.32, segs: 22, scar: { w: 0.7, alpha: 0.75 } },
  loom: { sigilIn: 9, sigilW: [0.09, 0.04, 0.045, 0.035, 0.03], sigilAlpha: 0.9, glowAlpha: [0.1, 0.22], petalsPerPulse: [5, 5, 8], petalLen: [1.3, 1.3, 1.9], petalWid: 0.32,
    petalLife: 12, ringLife: 9, ringW: [0.13, 0.13, 0.2], beamLife: 14, beamW: 1.1, beamH: 6, beamAlpha: 0.7, fade: 10 },
  shadow: { life: 14, streakW: NINJA.shadow.halfWidth * 2, petals: 6, lift: 0.9 },
  // skill 1 Echo Needle (owner 2026-11-30 "สกิล1 ปรับใหม่เอาสวยๆหน่อย"): launch flash, prism comet trail, crystal head, shatter on hit
  needle: { y: 1.0, trailLife: 8, trailW: [0.48, 0.3, 0.12], headLen: 0.85, headWid: 0.22, launchLife: 7, launchR: [0.25, 1.0],
    motes: 2, moteLife: 12, impactLife: 11, impactShards: 9, impactR: [0.25, 1.3], impactSpeed: 2.6 },
  // skill 2 Chime Tempest (owner 2026-11-30 "ปรับจากสกิล2 เป็นเวทวง"): times in ticks, sizes in m, team B temporary
  storm: { gather: [1.7, 0.45], ringW: 0.13, rune: [0.7, 0.46], runeSpin: 0.012, skyY: 5.2, skyR: 0.72, shards: 11, fall: 7, jitter: 5,
    shardLen: 0.9, shardWid: 0.13, impactLife: 9, impactR: 0.55, waveLife: 9, fade: 6 },
} as const;

interface Arc { x: number; z: number; fx: number; fz: number; }

export function withLayeredFx(view: View, inner: SeyrinHero): SeyrinHero {
  const buf = new FxBuf(view.scene, LFX.maxTris, 4, true);
  buf.mesh.name = 'layered-fx';
  const F = new Facing(), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let world: World | null = null, t = 0, low = false, still = false;
  /** DES-021 §4.2: the look of the body on screen (kaykitFx.ts), read every frame; Seyrin's by default */
  let look: FxLook = LOOKS.seyrin;
  let knot: (Arc & { id: number; start: number; hit: number; cancel: number }) | null = null;
  let loom: (Arc & { id: number; start: number; pulses: number[]; end: number }) | null = null;
  const segs: { x0: number; z0: number; x1: number; z1: number; at: number; n: number }[] = [];
  let segN = 0;
  const needles = new Map<number, { pts: { x: number; z: number; at: number }[]; dx: number; dz: number; end: number; n: number }>();
  const launches: { x: number; z: number; dx: number; dz: number; at: number }[] = [], impacts: { x: number; z: number; dx: number; dz: number; at: number; n: number }[] = [];
  let needleN = 0;
  let cast: { id: number; x: number; z: number; start: number; end: number } | null = null;
  let storm: { id: number; x: number; z: number; at: number; end: number; pulses: number[] } | null = null;
  const last = { tris: 0 };

  // ---------- forest-ref-A2 (forestRef.ts, team A's ring palette; `?forestref=2` and up, off otherwise) ----------
  // Every stroke / fill / curve of the batch takes the colour, the peak alpha and the line width of its role (hue + original width +
  // height: strokeRole / fillRole). Widths are CSS px turned into metres with the live camera (view.fr.mPerPx): a soft ring's half-width is
  // its visible line width, a curve's strip is twice its half-width. Never wider than before, never a new triangle; same batch, normal blending.
  const FR = view.fr ?? { level: 0, mPerPx: 0.0256, trim: false }, FRC = {} as Record<RingRole, V3>;
  for (const k of Object.keys(FR_RINGS) as RingRole[]) FRC[k] = rgb(FR_RINGS[k].hex);
  const frHue = (c: V3): FrHue | null => (c === C.lumen ? 'lumen' : c === C.violet ? 'violet' : c === C.teal ? 'teal' : c === C.hi ? 'hi' : c === C.orchid ? 'orchid' : c === C.gold ? 'gold' : c === C.blossom ? 'blossom' : null);
  const frStroke = (c: V3, w: number, y: number, a: number, strip: boolean) => {
    const role = strokeRole(frHue(c), w, y), R = FR_RINGS[role];
    return { c: FRC[role], w: Math.min(w, (strip ? 0.5 : 1) * R.px * FR.mPerPx), a: Math.min(a, ringAlpha(role, FR.trim) / GAIN) }; // col() multiplies by GAIN; the decor is thinned while a warning is on screen
  };

  // ---------- drawing helpers (all into the one batch) ----------
  const q = (a: V3, b: V3, c: V3, d: V3, ca: C4, cb: C4, cc: C4, cd: C4) => buf.quad(a, b, c, d, ca, cb, cc, cd);
  /** flat ring on the ground, soft on both edges */
  const ring = (x: number, z: number, r: number, w: number, c: V3, a: number, y = 0.05, n = low ? 24 : 40) => {
    if (FR.level >= 2) ({ c, w, a } = frStroke(c, w, y, a, false));
    if (a <= 0.01 || r <= 0) return;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const ri = Math.max(0, r - w), ro = r + w, mid = col(c, a), out = col(c, 0);
      q([x + c0 * ri, y, z + s0 * ri], [x + c1 * ri, y, z + s1 * ri], [x + c1 * r, y, z + s1 * r], [x + c0 * r, y, z + s0 * r], out, out, mid, mid);
      q([x + c0 * r, y, z + s0 * r], [x + c1 * r, y, z + s1 * r], [x + c1 * ro, y, z + s1 * ro], [x + c0 * ro, y, z + s0 * ro], mid, mid, out, out);
    }
  };
  /** soft filled disc on the ground: colour cc / alpha ac at the centre, ce / ae at the rim, then a short fade outside */
  const disc = (x: number, z: number, r: number, cc: V3, ac: number, ce: V3, ae: number, y = 0.03, n = 32) => {
    if (FR.level >= 2) { const f = fillRole(frHue(ce)), A = ringAlpha(f, FR.trim) / GAIN; cc = ce = FRC[f]; ac = Math.min(ac, A); ae = Math.min(ae, A); }
    if (low || Math.max(ac, ae) <= 0.01 || r <= 0) return; // Low: no big translucent fills (fill-rate on small phones)
    const C0 = col(cc, ac), E = col(ce, ae), O = col(ce, 0), ro = r * 1.12, P: V3 = [x, y, z];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      buf.tri(P, [x + c1 * r, y, z + s1 * r], [x + c0 * r, y, z + s0 * r], C0, E, E);
      q([x + c0 * r, y, z + s0 * r], [x + c1 * r, y, z + s1 * r], [x + c1 * ro, y, z + s1 * ro], [x + c0 * ro, y, z + s0 * ro], E, E, O, O);
    }
  };
  /** closed polar curve r(th) on the ground as a thin line */
  const polar = (x: number, z: number, rot: number, w: number, c: V3, a: number, rf: (th: number) => number, n = 72, y = 0.06) => {
    if (FR.level >= 2) ({ c, w, a } = frStroke(c, Math.min(w, 0.05), y, a, true)); // a curve is an inner pattern line
    if (a <= 0.01) return;
    if (low) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * TAU, t1 = ((i + 1) / n) * TAU, r0 = rf(t0), r1 = rf(t1);
      const p0: V3 = [x + Math.cos(t0 + rot) * r0, y, z + Math.sin(t0 + rot) * r0], p1: V3 = [x + Math.cos(t1 + rot) * r1, y, z + Math.sin(t1 + rot) * r1];
      const dx = p1[0] - p0[0], dz = p1[2] - p0[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * w, sz = (dx / l) * w, cc = col(c, a);
      q([p0[0] - sx, y, p0[2] - sz], [p1[0] - sx, y, p1[2] - sz], [p1[0] + sx, y, p1[2] + sz], [p0[0] + sx, y, p0[2] + sz], cc, cc, cc, cc);
    }
  };
  /** the sim's arc (radius R, cone +-acos(cosHalf) around the facing) as a band rising from y0 to y1, revealed up to `reveal` (0..1)
   *  from the left end; `w` across, bright edge outside, taper at both ends */
  const band = (o: Arc, R: number, cosHalf: number, y0: number, y1: number, w: number, cIn: V3, cOut: V3, a: number, reveal: number, segs: number) => {
    if (a <= 0.01 || reveal <= 0) return;
    const half = Math.acos(Math.max(-1, Math.min(1, cosHalf))), face = Math.atan2(o.fz, o.fx);
    let prev: [V3, V3, number] | null = null;
    for (let i = 0; i <= segs; i++) {
      const k = i / segs; if (k > reveal) break;
      const th = face - half + 2 * half * k, dx = Math.cos(th), dz = Math.sin(th), y = y0 + (y1 - y0) * k;
      const taper = Math.min(1, 5 * k, 5 * (1 - k)) * Math.min(1, (reveal - k) * 6 + 0.2), ww = w * (0.35 + 0.65 * Math.sin(Math.PI * k));
      const outer: V3 = [o.x + dx * R, y + ww * 0.25, o.z + dz * R], innerP: V3 = [o.x + dx * (R - ww), y - ww * 0.25, o.z + dz * (R - ww)];
      if (prev) q(prev[1], innerP, outer, prev[0], col(cIn, a * prev[2] * 0.25), col(cIn, a * taper * 0.25), col(cOut, a * taper), col(cOut, a * prev[2]));
      prev = [outer, innerP, taper];
    }
  };
  /** the same arc as a flat crescent on the ground, inside the range (R - w .. R), widest in the middle, soft on both edges;
   *  seen from the camera above it is not hidden by a body standing in front of the cut (v02 limit, B10) */
  const groundArc = (o: Arc, R: number, cosHalf: number, w: number, cMid: V3, cEdge: V3, a: number, reveal: number, segs: number, y = 0.045) => {
    if (a <= 0.01 || reveal <= 0) return;
    const half = Math.acos(Math.max(-1, Math.min(1, cosHalf))), face = Math.atan2(o.fz, o.fx);
    let prev: [number, number, number, number] | null = null; // dx, dz, ww, taper
    for (let i = 0; i <= segs; i++) {
      const k = i / segs; if (k > reveal) break;
      const th = face - half + 2 * half * k, dx = Math.cos(th), dz = Math.sin(th);
      const taper = Math.min(1, (reveal - k) * 6 + 0.2), ww = w * Math.sin(Math.PI * k);
      if (prev) {
        const [px, pz, pw, pt] = prev, P = (d: number, ex: number, ez: number): V3 => [o.x + ex * d, y, o.z + ez * d];
        const m0 = R - pw * 0.4, m1 = R - ww * 0.4;
        q(P(R - pw, px, pz), P(R - ww, dx, dz), P(m1, dx, dz), P(m0, px, pz), col(cEdge, 0), col(cEdge, 0), col(cMid, a * taper), col(cMid, a * pt));
        q(P(m0, px, pz), P(m1, dx, dz), P(R, dx, dz), P(R, px, pz), col(cMid, a * pt), col(cMid, a * taper), col(cEdge, 0), col(cEdge, 0));
      }
      prev = [dx, dz, ww, taper];
    }
  };
  /** a two-facet leaf / crystal petal, base at p, pointing along d (unit), width across `side` */
  const leaf = (p: V3, d: V3, side: V3, len: number, wid: number, c: V3, a: number) => {
    if (a <= 0.01) return;
    const tip: V3 = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], m = 0.42;
    const L: V3 = [p[0] + d[0] * len * m - side[0] * wid, p[1] + d[1] * len * m - side[1] * wid, p[2] + d[2] * len * m - side[2] * wid];
    const Rr: V3 = [p[0] + d[0] * len * m + side[0] * wid, p[1] + d[1] * len * m + side[1] * wid, p[2] + d[2] * len * m + side[2] * wid];
    buf.tri(tip, L, p, col(c, a), col(c, a * 0.75), col(c, a * 0.25));
    buf.tri(tip, p, Rr, col(c, a * 0.85), col(c, a * 0.2), col(c, a * 0.5));
  };
  /** a leaf tumbling at p: direction and side spun by the seed and the age */
  const tumble = (p: V3, seed: number, age: number, len: number, c: V3, a: number) => {
    const y = seed * 6.1 + age * 0.35, x = seed * 3.7 + age * 0.22;
    const d: V3 = [Math.cos(y) * Math.cos(x), Math.sin(x), Math.sin(y) * Math.cos(x)], s: V3 = [-Math.sin(y), 0, Math.cos(y)];
    leaf([p[0] - d[0] * len / 2, p[1] - d[1] * len / 2, p[2] - d[2] * len / 2], d, s, len, len * 0.3, c, a);
  };
  const glint = (p: V3, r: number, c: V3, a: number, spin = 0) => { if (a > 0.01) star(buf, F, p, r, 4, spin, col(C.hi, a), col(c, a)); };
  /** a closed outline of n corners around `o` in the plane of the unit vectors u, v (radius r, line w wide, soft outside) */
  const hoop = (o: V3, u: V3, v: V3, r: number, w: number, n: number, rot: number, c: V3, a: number) => {
    if (a <= 0.01) return;
    const P = (k: number, rr: number): V3 => { const th = rot + (k / n) * TAU, cu = Math.cos(th) * rr, sv = Math.sin(th) * rr; return [o[0] + u[0] * cu + v[0] * sv, o[1] + u[1] * cu + v[1] * sv, o[2] + u[2] * cu + v[2] * sv]; };
    for (let k = 0; k < n; k++) q(P(k, r - w / 2), P(k + 1, r - w / 2), P(k + 1, r + w / 2), P(k, r + w / 2), col(c, a), col(c, a), col(c, a * 0.4), col(c, a * 0.4));
  };
  /** a soft puff of dust (camera-facing, 8 short rays): the barbarian's look (DES-021 §4.2) */
  const dust = (p: V3, r: number, c: V3, a: number, spin = 0) => { if (a > 0.01) star(buf, F, p, r, 8, spin, col(c, a * 0.6), col(C.teal, a * 0.25), 0.5, 0.35); };

  // ---------- the layers ----------
  function drawKnot() {
    const k = knot!, K = LFX.knot, R = NINJA.knot.range, cosH = NINJA.knot.cosHalf;
    if (t < k.start) return;
    const hit = k.hit !== Infinity ? k.hit : null;
    if (!hit && (t >= k.cancel || t > k.start + NINJA.knot.end)) { knot = null; return; }
    // prep: a ring that gathers in to the player, leaves orbiting inward
    if (!hit || t < hit + 2) {
      const qn = sat((t - k.start) / NINJA.knot.hit), a = K.gather.alpha * (hit ? sat(1 - (t - hit) / 2) : Math.min(1, qn * 3));
      const gr = still ? K.gather.r1 : K.gather.r0 + (K.gather.r1 - K.gather.r0) * qn;
      ring(k.x, k.z, gr + K.gather.w * 0.6, K.gather.w * 1.4, C.teal, a * 0.55); // darker under-layer: contrast on pale sand
      ring(k.x, k.z, gr, K.gather.w, C.violet, a);
      ring(k.x, k.z, gr * 0.6, K.gather.w * 0.5, C.lumen, a * 0.7);
      if (!low && !still) for (let i = 0; i < K.leaves; i++) {
        const th = (i / K.leaves) * TAU + t * 0.28, rr = (1.3 - 0.9 * qn) * (0.8 + 0.4 * H(i, 1));
        tumble([k.x + Math.cos(th) * rr, 0.35 + 1.1 * H(i, 2), k.z + Math.sin(th) * rr], i, t, 0.22, prism(H(i, 3)), a * 1.3);
      }
    }
    if (!hit) return;
    const age = t - hit;
    if (age > Math.max(K.arcLife, K.burstLife, K.ringLife)) { knot = null; return; }
    const reveal = still ? 1 : sat((age + 1) / K.sweep), fa = sat(1 - age / K.arcLife);
    // wind ribbons (behind) then the bright core edge, all on the sim's arc
    // a short soft flash on the ground where the cut lands (cool colours only: never read as a warning)
    if (age < K.flashLife) disc(k.x + k.fx * R * 0.55, k.z + k.fz * R * 0.55, R * 0.6, C.lumen, K.flashAlpha * sat(1 - age / K.flashLife), C.teal, K.flashAlpha * 0.5 * sat(1 - age / K.flashLife));
    groundArc(k, R, cosH, K.scar.w * 1.3, C.teal, C.teal, fa * K.scar.alpha * 0.6, reveal, K.segs); // under-layer
    groundArc(k, R, cosH, K.scar.w, C.lumen, C.violet, fa * K.scar.alpha, reveal, K.segs);
    band(k, R + K.wind.gap, cosH, K.core.y0 - 0.15, K.core.y1 - 0.1, K.wind.w, C.teal, C.violet, fa * K.wind.alpha, reveal, K.segs);
    band(k, R - K.wind.gap, cosH, K.core.y0 + 0.1, K.core.y1 + 0.15, K.wind.w * 0.8, C.violet, C.orchid, fa * K.wind.alpha * 0.8, reveal, K.segs);
    band(k, R + 0.04, cosH, K.core.y0 - 0.04, K.core.y1 - 0.04, K.core.w * 1.25, C.teal, C.teal, fa * 0.6, reveal, K.segs); // under-layer
    band(k, R, cosH, K.core.y0, K.core.y1, K.core.w, C.violet, C.lumen, fa, reveal, K.segs);
    band(k, R + 0.02, cosH, K.core.y0 + 0.02, K.core.y1 + 0.02, K.core.w * 0.3, C.hi, C.hi, fa, reveal, K.segs); // white-hot edge
    const rr = still ? R : 0.4 + (R - 0.4) * eo(sat(age / K.ringLife)), ra = sat(1 - age / K.ringLife);
    ring(k.x, k.z, rr * 0.94, K.ringW * 1.4, C.teal, ra * 0.5);
    ring(k.x, k.z, rr, K.ringW, C.lumen, ra * 0.8);
    if (low || still) return;
    // crystal leaves thrown off the cut, motes along it
    const half = Math.acos(cosH), face = Math.atan2(k.fz, k.fx);
    for (let i = 0; i < K.burst; i++) {
      const u = H(i, 4), th = face - half + 2 * half * u, life = K.burstLife * (0.6 + 0.4 * H(i, 5)); if (age > life) continue;
      const dd = (1 - Math.exp(-age / 6)) * K.burstSpeed * (0.6 + 0.8 * H(i, 6)), y = K.core.y0 + (K.core.y1 - K.core.y0) * u + dd * (H(i, 7) - 0.3);
      tumble([k.x + Math.cos(th) * (R + dd), y, k.z + Math.sin(th) * (R + dd)], i + 20, age, K.leafLen[0] + K.leafLen[1] * H(i, 8), prism(H(i, 9)), sat(1 - age / life) * 1.2);
    }
    for (let i = 0; i < 6; i++) {
      const u = H(i, 10), th = face - half + 2 * half * u;
      glint([k.x + Math.cos(th) * R, K.core.y0 + (K.core.y1 - K.core.y0) * u + age * 0.03, k.z + Math.sin(th) * R], 0.16, C.lumen, sat(1 - age / 10) * (0.5 + 0.5 * Math.sin(age * 1.7 + i)), i);
    }
  }

  function drawLoom() {
    const m = loom!, L = LFX.loom, R = NINJA.loom.range, cosH = NINJA.loom.cosHalf;
    const fa = t < m.end ? 1 : sat(1 - (t - m.end) / L.fade);
    if (t - m.end > Math.max(L.fade, L.beamLife)) { loom = null; return; } // the beam may outlive the sigil's fade
    // ground sigil of the sim's range under the player, turning slowly
    const ga = fa * sat((t - m.start) / L.sigilIn) * L.sigilAlpha, rot = still ? 0 : t * 0.02, r = still ? R : R * eo(sat((t - m.start) / L.sigilIn)), W = L.sigilW;
    disc(m.x, m.z, r, C.violet, ga * L.glowAlpha[0], C.violet, ga * L.glowAlpha[1]); // soft glow: the area reads as one shape
    ring(m.x, m.z, r + W[0] * 0.5, W[0] * 1.5, C.teal, ga * 0.55); // darker under-layer
    ring(m.x, m.z, r, W[0], C.violet, ga);
    ring(m.x, m.z, r * 0.92, W[1], C.lumen, ga * 0.85);
    ring(m.x, m.z, r * 0.42, W[2], C.lumen, ga * 0.8);
    polar(m.x, m.z, rot, W[3], C.orchid, ga * 0.85, (th) => r * (0.62 + 0.24 * Math.cos(6 * th)));
    polar(m.x, m.z, -rot * 1.6, W[4], C.lumen, ga * 0.7, (th) => { const seg = TAU / 6, d = Math.cos(seg / 2) / Math.cos(((th % seg) + seg) % seg - seg / 2); return r * 0.42 * d; }, 60);
    // each pulse the sim made: a shock ring, crystal petals rising inside the sim's cone
    const half = Math.acos(cosH), face = Math.atan2(m.fz, m.fx);
    m.pulses.forEach((pt, i) => {
      if (pt === undefined || t < pt) return;
      const age = t - pt;
      const pr = still ? R : 0.5 + (R - 0.5) * eo(sat(age / L.ringLife)), pa = sat(1 - age / L.ringLife), pw = L.ringW[i] ?? 0.13;
      ring(m.x, m.z, pr * 0.95, pw * 1.4, C.teal, pa * 0.5);
      ring(m.x, m.z, pr, pw, i === 2 ? C.hi : C.lumen, pa * 0.9);
      // the last (heavy) pulse: a beam of light over the player. Not a particle: also on Low and with reduced motion (fixed width),
      // and it lives its own beamLife (v02 cut it at petalLife because it sat after the petals' early return).
      // The 'pillar' look (DES-021 §4.2): a white column on every pulse, the heavier the wider, with gold only high in the air
      const pillar = look.ult === 'pillar';
      if (pillar && age < L.beamLife) {
        const ba = sat(1 - age / L.beamLife) * L.beamAlpha, heavy = NINJA.loom.dmg[i] / NINJA.loom.dmg[0], w = L.beamW * (0.55 + 0.25 * heavy) * (still ? 1 : 0.6 + 0.4 * eo(sat(age / 3)));
        const r0: V3 = [F.r.x, 0, F.r.z], col3 = (y0: number, y1: number, ww: number, cMid: V3, cEdge: V3, aBot: number, aTop: number) => {
          const B: V3 = [m.x, y0, m.z], T: V3 = [m.x, y1, m.z], o: V3 = [r0[0] * ww, 0, r0[2] * ww];
          q([B[0] - o[0], y0, B[2] - o[2]], [B[0], y0, B[2]], [T[0], y1, T[2]], [T[0] - o[0], y1, T[2] - o[2]], col(cEdge, 0), col(cMid, aBot), col(cMid, aTop), col(cEdge, 0));
          q([B[0], y0, B[2]], [B[0] + o[0], y0, B[2] + o[2]], [T[0] + o[0], y1, T[2] + o[2]], [T[0], y1, T[2]], col(cMid, aBot), col(cEdge, 0), col(cEdge, 0), col(cMid, aTop));
        };
        col3(0, L.beamH, w, C.hi, C.lumen, ba, 0);
        if (i === NINJA.loom.hits.length - 1) col3(0, L.beamH, w * 0.3, C.hi, C.hi, ba, 0); // the white-hot core on the heavy pulse only
        col3(1.8, L.beamH, w * 0.8, C.gold, C.gold, ba * 0.7, 0); // gold only from 1.8 m up, never on the ground
        if (!low && !still && i === NINJA.loom.hits.length - 1) for (let j = 0; j < 6; j++) glint([m.x + Math.cos(j * 1.05 + i) * 0.6, 2.0 + 2.6 * H(j + i * 6, 33) + age * 0.06, m.z + Math.sin(j * 1.05 + i) * 0.6], 0.2, C.gold, ba * (0.5 + 0.5 * Math.sin(age + j)), j);
      }
      if (!pillar && i === NINJA.loom.hits.length - 1 && age < L.beamLife) {
        const ba = sat(1 - age / L.beamLife) * L.beamAlpha, B: V3 = [m.x, 0, m.z], T: V3 = [m.x, L.beamH, m.z];
        const beam = (w: number, cMid: V3, cEdge: V3, a: number) => { // a camera-facing column, bright up the middle, soft at the sides and top
          const r0: V3 = [F.r.x * w, 0, F.r.z * w];
          q([B[0] - r0[0], 0, B[2] - r0[2]], [B[0], 0, B[2]], [T[0], T[1], T[2]], [T[0] - r0[0], T[1], T[2] - r0[2]], col(cEdge, 0), col(cMid, a), col(cMid, 0), col(cEdge, 0));
          q([B[0], 0, B[2]], [B[0] + r0[0], 0, B[2] + r0[2]], [T[0] + r0[0], T[1], T[2] + r0[2]], [T[0], T[1], T[2]], col(cMid, a), col(cEdge, 0), col(cEdge, 0), col(cMid, 0));
        };
        const w = L.beamW * (still ? 1 : 0.6 + 0.4 * eo(sat(age / 3)));
        beam(w, C.lumen, C.violet, ba);
        beam(w * 0.3, C.hi, C.lumen, ba); // white-hot core
        if (!low && !still) for (let j = 0; j < 8; j++) glint([m.x + Math.cos(j * 0.785) * R * 0.7 * H(j, 30), 0.3 + 2.4 * H(j, 31) + age * 0.05, m.z + Math.sin(j * 0.785) * R * 0.7 * H(j, 32)], 0.18, C.lumen, ba * (0.5 + 0.5 * Math.sin(age + j)), j);
      }
      if (low || still || age > L.petalLife) return;
      const n = L.petalsPerPulse[i] ?? 5, len = (L.petalLen[i] ?? 1.1) * eo(sat(age / 4)), a = sat(1 - age / L.petalLife) * 0.9;
      for (let j = 0; j < n; j++) {
        const th = face - half + 2 * half * ((j + 0.5) / n) + (H(j, i) - 0.5) * 0.2, rr = R * (0.45 + 0.4 * H(j, i + 7));
        const lean = 0.5 + 0.25 * H(j, i + 3), d: V3 = [Math.cos(th) * lean, 1, Math.sin(th) * lean], l = Math.hypot(d[0], d[1], d[2]);
        leaf([m.x + Math.cos(th) * rr, 0.02, m.z + Math.sin(th) * rr], [d[0] / l, d[1] / l, d[2] / l], [-Math.sin(th), 0, Math.cos(th)], len, len * L.petalWid, prism(0.2 + 0.1 * i + 0.1 * H(j, 2)), a);
      }
    });
  }

  function drawShadow() {
    const S = LFX.shadow;
    while (segs.length && t - segs[0].at > S.life) segs.shift();
    for (const s of segs) {
      const age = t - s.at; if (age < 0) continue;
      const a = sat(1 - age / S.life), dx = s.x1 - s.x0, dz = s.z1 - s.z0, l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * S.streakW / 2, sz = (dx / l) * S.streakW / 2;
      const mid = col(C.violet, a * 0.7), edge = col(C.violet, 0), y = 0.04;
      q([s.x0 - sx, y, s.z0 - sz], [s.x1 - sx, y, s.z1 - sz], [s.x1, y, s.z1], [s.x0, y, s.z0], edge, edge, mid, mid);
      q([s.x0, y, s.z0], [s.x1, y, s.z1], [s.x1 + sx, y, s.z1 + sz], [s.x0 + sx, y, s.z0 + sz], mid, mid, edge, edge);
      if (low || still) continue;
      for (let i = 0; i < S.petals; i++) {
        const u = H(s.n * 7 + i, 40), side = (H(s.n * 7 + i, 41) - 0.5) * S.streakW;
        tumble([s.x0 + dx * u + (-dz / l) * side, 0.25 + S.lift * (age / S.life) + 0.6 * H(s.n * 7 + i, 42), s.z0 + dz * u + (dx / l) * side], s.n * 7 + i + 90, age, 0.18, prism(0.35 + 0.3 * H(i, 43)), a * 0.9);
      }
    }
  }

  function drawStorm() {
    const S = LFX.storm, NS = NINJA.storm, R = NS.radius;
    if (cast) {
      const k = (t - cast.start) / NS.spawnTick;
      if (t >= cast.end || k >= 1) cast = null;
      else if (k >= 0) {
        const r = still ? S.gather[1] : S.gather[0] + (S.gather[1] - S.gather[0]) * k, a = 0.4 + 0.5 * k;
        ring(cast.x, cast.z, r, 0.1, C.violet, a);
        ring(cast.x, cast.z, r * 0.6, 0.05, C.hi, a * 0.7);
        if (!low && !still) for (let i = 0; i < 5; i++) glint([cast.x + Math.cos(i * 1.257 + k * 3) * r, 0.3 + 1.4 * k + 0.2 * H(i, 60), cast.z + Math.sin(i * 1.257 + k * 3) * r], 0.16, C.lumen, a);
      }
    }
    if (!storm) return;
    const o = storm, age = t - o.at, lastPulse = NS.firstPulse + NS.every * (NS.pulses - 1);
    if (age < 0) return;
    if (t >= o.end || age >= NS.life) { storm = null; return; }
    const form = sat(age / NS.firstPulse), grow = still ? 1 : 1 - (1 - form) * (1 - form), out = sat(1 - (age - lastPulse) / (NS.life - lastPulse));
    const a = Math.min(still ? form : 1, out) * (age < 2 ? age / 2 : 1);
    // the ground: soft fill, the boundary at the sim's radius, a thin inner edge
    disc(o.x, o.z, R * grow, C.violet, 0.08 * a, C.lumen, 0.16 * a);
    ring(o.x, o.z, R * grow, S.ringW, C.lumen, 0.85 * a);
    ring(o.x, o.z, R * grow - 0.28, 0.04, C.hi, 0.5 * a);
    // the rune ring: two turning curves and six rune glints
    const spin = age * S.runeSpin * (still ? 0 : 1) * TAU, LS = look.storm;
    // the look's rune: Seyrin's lobes, or hexagons (a hex of radius r: r * cos(30 deg) / cos(the angle from the nearest side's middle))
    const hex = (th: number) => { const seg = TAU / 6; return Math.cos(seg / 2) / Math.cos((((th % seg) + seg) % seg) - seg / 2); };
    polar(o.x, o.z, spin, 0.045, C.violet, 0.75 * a * form, LS.rune === 'hex' ? (th) => R * S.rune[0] * grow * hex(th) : (th) => R * S.rune[0] * grow * (1 + 0.07 * Math.cos(6 * th)));
    polar(o.x, o.z, -spin * 1.6, 0.035, C.hi, 0.7 * a * form, LS.rune === 'hex' ? (th) => R * S.rune[1] * grow * hex(th + TAU / 12) : (th) => R * S.rune[1] * grow * (1 + 0.1 * Math.cos(9 * th)), 64);
    if (!low) for (let i = 0; i < 6; i++) { const th = spin + i * TAU / 6, rr = R * S.rune[0] * grow; glint([o.x + Math.cos(th) * rr, 0.12, o.z + Math.sin(th) * rr], 0.28, C.lumen, 0.8 * a * form, spin); }
    // the halo the rain falls from (a spin has no rain)
    if (LS.rain !== 'spin') ring(o.x, o.z, R * S.skyR * grow, 0.1, C.violet, 0.4 * a, S.skyY, low ? 24 : 32);
    // each pulse: a wave ring, crystals landing around the pulse tick, a glint where each lands
    for (let j = 0; j < NS.pulses; j++) {
      const P = o.at + NS.firstPulse + NS.every * j, wk = (t - P) / S.waveLife;
      if (wk >= 0 && wk < 1) ring(o.x, o.z, still ? R * 0.9 : R * (0.25 + 0.75 * wk), 0.16, wk < 0.4 ? C.hi : C.violet, 0.7 * (1 - wk) * out);
      if (LS.rain === 'spin') { // two axe arcs sweeping round the field at waist height, dust thrown up at its edge
        if (wk < 0 || wk >= 1) continue;
        const ra = 0.85 * (1 - wk) * out;
        for (let k = 0; k < 2; k++) {
          const th0 = j * 1.3 + k * Math.PI + (still ? 0 : eo(wk) * TAU * 0.6), arcN = low ? 6 : 10, rr = R * 0.82;
          let prev: [V3, V3, number] | null = null;
          for (let i = 0; i <= arcN; i++) {
            const u = i / arcN, th = th0 + u * 1.75, cx = Math.cos(th), cz = Math.sin(th), w = 0.12 + 0.5 * u, y = 0.9 + 0.15 * Math.sin(u * Math.PI);
            const outer: V3 = [o.x + cx * rr, y, o.z + cz * rr], inner: V3 = [o.x + cx * (rr - w), y - 0.05, o.z + cz * (rr - w)], ua = ra * Math.min(1, u * 3);
            if (prev) q(prev[1], inner, outer, prev[0], col(C[LS.hues[0]], prev[2] * 0.25), col(C[LS.hues[0]], ua * 0.25), col(C[LS.hues[1]], ua), col(C[LS.hues[1]], prev[2]));
            prev = [outer, inner, ua];
          }
        }
        if (low || still) continue;
        for (let i = 0; i < 8; i++) { const th = TAU * H(j * 17 + i, 53), rr = R * (0.8 + 0.15 * H(j * 17 + i, 54)); dust([o.x + Math.cos(th) * rr, 0.15 + 0.55 * wk, o.z + Math.sin(th) * rr], 0.3 + 0.35 * wk, C[ground(LS.hues[1])], 0.7 * (1 - wk) * out, i); }
        continue;
      }
      if (low || still) continue;
      for (let i = 0; i < S.shards; i++) {
        const sd = j * 31 + i, u = R * 0.94 * Math.sqrt(H(sd, 50)), th = TAU * H(sd, 51), land = P + (H(sd, 52) - 0.5) * S.jitter;
        const lx = o.x + Math.cos(th) * u, lz = o.z + Math.sin(th) * u, fk = (t - (land - S.fall)) / S.fall;
        const h = LS.hues[i % 3], c = C[h], arrow = LS.rain === 'arrow', len = arrow ? S.shardLen * 1.5 : S.shardLen, wid = arrow ? S.shardWid * 0.35 : S.shardWid;
        if (fk >= 0 && fk < 1) {
          const y = S.skyY * (1 - fk * fk);
          leaf([lx, y + len, lz], [0, -1, 0], [F.r.x, F.r.y, F.r.z], len, wid, c, 0.85 * out);
        } else if (fk >= 1) {
          const ik = (t - land) / S.impactLife;
          if (ik < 1) glint([lx, 0.15, lz], S.impactR * (1 - ik * 0.5) * (arrow ? 0.6 : 1), C[ground(h === 'blossom' ? 'violet' : h)], 0.9 * (1 - ik) * out, sd);
        }
      }
    }
  }

  function drawNeedles() {
    const N = LFX.needle, y = N.y, SH = look.shot;
    // launch: a small ring opening on the ground and a 4-point flash at hand height
    while (launches.length && t - launches[0].at > N.launchLife) launches.shift();
    for (const l of launches) {
      const k = sat((t - l.at) / N.launchLife); if (k <= 0 && t < l.at) continue;
      const a = 1 - k, r = N.launchR[0] + (N.launchR[1] - N.launchR[0]) * eo(k);
      ring(l.x, l.z, r, 0.07, C.teal, a * 0.5); ring(l.x, l.z, r * 0.92, 0.04, C[ground(SH.ring)], a * 0.9);
      glint([l.x + l.dx * 0.5, y, l.z + l.dz * 0.5], 0.55 * (1 - k * 0.5), C[SH.ring], a, k * 2);
    }
    for (const [id, nd] of needles) {
      if (t > nd.end + N.trailLife) { needles.delete(id); continue; }
      const P = nd.pts; if (P.length < 1) continue;
      // head: between the last two sim positions
      const last = P[P.length - 1], prev = P.length > 1 ? P[P.length - 2] : last, u = sat(t - (last.at - 1));
      const hx = prev.x + (last.x - prev.x) * u, hz = prev.z + (last.z - prev.z) * u, alive = t <= nd.end;
      // trail: three ribbons (wide teal under-layer, violet, bright lumen core) from the head back over the recent points
      const pts = [...P.filter((p) => p.at < last.at || u >= 1), { x: hx, z: hz, at: t }].filter((p) => t - p.at <= N.trailLife);
      // the look's three layers (Seyrin: wide teal under-layer, violet, bright lumen-white core) and their width
      const layers: [number, V3, number][] = [[N.trailW[0] * SH.width, C[SH.hues[0]], 0.45], [N.trailW[1] * SH.width, C[SH.hues[1]], 0.75], [N.trailW[2] * SH.width, C[SH.hues[2]], 1]];
      for (let li = 0; li < layers.length; li++) {
        const [w, c, al] = layers[li];
        if (low && li === 0) continue;
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1], p1 = pts[i], dx = p1.x - p0.x, dz = p1.z - p0.z, l = Math.hypot(dx, dz); if (l < 1e-4) continue;
          const a0 = al * sat(1 - (t - p0.at) / N.trailLife), a1 = al * sat(1 - (t - p1.at) / N.trailLife) * (alive ? 1 : 0.6);
          const w0 = w * (0.35 + 0.65 * a0 / al), w1 = w * (0.35 + 0.65 * a1 / al), sx = -dz / l, sz = dx / l;
          q([p0.x - sx * w0, y, p0.z - sz * w0], [p1.x - sx * w1, y, p1.z - sz * w1], [p1.x, y, p1.z], [p0.x, y, p0.z], col(c, 0), col(c, 0), col(c, a1), col(c, a0));
          q([p0.x, y, p0.z], [p1.x, y, p1.z], [p1.x + sx * w1, y, p1.z + sz * w1], [p0.x + sx * w0, y, p0.z + sz * w0], col(c, a0), col(c, a1), col(c, 0), col(c, 0));
          if (!low && li === 2) { // a faint streak on the ground so the line reads from above
            const g = 0.04, gw = 0.22, gc = C[ground(SH.ring)];
            q([p0.x - sx * gw, g, p0.z - sz * gw], [p1.x - sx * gw, g, p1.z - sz * gw], [p1.x, g, p1.z], [p0.x, g, p0.z], col(gc, 0), col(gc, 0), col(gc, a1 * 0.35), col(gc, a0 * 0.35));
            q([p0.x, g, p0.z], [p1.x, g, p1.z], [p1.x + sx * gw, g, p1.z + sz * gw], [p0.x + sx * gw, g, p0.z + sz * gw], col(gc, a0 * 0.35), col(gc, a1 * 0.35), col(gc, 0), col(gc, 0));
          }
        }
      }
      if (!alive) continue;
      // head (the look's): Seyrin a crystal shard along the flight with a spinning glint on its tip; prism motes shed behind
      const d: V3 = [nd.dx, 0, nd.dz], s: V3 = [-nd.dz, 0, nd.dx], up: V3 = [0, 1, 0], hc = C[SH.head], mid = C[SH.hues[1]], H0: V3 = [hx, y, hz];
      if (SH.kind === 'shield') { // a hexagonal shield wave standing across the flight: lumen-white outline, a faint fill, a gold rim (in the air)
        const r = 0.32;
        for (let k = 0; k < 6; k++) { const a0 = (k / 6) * TAU, a1 = ((k + 1) / 6) * TAU; buf.tri(H0, [hx + s[0] * Math.cos(a0) * r, y + Math.sin(a0) * r, hz + s[2] * Math.cos(a0) * r], [hx + s[0] * Math.cos(a1) * r, y + Math.sin(a1) * r, hz + s[2] * Math.cos(a1) * r], col(C.lumen, 0.3), col(C.lumen, 0.12), col(C.lumen, 0.12)); }
        hoop(H0, s, up, r, 0.07, 6, 0, hc, 1);
        hoop(H0, s, up, r + 0.06, 0.03, 6, 0, C.gold, 0.8);
        glint(add(H0, d, 0.1), 0.3, C.lumen, 0.8, t * 0.9);
      } else if (SH.kind === 'axe') { // a crescent spinning flat at hand height, a lumen-white edge on its outside
        const n = low ? 6 : 10, r = 0.38, th0 = still ? 0 : t * 0.9;
        let prev: [V3, V3, number] | null = null;
        for (let k = 0; k <= n; k++) {
          const u = k / n, th = th0 + u * 3.5, w = 0.04 + 0.16 * Math.sin(u * Math.PI), cx = Math.cos(th), cz = Math.sin(th);
          const o2: V3 = [hx + cx * r, y, hz + cz * r], i2: V3 = [hx + cx * (r - w), y, hz + cz * (r - w)], ua = Math.min(1, u * 2.5);
          if (prev) q(prev[1], i2, o2, prev[0], col(hc, prev[2] * 0.6), col(hc, ua * 0.6), col(C.hi, ua), col(C.hi, prev[2]));
          prev = [o2, i2, ua];
        }
        glint(H0, 0.22, hc, 0.7, -t * 0.9);
      } else if (SH.kind === 'orb') { // a violet orb, its lumen head pointing the way it flies
        glint(H0, 0.5, mid, 1, t * 0.6); glint(H0, 0.32, hc, 0.9, -t * 0.9);
        leaf(add(H0, d, 0.05), d, s, N.headLen * 0.5, N.headWid * 0.7, C.lumen, 1);
        glint(add(H0, d, 0.3), 0.24, C.lumen, 1, t * 0.9);
      } else { // needle / arrow / quarrel: the shard at the look's length and width; an arrow gets fletching, a quarrel a violet hoop
        const hl = N.headLen * SH.len, hw = N.headWid * SH.width, base: V3 = [hx - nd.dx * hl * 0.55, y, hz - nd.dz * hl * 0.55];
        leaf(base, d, s, hl, hw, hc, 1); leaf(base, d, up, hl * 0.9, hw * 0.8, mid, 0.8);
        glint([hx + nd.dx * 0.12, y, hz + nd.dz * 0.12], 0.46 * Math.min(1, SH.width), hc, 1, t * 0.9);
        if (SH.kind === 'arrow') for (const sd of [1, -1]) leaf(add(base, d, 0.05), [-d[0] * 0.8 + s[0] * sd * 0.6, 0, -d[2] * 0.8 + s[2] * sd * 0.6], s, 0.22, 0.05, mid, 0.8);
        if (SH.kind === 'quarrel') hoop(add(base, d, hl * 0.3), s, up, 0.2, 0.05, low ? 8 : 12, 0, C.violet, 0.85);
      }
      if (!low && !still) for (const p of P) for (let i = 0; i < N.motes; i++) {
        const age = t - p.at; if (age < 0 || age > N.moteLife) continue;
        const sd = nd.n * 31 + p.at * 7 + i, off = (H(sd, 50) - 0.5) * 0.5;
        tumble([p.x + s[0] * off, y - 0.55 * (age / N.moteLife) + 0.1 * H(sd, 51), p.z + s[2] * off], sd + 300, age, 0.13, prism(H(sd, 52)), sat(1 - age / N.moteLife) * 0.9);
      }
    }
    // impact: a shatter of crystal shards, an opening ring and a flash
    while (impacts.length && t - impacts[0].at > N.impactLife) impacts.shift();
    for (const im of impacts) {
      const age = t - im.at; if (age < 0) continue;
      const k = sat(age / N.impactLife), a = 1 - k, r = N.impactR[0] + (N.impactR[1] - N.impactR[0]) * eo(k);
      ring(im.x, im.z, r, 0.09, C.teal, a * 0.5); ring(im.x, im.z, r * 0.95, 0.05, C[ground(SH.ring)], a);
      disc(im.x, im.z, r * 0.7, C.hi, a * 0.25, C[ground(SH.ring)], a * 0.1);
      glint([im.x, y, im.z], 0.8 * (1 - k * 0.6), C[SH.flash], a * 1.1, k * 3);
      if (low || still) continue;
      if (SH.kind === 'axe') { for (let i = 0; i < 6; i++) { const th = (i / 6) * TAU + H(im.n, 60 + i), dd = 0.3 + 0.9 * eo(k); dust([im.x + Math.cos(th) * dd, 0.2 + 0.6 * k, im.z + Math.sin(th) * dd], 0.35 + 0.3 * k, C.hi, a, i); } continue; }
      for (let i = 0; i < N.impactShards; i++) {
        const th = (i / N.impactShards) * TAU + H(im.n, 60 + i) * 0.5, sp = N.impactSpeed * (0.6 + 0.6 * H(im.n, 70 + i)), dd = sp * eo(k) * 0.45;
        const dir: V3 = [Math.cos(th), 0.25 + 0.5 * H(im.n, 80 + i), Math.sin(th)], side: V3 = [-Math.sin(th), 0, Math.cos(th)];
        leaf([im.x + dir[0] * dd, y + dir[1] * dd - 0.6 * k * k, im.z + dir[2] * dd], dir, side, 0.32 * (1 - k * 0.5), 0.09, prism(H(im.n, 90 + i)), a);
      }
    }
  }

  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    buf.begin();
    if (world && on && !grandLook(inner.look?.())) {
      F.from(view.camera); low = view.q.tier === 'low'; still = reduced.matches; look = lookOf(inner.look?.());
      if (knot) drawKnot();
      if (loom && !fireUltLook(inner.look?.())) drawLoom(); // DES-040 §1: the red fire ult draws it
      if (segs.length) drawShadow();
      if (cast || storm) drawStorm();
      if (needles.size || launches.length || impacts.length) drawNeedles();
    }
    last.tris = buf.n;
    buf.end();
  };
  let on = true;
  (window as unknown as Record<string, unknown>).__layeredFx = {
    snapshot: () => ({ tris: last.tris, cap: LFX.maxTris, knot: !!knot, loom: !!loom, segs: segs.length, storm: !!storm, low, still, look: inner.look?.() ?? 'seyrin' }),
    /** QA: draw calls of this very frame with and without the layered batch */
    calls: () => {
      const r = view.renderer, n = () => { r.render(view.scene, view.camera); return r.info.render.calls; };
      on = true; const withFx = n(); on = false; const without = n(); on = true;
      return { withFx, without };
    },
    set: (v: boolean) => { on = v; },
  };

  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w) { world = w; knot = null; loom = null; cast = null; storm = null; segs.length = 0; needles.clear(); launches.length = 0; impacts.length = 0; inner.onRun(w); },
    afterStep(w, events: readonly SimEvent[]) {
      inner.afterStep(w, events);
      for (const e of events) {
        switch (e.t) {
          case 'action-start':
            if (e.kind === 'resonant_knot') knot = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, hit: Infinity, cancel: Infinity };
            if (e.kind === 'lumen_loom') loom = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, pulses: [], end: Infinity };
            if (e.kind === 'chime_storm') cast = { id: e.id, x: e.tx ?? e.x, z: e.tz ?? e.z, start: e.startTick, end: Infinity }; // DES-040 §3: where the sim will lay it
            break;
          case 'field-spawn': storm = { id: e.id, x: e.x, z: e.z, at: e.tick, end: Infinity, pulses: [] }; break;
          case 'field-end': if (storm && storm.id === e.id && e.reason === 'respawn') storm = null; break;
          case 'action-cancel':
            if (knot && knot.id === e.id && knot.hit === Infinity) knot.cancel = e.tick;
            if (loom && loom.id === e.id) loom.end = Math.min(loom.end, e.tick);
            if (cast && cast.id === e.id) cast = null;
            break;
          case 'attack-pulse':
            if (e.kind === 'shadow_thread' && e.ex !== undefined && e.ez !== undefined) { if (Math.hypot(e.ex - e.x, e.ez - e.z) > 1e-6) segs.push({ x0: e.x, z0: e.z, x1: e.ex, z1: e.ez, at: e.tick, n: segN++ }); }
            else if (e.kind === 'resonant_knot' && knot && knot.id === e.actionId) knot.hit = e.tick;
            else if (e.kind === 'lumen_loom' && loom && loom.id === e.actionId) { loom.pulses[e.pulseIndex] = e.tick; if (e.pulseIndex === NINJA.loom.hits.length - 1) loom.end = e.tick; }
            break;
          case 'player-down':
            if (loom && loom.end === Infinity) loom.end = w.tick - 1;
            if (knot && knot.hit === Infinity) knot.cancel = Math.min(knot.cancel, w.tick - 1);
            break;
          case 'needle-spawn':
            needles.set(e.id, { pts: [{ x: e.x, z: e.z, at: e.tick }], dx: e.dx, dz: e.dz, end: Infinity, n: needleN++ });
            launches.push({ x: w.player.x, z: w.player.z, dx: e.dx, dz: e.dz, at: e.tick });
            break;
          case 'needle-move': { const nd = needles.get(e.id); if (nd) nd.pts.push({ x: e.x, z: e.z, at: w.tick - 1 }); break; }
          case 'needle-despawn': {
            const nd = needles.get(e.id); if (!nd) break;
            nd.end = w.tick - 1;
            const p = nd.pts[nd.pts.length - 1];
            if (e.reason === 'hit' || e.reason === 'scene') impacts.push({ x: p.x, z: p.z, dx: nd.dx, dz: nd.dz, at: w.tick - 1, n: nd.n });
            break;
          }
          case 'respawn': knot = null; loom = null; cast = null; storm = null; segs.length = 0; needles.clear(); launches.length = 0; impacts.length = 0; break;
        }
      }
    },
    beforeRender(w, alpha, dt) { world = w; t = w.tick - 2 + alpha; inner.beforeRender(w, alpha, dt); },
  };
}
