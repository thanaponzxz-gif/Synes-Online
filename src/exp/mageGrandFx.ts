// DES-028 §2 (replaces DES-026 package B's numbers): the mage's grand skill effects, "tall, bright, layered" without bloom.
// A wrapper around a SeyrinHero like ninjaFx.ts: it forwards onRun / afterStep / beforeRender / blade / look to the inner hero and
// draws ONLY while inner.look() === 'mage'. Two parts in one file:
//   1. the PLAN (pure: no three.js, no DOM): sim events in, resolved pieces (layer, hue, alpha, shape) out for a render time t.
//      Every tick / radius / width / height comes from DES-028 §2 or NINJA (tuning.ts); tests/mageGrandFx.test.ts checks it.
//   2. the DRAWING: pooled dynamic batches (dark ground Normal 4; seal rings + glyphs Normal 5; bands, pillars, glows, chips
//      Additive 6; hit flashes Additive 7), refilled each frame in scene.onBeforeRender. Depth test on, no depth write:
//      the enemy warning rings (renderOrder 10, no depth test) draw over all of it.
// Each value is final: there is no stage multiplier any more and no automatic pool / seal (DES-028 §2: one set only).
// A picture of the sim only (ADR-002): pulse pictures come from real `attack-pulse` events, hit flashes from real `hit` events.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Color, AdditiveBlending, NormalBlending } from 'three';
import type { Texture, Scene } from 'three';
import { NINJA } from '../../shared/data/tuning.ts';
import type { World, SimEvent, NinjaActionKind } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import { groundDark, setGroundDark, type DarkArea } from '../render/groundDark.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { fireUltLook } from './kaykitFx.ts';

export interface MageGrandTex { step: Texture; band: Texture; glow: Texture; chip: Texture; pillar: Texture; dispose(): void }

// ---------------------------------------------------------------- the plan (pure)

/** V violet, L lumen, W white core, D the dark ground (#100D2A) */
export type Hue = 'V' | 'L' | 'W' | 'D';
/** DES-028 §2: the only colours (never the warning orange / red) */
export const HUE_HEX: Readonly<Record<Hue, number>> = { V: 0xa78bfa, L: 0x5cf2e6, W: 0xc6faf6, D: 0x100d2a };
/** dark = D under the effect; seal / sealStep = the ground seal S; band = bands, cores, rings, rays, plates; pillar = sheath + halo */
export type Layer = 'dark' | 'seal' | 'sealStep' | 'band' | 'pillar' | 'glow' | 'chip' | 'flash';
export type Shape =
  /** a flat ribbon on an arc around (x,z): outer radius r, width w inward, at height y; angles are atan2(z,x); scroll = U offset in turns */
  | { s: 'arc'; x: number; z: number; a0: number; a1: number; r: number; w: number; y: number; scroll: number }
  /** a flat dark disc / cone sector: full alpha to 0.7R, then down to 0 at R */
  | { s: 'disc'; x: number; z: number; a0: number; a1: number; R: number; y: number }
  /** flat copies of the step pattern: centres at distance rho from (x,z) along each angle; square `size` m, turned with the angle */
  | { s: 'steps'; x: number; z: number; angles: number[]; rho: number; size: number; y: number }
  /** camera facing gradient quad */
  | { s: 'glow'; x: number; y: number; z: number; w: number; h: number }
  /** a flat round glow on the ground */
  | { s: 'spot'; x: number; z: number; y: number; size: number }
  /** an upright strip standing on the world Y axis (turns about Y to face the camera) from y0 to y1 */
  | { s: 'upright'; x: number; z: number; y0: number; y1: number; w: number }
  /** a vertical plate whose width runs along angle `ang`, from y0 to y1 */
  | { s: 'plate'; x: number; z: number; ang: number; w: number; y0: number; y1: number; scroll: number }
  /** a flat ray from (x,z) along angle `ang`, from distance r0 to r1, width w, at height y */
  | { s: 'ray'; x: number; z: number; ang: number; r0: number; r1: number; w: number; y: number }
  /** a small camera facing rectangle (debris), turned by rot */
  | { s: 'chip'; x: number; y: number; z: number; rot: number; w: number; h: number };
export interface Piece {
  layer: Layer; hue: Hue; alpha: number; shape: Shape; tag: string;
  /** farthest ground distance of the geometry from the action's origin (m), for the "never past the sim's range" check; 0 for flashes */
  reach: number;
  halo?: boolean; flash?: boolean; debris?: boolean;
  /** debris: the tick its set was born (the oldest are dropped first past the cap) */
  born?: number;
}
export interface PlanOpts { low: boolean; reduced: boolean }

const PI = Math.PI, TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ramp = (t: number, t0: number, t1: number) => clamp01((t - t0) / (t1 - t0));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const HALF_CONE: Record<string, number> = { attack: 60 * D2R, resonant_knot: Math.acos(NINJA.knot.cosHalf), lumen_loom: Math.acos(NINJA.loom.cosHalf) };
/** DES-028 §2: debris at most 96 (Low 48) at once, the oldest dropped; hit flashes 6 (Low 3, DES-026) */
export const CAPS = { debris: 96, debrisLow: 48, flashMedium: 6, flashLow: 3 } as const;
/** DES-028 §2 common numbers */
export const DES = {
  groundY: 0.04,
  seal: { outerW: 0.14, outerA: 0.8, inner: 0.78, innerW: 0.08, innerA: 0.6, stepAt: 0.56, step: 0.8, stepA: 0.7 },
  band: { a: 0.6, coreW: 0.14, coreA: 0.95, haloK: 1.6, haloA: 0.2 },
  pillar: { sheathA: 0.45, coreA: 0.95, coreK: 0.24, haloA: 0.18, haloK: 1.8 },
  debris: { w: 0.1, h: 0.35, a: 0.8, out: 0.8, up: 1.2, life: 8 },
  flash: { w: 0.45, h: 0.8, halo: 1.2, y: 1, a: 0.9, haloA: 0.2, life: 3 },
  uv: 0.04,
  segs: { medium: 48, low: 24 },
  combo: { darkA: 0.28, sealK: 0.45, y: [0.9, 1.35, 1.8] as const, w: [0.48, 0.24, 0.36] as const, pillar: { at: 1.2, w: 0.65, h: 3.2 }, debris: [8, 10, 18] as const },
  spin: { darkA: 0.48, sealTurn: 0.035, span: 160 * D2R, y: [0.8, 1.6] as const, w: [0.65, 0.45] as const, turn: 0.4, ring: { r0: 0.5, w: 0.24, y: 0.2, a: 0.8 }, pillar: { r: 1.65, w: 0.42, h: 3.8 }, debris: 16 },
  knot: { darkA: 0.58, plates: { w: [0.8, 1.4, 2] as const, d: [0.8, 1.6, 2.3] as const, h: 1.6, y: 0.3, a: 0.55 },
    pillars: [[1.1, 0, 0.65, 4.5], [2, -22.5 * D2R, 0.8, 5.5], [2.6, 22.5 * D2R, 1, 6]] as const, tip: { y: 0.6, w: 0.65 }, rays: { n: 12, w: 0.08, len: 0.7, y: 0.08, a: 0.9 }, debris: 24 },
  storm: { foot: { R: 0.8, a: 0.65, step: 0.35 }, darkA: 0.58, step: 1.2, turnOut: 0.012, turnIn: -0.018, plates: { n: 6, r: 3.7, w: 0.8, h: 2.4, y: 0.4, a: 0.28 },
    pillar: { r: 3, w: 0.65, h: 5.5 }, spot: { size: 0.4, a: [0.2, 0.6] as const }, ring: { w: 0.22, y: 0.2, r0: 1, a: 0.7 }, centre: { w: 1.2, h: 7 }, debris: 18 },
  loom: { darkA: 0.68, prep: { y: [0.5, 1.4, 2.3] as const, r: [1.2, 2.4, 3.6] as const, w: 0.5, y1: 0.6 }, r0: 0.6, w: [0.7, 0.9, 1.2] as const, y: [0.7, 1.1, 1.6] as const, debris: [18, 24, 36] as const,
    pillars3: { d: [1.4, 2.2, 2.8] as const, ang: [-25, 0, 25] as const, w: 0.7, h: [4.5, 5.5] as const },
    pillars5: { d: 2, ang: [-40, -20, 0, 20, 40] as const, w: 0.8, h: [6, 7, 8, 7, 6] as const }, rays: { n: 16, at: 2, len: 1.2, w: 0.12, y: 1.5, a: 0.9, life: 5 } },
};

interface Act { id: number; kind: NinjaActionKind; step: number; start: number; x: number; z: number; th: number; cancel: number; pulses: number[] }
interface Field { id: number; actionId: number; start: number; x: number; z: number; r: number; end: number; pulses: number[] }
interface FlashRec { target: number; x: number; z: number; at: number }
interface Region { ox: number; oz: number; R: number; th: number; half: number }
interface Ctx { t: number; o: PlanOpts; out: Piece[]; deb: Piece[]; tag: string; ox: number; oz: number; cf: number }

const MAGE_KINDS = new Set<NinjaActionKind>(['attack', 'spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom']);

function reachOf(s: Shape, ox: number, oz: number): number {
  switch (s.s) {
    case 'arc': return Math.hypot(s.x - ox, s.z - oz) + s.r;
    case 'disc': return Math.hypot(s.x - ox, s.z - oz) + s.R;
    case 'steps': return Math.hypot(s.x - ox, s.z - oz) + s.rho + s.size * Math.SQRT1_2;
    case 'glow': return Math.hypot(s.x - ox, s.z - oz) + Math.max(s.w, s.h) / 2;
    case 'spot': return Math.hypot(s.x - ox, s.z - oz) + s.size / 2;
    case 'upright': return Math.hypot(s.x - ox, s.z - oz) + s.w / 2;
    case 'plate': { const dx = Math.cos(s.ang) * s.w / 2, dz = Math.sin(s.ang) * s.w / 2; return Math.max(Math.hypot(s.x + dx - ox, s.z + dz - oz), Math.hypot(s.x - dx - ox, s.z - dz - oz)); }
    case 'ray': return Math.hypot(s.x + Math.cos(s.ang) * s.r1 - ox, s.z + Math.sin(s.ang) * s.r1 - oz);
    case 'chip': return Math.hypot(s.x - ox, s.z - oz) + Math.max(s.w, s.h) / 2;
  }
}
const wrapPi = (a: number) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };

/** angles of the 6 (Low 3) floor glyphs; in a cone only those whose whole square stays inside it (cut with the real angle) */
function stepAngles(o: PlanOpts, base: number, rho: number, size: number, cone?: { th: number; half: number }, rot = 0): number[] {
  const n = o.low ? 3 : 6, st = TAU / n, out: number[] = [];
  const ext = Math.asin(Math.min(1, (size * Math.SQRT1_2) / Math.max(rho, 1e-6)));
  for (let k = 0; k < n; k++) {
    const a = base + rot + k * st;
    if (cone) { const phi = wrapPi(base + k * st - cone.th); if (Math.abs(phi) + ext > cone.half + 1e-9) continue; }
    out.push(a);
  }
  return out;
}
function inRegion(R: Region, x: number, z: number, margin: number): boolean {
  const dx = x - R.ox, dz = z - R.oz, d = Math.hypot(dx, dz);
  if (d > R.R - margin) return false;
  if (R.half < PI && d > 0.05) { const phi = wrapPi(Math.atan2(dz, dx) - R.th); if (Math.abs(phi) > R.half) return false; }
  return true;
}
/** pull a ground point back into the action's own circle / cone (clip debris with the move) */
function clampPt(R: Region, x: number, z: number): [number, number] {
  let dx = x - R.ox, dz = z - R.oz;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return [x, z];
  if (R.half < PI) {
    const a = Math.atan2(dz, dx), phi = wrapPi(a - R.th), lim = R.half - 0.02;
    if (Math.abs(phi) > lim && d > 0.15) { const a2 = R.th + Math.sign(phi) * lim; dx = Math.cos(a2) * d; dz = Math.sin(a2) * d; }
  }
  const max = R.R - 0.2; // keeps the chip (0.175 m half size) inside the range too
  if (d > max) { dx *= max / d; dz *= max / d; }
  return [R.ox + dx, R.oz + dz];
}

export class MageGrandPlan {
  private acts = new Map<number, Act>();
  private fields = new Map<number, Field>();
  private flashes: FlashRec[] = [];
  reset() { this.acts.clear(); this.fields.clear(); this.flashes.length = 0; }
  /** `tick` = the sim tick just stepped (world.tick - 1): the `hit` event carries none of its own */
  observe(events: readonly SimEvent[], tick: number) {
    for (const e of events) {
      switch (e.t) {
        case 'action-start':
          if (!MAGE_KINDS.has(e.kind)) break;
          this.acts.set(e.id, { id: e.id, kind: e.kind, step: e.step, start: e.startTick, x: e.tx ?? e.x, z: e.tz ?? e.z, th: Math.atan2(e.fz, e.fx), cancel: Infinity, pulses: [] }); // DES-040 §3: an aimed circle is cast where the sim lays it
          for (const [k, a] of this.acts) if (tick - a.start > 60) this.acts.delete(k);
          break;
        case 'action-cancel': { const a = this.acts.get(e.id); if (a) a.cancel = Math.min(a.cancel, e.tick); break; }
        case 'attack-pulse': {
          if (e.kind === 'chime_storm') { for (const f of this.fields.values()) if (f.actionId === e.actionId) f.pulses[e.pulseIndex] = e.tick; break; }
          const a = this.acts.get(e.actionId);
          if (a && e.tick < a.cancel) a.pulses[e.pulseIndex] = e.tick; // a cancelled action releases no later pulse
          break;
        }
        case 'field-spawn': this.fields.set(e.id, { id: e.id, actionId: e.actionId, start: e.tick, x: e.x, z: e.z, r: e.r, end: Infinity, pulses: [] }); break;
        case 'field-end': { const f = this.fields.get(e.id); if (f) f.end = Math.min(f.end, e.tick); break; }
        case 'hit':
          if (e.byPlayer && e.sourceActionKind && MAGE_KINDS.has(e.sourceActionKind)) { this.flashes.push({ target: e.target, x: e.x, z: e.z, at: tick }); if (this.flashes.length > 48) this.flashes.shift(); }
          break;
        case 'player-down': for (const a of this.acts.values()) if (a.cancel === Infinity) a.cancel = tick; break;
        case 'respawn': this.reset(); break;
      }
    }
  }
  /** recently flashed targets (id, where), for the near-centre mask */
  recentTargets(t: number): readonly FlashRec[] { return this.flashes.filter((f) => t - f.at < 6); }

  /** all pieces visible at render time t (sim ticks, interpolated); `from` = where the player is, to pick the nearest flashes */
  collect(t: number, o: PlanOpts, out: Piece[], from: { x: number; z: number } = { x: 0, z: 0 }) {
    const deb: Piece[] = [];
    for (const a of this.acts.values()) {
      const cf = a.cancel === Infinity || t < a.cancel ? 1 : Math.max(0, 1 - (t - a.cancel) / 3);
      if (cf <= 0 || t < a.start) continue;
      const c: Ctx = { t, o, out, deb, tag: a.kind === 'attack' ? `combo${a.step}` : a.kind === 'spin_slash' ? 'spin' : a.kind === 'resonant_knot' ? 'knot' : a.kind === 'chime_storm' ? 'storm' : 'loom', ox: a.x, oz: a.z, cf };
      if (a.kind === 'attack') { if (!this.bolt) this.combo(a, c); } // DES-031: the bolt has its own picture, no melee arcs
      else if (a.kind === 'spin_slash') this.spin(a, c);
      else if (a.kind === 'resonant_knot') this.knot(a, c);
      else if (a.kind === 'chime_storm') this.cast(a, c);
      else if (!fireUltLook('mage')) this.loom(a, c); // DES-040 §1: the red fire ult draws the mage's ult
    }
    for (const f of this.fields.values()) {
      const cf = f.end === Infinity || t < f.end ? 1 : Math.max(0, 1 - (t - f.end) / 3);
      if (cf <= 0 || t < f.start) continue;
      this.field(f, { t, o, out, deb, tag: 'storm', ox: f.x, oz: f.z, cf });
    }
    if (deb.length) { // at most 96 (Low 48) chips at once: the newest sets first, the oldest dropped
      const cap = o.low ? CAPS.debrisLow : CAPS.debris;
      if (deb.length > cap) deb.sort((p, q) => (q.born ?? 0) - (p.born ?? 0));
      for (let i = 0; i < deb.length && i < cap; i++) out.push(deb[i]);
    }
    // hit flashes: the latest per target, the nearest to the player first, then by id
    const latest = new Map<number, FlashRec>();
    for (const f of this.flashes) { const p = latest.get(f.target); if (!p || f.at >= p.at) latest.set(f.target, f); }
    const F = DES.flash;
    const live = [...latest.values()].filter((f) => t >= f.at && t - f.at < F.life)
      .sort((p, q) => Math.hypot(p.x - from.x, p.z - from.z) - Math.hypot(q.x - from.x, q.z - from.z) || p.target - q.target)
      .slice(0, o.low ? CAPS.flashLow : CAPS.flashMedium);
    for (const f of live) {
      const k = 1 - (t - f.at) / F.life;
      out.push({ layer: 'flash', hue: 'W', alpha: F.a * k, shape: { s: 'glow', x: f.x, y: F.y, z: f.z, w: F.w, h: F.h }, tag: 'flash', reach: 0, flash: true });
      if (!o.low) out.push({ layer: 'flash', hue: 'L', alpha: F.haloA * k, shape: { s: 'glow', x: f.x, y: F.y, z: f.z, w: F.halo, h: F.halo }, tag: 'flash', reach: 0, flash: true, halo: true });
    }
    return out;
  }

  // ---- helpers
  private emit(c: Ctx, layer: Layer, hue: Hue, alpha: number, shape: Shape, extra?: Partial<Piece>) {
    const al = alpha * c.cf;
    if (al < 0.003) return;
    const p: Piece = { layer, hue, alpha: al, shape, tag: c.tag, reach: reachOf(shape, c.ox, c.oz), ...extra };
    (p.debris ? c.deb : c.out).push(p);
  }
  /** DES-031: this run's basic attack is the flying bolt (set by the layer each frame) */
  bolt = false;
  /** D: the dark ground, in the hit circle / cone only */
  private dark(c: Ctx, x: number, z: number, R: number, a: number, cone?: { th: number; half: number }) {
    if (a <= 0) return;
    this.emit(c, 'dark', 'D', a, { s: 'disc', x, z, a0: cone ? cone.th - cone.half : 0, a1: cone ? cone.th + cone.half : TAU, R, y: DES.groundY });
  }
  /** S: outer ring R (0.14 m, L 0.8), inner ring 0.78R (0.08 m, V 0.6), six step glyph sets at 0.56R; the cone cuts rings and glyphs */
  private seal(c: Ctx, x: number, z: number, R: number, k: number, cone?: { th: number; half: number }, rot = 0, glyph: number = DES.seal.step) {
    if (k <= 0) return;
    const S = DES.seal, a0 = cone ? cone.th - cone.half : 0, a1 = cone ? cone.th + cone.half : TAU, y = DES.groundY + 0.006;
    this.emit(c, 'seal', 'L', S.outerA * k, { s: 'arc', x, z, a0, a1, r: R, w: S.outerW, y, scroll: 0 });
    this.emit(c, 'seal', 'V', S.innerA * k, { s: 'arc', x, z, a0, a1, r: S.inner * R + S.innerW / 2, w: S.innerW, y, scroll: 0 });
    const rho = S.stepAt * R, ang = stepAngles(c.o, cone ? cone.th : 0, rho, glyph, cone, cone ? 0 : rot);
    if (ang.length) this.emit(c, 'sealStep', 'L', S.stepA * k, { s: 'steps', x, z, angles: ang, rho, size: glyph, y: y + 0.004 });
  }
  /** B: violet band (alpha 0.6) + white core 0.14 m (0.95) + lumen halo 1.6x the band (0.2, not on Low); width grows inward from r */
  private band(c: Ctx, x: number, z: number, a0: number, a1: number, r: number, w: number, y: number, k: number, scroll = 0) {
    if (a1 - a0 < 1e-4 || k <= 0 || r <= 0) return;
    const B = DES.band, sc = c.o.reduced ? 0 : scroll;
    if (!c.o.low) this.emit(c, 'band', 'L', B.haloA * k, { s: 'arc', x, z, a0, a1, r, w: Math.min(r, w * B.haloK), y: y - 0.004, scroll: sc }, { halo: true });
    this.emit(c, 'band', 'V', B.a * k, { s: 'arc', x, z, a0, a1, r, w: Math.min(r, w), y, scroll: sc });
    const cw = Math.min(B.coreW, w), cr = r - (w - cw) / 2;
    if (cr > 0) this.emit(c, 'band', 'W', B.coreA * k, { s: 'arc', x, z, a0, a1, r: cr, w: Math.min(cr, cw), y: y + 0.004, scroll: sc });
  }
  /** an upright pillar: violet sheath (0.45) + white core 24% wide (0.95) + lumen halo 1.8x (0.18, not on Low), 3 quads */
  private pillar(c: Ctx, x: number, z: number, y0: number, y1: number, w: number, k: number) {
    if (k <= 0 || y1 - y0 < 0.01) return;
    const P = DES.pillar;
    if (!c.o.low) this.emit(c, 'pillar', 'L', P.haloA * k, { s: 'upright', x, z, y0, y1, w: w * P.haloK }, { halo: true, reach: Math.hypot(x - c.ox, z - c.oz) + w / 2 });
    this.emit(c, 'pillar', 'V', P.sheathA * k, { s: 'upright', x, z, y0, y1, w });
    this.emit(c, 'band', 'W', P.coreA * k, { s: 'upright', x, z, y0, y1, w: w * P.coreK });
  }
  /** debris set N: angle 137.5i deg, r = .25 + .12 (i mod 5), y = .5 + .15 (i mod 4); 0.10 x 0.35 m, L 0.8; 0.8 m out, 1.2 m up, gone in 8 ticks */
  private chips(c: Ctx, sx: number, sz: number, rp: number, n: number, R: Region, born: number, i0 = 0) {
    const D = DES.debris;
    if (rp < 0 || rp >= D.life) return;
    const m = c.o.low ? Math.floor(n / 2) : n, k = rp / D.life;
    for (let j = 0; j < m; j++) {
      const i = i0 + j, a = 137.5 * D2R * i, r0 = 0.25 + 0.12 * (i % 5) + D.out * k;
      const [x, z] = clampPt(R, sx + Math.cos(a) * r0, sz + Math.sin(a) * r0);
      this.emit(c, 'chip', 'L', D.a * (1 - k), { s: 'chip', x, y: 0.5 + 0.15 * (i % 4) + D.up * k, z, rot: c.o.reduced ? 0 : 0.5 * Math.sin(a), w: D.w, h: D.h }, { debris: true, born });
    }
  }
  /** n flat rays around (px,pz), each cut so it never leaves the hit area; prog 0..1 = how far they have shot (reduced motion: still) */
  private rays(c: Ctx, px: number, pz: number, n: number, len: number, w: number, y: number, a: number, prog: number, R: Region) {
    if (a <= 0) return;
    const shot = c.o.reduced ? 0 : 0.5 * prog;
    for (let i = 0; i < n; i++) {
      const ang = R.th + (i * TAU) / n, r0 = 0.12 + shot;
      let r1 = r0 + len;
      while (r1 > r0 + 0.05 && !inRegion(R, px + Math.cos(ang) * r1, pz + Math.sin(ang) * r1, 0.05)) r1 -= 0.05;
      if (r1 - r0 <= 0.05 || !inRegion(R, px + Math.cos(ang) * r0, pz + Math.sin(ang) * r0, 0.05)) continue;
      this.emit(c, 'band', 'W', a, { s: 'ray', x: px, z: pz, ang, r0, r1, w, y });
    }
  }
  /** a full or cone ring of light expanding on the ground */
  private ring(c: Ctx, x: number, z: number, r: number, w: number, y: number, a: number) {
    if (a > 0 && r > 0) this.emit(c, 'band', 'L', a, { s: 'arc', x, z, a0: 0, a1: TAU, r, w: Math.min(r, w), y, scroll: 0 });
  }

  // ---- combo: three swings of the sound wave
  private combo(a: Act, c: Ctx) {
    const st = NINJA.combo.steps[a.step];
    if (!st) return;
    const D = DES.combo, h = st.hit, R = st.range, half = HALF_CONE.attack, rel = c.t - a.start, th = a.th, cone = { th, half };
    if (rel >= h + DES.debris.life) return;
    if (rel < h + 5) { // D and the cone seal (alpha x0.45) over [0,h+5): up in 2 ticks, down over the last 3
      const k = ramp(rel, 0, 2) * (1 - ramp(rel, h + 2, h + 5));
      this.dark(c, a.x, a.z, R, D.darkA * k, cone);
      this.seal(c, a.x, a.z, R, D.sealK * k, cone);
    }
    if (rel >= h - 2 && rel < h + 3) { // the bands open from one side of the cone to the other in 2 ticks (the second swing goes back)
      const sign = a.step === 1 ? -1 : 1, from = th - sign * half, head = from + sign * 2 * half * ramp(rel, h - 2, h);
      const a0 = Math.min(from, head), a1 = Math.max(from, head), fade = 1 - ramp(rel, h, h + 3), nb = a.step === 2 ? 3 : 2;
      for (let i = 0; i < nb; i++) this.band(c, a.x, a.z, a0, a1, R, D.w[i], D.y[i], fade, DES.uv * rel);
    }
    const p = a.pulses[0];
    if (p !== undefined) {
      const rp = c.t - p;
      if (a.step === 2 && rp >= 0 && rp < 5) { // the third swing's pillar, 1.2 m in front: 0 -> 3.2 m in 1 tick, then fades
        const x = a.x + Math.cos(th) * D.pillar.at, z = a.z + Math.sin(th) * D.pillar.at;
        this.pillar(c, x, z, 0, D.pillar.h * ramp(rp, 0, 1), D.pillar.w, 1 - ramp(rp, 1, 5));
      }
      this.chips(c, a.x, a.z, rp, D.debris[a.step], { ox: a.x, oz: a.z, R, th, half }, p);
    }
  }

  // ---- slot 1 spin_slash: the paired wave cylinder
  private spin(a: Act, c: Ctx) {
    const D = DES.spin, rel = c.t - a.start, R = NINJA.spin.radius, end = NINJA.spin.end;
    if (rel >= end + 2) return;
    if (rel < end) {
      const k = ramp(rel, 0, 4) * (1 - ramp(rel, end - 6, end));
      this.dark(c, a.x, a.z, R, D.darkA * k);
      this.seal(c, a.x, a.z, R, k, undefined, c.o.reduced ? 0 : D.sealTurn * rel);
      if (rel >= 4) {
        const bk = ramp(rel, 4, 6) * (1 - ramp(rel, 12, end)), hs = D.span / 2;
        for (let i = 0; i < 2; i++) {
          const cA = a.th + i * PI + (c.o.reduced ? 0 : D.turn * (rel - 4));
          this.band(c, a.x, a.z, cA - hs, cA + hs, R, D.w[i], D.y[i], bk, DES.uv * rel);
        }
      }
    }
    const region = { ox: a.x, oz: a.z, R, th: a.th, half: PI };
    NINJA.spin.hits.forEach((_, idx) => {
      const p = a.pulses[idx];
      if (p === undefined) return;
      const rp = c.t - p;
      if (rp >= 0 && rp < 4) {
        this.ring(c, a.x, a.z, lerp(D.ring.r0, R, ramp(rp, 0, 3)), D.ring.w, D.ring.y, D.ring.a * (1 - ramp(rp, 1, 4)));
        for (let i = 0; i < 4; i++) {
          const an = a.th + (45 + 90 * i) * D2R;
          this.pillar(c, a.x + Math.cos(an) * D.pillar.r, a.z + Math.sin(an) * D.pillar.r, 0, D.pillar.h * ramp(rp, 0, 1), D.pillar.w, 1 - ramp(rp, 0.5, 4));
        }
      }
      this.chips(c, a.x, a.z, rp, D.debris, region, p, idx * 7);
    });
  }

  // ---- slot 2 resonant_knot: the great chord of sound pillars
  private knot(a: Act, c: Ctx) {
    const D = DES.knot, rel = c.t - a.start, R = NINJA.knot.range, half = HALF_CONE.resonant_knot, hit = NINJA.knot.hit, th = a.th, cone = { th, half };
    if (rel >= NINJA.knot.end) return;
    const fx = Math.cos(th), fz = Math.sin(th);
    const k = ramp(rel, 0, 6) * (1 - ramp(rel, 18, 24));
    this.dark(c, a.x, a.z, R, D.darkA * k, cone);
    this.seal(c, a.x, a.z, R, k, cone);
    if (rel < hit) { // three violet plates gather, then close to 50% over [12,14)
      const pk = D.plates.a * ramp(rel, 0, 12), sh = 1 - 0.5 * ramp(rel, 12, hit);
      D.plates.d.forEach((d, i) => {
        this.emit(c, 'band', 'V', pk, { s: 'plate', x: a.x + fx * d, z: a.z + fz * d, ang: th + PI / 2, w: D.plates.w[i] * sh, y0: D.plates.y, y1: D.plates.y + D.plates.h, scroll: c.o.reduced ? 0 : DES.uv * rel });
      });
    }
    const p = a.pulses[0];
    if (p === undefined) return;
    const rp = c.t - p, region = { ox: a.x, oz: a.z, R, th, half };
    if (rp >= 0 && rp < 8) { // t14: three pillars, full in [14,16), fading over [16,22)
      for (const [d, phi, w, h] of D.pillars) this.pillar(c, a.x + Math.cos(th + phi) * d, a.z + Math.sin(th + phi) * d, 0, h * ramp(rp, 0, 2), w, 1 - ramp(rp, 2, 8));
    }
    if (rp >= 0 && rp < 6) {
      this.band(c, a.x, a.z, th - half, th + half, R, D.tip.w, D.tip.y, 1 - ramp(rp, 0, 6)); // the band on the cone's far edge, [14,20)
      const [d0, phi0] = D.pillars[0];
      this.rays(c, a.x + Math.cos(th + phi0) * d0, a.z + Math.sin(th + phi0) * d0, D.rays.n, D.rays.len, D.rays.w, D.rays.y, D.rays.a * (1 - ramp(rp, 0, 6)), ramp(rp, 0, 6), region);
    }
    this.chips(c, a.x + fx * 1.6, a.z + fz * 1.6, rp, D.debris, region, p);
  }

  // ---- slot 3 chime_storm: the cast (from the action) ...
  private cast(a: Act, c: Ctx) {
    const rel = c.t - a.start, F = DES.storm.foot, sp = NINJA.storm.spawnTick;
    if (rel >= sp) return;
    this.seal(c, a.x, a.z, F.R, (F.a / DES.seal.outerA) * ramp(rel, 0, sp), undefined, 0, F.step);
  }
  // ... and the field (from field-spawn: it stays where it was cast). u = ticks since the field appeared (action tick 10)
  private field(f: Field, c: Ctx) {
    const D = DES.storm, u = c.t - f.start, life = NINJA.storm.life;
    if (u >= life) return;
    const k = ramp(u, 0, 4) * (1 - ramp(u, life - 9, life));
    this.dark(c, f.x, f.z, f.r, D.darkA * k);
    const rotO = c.o.reduced ? 0 : D.turnOut * u;
    this.seal(c, f.x, f.z, f.r, k, undefined, rotO, D.step);
    if (!c.o.reduced) { // the inner ring's turn (-0.018 rad/tick) shows as six short lumen marks on it
      for (let i = 0; i < 6; i++) { const a0 = (i * TAU) / 6 + D.turnIn * u; this.emit(c, 'seal', 'L', 0.6 * k, { s: 'arc', x: f.x, z: f.z, a0, a1: a0 + 12 * D2R, r: DES.seal.inner * f.r + 0.06, w: 0.12, y: DES.groundY + 0.01, scroll: 0 }); }
    }
    if (!c.o.low) for (let i = 0; i < D.plates.n; i++) { // six violet plates on the tangent at r 3.7 (no solid wall)
      const an = (i * TAU) / D.plates.n + PI / 6;
      this.emit(c, 'band', 'V', D.plates.a * k, { s: 'plate', x: f.x + Math.cos(an) * D.plates.r, z: f.z + Math.sin(an) * D.plates.r, ang: an + PI / 2, w: D.plates.w, y0: D.plates.y, y1: D.plates.y + D.plates.h, scroll: c.o.reduced ? 0 : DES.uv * u });
    }
    const { firstPulse, every, pulses } = NINJA.storm, region = { ox: f.x, oz: f.z, R: f.r, th: 0, half: PI };
    const angs = (j: number) => (c.o.low ? [0, 120, 240] : [0, 60, 120, 180, 240, 300].map((x) => x + 17 * j)).map((x) => x * D2R);
    for (let j = 0; j < pulses; j++) {
      const due = f.start + firstPulse + j * every, real = f.pulses[j];
      if (c.t >= due - 3 && c.t < due && real === undefined) { // the base marks before a pulse
        const al = lerp(D.spot.a[0], D.spot.a[1], ramp(c.t, due - 3, due)) * k;
        for (const an of angs(j)) this.emit(c, 'glow', 'L', al, { s: 'spot', x: f.x + Math.cos(an) * D.pillar.r, z: f.z + Math.sin(an) * D.pillar.r, y: DES.groundY + 0.02, size: D.spot.size });
      }
      if (real === undefined) continue;
      const rp = c.t - real;
      if (rp >= 0 && rp < 5) { // the pillars come down from 5.5 m to the ground in 2 ticks, then fade over 3
        const y0 = D.pillar.h * (1 - ramp(rp, 0, 2)), fk = 1 - ramp(rp, 2, 5);
        for (const an of angs(j)) this.pillar(c, f.x + Math.cos(an) * D.pillar.r, f.z + Math.sin(an) * D.pillar.r, y0, D.pillar.h, D.pillar.w, fk);
      }
      if (rp >= 0 && rp < 4) this.ring(c, f.x, f.z, lerp(D.ring.r0, f.r, ramp(rp, 0, 4)), D.ring.w, D.ring.y, D.ring.a * (1 - ramp(rp, 0, 4)));
      if (j === pulses - 1 && rp >= 0 && rp < 6) this.pillar(c, f.x, f.z, 0, D.centre.h * ramp(rp, 0, 2), D.centre.w, 1 - ramp(rp, 2, 6)); // the last pulse's centre pillar
      angs(j).forEach((an, i) => this.chips(c, f.x + Math.cos(an) * D.pillar.r, f.z + Math.sin(an) * D.pillar.r, rp, D.debris / 6, region, real, i * 3));
    }
  }

  // ---- ultimate lumen_loom: the great lumen layers of sound
  private loom(a: Act, c: Ctx) {
    const D = DES.loom, rel = c.t - a.start, R = NINJA.loom.range, half = HALF_CONE.lumen_loom, hits = NINJA.loom.hits, th = a.th, cone = { th, half }, end = NINJA.loom.end;
    if (rel >= end) return;
    const k = ramp(rel, 0, 5) * (1 - ramp(rel, end - 8, end));
    this.dark(c, a.x, a.z, R, D.darkA * k, cone);
    this.seal(c, a.x, a.z, R, k, cone);
    if (rel < hits[0]) { // [0,9): three bands at y .5/1.4/2.3, edges 1.2/2.4/3.6, then they fold down to y .6 by t9
      const up = ramp(rel, 0, 5), fold = ramp(rel, 6, hits[0]);
      for (let i = 0; i < 3; i++) this.band(c, a.x, a.z, th - half, th + half, D.prep.r[i], D.prep.w, lerp(D.prep.y[i], D.prep.y1, fold), up * (1 - 0.6 * fold), DES.uv * rel);
    }
    const region = { ox: a.x, oz: a.z, R, th, half };
    hits.forEach((_, i) => {
      const p = a.pulses[i];
      if (p === undefined) return;
      const rp = c.t - p;
      if (rp >= 0 && rp < 6) {
        this.band(c, a.x, a.z, th - half, th + half, lerp(D.r0, R, ramp(rp, 0, 2)), D.w[i], D.y[i], 1 - ramp(rp, 2, 6), DES.uv * rp);
        const grow = ramp(rp, 0, 2), fk = 1 - ramp(rp, 2, 6);
        if (i < 2) { const P = D.pillars3; P.d.forEach((d, j) => { const an = th + P.ang[j] * D2R; this.pillar(c, a.x + Math.cos(an) * d, a.z + Math.sin(an) * d, 0, P.h[i] * grow, P.w, fk); }); }
        else { const P = D.pillars5; P.ang.forEach((g, j) => { const an = th + g * D2R; this.pillar(c, a.x + Math.cos(an) * P.d, a.z + Math.sin(an) * P.d, 0, P.h[j] * grow, P.w, fk); }); }
      }
      if (i === 2 && rp >= 0 && rp < D.rays.life) { const r = D.rays; this.rays(c, a.x + Math.cos(th) * r.at, a.z + Math.sin(th) * r.at, r.n, r.len, r.w, r.y, r.a * (1 - ramp(rp, 0, r.life)), ramp(rp, 0, r.life), region); }
      this.chips(c, a.x + Math.cos(th) * 1.8, a.z + Math.sin(th) * 1.8, rp, D.debris[i], region, p, i * 11);
    });
  }
}

// DES-029 (team A): with the bloom on, the pillars go back to their DES-028 width; the glow comes from HDR colour instead.
// No post chain (Low tier, ?post=0): the wider / stronger stage gain stays, since nothing blooms there.
export const PUNCH = { w: 2.4, a: 2 }, PUNCH_HDR = { w: 1.2, a: 1 };
/** linear RGB gain into the HDR target (DES-029 par.1): white cores 3.0, violet / lumen 1.8, debris 1.5; the dark ground is never boosted */
export const HDR = { W: 2, VL: 1.6, debris: 1.5 }; // W 3 -> 2: at 3 the ult (5 pillars) was one white wall (the DES-029 fallback step)

/** per-piece masks (team B lean mode: per piece / segment instead of DES-028's per-fragment screen mask): alpha after the
 *  enemy-warning mask and the near-centre cap round the player / a target (<= 0.12, halos 0, hit flashes <= 0.45) */
export function maskAlpha(alpha: number, x: number, z: number, p: { flash?: boolean; halo?: boolean }, inTele: (x: number, z: number) => boolean, centres: readonly (readonly [number, number])[]): number {
  if (inTele(x, z)) return 0;
  let a = alpha;
  for (const c of centres) if ((x - c[0]) ** 2 + (z - c[1]) ** 2 < 0.36) { if (p.halo) return 0; a = Math.min(a, p.flash ? 0.45 : 0.12); }
  return a;
}

// ---------------------------------------------------------------- drawing

let lastStats = { calls: 0, tris: 0, pieces: 0 };
/** QA: what the last frame drew (draw calls of this effect, triangles, pieces) */
export function mageGrandStats(): { calls: number; tris: number; pieces: number } { return { ...lastStats }; }

class TexBatch {
  readonly mesh: Mesh; readonly name: string; n = 0; readonly cap: number;
  private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private geo = new BufferGeometry();
  private o = 0;
  constructor(scene: Scene, name: string, map: Texture, additive: boolean, order: number, maxQuads: number) {
    this.name = name; this.cap = maxQuads;
    this.pos = new Float32Array(maxQuads * 12); this.uv = new Float32Array(maxQuads * 8); this.col = new Float32Array(maxQuads * 16);
    const idx = new Uint16Array(maxQuads * 6);
    for (let i = 0; i < maxQuads; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('uv', new BufferAttribute(this.uv, 2).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setIndex(new BufferAttribute(idx, 1));
    this.geo.setDrawRange(0, 0);
    this.mesh = new Mesh(this.geo, new MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: additive ? AdditiveBlending : NormalBlending, depthTest: true, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false, forceSinglePass: true }));
    this.mesh.name = `mage-grand-${name}`; this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  /** start a quad: false when the pool is full; then four vert() calls (an optional 6th argument sets that corner's own alpha) */
  quad(r: number, g: number, b: number, a: number): boolean {
    if (this.n >= this.cap) return false;
    this.o = 0;
    const k = this.n * 16;
    for (let i = 0; i < 4; i++) { this.col[k + i * 4] = r; this.col[k + i * 4 + 1] = g; this.col[k + i * 4 + 2] = b; this.col[k + i * 4 + 3] = a; }
    this.n++;
    return true;
  }
  vert(x: number, y: number, z: number, u: number, v: number, a?: number) {
    const i = (this.n - 1) * 4 + this.o++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    if (a !== undefined) this.col[i * 4 + 3] = a;
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    const names = ['position', 'uv', 'color'] as const, per = [12, 8, 16];
    names.forEach((nm, j) => { const at = this.geo.attributes[nm] as BufferAttribute; at.clearUpdateRanges(); if (this.n > 0) { at.addUpdateRange(0, this.n * per[j]); at.needsUpdate = true; } });
    this.mesh.visible = this.n > 0;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.removeFromParent(); }
}

const RGB: Record<Hue, [number, number, number]> = (() => { const f = (h: number): [number, number, number] => { const c = new Color(h); return [c.r, c.g, c.b]; }; return { V: f(HUE_HEX.V), L: f(HUE_HEX.L), W: f(HUE_HEX.W), D: f(HUE_HEX.D) }; })();

export function withMageGrandFx(view: View, inner: SeyrinHero, tex: MageGrandTex): SeyrinHero {
  const plan = new MageGrandPlan();
  const scene = view.scene;
  const batches: Record<Layer, TexBatch> = {
    dark: new TexBatch(scene, 'dark', tex.glow, false, 4, 240),
    seal: new TexBatch(scene, 'seal', tex.band, false, 5, 600),
    sealStep: new TexBatch(scene, 'sealStep', tex.step, false, 5, 60),
    band: new TexBatch(scene, 'band', tex.band, true, 6, 1600),
    pillar: new TexBatch(scene, 'pillar', tex.pillar, true, 6, 120),
    glow: new TexBatch(scene, 'glow', tex.glow, true, 6, 60),
    chip: new TexBatch(scene, 'chip', tex.chip, true, 6, 120),
    flash: new TexBatch(scene, 'flash', tex.glow, true, 7, 24),
  };
  const all = Object.values(batches);
  const pieces: Piece[] = [];
  const reducedQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let world: World | null = null, t = 0;
  const camR = { x: 1, y: 0, z: 0 }, camU = { x: 0, y: 1, z: 0 };
  const discs: DarkArea[] = [];
  let hadDark = false;

  const isMage = () => inner.look?.() === 'mage';

  function drawPieces(w: World, o: PlanOpts) {
    const cm = view.camera.matrixWorld.elements;
    let l = Math.hypot(cm[0], cm[1], cm[2]) || 1; camR.x = cm[0] / l; camR.y = cm[1] / l; camR.z = cm[2] / l;
    l = Math.hypot(cm[4], cm[5], cm[6]) || 1; camU.x = cm[4] / l; camU.y = cm[5] / l; camU.z = cm[6] / l;
    const hr = Math.hypot(camR.x, camR.z) || 1, rx = camR.x / hr, rz = camR.z / hr; // horizontal right, for the upright pillars
    const centres: [number, number][] = [[w.player.x, w.player.z]];
    for (const f of plan.recentTargets(t)) { const a = w.actors.find((e) => e.id === f.target); centres.push(a ? [a.x, a.z] : [f.x, f.z]); }
    const tele = w.tele;
    const inTele = (x: number, z: number) => { for (let i = 0; i < tele.length; i++) if (w.insideTele(tele[i], x, z, 0.15)) return true; return false; };
    const hdrOn = !!(view as unknown as { post?: unknown }).post, PN = hdrOn ? PUNCH_HDR : PUNCH, col = [0, 0, 0];
    const shade = (p: Piece, x: number, z: number, flags: { halo?: boolean; flash?: boolean } = p) => Math.min(1, maskAlpha(p.alpha, x, z, flags, inTele, centres));
    const step = TAU / (o.low ? DES.segs.low : DES.segs.medium);
    // D: overlapping dark grounds keep the strongest one (max, not a sum): a weaker disc whose centre lies in a stronger one is skipped
    discs.length = 0;
    for (const p of pieces) if (p.shape.s === 'disc') { const s = p.shape, cone = s.a1 - s.a0 < TAU - 1e-3; discs.push({ x: s.x, z: s.z, R: s.R, a: p.alpha, th: cone ? (s.a0 + s.a1) / 2 : undefined, half: cone ? (s.a1 - s.a0) / 2 : undefined }); }
    discs.sort((p, q) => q.a - p.a);
    const tint = groundDark.patched; // DES-029 par.2: the scene's ground + grass carry the dark, so no plate is drawn
    if (tint) { setGroundDark(discs); hadDark = true; }

    for (const p of pieces) {
      const B = batches[p.layer], c0 = RGB[p.hue], s = p.shape;
      const hg = !hdrOn || p.hue === 'D' ? 1 : p.debris ? HDR.debris : p.hue === 'W' ? HDR.W : HDR.VL;
      col[0] = c0[0] * hg; col[1] = c0[1] * hg; col[2] = c0[2] * hg;
      switch (s.s) {
        case 'arc': {
          const n = Math.max(1, Math.ceil((s.a1 - s.a0) / step - 1e-6)), da = (s.a1 - s.a0) / n, ro = s.r, ri = Math.max(0, s.r - s.w), rm = (ro + ri) / 2;
          let u0 = s.scroll;
          for (let i = 0; i < n; i++) {
            const as = s.a0 + i * da, ae = as + da, am = as + da / 2, u1 = u0 + da * rm;
            const al = shade(p, s.x + Math.cos(am) * rm, s.z + Math.sin(am) * rm);
            if (al > 0.003 && B.quad(col[0], col[1], col[2], al)) {
              B.vert(s.x + Math.cos(as) * ri, s.y, s.z + Math.sin(as) * ri, u0, 1); B.vert(s.x + Math.cos(as) * ro, s.y, s.z + Math.sin(as) * ro, u0, 0);
              B.vert(s.x + Math.cos(ae) * ro, s.y, s.z + Math.sin(ae) * ro, u1, 0); B.vert(s.x + Math.cos(ae) * ri, s.y, s.z + Math.sin(ae) * ri, u1, 1);
            }
            u0 = u1;
          }
          break;
        }
        case 'disc': {
          if (tint) break;
          const me = discs.find((d) => d.x === s.x && d.z === s.z && d.R === s.R && d.a === p.alpha);
          if (discs.some((d) => d !== me && d.a > p.alpha + 1e-6 && Math.hypot(d.x - s.x, d.z - s.z) < d.R)) break;
          const n = Math.max(1, Math.ceil((s.a1 - s.a0) / step - 1e-6)), da = (s.a1 - s.a0) / n, r7 = 0.7 * s.R;
          for (let i = 0; i < n; i++) { // per segment: centre -> 0.7R at full alpha, 0.7R -> R fading to 0 (UV at the glow's opaque middle)
            const as = s.a0 + i * da, ae = as + da, am = as + da / 2;
            const al = shade(p, s.x + Math.cos(am) * s.R * 0.6, s.z + Math.sin(am) * s.R * 0.6);
            if (al <= 0.003) continue;
            const cs = Math.cos(as), ss = Math.sin(as), ce = Math.cos(ae), se = Math.sin(ae);
            if (B.quad(col[0], col[1], col[2], al)) {
              B.vert(s.x, s.y, s.z, 0.5, 0.5); B.vert(s.x + cs * r7, s.y, s.z + ss * r7, 0.5, 0.5); B.vert(s.x + ce * r7, s.y, s.z + se * r7, 0.5, 0.5); B.vert(s.x, s.y, s.z, 0.5, 0.5);
            }
            if (B.quad(col[0], col[1], col[2], al)) {
              B.vert(s.x + cs * r7, s.y, s.z + ss * r7, 0.5, 0.5); B.vert(s.x + cs * s.R, s.y, s.z + ss * s.R, 0.5, 0.5, 0); B.vert(s.x + ce * s.R, s.y, s.z + se * s.R, 0.5, 0.5, 0); B.vert(s.x + ce * r7, s.y, s.z + se * r7, 0.5, 0.5);
            }
          }
          break;
        }
        case 'steps': {
          const h = s.size / 2;
          for (const a of s.angles) {
            const cx = s.x + Math.cos(a) * s.rho, cz = s.z + Math.sin(a) * s.rho, al = shade(p, cx, cz);
            if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) continue;
            const c = Math.cos(a) * h, sn = Math.sin(a) * h; // local x along the angle, local z across it
            B.vert(cx - c + sn, s.y, cz - sn - c, 0, 0); B.vert(cx + c + sn, s.y, cz + sn - c, 1, 0); B.vert(cx + c - sn, s.y, cz + sn + c, 1, 1); B.vert(cx - c - sn, s.y, cz - sn + c, 0, 1);
          }
          break;
        }
        case 'glow': {
          const al = shade(p, s.x, s.z), hw = s.w / 2, hh = s.h / 2;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          B.vert(s.x - camR.x * hw - camU.x * hh, s.y - camR.y * hw - camU.y * hh, s.z - camR.z * hw - camU.z * hh, 0, 0); B.vert(s.x + camR.x * hw - camU.x * hh, s.y + camR.y * hw - camU.y * hh, s.z + camR.z * hw - camU.z * hh, 1, 0);
          B.vert(s.x + camR.x * hw + camU.x * hh, s.y + camR.y * hw + camU.y * hh, s.z + camR.z * hw + camU.z * hh, 1, 1); B.vert(s.x - camR.x * hw + camU.x * hh, s.y - camR.y * hw + camU.y * hh, s.z - camR.z * hw + camU.z * hh, 0, 1);
          break;
        }
        case 'spot': {
          const al = shade(p, s.x, s.z), h = s.size / 2;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          B.vert(s.x - h, s.y, s.z - h, 0, 0); B.vert(s.x + h, s.y, s.z - h, 1, 0); B.vert(s.x + h, s.y, s.z + h, 1, 1); B.vert(s.x - h, s.y, s.z + h, 0, 1);
          break;
        }
        case 'upright': {
          // team B stage gain (ADR-020, for team A's review): at the 47 deg camera in daylight the DES-028 widths read as thin streaks, so the
          // drawn pillar is PUNCH.w times wider and its sheath / halo PUNCH.a times stronger. Heights, timings and the plan's numbers are unchanged.
          const al = Math.min(1, shade(p, s.x, s.z) * (p.layer === 'pillar' ? PN.a : 1)), hw = (s.w * PN.w) / 2;
          if (al <= 0.003 || s.y1 - s.y0 < 0.01 || !B.quad(col[0], col[1], col[2], al)) break;
          if (p.layer === 'pillar') { // pillar texture: u across, v up
            B.vert(s.x - rx * hw, s.y0, s.z - rz * hw, 0, 0); B.vert(s.x + rx * hw, s.y0, s.z + rz * hw, 1, 0); B.vert(s.x + rx * hw, s.y1, s.z + rz * hw, 1, 1); B.vert(s.x - rx * hw, s.y1, s.z - rz * hw, 0, 1);
          } else { // the white core on the band texture turned upright: its gradient (v) runs across, u up
            const uS = s.y1 - s.y0; // the band texture repeats once a metre up the core
            B.vert(s.x - rx * hw, s.y0, s.z - rz * hw, 0, 0); B.vert(s.x + rx * hw, s.y0, s.z + rz * hw, 0, 1); B.vert(s.x + rx * hw, s.y1, s.z + rz * hw, uS, 1); B.vert(s.x - rx * hw, s.y1, s.z - rz * hw, uS, 0);
          }
          break;
        }
        case 'plate': {
          const al = shade(p, s.x, s.z), dx = Math.cos(s.ang) * s.w / 2, dz = Math.sin(s.ang) * s.w / 2;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          B.vert(s.x - dx, s.y0, s.z - dz, s.scroll, 1); B.vert(s.x + dx, s.y0, s.z + dz, s.scroll + s.w, 1); B.vert(s.x + dx, s.y1, s.z + dz, s.scroll + s.w, 0); B.vert(s.x - dx, s.y1, s.z - dz, s.scroll, 0);
          break;
        }
        case 'ray': {
          const cx = Math.cos(s.ang), sz = Math.sin(s.ang), nx = -sz * s.w / 2, nz = cx * s.w / 2, rm = (s.r0 + s.r1) / 2;
          const al = shade(p, s.x + cx * rm, s.z + sz * rm);
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          const x0 = s.x + cx * s.r0, z0 = s.z + sz * s.r0, x1 = s.x + cx * s.r1, z1 = s.z + sz * s.r1;
          B.vert(x0 - nx, s.y, z0 - nz, 0, 0); B.vert(x0 + nx, s.y, z0 + nz, 0, 1); B.vert(x1 + nx, s.y, z1 + nz, 1, 1); B.vert(x1 - nx, s.y, z1 - nz, 1, 0);
          break;
        }
        case 'chip': {
          const al = shade(p, s.x, s.z), c = Math.cos(s.rot), sn = Math.sin(s.rot), hw = s.w / 2, hh = s.h / 2;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          // local x = right*c + up*sn, local y = -right*sn + up*c
          const xx = camR.x * c + camU.x * sn, xy = camR.y * c + camU.y * sn, xz = camR.z * c + camU.z * sn, yx = -camR.x * sn + camU.x * c, yy = -camR.y * sn + camU.y * c, yz = -camR.z * sn + camU.z * c;
          B.vert(s.x - xx * hw - yx * hh, s.y - xy * hw - yy * hh, s.z - xz * hw - yz * hh, 0, 0); B.vert(s.x + xx * hw - yx * hh, s.y + xy * hw - yy * hh, s.z + xz * hw - yz * hh, 1, 0);
          B.vert(s.x + xx * hw + yx * hh, s.y + xy * hw + yy * hh, s.z + xz * hw + yz * hh, 1, 1); B.vert(s.x - xx * hw + yx * hh, s.y - xy * hw + yy * hh, s.z - xz * hw + yz * hh, 0, 1);
          break;
        }
      }
    }
  }
  const before = scene.onBeforeRender;
  scene.onBeforeRender = (...args) => {
    before.apply(scene, args);
    for (const b of all) b.begin();
    pieces.length = 0;
    if (world && isMage()) {
      const reduced = !!reducedQ?.matches, o: PlanOpts = { low: view.q.tier === 'low' || reduced, reduced };
      plan.bolt = (world as unknown as { variant?: { combatClass?: string } }).variant?.combatClass === 'mage';
      plan.collect(t, o, pieces, world.player);
      drawPieces(world, o);
    } else if (hadDark) { setGroundDark([]); hadDark = false; } // (another class's layer may own the tint now)
    let calls = 0, quads = 0;
    for (const b of all) { b.end(); if (b.n > 0) calls++; quads += b.n; }
    lastStats = { calls, tris: quads * 2, pieces: pieces.length };
  };
  addEventListener('pagehide', (e) => { if (e.persisted) return; for (const b of all) b.dispose(); tex.dispose(); });
  (window as unknown as Record<string, unknown>).__mageFx = {
    snapshot: () => ({ ...lastStats, mage: isMage(), t, batches: Object.fromEntries(Object.entries(batches).map(([k, b]) => [k, b.n])), tier: view.q.tier, reduced: !!reducedQ?.matches }),
  };

  const clear = () => { plan.reset(); pieces.length = 0; for (const b of all) { b.begin(); b.end(); } lastStats = { calls: 0, tris: 0, pieces: 0 }; };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w) { world = w; clear(); inner.onRun(w); },
    afterStep(w, events: readonly SimEvent[]) {
      inner.afterStep(w, events);
      plan.observe(events, w.tick - 1);
      if (events.some((e) => e.t === 'respawn')) { pieces.length = 0; for (const b of all) { b.begin(); b.end(); } }
    },
    beforeRender(w, alpha, dt) {
      world = w; t = w.tick - 2 + alpha; // the same render time as ninjaFx.ts
      inner.beforeRender(w, alpha, dt);
    },
  };
}
