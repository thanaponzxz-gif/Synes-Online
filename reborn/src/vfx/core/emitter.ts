// Staggered meteor emitter. ADAPT of Gen-1 src/render/fireUlt.ts rainPlan / rainSpots, rewritten for 2D draw items:
// - every landing spot comes from a hash of (start event visualSeed, wave, index), never from random or the sim RNG;
// - the spot plan is fixed (built for the most meteors any tier may show) so a tier never moves a spot;
// - the WHOLE impact footprint stays inside the event shape (circle, cone, open rune); the last wave's primary lands on the lock;
// - each meteor lands exactly on its wave's pulse tick; its launch differs per meteor (fall delta + jitter) so they are seen one by one.
import type { VfxEvent, VfxShape, Vec2 } from '../../view/dto/vfxEvents';
import { at, fxHash, lerp } from './hash';
import type { MeteorPlan } from './types';

export interface Spot { wave: number; idx: number; x: number; z: number; radius: number; secondary: boolean }

/** true when a disc of `radius` round (x, z) lies fully inside the shape. An open rune has no closed edge: it is bounded by `runeRadius` round its centre. */
export function discInShape(shape: VfxShape, centre: Vec2, facing: Vec2, x: number, z: number, radius: number, runeRadius: number): boolean {
  const dx = x - centre.x, dz = z - centre.z, d = Math.hypot(dx, dz);
  if (shape.kind === 'circle') return d + radius <= shape.radius + 1e-9;
  if (shape.kind === 'rune') return d + radius <= runeRadius + 1e-9;
  // cone: apex at the centre (the caster), along the facing
  if (d < 1e-9 || d + radius > shape.range + 1e-9) return false;
  const fl = Math.hypot(facing.x, facing.z) || 1;
  const cosA = (dx * facing.x + dz * facing.z) / (d * fl);
  if (cosA < shape.cosHalf) return false;
  const half = Math.acos(shape.cosHalf), a = Math.acos(Math.min(1, cosA));
  return d * Math.sin(half - a) + 1e-9 >= radius;
}

/** the fixed spot plan of one action: waves in order, primary first; the last wave's primary is placed first (the lock) */
export function planSpots(start: VfxEvent, m: MeteorPlan): Spot[] {
  const waves = m.pulseOffsets.length;
  const maxCount = (w: number) => Math.max(m.counts.low[w], m.counts.medium[w], m.counts.high[w]);
  const fl = Math.hypot(start.facing.x, start.facing.z) || 1, ux = start.facing.x / fl, uz = start.facing.z / fl;
  const c = start.centre, shape = start.shape;
  const radiusOf = (w: number, idx: number) => at(m.footprint, w) * (idx > 0 ? m.secondaryK : 1);
  const placed: Spot[] = [];
  const spots = new Map<string, Spot>();
  const put = (s: Spot) => { placed.push(s); spots.set(`${s.wave}:${s.idx}`, s); };
  const fits = (x: number, z: number, r: number) => discInShape(shape, c, start.facing, x, z, r, m.runeRadius);

  // the big last primary: on the locked centre (circle), else ahead of the caster along the facing
  const bigW = waves - 1, bigR = radiusOf(bigW, 0);
  let bx = c.x, bz = c.z;
  if (shape.kind !== 'circle') {
    const reach = shape.kind === 'cone' ? shape.range : m.runeRadius;
    const ahead = Math.max(0, Math.min(m.scatter.ahead, reach - bigR));
    bx = c.x + ux * ahead; bz = c.z + uz * ahead;
  }
  put({ wave: bigW, idx: 0, x: bx, z: bz, radius: bigR, secondary: false });

  const faceAng = Math.atan2(uz, ux);
  const half = shape.kind === 'cone' ? Math.acos(shape.cosHalf) * m.scatter.coneK : Math.PI;
  for (let w = 0; w < waves; w++) {
    for (let idx = 0; idx < maxCount(w); idx++) {
      if (spots.has(`${w}:${idx}`)) continue;
      const r = radiusOf(w, idx), n = w * 16 + idx;
      let reach: number;
      if (shape.kind === 'circle') reach = shape.radius - r;
      else if (shape.kind === 'cone') reach = shape.range - r;
      else reach = m.runeRadius - r;
      let best: { x: number; z: number } | null = null, bestScore = -Infinity;
      for (let j = 0; j < m.scatter.tries * 4 && (j < m.scatter.tries || best === null); j++) {
        const h1 = fxHash(start.visualSeed, 2000 + n, j), h2 = fxHash(start.visualSeed, 2100 + n, j);
        let x: number, z: number;
        if (shape.kind === 'cone') {
          const d = lerp(r, Math.max(r, reach), h1), an = faceAng + (2 * h2 - 1) * half;
          x = c.x + Math.cos(an) * d; z = c.z + Math.sin(an) * d;
        } else {
          const rr = Math.max(0, reach) * Math.sqrt(h1), an = h2 * Math.PI * 2;
          x = c.x + Math.cos(an) * rr; z = c.z + Math.sin(an) * rr;
        }
        if (!fits(x, z, r)) continue;
        let gap = Infinity;
        for (const p of placed) gap = Math.min(gap, Math.hypot(x - p.x, z - p.z) - p.radius - r);
        if (gap > bestScore) { bestScore = gap; best = { x, z }; }
      }
      if (best === null) best = { x: bx, z: bz }; // cannot happen for a sane shape; never leave the shape
      put({ wave: w, idx, x: best.x, z: best.z, radius: r, secondary: idx > 0 });
    }
  }
  return [...spots.values()].sort((a, b) => a.wave - b.wave || a.idx - b.idx);
}

export interface Flight { wave: number; idx: number; launch: number; land: number }
export interface Spark { angle: number; speed: number }

/** Fills `out` (no allocation) with the launch / land offsets (ticks from the start event) of meteor `idx` of `wave`.
 *  Lands exactly on the planned pulse; never launches before the start. */
export function flightInto(out: Flight, start: VfxEvent, m: MeteorPlan, wave: number, idx: number): Flight {
  const land = m.pulseOffsets[wave];
  const jit = m.jitter > 0 && idx > 0 ? Math.floor(fxHash(start.visualSeed, 3000 + wave * 16 + idx) * (2 * m.jitter + 1)) - m.jitter : 0;
  const fall = Math.max(2, Math.min(land, at(m.fall, wave) + at(m.fallDelta, idx) + jit));
  out.wave = wave; out.idx = idx; out.launch = land - fall; out.land = land;
  return out;
}
export function flightOf(start: VfxEvent, m: MeteorPlan, wave: number, idx: number): Flight {
  return flightInto({ wave: 0, idx: 0, launch: 0, land: 0 }, start, m, wave, idx);
}

/** Fills `out` (no allocation) with the deterministic spark direction (radians) and speed factor for spark `k` of one landing */
export function sparkInto(out: Spark, seed: number, wave: number, idx: number, k: number): Spark {
  const n = wave * 16 + idx;
  out.angle = fxHash(seed, 4000 + n, k) * Math.PI * 2; out.speed = lerp(0.55, 1, fxHash(seed, 4100 + n, k));
  return out;
}
export function sparkOf(seed: number, wave: number, idx: number, k: number): Spark {
  return sparkInto({ angle: 0, speed: 0 }, seed, wave, idx, k);
}

/** Impact spot for a pulse whose ordinal is outside the plan (wave < 0 or >= waves): never lost, always inside the event shape, drawn from the
 *  start event (seed + shape). Deterministic; falls back to the plan's big primary spot, which is inside the shape by construction. */
export function fallbackSpot(start: VfxEvent, m: MeteorPlan, wave: number, planned: readonly Spot[]): Spot {
  const r = at(m.footprint, wave), c = start.centre, shape = start.shape;
  const reach = shape.kind === 'circle' ? shape.radius - r : shape.kind === 'cone' ? shape.range - r : m.runeRadius - r;
  const fl = Math.hypot(start.facing.x, start.facing.z) || 1, faceAng = Math.atan2(start.facing.z / fl, start.facing.x / fl);
  const half = shape.kind === 'cone' ? Math.acos(shape.cosHalf) * m.scatter.coneK : Math.PI;
  for (let j = 0; j < m.scatter.tries; j++) {
    const h1 = fxHash(start.visualSeed, 5000 + wave, j), h2 = fxHash(start.visualSeed, 5100 + wave, j);
    let x: number, z: number;
    if (shape.kind === 'cone') {
      const d = lerp(r, Math.max(r, reach), h1), an = faceAng + (2 * h2 - 1) * half;
      x = c.x + Math.cos(an) * d; z = c.z + Math.sin(an) * d;
    } else {
      const rr = Math.max(0, reach) * Math.sqrt(h1), an = h2 * Math.PI * 2;
      x = c.x + Math.cos(an) * rr; z = c.z + Math.sin(an) * rr;
    }
    if (discInShape(shape, c, start.facing, x, z, r, m.runeRadius)) return { wave, idx: 0, x, z, radius: r, secondary: false };
  }
  const big = planned.find((s) => s.idx === 0 && s.wave === m.pulseOffsets.length - 1) ?? planned[0];
  return { wave, idx: 0, x: big ? big.x : c.x, z: big ? big.z : c.z, radius: r, secondary: false };
}
