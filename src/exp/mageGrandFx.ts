// DES-026 package B: the mage's grand skill effects ("ชั้นเสียงลูเมน"). A wrapper around a SeyrinHero like ninjaFx.ts: it forwards
// onRun / afterStep / beforeRender / blade / look to the inner hero and draws ONLY while inner.look() === 'mage'.
// Two parts in one file:
//   1. the PLAN (pure: no three.js, no DOM): sim events in, resolved pieces (layer, hue, alpha, shape) out for a render time t.
//      Every tick / radius / width comes from DES-026 §2-§5 or NINJA (tuning.ts); tests/mageGrandFx.test.ts checks it.
//   2. the DRAWING: five pooled dynamic batches (ground-step Normal; band, step, glow, chip Additive) = at most 5 draw calls,
//      refilled each frame in scene.onBeforeRender. renderOrder 5 / 6, depth test on, no depth write: the warning rings (10) win.
// A picture of the sim only (ADR-002): pulse pictures come from real `attack-pulse` events, hit flashes from real `hit` events.
import { CanvasTexture, LinearFilter, NoColorSpace, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Color, Vector3, AdditiveBlending, NormalBlending } from 'three';
import type { Texture, Scene } from 'three';
import { NINJA } from '../../shared/data/tuning.ts';
import type { World, SimEvent, NinjaActionKind } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { getMageGrandStepPolylines } from './mageGrandTextures.ts';

export interface MageGrandTex { step: Texture; band: Texture; glow: Texture; chip: Texture; dispose(): void }

// ---------------------------------------------------------------- the plan (pure)

export type Hue = 'V' | 'L' | 'W';
/** DES-026 §1: the only three colours */
export const HUE_HEX: Readonly<Record<Hue, number>> = { V: 0xa78bfa, L: 0x5cf2e6, W: 0xc6faf6 };
export type Layer = 'ground' | 'band' | 'step' | 'glow' | 'chip';
export type Shape =
  /** a flat ribbon on an arc around (x,z): outer radius r, width w inward, at height y; angles are atan2(z,x); scroll = U offset in turns */
  | { s: 'arc'; x: number; z: number; a0: number; a1: number; r: number; w: number; y: number; scroll: number }
  /** flat copies of the step pattern: centres at distance rho from (x,z) along each angle; square `size` m, turned with the angle */
  | { s: 'steps'; x: number; z: number; angles: number[]; rho: number; size: number; y: number }
  /** the pattern at the staff tip (camera facing), turned by rot */
  | { s: 'tip'; size: number; rot: number }
  /** camera facing gradient quad */
  | { s: 'glow'; x: number; y: number; z: number; w: number; h: number }
  /** an upright strip (turns about Y to face the camera) from y0 to y1 */
  | { s: 'upright'; x: number; z: number; y0: number; y1: number; w: number }
  /** a vertical plate whose width runs along angle `ang`, from y0 to y1 */
  | { s: 'plate'; x: number; z: number; ang: number; w: number; y0: number; y1: number; scroll: number }
  /** a small camera facing rectangle (debris), turned by rot */
  | { s: 'chip'; x: number; y: number; z: number; rot: number; w: number; h: number };
export interface Piece {
  layer: Layer; hue: Hue; alpha: number; shape: Shape; tag: string;
  /** farthest ground distance of the geometry from the action's origin (m), for the "never past the sim's range" check; 0 for flashes / tip */
  reach: number;
  halo?: boolean; flash?: boolean; debris?: boolean;
}
export interface PlanOpts { low: boolean; reduced: boolean }

const PI = Math.PI, TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ramp = (t: number, t0: number, t1: number) => clamp01((t - t0) / (t1 - t0));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const HALF_CONE: Record<string, number> = { attack: 60 * D2R, resonant_knot: Math.acos(NINJA.knot.cosHalf), lumen_loom: Math.acos(NINJA.loom.cosHalf) };
/** DES-026 §5 */
export const CAPS = { debris: 36, flashMedium: 6, flashLow: 3 } as const;
/** the first-class numbers of DES-026 that NINJA does not hold */
export const DES = {
  floorA: 0.22, plateA: 0.36, coreA: 0.85, haloA: 0.14, debrisA: 0.55, edgeA: 0.65, edgeW: 0.06, coreW: 0.12,
  stepSize: 0.65, stepY: 0.035, ringY: 0.18, flashCore: [0.3, 0.5] as const, flashHalo: 0.8, flashY: 0.9, tipRot: 0.01, bandScroll: 0.04,
  combo: { floorA: 0.12, rho: 0.65, widths: [[0.28, 0.14], [0.28, 0.14], [0.42, 0.21]] as const, y: [0.9, 1.1] as const, debris: [3, 3, 6] as const, tip: 0.3, tipA: 0.5 },
  spin: { r0: 1.2, prep: 4, y: [0.65, 1.05] as const, w: [0.3, 0.2] as const, span: 100 * D2R, ringTicks: 3, coreTicks: 2, debris: 6 },
  knot: { dist: [0.8, 1.6, 2.4] as const, y: 0.6, h: 0.9, shrink: 0.5, uv: 0.08, pillars: [[1.0, 0], [2.0, -22.5 * D2R], [2.8, 22.5 * D2R]] as const, pillar: 0.28, sheath: 0.55, h2: 2.4, tipW: 0.3, tip: 0.45, debris: 9, front: 2.5, tipA: 0.65 },
  storm: { castR: 0.7, tip: 0.45, copy: 1.0, copyRho: 3.2, arc: 35 * D2R, arcW: 0.08, rot: 0.006, plate: [0.65, 1.1] as const, plateR: 3.8, plateY: 0.7, fieldA: 0.18, warnA: [0.18, 0.35] as const,
    line: [0.12, 1.4] as const, lineR: 3.0, lineY: [2.3, 0.9] as const, ringA: 0.45, ringW: 0.12, debris: 6 },
  loom: { r0: [1.2, 2.2, 3.6] as const, y0: [0.5, 1.0, 1.5] as const, y1: [0.6, 0.9, 1.2] as const, w: [0.32, 0.32, 0.64] as const, core: [0.12, 0.12, 0.24] as const, halo: [0.7, 0.7, 1.0] as const,
    prepW: 0.32, stepA: 0.5, rStart: 0.8, debris: [6, 6, 12] as const, front: 2.6, tip: 0.6 },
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
    case 'steps': return Math.hypot(s.x - ox, s.z - oz) + s.rho + s.size * Math.SQRT1_2;
    case 'tip': return 0;
    case 'glow': return Math.hypot(s.x - ox, s.z - oz) + Math.max(s.w, s.h) / 2;
    case 'upright': return Math.hypot(s.x - ox, s.z - oz) + s.w / 2;
    case 'plate': { const dx = Math.cos(s.ang) * s.w / 2, dz = Math.sin(s.ang) * s.w / 2; return Math.max(Math.hypot(s.x + dx - ox, s.z + dz - oz), Math.hypot(s.x - dx - ox, s.z - dz - oz)); } // its two ends
    case 'chip': return Math.hypot(s.x - ox, s.z - oz) + Math.max(s.w, s.h) / 2;
  }
}
const wrapPi = (a: number) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };

/** angles of the 6 (Low 3) floor copies; in a cone only those whose whole square stays inside it (DES-026 §2: clip with the size of the pattern) */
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
/** pull a ground point back into the action's own circle / cone (DES-026 §2: clip debris with the move) */
function clampPt(R: Region, x: number, z: number): [number, number] {
  let dx = x - R.ox, dz = z - R.oz, d = Math.hypot(dx, dz);
  if (d < 1e-6) return [x, z];
  if (R.half < PI) {
    const a = Math.atan2(dz, dx), phi = wrapPi(a - R.th), lim = R.half - 0.02;
    if (Math.abs(phi) > lim && d > 0.15) { const a2 = R.th + Math.sign(phi) * lim; dx = Math.cos(a2) * d; dz = Math.sin(a2) * d; }
  }
  const max = R.R - 0.15; // keeps the chip (0.09 m half size) inside the range too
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
          this.acts.set(e.id, { id: e.id, kind: e.kind, step: e.step, start: e.startTick, x: e.x, z: e.z, th: Math.atan2(e.fz, e.fx), cancel: Infinity, pulses: [] });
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

  /** all pieces visible at render time t (sim ticks, interpolated); `from` = where the player is, to pick the nearest flashes / debris */
  collect(t: number, o: PlanOpts, out: Piece[], from: { x: number; z: number } = { x: 0, z: 0 }) {
    const deb: Piece[] = [];
    for (const a of this.acts.values()) {
      const cf = a.cancel === Infinity || t < a.cancel ? 1 : Math.max(0, 1 - (t - a.cancel) / 3);
      if (cf <= 0 || t < a.start) continue;
      const c: Ctx = { t, o, out, deb, tag: a.kind === 'attack' ? `combo${a.step}` : a.kind === 'spin_slash' ? 'spin' : a.kind === 'resonant_knot' ? 'knot' : a.kind === 'chime_storm' ? 'storm' : 'loom', ox: a.x, oz: a.z, cf };
      if (a.kind === 'attack') this.combo(a, c);
      else if (a.kind === 'spin_slash') this.spin(a, c);
      else if (a.kind === 'resonant_knot') this.knot(a, c);
      else if (a.kind === 'chime_storm') this.cast(a, c);
      else this.loom(a, c);
    }
    for (const f of this.fields.values()) {
      const cf = f.end === Infinity || t < f.end ? 1 : Math.max(0, 1 - (t - f.end) / 3);
      if (cf <= 0 || t < f.start) continue;
      this.field(f, { t, o, out, deb, tag: 'storm', ox: f.x, oz: f.z, cf });
    }
    if (!o.low && deb.length) { // §5: at most 36 chips at once, the ones nearest the player first
      deb.sort((p, q) => { const a = p.shape as Extract<Shape, { s: 'chip' }>, b = q.shape as Extract<Shape, { s: 'chip' }>; return Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z); });
      for (let i = 0; i < deb.length && i < CAPS.debris; i++) out.push(deb[i]);
    }
    // hit flashes: the latest per target, the nearest to the player first, then by id
    const latest = new Map<number, FlashRec>();
    for (const f of this.flashes) { const p = latest.get(f.target); if (!p || f.at >= p.at) latest.set(f.target, f); }
    const live = [...latest.values()].filter((f) => t >= f.at && t - f.at < 3)
      .sort((p, q) => Math.hypot(p.x - from.x, p.z - from.z) - Math.hypot(q.x - from.x, q.z - from.z) || p.target - q.target)
      .slice(0, o.low ? CAPS.flashLow : CAPS.flashMedium);
    for (const f of live) {
      const k = 1 - (t - f.at) / 3;
      out.push({ layer: 'glow', hue: 'W', alpha: DES.coreA * k, shape: { s: 'glow', x: f.x, y: DES.flashY, z: f.z, w: DES.flashCore[0], h: DES.flashCore[1] }, tag: 'flash', reach: 0, flash: true });
      if (!o.low) out.push({ layer: 'glow', hue: 'L', alpha: DES.haloA * k, shape: { s: 'glow', x: f.x, y: DES.flashY, z: f.z, w: DES.flashHalo, h: DES.flashHalo }, tag: 'flash', reach: 0, flash: true, halo: true });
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
  /** a violet band with its lumen edge (0.06 m, α0.65, inside the band's width, on the outer side); `fk` = the band's own fade 0..1 */
  private band(c: Ctx, x: number, z: number, a0: number, a1: number, r: number, w: number, y: number, bodyA: number, fk: number, scroll: number, opts?: { halo?: boolean }) {
    if (a1 - a0 < 1e-4 || fk <= 0) return;
    this.emit(c, 'band', 'V', bodyA * fk, { s: 'arc', x, z, a0, a1, r, w, y, scroll }, opts);
    this.emit(c, 'band', 'L', DES.edgeA * fk, { s: 'arc', x, z, a0, a1, r, w: Math.min(DES.edgeW, w), y: y + 0.003, scroll });
  }
  private core(c: Ctx, x: number, z: number, a0: number, a1: number, r: number, w: number, y: number, a: number, scroll = 0) {
    this.emit(c, 'band', 'W', a, { s: 'arc', x, z, a0, a1, r, w, y: y + 0.006, scroll });
  }
  private tip(c: Ctx, size: number, a: number, rel: number) {
    this.emit(c, 'step', 'L', a, { s: 'tip', size, rot: c.o.reduced ? 0 : DES.tipRot * rel });
  }
  /** debris (§2): i = 0..N-1, angle 137.5 i deg, r = 0.2 + 0.15 (i mod 4), y = 0.7 + 0.12 (i mod 3); drifts 0.35 m out and 0.45 m up over 6 ticks */
  private chips(c: Ctx, sx: number, sz: number, rp: number, n: number, i0: number, R: Region) {
    if (c.o.low || rp < 0 || rp >= 6) return;
    const k = rp / 6;
    for (let j = 0; j < n; j++) {
      const i = i0 + j, a = 137.5 * D2R * i, r0 = 0.2 + 0.15 * (i % 4) + 0.35 * k;
      const [x, z] = clampPt(R, sx + Math.cos(a) * r0, sz + Math.sin(a) * r0);
      this.emit(c, 'chip', 'L', DES.debrisA * (1 - k), { s: 'chip', x, y: 0.7 + 0.12 * (i % 3) + 0.45 * k, z, rot: a + (c.o.reduced ? 0 : 0.12 * rp), w: 0.06, h: 0.18 }, { debris: true });
    }
  }
  private floor(c: Ctx, hue: Hue, alpha: number, x: number, z: number, angles: number[], rho: number, size: number) {
    if (angles.length) this.emit(c, 'ground', hue, alpha, { s: 'steps', x, z, angles, rho, size, y: DES.stepY });
  }
  /** the cone's lumen rim (0.06 m) on its outer radius; α follows the floor's (x3, at most 0.65) so the area stays readable */
  private rim(c: Ctx, x: number, z: number, th: number, half: number, R: number, floorA: number) {
    this.emit(c, 'band', 'L', Math.min(DES.edgeA, floorA * 3), { s: 'arc', x, z, a0: th - half, a1: th + half, r: R, w: DES.edgeW, y: DES.stepY + 0.004, scroll: 0 });
  }

  // ---- combo: three swings of the sound sheet
  private combo(a: Act, c: Ctx) {
    const st = NINJA.combo.steps[a.step];
    if (!st) return;
    const h = st.hit, R = st.range, half = HALF_CONE.attack, rel = c.t - a.start, th = a.th, D = DES.combo;
    if (rel >= h + 6) return;
    const fade = 1 - ramp(rel, h, h + 3);
    if (rel < h + 3) {
      const fA = D.floorA * ramp(rel, 0, h - 2) * fade;
      this.floor(c, 'L', fA, a.x, a.z, stepAngles(c.o, th, D.rho, DES.stepSize, { th, half }), D.rho, DES.stepSize);
      this.rim(c, a.x, a.z, th, half, R, fA);
      if (rel < h) this.tip(c, D.tip, D.tipA * ramp(rel, 0, h - 2) * (1 - ramp(rel, h - 2, h)), rel);
      if (rel >= h - 2) { // the release: the bands open from one side of the cone to the other in 2 ticks (the second swing goes back)
        const sign = a.step === 1 ? -1 : 1, from = th - sign * half, head = from + sign * 2 * half * ramp(rel, h - 2, h);
        const a0 = Math.min(from, head), a1 = Math.max(from, head), w = D.widths[a.step], sc = c.o.reduced ? 0 : DES.bandScroll * rel;
        this.band(c, a.x, a.z, a0, a1, R, w[0], D.y[0], DES.plateA, fade, sc);
        if (!c.o.low) this.band(c, a.x, a.z, a0, a1, R, w[1], D.y[1], DES.plateA, fade, sc);
      }
    }
    const p = a.pulses[0];
    if (p !== undefined) {
      const rp = c.t - p;
      if (rp >= 0 && rp < 3) this.core(c, a.x, a.z, th - half, th + half, R, DES.coreW, D.y[0], DES.coreA * (1 - rp / 3));
      this.chips(c, a.x, a.z, rp, D.debris[a.step], 0, { ox: a.x, oz: a.z, R, th, half });
    }
  }

  // ---- slot 1 spin_slash: the paired sound sheets
  private spinBand(a: Act, i: number, rel: number, o: PlanOpts) {
    const r = lerp(DES.spin.r0, NINJA.spin.radius, ramp(rel, 0, DES.spin.prep));
    const c = a.th + i * PI + (o.reduced ? 0 : (TAU / NINJA.spin.end) * Math.max(0, rel)), hs = DES.spin.span / 2;
    return { r, a0: c - hs, a1: c + hs };
  }
  private spin(a: Act, c: Ctx) {
    const rel = c.t - a.start, D = DES.spin, R = NINJA.spin.radius, end = NINJA.spin.end;
    if (rel >= end) return;
    const fade = 1 - ramp(rel, 12, end), prep = ramp(rel, 0, D.prep), r = lerp(D.r0, R, prep);
    const bodyK = prep * fade, size = DES.stepSize;
    this.floor(c, 'L', DES.floorA * bodyK, a.x, a.z, stepAngles(c.o, a.th, r - size * Math.SQRT1_2, size), r - size * Math.SQRT1_2, size);
    const nb = c.o.low ? 1 : 2;
    for (let i = 0; i < nb; i++) {
      const b = this.spinBand(a, i, rel, c.o);
      this.band(c, a.x, a.z, b.a0, b.a1, b.r, D.w[i], D.y[i], DES.plateA, bodyK, c.o.reduced ? 0 : DES.bandScroll * rel);
    }
    NINJA.spin.hits.forEach((_, idx) => {
      const p = a.pulses[idx];
      if (p === undefined) return;
      const rp = c.t - p;
      if (rp >= 0 && rp < D.ringTicks) { const k = rp / D.ringTicks; this.emit(c, 'band', 'L', 0.65 * (1 - k), { s: 'arc', x: a.x, z: a.z, a0: 0, a1: TAU, r: lerp(D.r0, R, k), w: DES.coreW, y: DES.ringY, scroll: 0 }); }
      if (rp >= 0 && rp < D.coreTicks) for (let i = 0; i < nb; i++) { const b = this.spinBand(a, i, rel, c.o); this.core(c, a.x, a.z, b.a0, b.a1, b.r, DES.coreW, D.y[i], DES.coreA * (1 - rp / D.coreTicks)); }
      this.chips(c, a.x, a.z, rp, D.debris, 0, { ox: a.x, oz: a.z, R, th: 0, half: PI });
    });
  }

  // ---- slot 2 resonant_knot: the compressed sound column
  private knot(a: Act, c: Ctx) {
    const rel = c.t - a.start, D = DES.knot, R = NINJA.knot.range, half = HALF_CONE.resonant_knot, hit = NINJA.knot.hit, th = a.th;
    if (rel >= 22) return;
    const fx = Math.cos(th), fz = Math.sin(th);
    const fl = ramp(rel, 0, hit) * (1 - ramp(rel, hit, 22));
    this.floor(c, 'L', DES.floorA * fl, a.x, a.z, stepAngles(c.o, th, R - DES.stepSize * Math.SQRT1_2, DES.stepSize, { th, half }), R - DES.stepSize * Math.SQRT1_2, DES.stepSize);
    this.rim(c, a.x, a.z, th, half, R, DES.floorA * fl);
    if (rel < hit) {
      this.tip(c, D.tip, 0.65 * ramp(rel, 0, hit), rel);
      const k = ramp(rel, 0, hit);
      D.dist.forEach((d, i) => {
        if (c.o.low && i !== 1) return; // Low keeps one plate
        const w = d * (1 - D.shrink * ramp(rel, 12, hit)), sc = c.o.reduced ? 0 : D.uv * Math.max(0, rel - 12);
        const x = a.x + fx * d, z = a.z + fz * d;
        this.emit(c, 'band', 'V', DES.plateA * k, { s: 'plate', x, z, ang: th + PI / 2, w, y0: D.y, y1: D.y + D.h, scroll: 0 });
        this.emit(c, 'band', 'L', DES.edgeA * k, { s: 'plate', x, z, ang: th + PI / 2, w, y0: D.y + D.h - DES.edgeW, y1: D.y + D.h, scroll: sc });
      });
    }
    const p = a.pulses[0];
    if (p !== undefined) {
      const rp = c.t - p, fd = 1 - ramp(rp, 2, 6), grow = ramp(rp, 0, 2);
      if (rp >= 0 && rp < 6) {
        for (const [d, phi] of D.pillars) {
          const x = a.x + Math.cos(th + phi) * d, z = a.z + Math.sin(th + phi) * d;
          this.emit(c, 'chip', 'V', DES.plateA * fd, { s: 'upright', x, z, y0: 0, y1: D.h2 * grow, w: D.sheath });
          this.emit(c, 'chip', 'W', DES.coreA * fd, { s: 'upright', x, z, y0: 0, y1: D.h2 * grow, w: D.pillar });
        }
        this.emit(c, 'band', 'L', D.tipA * fd, { s: 'arc', x: a.x, z: a.z, a0: th - half, a1: th + half, r: R, w: D.tipW, y: 0.9, scroll: 0 });
      }
      this.chips(c, a.x + fx * D.front, a.z + fz * D.front, rp, D.debris, 0, { ox: a.x, oz: a.z, R, th, half });
    }
  }

  // ---- slot 3 chime_storm: the cast (from the action) ...
  private cast(a: Act, c: Ctx) {
    const rel = c.t - a.start, D = DES.storm, sp = NINJA.storm.spawnTick, end = sp + 8;
    if (rel >= end) return;
    const k = ramp(rel, 0, sp) * (1 - ramp(rel, sp, end));
    this.floor(c, 'L', DES.floorA * k, a.x, a.z, stepAngles(c.o, a.th, D.castR, DES.stepSize), D.castR, DES.stepSize);
    this.tip(c, D.tip, 0.65 * k, rel);
  }
  // ... and the field (from field-spawn: it stays where it was cast)
  private field(f: Field, c: Ctx) {
    const u = c.t - f.start, D = DES.storm, life = NINJA.storm.life, fk = 1 - ramp(u, life - 9, life);
    if (u >= life) return;
    const rot = c.o.reduced ? 0 : D.rot * u, n = c.o.low ? 3 : 6, base = 0;
    this.floor(c, 'L', D.fieldA * fk, f.x, f.z, stepAngles(c.o, base, D.copyRho, D.copy, undefined, rot), D.copyRho, D.copy);
    for (let i = 0; i < n; i++) { // six (Low three) arcs of 35 deg; the outer edge stays on the sim's radius
      const a0 = (i * TAU) / n + rot;
      this.emit(c, 'band', 'L', D.fieldA * fk, { s: 'arc', x: f.x, z: f.z, a0, a1: a0 + D.arc, r: f.r, w: D.arcW, y: DES.stepY + 0.004, scroll: 0 });
    }
    const plates = (hue: Hue, alpha: number, edge: boolean) => {
      for (let i = 0; i < 6; i++) {
        const a = i * 60 * D2R + rot, x = f.x + Math.cos(a) * D.plateR, z = f.z + Math.sin(a) * D.plateR;
        this.emit(c, 'band', hue, alpha, { s: 'plate', x, z, ang: a + PI / 2, w: D.plate[0], y0: D.plateY, y1: D.plateY + D.plate[1], scroll: 0 });
        if (edge) this.emit(c, 'band', 'L', DES.edgeA * (alpha / DES.plateA), { s: 'plate', x, z, ang: a + PI / 2, w: D.plate[0], y0: D.plateY + D.plate[1] - DES.edgeW, y1: D.plateY + D.plate[1], scroll: 0 });
      }
    };
    if (!c.o.low) plates('V', D.fieldA * fk, true);
    const { firstPulse, every, pulses } = NINJA.storm;
    for (let k = 0; k < pulses; k++) {
      const p = f.start + firstPulse + k * every, real = f.pulses[k];
      if (!c.o.low && c.t >= p - 3 && c.t < p && real === undefined) plates('L', lerp(D.warnA[0], D.warnA[1], ramp(c.t, p - 3, p)) * fk, false); // the warning before a pulse
      if (real === undefined) continue;
      const rp = c.t - real;
      if (rp < 0 || rp >= 6) continue;
      const fall = 1 - ramp(rp, 2, 4);
      if (rp < 4) {
        for (let i = 0; i < 6; i++) {
          const a = (i * 60 + (17 * k)) * D2R, x = f.x + Math.cos(a) * D.lineR, z = f.z + Math.sin(a) * D.lineR, yc = lerp(D.lineY[0], D.lineY[1], ramp(rp, 0, 2));
          this.emit(c, 'chip', 'W', DES.coreA * fall, { s: 'upright', x, z, y0: yc - D.line[1] / 2, y1: yc + D.line[1] / 2, w: D.line[0] });
        }
        const kr = rp / 4;
        this.emit(c, 'band', 'L', D.ringA * (1 - kr), { s: 'arc', x: f.x, z: f.z, a0: 0, a1: TAU, r: lerp(1.2, f.r, kr), w: D.ringW, y: DES.ringY, scroll: 0 });
      }
      for (let i = 0; i < 6; i++) { // one chip per falling line
        const a = (i * 60 + 17 * k) * D2R;
        this.chips(c, f.x + Math.cos(a) * D.lineR, f.z + Math.sin(a) * D.lineR, rp, 1, i, { ox: f.x, oz: f.z, R: f.r, th: 0, half: PI });
      }
    }
  }

  // ---- ultimate lumen_loom: the interwoven sound sheets
  private loom(a: Act, c: Ctx) {
    const rel = c.t - a.start, D = DES.loom, R = NINJA.loom.range, half = HALF_CONE.lumen_loom, hits = NINJA.loom.hits, th = a.th;
    if (rel >= 29) return;
    const prep = hits[0] - 2, fk = ramp(rel, 0, prep) * (1 - ramp(rel, 21, 29));
    if (rel < 29) {
      this.floor(c, 'L', DES.floorA * fk, a.x, a.z, stepAngles(c.o, th, R - DES.stepSize * Math.SQRT1_2, DES.stepSize, { th, half }), R - DES.stepSize * Math.SQRT1_2, DES.stepSize);
      this.rim(c, a.x, a.z, th, half, R, DES.floorA * fk);
    }
    if (rel < hits[0] + 3) this.tip(c, D.tip, 0.65 * ramp(rel, 0, prep) * (1 - ramp(rel, hits[0], hits[0] + 3)), rel);
    if (rel < hits[0] && !c.o.low) { // the three prep sheets line up on the far edge, then give way to the first pulse at t9
      const k = ramp(rel, 0, prep) * (1 - ramp(rel, prep, hits[0])), sl = ramp(rel, prep, hits[0]);
      for (let i = 0; i < 3; i++) {
        const r = lerp(D.r0[i], R, sl), y = lerp(D.y0[i], D.y1[i], sl);
        this.band(c, a.x, a.z, th - half, th + half, r, D.prepW, y, DES.plateA, k, 0);
        if (rel >= prep) this.emit(c, 'step', 'L', D.stepA * (1 - sl), { s: 'steps', x: a.x, z: a.z, angles: [th], rho: r - DES.stepSize * Math.SQRT1_2, size: DES.stepSize, y: y + 0.01 });
      }
    }
    hits.forEach((_, i) => {
      const p = a.pulses[i];
      if (p === undefined) return;
      const rp = c.t - p;
      if (rp < 0 || rp >= 5) return;
      const k = 1 - ramp(rp, 2, 5), r = lerp(D.rStart, R, ramp(rp, 0, 2)), y = D.y1[i];
      this.band(c, a.x, a.z, th - half, th + half, r, D.w[i], y, DES.plateA, k, c.o.reduced ? 0 : DES.bandScroll * rp);
      this.core(c, a.x, a.z, th - half, th + half, r, D.core[i], y, DES.coreA * k);
      if (!c.o.low) { const hr = Math.max(0, r - D.halo[i] / 2); this.emit(c, 'glow', 'L', DES.haloA * k, { s: 'glow', x: a.x + Math.cos(th) * hr, y, z: a.z + Math.sin(th) * hr, w: D.halo[i], h: D.halo[i] }, { halo: true }); }
    });
    hits.forEach((_, i) => { const p = a.pulses[i]; if (p !== undefined) this.chips(c, a.x + Math.cos(th) * D.front, a.z + Math.sin(th) * D.front, c.t - p, D.debris[i], 0, { ox: a.x, oz: a.z, R, th, half }); });
  }
}

/** world-space masks of DES-026 §4 (done here instead of in screen space): alpha after the enemy-warning mask and the near-centre cap */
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
    this.mesh = new Mesh(this.geo, new MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: additive ? AdditiveBlending : NormalBlending, depthTest: true, depthWrite: false, side: DoubleSide, fog: false, forceSinglePass: true }));
    this.mesh.name = `mage-grand-${name}`; this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  /** start a quad: false when the pool is full; then four vert() calls */
  quad(r: number, g: number, b: number, a: number): boolean {
    if (this.n >= this.cap) return false;
    this.o = 0;
    const k = this.n * 16;
    for (let i = 0; i < 4; i++) { this.col[k + i * 4] = r; this.col[k + i * 4 + 1] = g; this.col[k + i * 4 + 2] = b; this.col[k + i * 4 + 3] = a; }
    this.n++;
    return true;
  }
  vert(x: number, y: number, z: number, u: number, v: number) {
    const i = (this.n - 1) * 4 + this.o++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    const names = ['position', 'uv', 'color'] as const, per = [12, 8, 16];
    names.forEach((nm, j) => { const at = this.geo.attributes[nm] as BufferAttribute; at.clearUpdateRanges(); if (this.n > 0) { at.addUpdateRange(0, this.n * per[j]); at.needsUpdate = true; } });
    this.mesh.visible = this.n > 0;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.removeFromParent(); }
}

const RGB: Record<Hue, [number, number, number]> = (() => { const f = (h: number): [number, number, number] => { const c = new Color(h); return [c.r, c.g, c.b]; }; return { V: f(HUE_HEX.V), L: f(HUE_HEX.L), W: f(HUE_HEX.W) }; })();

/** Stage gain (team B after the first in-game shots, 2026-12-03: at DES-026's alphas the effect could hardly be seen on the bright
 *  meadow from the high camera; for team A's review). Applied when drawing only: the plan keeps DES-026's numbers. Alphas are
 *  multiplied (and clamped to 1), widths grow inward so no edge passes the sim's range, and a dark violet pool (the V hue darkened,
 *  normal blending) lies under each effect so the additive light has something to shine against. ?magegain=1 on the page = DES-026 as written */
export const STAGE = { alpha: 2.8, ground: 3.2, width: 2.6, glow: 3.4, chip: 2.4, upright: 4, step: 1.5, pool: 0.62, poolDark: 0.14, poolSize: 2.7, seal: 0.85, sealTurn: 0.012 };

/** the seal: a filled circle of rings, ticks and six copies of the mage's step pattern, drawn by code (white on clear), laid on the
 *  ground under the two all-round effects (the spin and the storm field) and turned slowly. Team B stage layer, for team A's review */
function makeSealTexture(): CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, m = S / 2;
  const fill = g.createRadialGradient(m, m, 0, m, m, m);
  fill.addColorStop(0, 'rgba(255,255,255,0.30)'); fill.addColorStop(0.55, 'rgba(255,255,255,0.12)'); fill.addColorStop(0.92, 'rgba(255,255,255,0.20)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill; g.beginPath(); g.arc(m, m, m - 2, 0, TAU); g.fill();
  g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [r, w] of [[0.94, 9], [0.86, 3], [0.6, 5], [0.3, 3]] as const) { g.lineWidth = w; g.beginPath(); g.arc(m, m, m * r, 0, TAU); g.stroke(); }
  g.lineWidth = 4;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r0 = m * (i % 2 ? 0.88 : 0.62), r1 = m * 0.93; g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); g.lineTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); g.stroke(); }
  const lines = getMageGrandStepPolylines();
  for (let i = 0; i < 6; i++) { // the step pattern (256 px art) at 0.42 scale, six times round the middle ring
    g.save(); g.translate(m, m); g.rotate((i / 6) * TAU); g.translate(m * 0.45, 0); g.rotate(Math.PI / 2); g.scale(0.42, 0.42); g.translate(-112, -128); g.lineWidth = 16;
    for (const p of lines) { g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke(); }
    g.restore();
  }
  const t = new CanvasTexture(c); t.name = 'fx_mage_seal_v01'; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace;
  return t;
}

export function withMageGrandFx(view: View, inner: SeyrinHero, tex: MageGrandTex): SeyrinHero {
  const plan = new MageGrandPlan();
  const scene = view.scene;
  const batches = {
    ground: new TexBatch(scene, 'ground', tex.step, false, 5, 160),
    band: new TexBatch(scene, 'band', tex.band, true, 6, 900),
    step: new TexBatch(scene, 'step', tex.step, true, 6, 120),
    glow: new TexBatch(scene, 'glow', tex.glow, true, 6, 80),
    chip: new TexBatch(scene, 'chip', tex.chip, true, 6, 200),
  };
  const pool = new TexBatch(scene, 'pool', tex.glow, false, 4, 12), sealTex = makeSealTexture(), seal = new TexBatch(scene, 'seal', sealTex, true, 5, 12);
  const all = [pool, seal, ...Object.values(batches)];
  const raw = typeof location !== 'undefined' && new URLSearchParams(location.search).get('magegain') === '1';
  const G = raw ? { alpha: 1, ground: 1, width: 1, glow: 1, chip: 1, upright: 1, step: 1, pool: 0, poolDark: 0, poolSize: 0, seal: 0, sealTurn: 0 } : STAGE;
  const pieces: Piece[] = [];
  const reducedQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let world: World | null = null, t = 0;
  const tipV = new Vector3();
  let camR = new Vector3(1, 0, 0), camU = new Vector3(0, 1, 0);

  const isMage = () => inner.look?.() === 'mage';

  function drawPieces(w: World, o: PlanOpts) {
    const cm = view.camera.matrixWorld.elements;
    camR.set(cm[0], cm[1], cm[2]).normalize(); camU.set(cm[4], cm[5], cm[6]).normalize();
    const hr = Math.hypot(camR.x, camR.z) || 1, rx = camR.x / hr, rz = camR.z / hr; // horizontal right, for upright strips
    const centres: [number, number][] = [[w.player.x, w.player.z]];
    for (const f of plan.recentTargets(t)) { const a = w.actors.find((e) => e.id === f.target); centres.push(a ? [a.x, a.z] : [f.x, f.z]); }
    const tele = w.tele;
    const inTele = (x: number, z: number) => { for (let i = 0; i < tele.length; i++) if (w.insideTele(tele[i], x, z, 0.15)) return true; return false; };
    const shade = (p: Piece, x: number, z: number) => Math.min(1, maskAlpha(p.alpha, x, z, p, inTele, centres) * (p.layer === 'ground' ? G.ground : G.alpha));
    // the dark pool: one soft disc per effect on screen, as wide as its widest arc, as strong as its strongest piece
    if (G.pool > 0) {
      const pools = new Map<string, { x: number; z: number; r: number; a: number }>();
      for (const p of pieces) {
        if (p.flash || p.debris) continue;
        let q = pools.get(p.tag);
        if (p.shape.s === 'arc') { if (!q) pools.set(p.tag, q = { x: p.shape.x, z: p.shape.z, r: 0, a: 0 }); if (p.shape.r > q.r) { q.r = p.shape.r; q.x = p.shape.x; q.z = p.shape.z; } }
        if (q) q.a = Math.max(q.a, Math.min(1, p.alpha * 3));
      }
      const v = RGB.V, d = G.poolDark;
      for (const q of pools.values()) {
        const h = (q.r * G.poolSize) / 2, al = q.a * G.pool; // the enemy rings draw over this (renderOrder 10, no depth test)
        if (al <= 0.003 || q.r <= 0 || !pool.quad(v[0] * d, v[1] * d, v[2] * d, al)) continue;
        pool.vert(q.x - h, 0.03, q.z - h, 0, 0); pool.vert(q.x + h, 0.03, q.z - h, 1, 0); pool.vert(q.x + h, 0.03, q.z + h, 1, 1); pool.vert(q.x - h, 0.03, q.z + h, 0, 1);
      }
      for (const [tag, q] of pools) { // the seal, violet under lumen, only where the hit area is a full circle
        if ((tag !== 'spin' && tag !== 'storm') || q.r <= 0) continue;
        const turn = o.reduced ? 0 : t * G.sealTurn * (tag === 'spin' ? 6 : 1);
        for (const [hue, k, dir] of [['V', 1, 1], ['L', 0.82, -1]] as const) {
          const al = Math.min(1, q.a * G.seal * (hue === 'V' ? 1 : 0.7)), r = q.r * k, cs = Math.cos(turn * dir) * r, sn = Math.sin(turn * dir) * r, col = RGB[hue];
          if (al <= 0.003 || !seal.quad(col[0], col[1], col[2], al)) continue;
          seal.vert(q.x - cs + sn, 0.05, q.z - sn - cs, 0, 0); seal.vert(q.x + cs + sn, 0.05, q.z + sn - cs, 1, 0); seal.vert(q.x + cs - sn, 0.05, q.z + sn + cs, 1, 1); seal.vert(q.x - cs - sn, 0.05, q.z - sn + cs, 0, 1);
        }
      }
    }
    const segsPer = o.low ? 12 : 24, step = TAU / segsPer;
    const sockets = inner.blade?.();

    for (const p of pieces) {
      const B = batches[p.layer], col = RGB[p.hue], s = p.shape;
      switch (s.s) {
        case 'arc': {
          const n = Math.max(1, Math.ceil((s.a1 - s.a0) / step - 1e-6)), da = (s.a1 - s.a0) / n, ro = s.r, ri = Math.max(0, s.r - s.w * G.width), rm = (ro + ri) / 2;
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
        case 'steps': {
          const h = (s.size * G.step) / 2;
          for (const a of s.angles) {
            const cx = s.x + Math.cos(a) * s.rho, cz = s.z + Math.sin(a) * s.rho, al = shade(p, cx, cz);
            if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) continue;
            const c = Math.cos(a) * h, sn = Math.sin(a) * h; // local x along the angle, local z across it
            B.vert(cx - c + sn, s.y, cz - sn - c, 0, 0); B.vert(cx + c + sn, s.y, cz + sn - c, 1, 0); B.vert(cx + c - sn, s.y, cz + sn + c, 1, 1); B.vert(cx - c - sn, s.y, cz - sn + c, 0, 1);
          }
          break;
        }
        case 'tip': {
          if (!sockets) break;
          sockets[1].getWorldPosition(tipV);
          const al = shade(p, tipV.x, tipV.z), h = (s.size * G.glow) / 2, c = Math.cos(s.rot) * h, sn = Math.sin(s.rot) * h;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          const ax = camR.x * c + camU.x * sn, ay = camR.y * c + camU.y * sn, az = camR.z * c + camU.z * sn, bx = -camR.x * sn + camU.x * c, by = -camR.y * sn + camU.y * c, bz = -camR.z * sn + camU.z * c;
          B.vert(tipV.x - ax - bx, tipV.y - ay - by, tipV.z - az - bz, 0, 0); B.vert(tipV.x + ax - bx, tipV.y + ay - by, tipV.z + az - bz, 1, 0);
          B.vert(tipV.x + ax + bx, tipV.y + ay + by, tipV.z + az + bz, 1, 1); B.vert(tipV.x - ax + bx, tipV.y - ay + by, tipV.z - az + bz, 0, 1);
          break;
        }
        case 'glow': {
          const al = shade(p, s.x, s.z), hw = (s.w * G.glow) / 2, hh = (s.h * G.glow) / 2;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          B.vert(s.x - camR.x * hw - camU.x * hh, s.y - camR.y * hw - camU.y * hh, s.z - camR.z * hw - camU.z * hh, 0, 0); B.vert(s.x + camR.x * hw - camU.x * hh, s.y + camR.y * hw - camU.y * hh, s.z + camR.z * hw - camU.z * hh, 1, 0);
          B.vert(s.x + camR.x * hw + camU.x * hh, s.y + camR.y * hw + camU.y * hh, s.z + camR.z * hw + camU.z * hh, 1, 1); B.vert(s.x - camR.x * hw + camU.x * hh, s.y - camR.y * hw + camU.y * hh, s.z - camR.z * hw + camU.z * hh, 0, 1);
          break;
        }
        case 'upright': {
          const al = shade(p, s.x, s.z), hw = (s.w * G.upright) / 2;
          if (al <= 0.003 || s.y1 - s.y0 < 0.01 || !B.quad(col[0], col[1], col[2], al)) break;
          B.vert(s.x - rx * hw, s.y0, s.z - rz * hw, 0, 0); B.vert(s.x + rx * hw, s.y0, s.z + rz * hw, 1, 0); B.vert(s.x + rx * hw, s.y1, s.z + rz * hw, 1, 1); B.vert(s.x - rx * hw, s.y1, s.z - rz * hw, 0, 1);
          break;
        }
        case 'plate': {
          const al = shade(p, s.x, s.z), dx = Math.cos(s.ang) * s.w / 2, dz = Math.sin(s.ang) * s.w / 2;
          if (al <= 0.003 || !B.quad(col[0], col[1], col[2], al)) break;
          B.vert(s.x - dx, s.y0, s.z - dz, s.scroll, 1); B.vert(s.x + dx, s.y0, s.z + dz, s.scroll + s.w, 1); B.vert(s.x + dx, s.y1, s.z + dz, s.scroll + s.w, 0); B.vert(s.x - dx, s.y1, s.z - dz, s.scroll, 0);
          break;
        }
        case 'chip': {
          const al = shade(p, s.x, s.z), c = Math.cos(s.rot), sn = Math.sin(s.rot), hw = (s.w * G.chip) / 2, hh = (s.h * G.chip) / 2;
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
      plan.collect(t, o, pieces, world.player);
      drawPieces(world, o);
    }
    let calls = 0, quads = 0;
    for (const b of all) { b.end(); if (b.n > 0) calls++; quads += b.n; }
    lastStats = { calls, tris: quads * 2, pieces: pieces.length };
  };
  addEventListener('pagehide', () => { for (const b of all) b.dispose(); sealTex.dispose(); });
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
