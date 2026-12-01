// P-AB "Prismatic Flow" v2 prototype: the composed effects, engine-free (fxV2Prims.ts shapes + fxV2Lib.ts layers). Used by the
// in-game layer (fxV2Core.ts, `?fx=v2`) and by the preview scene (vfxLab.ts, `?vfxlab=1`). Working names, NOT approved designs.
// REQ-016 build style of every effect here: style 3 (geometry + Kenney CC0 atlas sprites, one batch); `style 1` (geometry only)
// is the same code with the atlas off (V2Sink.tex = false). Team A picks (REQ-016 is still open).
// Every number here is "ค่าทดลอง รอทีม A" unless a comment cites a design value. Times are sim ticks (30 Hz). Nothing reads a clock,
// Math.random or the sim: a picture of (parameters, age) only.
import {
  PAL, prism, hash01, sat, easeOut, star, glow, mote, streak, shard, petal, ring, disc, polar, crescent, crescentRim, arcPoint, hoop, quad,
  sprite, spritePlane, spriteStreak, spriteGround,
  type RGB, type V2Sink, type V2Cam,
} from './fxV2Prims.ts';
import { LIB, emit, pulse, type Timeline, type Emit, type Pulse } from './fxV2Lib.ts';
import { kit, kitArc, kitStamp, kitFacets } from './fxV2Kit.ts';

export type V2TierId = 'low' | 'medium' | 'high';
/** one quality tier of v2. cap = the v2 batch's triangle ceiling for this tier (its own documented cap; no existing cap is raised);
 *  parts = multiplier on particle counts; ground = soft filled discs (big translucent fills = overdraw) */
export interface V2Tier { id: V2TierId; cap: number; segs: number; ringN: number; runeN: number; parts: number; ground: boolean; glow: number; shards: boolean; }
/** ค่าทดลอง รอทีม A: per-tier detail. Low keeps the shapes (crescents, rings, flashes, sprites) and drops most particles and every
 *  ground fill; High adds particles, not new shapes */
export const V2_TIERS: Readonly<Record<V2TierId, V2Tier>> = {
  low: { id: 'low', cap: 1400, segs: 10, ringN: 24, runeN: 40, parts: 0.3, ground: false, glow: 0.6, shards: false },
  medium: { id: 'medium', cap: 2800, segs: 16, ringN: 36, runeN: 64, parts: 1, ground: true, glow: 1, shards: true },
  high: { id: 'high', cap: 3600, segs: 22, ringN: 48, runeN: 88, parts: 1.6, ground: true, glow: 1.15, shards: true },
};
export const nParts = (T: V2Tier, base: number) => Math.max(0, Math.round(base * T.parts));
const AP = { x: 0, y: 0, z: 0, c: 0, s: 0 };
/** layer variants of the library presets, built once (an effect makes no object while it plays) */
const X = {
  chargeMotes: { ...LIB.dissipate, dir: 'in', shape: 'ring', radius: 1.6, speed: [0.06, 0.09], rise: 0.04, life: [8, 10], spread: 4, count: 10 } as Emit,
  mist: { ...LIB.smoke, count: 6, radius: 3.6, life: [24, 32], spread: 66, size: [0.5, 1.0], alpha: 0.14, color: ['hi', 'violet'], add: 0.5 } as Emit,
  skyStars: { ...LIB.twinkle, count: 10, radius: 3.2, shape: 'disc', life: [10, 16], spread: 76, size: [0.16, 0.04] } as Emit,
  fieldEnd: { ...LIB.dissipate, radius: 3.8, count: 14 } as Emit,
  ultShards: { ...LIB.crystals, count: 12, dir: 'out', speed: [0.12, 0.18], rise: 0.08, size: [0.22, 0.14] } as Emit,
  ultWave1: { ...LIB.shockwave, life: 12, size: [0.4, 3.6] } as Pulse,
  ultWave2: { ...LIB.shockwave, life: 12, size: [0.4, 3.2], color: ['lavender', 'violet'] } as Pulse,
  ultStar: { ...LIB.critStar, life: 12, size: [0.5, 1.1] } as Pulse,
  ultMotes: { ...LIB.dissipate, count: 14, radius: 1.8, life: [16, 22], spread: 10 } as Emit,
  ultSmoke: { ...LIB.smoke, count: 5, radius: 1.2 } as Emit,
  auraMotes: { ...LIB.dissipate, dir: 'in', shape: 'ring', radius: 1.4, speed: [0.05, 0.08], rise: 0.06, count: 12, spread: 4, life: [6, 9] } as Emit,
  auraStars: { ...LIB.twinkle, radius: 0.6, count: 6, spread: 9 } as Emit,
} as const;
const TAU = Math.PI * 2;

/** the timelines of the in-game effects (owner order item 3), in ticks from each effect's own start: audio hooks fire on these */
export const TIMELINES: Readonly<Record<string, Timeline>> = {
  attack1: { anticipation: 0, release: 3, peak: 5, impact: 5, dissipation: 6 },
  attack2: { anticipation: 0, release: 3, peak: 5, impact: 5, dissipation: 6 },
  attack3: { anticipation: 0, buildup: 3, release: 6, peak: 9, impact: 9, sustain: 10, dissipation: 13 },
  dodge: { release: 0, sustain: 2, dissipation: 6 },
  perfect: { peak: 0, dissipation: 4 },
  needle: { anticipation: 0, buildup: 2, release: 5, sustain: 6 },
  storm: { anticipation: 0, buildup: 4, release: 10, peak: 28, sustain: 29, dissipation: 96 },
  knot: { anticipation: 0, buildup: 6, release: 14, peak: 14, impact: 14, sustain: 16, dissipation: 21 },
  ult: { anticipation: 0, buildup: 3, release: 9, peak: 21, impact: 21, sustain: 23, dissipation: 30 },
};

// ------------------------------------------------------------------ Prismatic Slash (basic attacks, skill 3, ult pulses)
export interface SlashP {
  x: number; z: number; face: number; half: number; dir: number; R: number; y0: number; y1: number; w: number;
  /** ticks the head takes to cross the arc / ticks of dissipation after it */
  sweep: number; life: number;
  /** 0..1: thicker rim, crystal shards when the sweep ends */ heavy: number;
  body: RGB; inner: RGB; echo: RGB | null; seed: number;
  /** DES-022 §4 intensity of the step (1.0 / 1.2 / 1.5); what it multiplies is open (§11 item 6): here rim width, glow, spark count */
  intensity: number;
  /** the CX-V kit arc used for the body when the kit is loaded (a 120 / b 160 / c 200 deg profile, bent onto the sim's cone) */
  arc?: 'slash_a' | 'slash_b' | 'slash_c';
}
export function slash(s: V2Sink, cam: V2Cam, T: V2Tier, p: SlashP, age: number) {
  if (age < -1) return;
  const f = sat((age - p.sweep) / p.life);
  if (f >= 1) return;
  const head = age <= p.sweep ? easeOut(sat((age + 1) / (p.sweep + 1))) : 1;
  const tail = age <= p.sweep ? Math.max(0, head - 0.85) : Math.min(0.97, 0.15 + f * 0.85);
  const a = Math.pow(1 - f, 1.2), R = p.R + 0.3 * f, w = p.w * (1 - 0.45 * f), I = p.intensity, segs = T.segs;
  // 1. under-layer: a wide soft deep-violet band for contrast on the pale ground (not on Low)
  if (T.ground) crescent(s, p.x, p.z, p.face, p.half, p.dir, R + 0.04, p.y0 - 0.04, p.y1 - 0.04, w * 1.6, tail, head, PAL.deep, 0, PAL.deep, 0.3 * a * T.glow * I, segs, 0);
  // 2. the body: inner colour soft, outer colour strong, a little light added (the kit arc's feathered band when loaded)
  const km = kit(p.arc ?? 'slash_a');
  if (km) { kitArc(s, km, p.x, p.z, p.face, p.half, p.dir, R - w * 0.3, p.y0 - 0.03, p.y1 - 0.03, w * 1.1, tail, head, p.inner, 0.55 * a, 0.1); kitArc(s, km, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, w * 0.8, tail, head, p.body, 0.95 * a, 0.3); }
  else crescent(s, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, w, tail, head, p.inner, 0.35, p.body, 0.9 * a, segs, 0.2);
  // 3. the textured arc (Kenney slash_02) laid on the slash plane at the peak: the soft painted edge
  if (s.tex && age >= p.sweep - 1) {
    const k = sat((age - p.sweep + 1) / (p.life + 1)), fx = Math.cos(p.face), fz = Math.sin(p.face), sx = -fz * p.dir, sz = fx * p.dir, ym = (p.y0 + p.y1) / 2, tilt = (p.y1 - p.y0) * 0.5;
    const Ru = R * 1.15 * (1 + 0.15 * k), Rv = R * 0.95 * (1 + 0.15 * k);
    spritePlane(s, p.heavy > 0 ? 'slash_04' : 'slash_02', p.x + fx * R * 0.05, ym + 0.05, p.z + fz * R * 0.05, sx * Ru, tilt, sz * Ru, -fx * Rv, 0.25, -fz * Rv, p.body, 0.75 * (1 - k) * Math.min(1.15, I), 0.85);
  }
  // 4. the echo: a thinner crescent inside, mostly light
  if (p.echo) crescent(s, p.x, p.z, p.face, p.half, p.dir, R - w * 0.55, p.y0 + 0.05, p.y1 + 0.05, w * 0.5, Math.max(0, tail - 0.05), head * 0.97, p.echo, 0.2, p.echo, 0.75 * a, segs, 0.6);
  // 5. the bright core: a white additive rim on the outer edge
  crescentRim(s, p.x, p.z, p.face, p.half, p.dir, R + 0.01, p.y0, p.y1, (0.05 + 0.05 * p.heavy) * Math.sqrt(I), tail, head, PAL.white, a, segs, 1);
  // 6. sparks shed along the arc as the head passes them (they fly outward and fall)
  const n = Math.round(nParts(T, 4 + 6 * p.heavy) * I);
  for (let i = 0; i < n; i++) {
    const u = 0.12 + 0.82 * hash01(p.seed, i), sa = age - u * p.sweep, life = 5 + 2 * hash01(p.seed, i + 50);
    if (sa < 0 || sa > life) continue;
    arcPoint(AP, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, u);
    const v = 0.08 + 0.07 * hash01(p.seed, i + 100), k = 1 - sa / life;
    streak(s, cam, AP.x + AP.c * v * sa, AP.y + 0.04 * sa - 0.006 * sa * sa, AP.z + AP.s * v * sa, AP.c, 0.3, AP.s, 0.2 * k + 0.05, 0.035, PAL.white, i & 1 ? PAL.lumen : PAL.lavender, k, 1);
  }
  // 7. heavy: crystal shards thrown off the arc when the sweep ends
  if (p.heavy > 0 && T.shards && age >= p.sweep) {
    const m = Math.round(nParts(T, 6 * p.heavy) * I), sa = age - p.sweep;
    for (let i = 0; i < m; i++) {
      const life = 9 + 3 * hash01(p.seed, i + 200); if (sa > life) continue;
      arcPoint(AP, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, 0.1 + 0.8 * hash01(p.seed, i + 210));
      const v = 0.07 + 0.06 * hash01(p.seed, i + 220), phi = hash01(p.seed, i + 230) * Math.PI + sa * 0.35, k = 1 - sa / life;
      const dx = AP.c * Math.cos(phi), dy = Math.sin(phi), dz = AP.s * Math.cos(phi), l = Math.hypot(dx, dy, dz) || 1;
      shard(s, cam, AP.x + AP.c * v * sa, AP.y + 0.12 * sa - 0.012 * sa * sa, AP.z + AP.s * v * sa, dx / l, dy / l, dz / l, 0.14 + 0.06 * hash01(p.seed, i + 240), 0.045, i & 1 ? PAL.lavender : PAL.hi, PAL.deep, k * 0.95, 0.15);
    }
  }
  // 8. dissipation: a few soft wisps where the arc was (Medium+)
  if (T.ground && f > 0) {
    arcPoint(AP, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, 0.55);
    emit(s, cam, T, LIB.smoke, AP.x, AP.y - 0.2, AP.z, 0, 0, age - p.sweep, p.seed + 7, 0.5 + 0.4 * p.heavy, 0.7 * I, 2 + Math.round(p.heavy * 2));
  }
}

// ------------------------------------------------------------------ impact feedback (a real hit only) + the enemy's hit response
export interface ImpactP { x: number; y: number; z: number; /** unit, from the target toward the player */ nx: number; nz: number; scale: number; sparks: number; crit: boolean; finisher: boolean; seed: number; /** target centre (the hit response) */ tx: number; tz: number; ty: number; }
export const IMPACT_LIFE = 16;
export function impact(s: V2Sink, cam: V2Cam, T: V2Tier, p: ImpactP, age: number) {
  if (age < 0 || age > IMPACT_LIFE) return;
  const { x, y, z } = p, sc = p.scale;
  // 1. the bright core: a star flash (3-4 ticks) and a soft glow; geometry fallback when there is no atlas
  if (s.tex) { pulse(s, cam, LIB.flash, x, y, z, age, sc * (p.crit ? 1.3 : 1), 1, p.seed * 0.37); pulse(s, cam, LIB.glow, x, y, z, age, sc, T.glow); }
  else { const fl = 1 - age / 3; if (fl > 0) star(s, cam, x, y, z, 0.42 * sc * (0.6 + 0.4 * fl), 4, 0.35, PAL.white, PAL.lumen, fl, 0.14, 1); const gl = 1 - age / 5; if (gl > 0) glow(s, cam, x, y, z, 0.55 * sc, PAL.lavender, 0.5 * gl * T.glow, 1); }
  // 2. the enemy's hit response: a lavender rim light on the target's body for 4 ticks and a small ring in the camera plane
  if (age < 5) { const k = age / 5; hoop(s, cam, p.tx, p.ty, p.tz, (0.45 + 0.25 * k) * sc, 0.06, T.id === 'low' ? 12 : 18, PAL.lavender, 0.6 * (1 - k), 1); }
  // 3. critical (the sim's `crit`: a counter, or a stunned boss): the 4-point crystal star with its ring + triple scratch
  if (p.crit) {
    if (s.tex) { pulse(s, cam, LIB.critStar, x, y + 0.05, z, age, sc); if (age < 6) sprite(s, cam, 'scratch_01', x, y, z, 0.55 * sc, 0.4, PAL.white, (1 - age / 6), 0.9); }
    else { const ck = sat(age / 7); if (ck < 1) { star(s, cam, x, y, z, 0.7 * sc * (0.8 + 0.4 * ck), 8, 0.785, PAL.white, PAL.violet, (1 - ck) * 0.9, 0.08, 1); hoop(s, cam, x, y, z, (0.25 + 0.75 * easeOut(ck)) * sc, 0.08 * sc, 16, PAL.lavender, (1 - ck) * 0.85, 0.7); } }
  }
  // 4. secondary particles: sparks sprayed to the sides and toward the player (geometry + textured streaks), a burst of motes
  const n = Math.round(p.sparks * (p.crit ? 1.5 : 1));
  emit(s, cam, T, LIB.sparks, x, y, z, p.nx, p.nz, age, p.seed, sc, 1, nParts(T, n));
  emit(s, cam, T, LIB.sparkTex, x, y, z, p.nx, p.nz, age, p.seed + 1, sc, 1, nParts(T, Math.ceil(n / 2)));
  emit(s, cam, T, LIB.burst, x, y, z, p.nx, p.nz, age - 1, p.seed + 2, sc * 0.8, 1, nParts(T, p.finisher ? 10 : 4));
  // 5. the finisher (combo 3): shockwave at the target's feet, crystal spikes, a dust ring, smoke as it settles
  if (p.finisher) {
    pulse(s, cam, LIB.shockwave, p.tx, 0.05, p.tz, age, sc * 1.1);
    if (!s.tex) { const wk = sat(age / 9); if (wk < 1) ring(s, p.tx, p.tz, (0.35 + 1.25 * easeOut(wk)) * sc, 0.12 * sc, PAL.lumen, 0.8 * (1 - wk), T.ringN, 0.05, 0.2); }
    if (T.shards) crystalSpikes(s, cam, T, p.tx, p.tz, age, 0.55 * sc, p.seed, 6);
    emit(s, cam, T, LIB.dust, p.tx, 0.12, p.tz, 0, 0, age, p.seed + 3, sc);
    emit(s, cam, T, LIB.smoke, p.tx, 0.3, p.tz, 0, 0, age - 4, p.seed + 4, sc * 0.8, 0.8);
  }
}

/** crystal spikes erupting from the ground in a ring around (x,z), then sinking: the shared part of Crystal Burst */
function crystalSpikes(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, scale: number, seed: number, base: number) {
  const n = nParts(T, base) + (T.id === 'low' ? 0 : 2);
  for (let i = 0; i < n; i++) {
    const life = 14 + 4 * hash01(seed, i + 400), k = age / life; if (k >= 1 || age < 0) continue;
    const th = (i / n) * TAU + hash01(seed, i + 410) * 0.5, r = (0.35 + 0.45 * hash01(seed, i + 420)) * scale * 1.4, lean = 0.45 + 0.35 * hash01(seed, i + 430);
    const grow = easeOut(sat(age / 3)), sink = sat((k - 0.6) / 0.4), L = (0.35 + 0.35 * hash01(seed, i + 440)) * scale * 1.6 * grow * (1 - sink * 0.6);
    const dx = Math.cos(th) * lean, dy = 1, dz = Math.sin(th) * lean, l = Math.hypot(dx, dy, dz);
    const km = kit(i & 1 ? 'shard_b' : 'shard_a');
    if (km) { const g = L * 1.9, q = L * 1.5; kitFacets(s, cam, km, x + Math.cos(th) * r, -sink * 0.2, z + Math.sin(th) * r, q, 0, 0, (dx / l) * g, (dy / l) * g, (dz / l) * g, 0, 0, q, i & 1 ? PAL.lavender : PAL.hi, PAL.deep, 0.95 * (1 - sink), 0.1); }
    else shard(s, cam, x + Math.cos(th) * r, 0.02 + L * 0.3 - sink * 0.2, z + Math.sin(th) * r, dx / l, dy / l, dz / l, L, L * 0.28, i & 1 ? PAL.lavender : PAL.hi, PAL.deep, 0.95 * (1 - sink), 0.1);
  }
}

// ------------------------------------------------------------------ Crystal Burst
export const CRYSTAL_LIFE = 24;
export function crystalBurst(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, scale: number, seed: number) {
  if (age < 0 || age > CRYSTAL_LIFE) return;
  crystalSpikes(s, cam, T, x, z, age, scale, seed, 10);
  if (s.tex) { pulse(s, cam, LIB.flash, x, 0.6 * scale, z, age, scale * 1.8); pulse(s, cam, LIB.glow, x, 0.6 * scale, z, age, scale * 1.6, T.glow); pulse(s, cam, LIB.shockwave, x, 0.05, z, age, scale * 1.5); pulse(s, cam, LIB.shockwave, x, 0.06, z, age - 4, scale * 1.1); }
  else { const fl = 1 - age / 4; if (fl > 0) { star(s, cam, x, 0.6 * scale, z, 0.9 * scale, 6, seed * 0.1, PAL.white, PAL.lumen, fl, 0.1, 1); glow(s, cam, x, 0.6 * scale, z, 1.1 * scale, PAL.lavender, 0.5 * fl * T.glow, 1); } }
  const wk = sat(age / 12);
  if (wk < 1) ring(s, x, z, (0.25 + 1.7 * easeOut(wk)) * scale, 0.05 * scale, PAL.white, 0.9 * (1 - wk), T.ringN, 0.06, 1);
  if (T.ground) disc(s, x, z, 1.2 * scale, PAL.lavender, 0.22 * (1 - wk), PAL.violet, 0.08 * (1 - wk), Math.round(T.ringN / 2), 0.03, 0.3);
  emit(s, cam, T, LIB.crystals, x, 0.4 * scale, z, 0, 0, age - 1, seed + 5, scale);
  emit(s, cam, T, LIB.dissipate, x, 0.2, z, 0, 0, age - 6, seed + 6, scale);
  emit(s, cam, T, LIB.smoke, x, 0.2, z, 0, 0, age - 8, seed + 7, scale, 0.8);
}

// ------------------------------------------------------------------ rune circle (the layered ground of the AOE / ult)
/** boundary ring at R (the readable edge of the area), a turning rune curve and a polygon inside, the constellation ring sprite,
 *  a soft fill on Medium+ */
export function runeCircle(s: V2Sink, T: V2Tier, x: number, z: number, R: number, rot: number, a: number, edge: RGB, rune: RGB, kind: 'lobes' | 'rose' | 'poly', k: number, amp: number) {
  if (a <= 0.01) return;
  if (T.ground) disc(s, x, z, R, PAL.teal, 0.04 * a, PAL.teal, 0.12 * a, Math.round(T.ringN / 1.5), 0.025, 0);
  ring(s, x, z, R, 0.12, PAL.deep, 0.45 * a, T.ringN, 0.04, 0); // dark under-line: the edge reads on pale sand
  ring(s, x, z, R, 0.07, edge, 0.95 * a, T.ringN, 0.05, 0.3);
  ring(s, x, z, R - 0.22, 0.025, PAL.white, 0.6 * a, T.ringN, 0.055, 1);
  if (s.tex) spriteGround(s, 'magic_02', x, 0.058, z, R * 0.86, -rot * 0.7, PAL.lumen, 0.5 * a, 0.25); // mostly alpha: on pale sand an additive tint washes toward yellow-white
  polar(s, x, z, rot, 0.035, rune, 0.8 * a, kind, R * 0.72, k, amp, T.runeN, 0.06, 0.4);
  polar(s, x, z, -rot * 1.6, 0.028, PAL.lumen, 0.65 * a, 'poly', R * 0.42, 6, 0, Math.max(12, Math.round(T.runeN / 2)), 0.065, 0.5);
}

/** the AOE's cast (anticipation + buildup): the magic circle charges at the caster before the field appears */
export function aoeCharge(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, len: number, seed: number) {
  if (age < 0 || age > len + 2) return;
  const k = sat(age / len), a = Math.min(1, age / 2) * (age > len ? 1 - (age - len) / 2 : 1);
  if (s.tex) {
    spriteGround(s, 'magic_02', x, 0.06, z, 0.6 + 1.0 * easeOut(k), age * 0.06, PAL.hi, 0.75 * a, 0.7);
    spriteGround(s, 'twirl_02', x, 0.07, z, 1.4 * (1 - 0.5 * k), -age * 0.25, PAL.lumen, 0.7 * a, 0.8);
    sprite(s, cam, 'light_01', x, 1.0, z, 0.4 + 0.5 * k, age * 0.05, PAL.lavender, 0.5 * a * k, 1);
  }
  ring(s, x, z, 1.6 * (1 - 0.6 * k) + 0.2, 0.05, PAL.lumen, 0.85 * a, Math.max(16, Math.round(T.ringN / 2)), 0.06, 0.5);
  emit(s, cam, T, X.chargeMotes, x, 0.1, z, 0, 0, age, seed);
}

// ------------------------------------------------------------------ the AOE (skill 2's field): three visual-only variants
/** A "Prismatic Meteor Rain" · B "Crystal Starfall" · C "Arcane Storm" (owner order item 4c). Same range, duration and pulse count
 *  as the sim's field: they only change what falls and how it lands. This does not approve any ruleset change of skill 2. */
export type AoeVariant = 'A' | 'B' | 'C';
export const AOE_NAMES: Readonly<Record<AoeVariant, string>> = { A: 'Prismatic Meteor Rain', B: 'Crystal Starfall', C: 'Arcane Storm' };
export interface AoeP { x: number; z: number; R: number; life: number; /** landing ticks of the waves (= the sim's pulses) */ waves: readonly number[]; perWave: number; fall: number; seed: number; }
export function aoeField(s: V2Sink, cam: V2Cam, T: V2Tier, v: AoeVariant, p: AoeP, age: number) {
  if (age < 0 || age > p.life + 12) return;
  const form = sat(age / 8), out = 1 - sat((age - (p.life - 10)) / 12), grow = easeOut(form);
  const a = Math.min(form * 1.5, 1) * out, R = p.R * (0.9 + 0.1 * grow) * (1 + 0.06 * (1 - out));
  // the layered ground circle (each variant its own rune) + persistent atmosphere (a low violet mist inside the circle)
  if (v === 'A') runeCircle(s, T, p.x, p.z, R, age * 0.02, a, PAL.hi, PAL.lavender, 'lobes', 8, 0.06);
  else if (v === 'B') runeCircle(s, T, p.x, p.z, R, age * 0.012, a, PAL.lavender, PAL.hi, 'poly', 8, 0);
  else runeCircle(s, T, p.x, p.z, R, -age * 0.025, a, PAL.lavender, PAL.lumen, 'rose', 6, 0.35);
  if (T.ground) emit(s, cam, T, X.mist, p.x, 0.15, p.z, 0, 0, age, p.seed + 9, R / 4.5, out);
  // the boundary wall (kit ring_wall): low, and it flares up a little at every landing wave (the edge of the area stays readable)
  const wall = kit('ring_wall');
  if (wall) {
    let env = 0; for (let j = 0; j < p.waves.length; j++) { const d = age - p.waves[j]; if (d >= 0 && d < 8) env = Math.max(env, 1 - d / 8); }
    const h = (0.7 + 0.7 * env) * grow;
    kitStamp(s, wall, p.x, 0, p.z, R, 0, 0, 0, h, 0, 0, 0, R, v === 'A' ? PAL.hi : PAL.lavender, (0.16 + 0.34 * env) * a, 0.4);
  }
  if (v === 'B' && kit('rune_ring_0')) for (let k2 = 0; k2 < 8; k2++) {
    const m = kit('rune_ring_' + k2); if (!m) continue;
    const ph = (k2 & 1 ? 1 : -1) * age * 0.02, rr = R * 0.62, c2 = Math.cos(ph) * rr, s2 = Math.sin(ph) * rr;
    kitStamp(s, m, p.x, 0.07, p.z, c2, 0, -s2, 0, 1, 0, s2, 0, c2, k2 & 1 ? PAL.hi : PAL.lavender, 0.4 * a, 0.3);
  }
  // the sky source of each variant
  if (v === 'A') ring(s, p.x, p.z, R * 0.6, 0.1, PAL.lavender, 0.35 * a, Math.round(T.ringN * 0.7), 6.2, 0.4);
  else if (v === 'B') emit(s, cam, T, X.skyStars, p.x, 5.2, p.z, 0, 0, age, p.seed + 11, R / 4.5, a);
  else if (s.tex) { for (let i = 0; i < 3; i++) sprite(s, cam, 'smoke_07', p.x + (i - 1) * R * 0.45, 6.4 + 0.2 * (i & 1), p.z, R * 0.55, age * 0.01 + i, PAL.violet, 0.35 * a, 0.2); }
  const per = Math.max(1, Math.round(p.perWave * (T.id === 'low' ? 0.5 : T.id === 'high' ? 1.4 : 1)));
  for (let j = 0; j < p.waves.length; j++) {
    const land0 = p.waves[j];
    for (let i = 0; i < per; i++) {
      const sd = j * 31 + i, u = R * 0.88 * Math.sqrt(hash01(p.seed, sd)), th = TAU * hash01(p.seed, sd + 1000), land = land0 + (hash01(p.seed, sd + 2000) - 0.5) * 4;
      const lx = p.x + Math.cos(th) * u, lz = p.z + Math.sin(th) * u;
      if (v === 'C') { arcBolt(s, cam, T, lx, lz, age - land, sd + p.seed, out); continue; }
      const fall = v === 'B' ? p.fall + 3 : p.fall, fk = (age - (land - fall)) / fall;
      if (fk >= 0 && fk < 1) {
        if (v === 'A') { // slanted crystal meteors with a comet trail
          const ox = -0.42, oz = -0.25, H = 7, e = fk * fk, hx = lx + ox * H * (1 - e), hy = H * (1 - e), hz = lz + oz * H * (1 - e);
          const dl = Math.hypot(ox, 1, oz), dx = -ox / dl, dy = -1 / dl, dz = -oz / dl;
          if (s.tex) spriteStreak(s, cam, 'trace_06', hx, hy, hz, dx, dy, dz, 2.0 + 0.8 * fk, 0.5, PAL.lumen, 0.9 * out, 1);
          else streak(s, cam, hx, hy, hz, dx, dy, dz, 1.4 + 0.6 * fk, 0.16, PAL.lumen, PAL.violet, 0.85 * out, 0.8);
          const km = kit('meteor');
          if (km) { // tip at the head, its hollow tail (+Y) back along the fall
            let ax = dy * 0 - dz * 1, ay = dz * 0 - dx * 0, az = dx * 1 - dy * 0; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al; // d x (0,1,0)
            const cx2 = dy * az - dz * ay, cy2 = dz * ax - dx * az, cz2 = dx * ay - dy * ax, sc = 0.5;
            kitStamp(s, km, hx, hy, hz, ax * sc * 0.8, ay * sc * 0.8, az * sc * 0.8, -dx * sc, -dy * sc, -dz * sc, cx2 * sc * 0.8, cy2 * sc * 0.8, cz2 * sc * 0.8, j & 1 ? PAL.lavender : PAL.hi, out, 0.5);
          } else shard(s, cam, hx, hy, hz, dx, dy, dz, 0.34, 0.11, j & 1 ? PAL.lavender : PAL.hi, PAL.deep, out, 0.2);
          if (s.tex) sprite(s, cam, 'flare_01', hx, hy, hz, 0.45, 0, PAL.lavender, 0.8 * out, 1);
        } else { // B: straight-down stars that twinkle as they fall
          const hy = 6 * (1 - fk * fk);
          if (s.tex) { spriteStreak(s, cam, 'trace_06', lx, hy + 0.1, lz, 0, -1, 0, 1.3, 0.3, PAL.lavender, 0.7 * out, 1); sprite(s, cam, 'star_07', lx, hy, lz, 0.32 + 0.08 * Math.sin(age * 1.3 + sd), 0, PAL.white, out, 1); }
          else mote(s, cam, lx, hy, lz, 0.12, PAL.white, out, 1);
        }
      } else if (fk >= 1) {
        const ia = age - land, ik = ia / 12; if (ik >= 1) continue;
        // the landing: a ripple, a flash, fragments
        if (s.tex) { spriteGround(s, 'circle_02', lx, 0.06, lz, 0.25 + 1.0 * easeOut(ik), 0, v === 'A' ? PAL.lumen : PAL.lavender, 0.9 * (1 - ik) * out, 0.7); if (ia < 4) sprite(s, cam, v === 'A' ? 'star_09' : 'magic_03', lx, 0.35, lz, 0.38 * (1 - ia / 4) + 0.12, sd, PAL.white, 0.85 * (1 - ia / 4) * out, 1); }
        else ring(s, lx, lz, 0.2 + 0.9 * easeOut(ik), 0.07, PAL.lumen, 0.85 * (1 - ik) * out, Math.max(12, Math.round(T.ringN / 2)), 0.06, 0.4);
        if (v === 'B' && T.shards) crystalSpikes(s, cam, T, lx, lz, ia, 0.32, sd + p.seed, 3);
        else if (T.shards) emit(s, cam, T, LIB.crystals, lx, 0.15, lz, 0, 0, ia, sd + p.seed, 0.55, out, 3);
      }
    }
  }
  // dissipation: motes rising from the circle as it fades
  if (out < 1) emit(s, cam, T, X.fieldEnd, p.x, 0.1, p.z, 0, 0, age - (p.life - 10), p.seed + 13, R / 4.5);
}
/** variant C: one lightning strike (a spark_05 sprite stretched from the cloud + a geometric zig-zag core) */
function arcBolt(s: V2Sink, cam: V2Cam, T: V2Tier, lx: number, lz: number, sa: number, seed: number, out: number) {
  if (sa < -2 || sa > 12) return;
  if (sa < 0) { if (s.tex) spriteGround(s, 'circle_05', lx, 0.06, lz, 0.5, 0, PAL.lavender, 0.5 * (1 + sa / 2) * out, 1); return; } // the strike point glows first (readable)
  if (sa < 4) {
    const k = 1 - sa / 4;
    if (s.tex) spritePlane(s, 'spark_05', lx, 3.3, lz, cam.rx * 0.6, cam.ry * 0.6, cam.rz * 0.6, 0, 3.3, 0, PAL.lavender, k * out, 1);
    const segs = T.id === 'low' ? 4 : 7;
    let px = lx + (hash01(seed, 1) - 0.5) * 0.8, py = 6.6, pz = lz + (hash01(seed, 2) - 0.5) * 0.8;
    for (let b = 1; b <= segs; b++) {
      const f = b / segs, jit = b === segs ? 0 : 0.35 * (1 - f * 0.5);
      const qx = px + (lx - px) / (segs - b + 1) + (hash01(seed, b * 2 + Math.floor(sa)) - 0.5) * jit, qy = 6.6 * (1 - f), qz = pz + (lz - pz) / (segs - b + 1) + (hash01(seed, b * 2 + 1 + Math.floor(sa)) - 0.5) * jit;
      const dx = qx - px, dy = qy - py, dz = qz - pz, l = Math.hypot(dx, dy, dz) || 1;
      streak(s, cam, qx, qy, qz, dx / l, dy / l, dz / l, l, 0.08, PAL.white, PAL.hi, k * out, 1);
      px = qx; py = qy; pz = qz;
    }
    if (s.tex) sprite(s, cam, 'star_09', lx, 0.3, lz, 0.8 * k, seed, PAL.white, k * out, 1);
    else star(s, cam, lx, 0.3, lz, 0.75 * k, 6, seed, PAL.white, PAL.lavender, k * out, 0.1, 1);
  }
  const ik = sa / 12;
  if (s.tex) { spriteGround(s, 'circle_02', lx, 0.06, lz, 0.2 + 1.1 * easeOut(ik), 0, PAL.lavender, 0.9 * (1 - ik) * out, 0.7); if (T.ground) spriteGround(s, 'light_01', lx, 0.05, lz, 0.9, 0, PAL.lavender, 0.4 * (1 - ik) * out, 1); }
  else ring(s, lx, lz, 0.2 + 1.0 * easeOut(ik), 0.08, PAL.lavender, 0.85 * (1 - ik) * out, Math.max(12, Math.round(T.ringN / 2)), 0.06, 0.5);
  emit(s, cam, T, LIB.burst, lx, 0.2, lz, 0, 0, sa, seed, 0.6, out, 4);
}

// ------------------------------------------------------------------ Lumen Vortex (in game: the gather of skill 3)
export interface VortexP { x: number; z: number; R: number; life: number; seed: number; y: number; }
export function lumenVortex(s: V2Sink, cam: V2Cam, T: V2Tier, p: VortexP, age: number) {
  if (age < 0 || age > p.life) return;
  const k = age / p.life, a = Math.min(1, age / 3) * (k > 0.85 ? (1 - k) / 0.15 : 1), arms = T.id === 'low' ? 2 : 3, segs = T.id === 'low' ? 8 : 14;
  if (s.tex) { spriteGround(s, 'twirl_02', p.x, 0.06, p.z, p.R * (1.1 - 0.5 * k), -age * 0.3, PAL.lumen, 0.8 * a, 0.8); spriteGround(s, 'twirl_02', p.x, 0.065, p.z, p.R * (0.8 - 0.35 * k), -age * 0.45 + 1, PAL.lavender, 0.6 * a, 0.8); }
  const kv = kit('vortex');
  if (kv) { const ph = -age * 0.3, sc = p.R * (1 - 0.45 * k) / 1.2, c2 = Math.cos(ph) * sc, s2 = Math.sin(ph) * sc; kitStamp(s, kv, p.x, 0.05, p.z, c2, 0, -s2, 0, (p.y + 0.3) / 2, 0, s2, 0, c2, PAL.lumen, 0.75 * a, 0.6, -1, 0.35 + 0.75 * sat(age / 6)); }
  for (let m = 0; m < (kv ? 0 : arms); m++) {
    const th0 = (m / arms) * TAU + age * 0.35 + p.seed;
    let px = 0, py = 0, pz = 0, pw = 0, pa = 0;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, r = p.R * (1 - u) * (1 - 0.55 * k) + 0.12, th = th0 + u * 2.4, y = 0.15 + (p.y + 0.3 * k) * u;
      const qx = p.x + Math.cos(th) * r, qz = p.z + Math.sin(th) * r, w = (0.2 * (1 - u) + 0.05) * (1 - 0.3 * k), qa = a * Math.min(1, u * 4) * (1 - u * 0.4);
      if (i > 0) {
        // a ribbon turned up (width along +y): reads from the game camera as a rising spiral
        const c = prism(m / arms + u * 0.5);
        quad(s, px, py - pw, pz, qx, y - w, qz, qx, y + w, qz, px, py + pw, pz, c, pa * 0.3, c, qa * 0.3, PAL.white, qa, PAL.white, pa, 0.6);
      }
      px = qx; py = y; pz = qz; pw = w; pa = qa;
    }
  }
  if (!s.tex) polar(s, p.x, p.z, -age * 0.08, 0.04, PAL.lavender, 0.7 * a, 'lobes', p.R * (1 - 0.4 * k) + 0.1, 3, 0.18, Math.max(16, Math.round(T.runeN / 2)), 0.05, 0.4);
  ring(s, p.x, p.z, p.R * (1 - 0.6 * k) + 0.15, 0.05, PAL.lumen, 0.8 * a, Math.max(12, Math.round(T.ringN / 2)), 0.055, 0.5);
  for (let i = 0; i < nParts(T, 12); i++) {
    const ph = (age / 18 + hash01(p.seed, i + 700)) % 1, th = hash01(p.seed, i + 710) * TAU + age * 0.3 + ph * 2, r = p.R * (1 - ph) + 0.1;
    mote(s, cam, p.x + Math.cos(th) * r, 0.2 + p.y * ph, p.z + Math.sin(th) * r, 0.045, i & 1 ? PAL.lumen : PAL.lavender, a * Math.sin(Math.PI * ph), 1);
  }
  if (s.tex) sprite(s, cam, 'flare_01', p.x, p.y * 0.8, p.z, 0.5 + 0.9 * k, age * 0.1, PAL.lavender, 0.8 * a * k, 1);
  else glow(s, cam, p.x, p.y * 0.8, p.z, 0.35 + 0.5 * k, PAL.lavender, 0.5 * a * k * T.glow, 1);
}

// ------------------------------------------------------------------ Ultimate Signature Burst (in game: the ult's climax)
export const SIG_LIFE = 40;
/** the climax over (x,z): lotus petals rising and opening, a narrow light column, crescents circling, shards, two shock rings,
 *  light accents on the ground around it. No full-screen flash; the column is 0.35 m wide so nothing behind it is hidden */
export function signatureBurst(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, seed: number, fadeAt = SIG_LIFE) {
  if (age < 0 || age > fadeAt + 8) return;
  const out = 1 - sat((age - (fadeAt - 8)) / 14);
  const open = easeOut(sat(age / 10));
  // environment light accents: soft lights laid on the ground around the bloom (they fade with it)
  if (s.tex && T.ground) for (let i = 0; i < 5; i++) { const th = i * 1.257 + seed, r = 2.2 + 0.8 * hash01(seed, i); pulse(s, cam, LIB.groundLight, x + Math.cos(th) * r, 0.04, z + Math.sin(th) * r, age - i, 0.8, out); }
  if (s.tex) pulse(s, cam, LIB.groundLight, x, 0.05, z, age, 1.2, 0.6 * out);
  // petals: 8 large outer (lavender, white edge) and 8 inner (cyan), rising from the ground and opening
  const nOut = T.id === 'low' ? 6 : 8;
  for (let ring2 = 0; ring2 < 2; ring2++) {
    const n = ring2 === 0 ? nOut : (T.id === 'low' ? 0 : 8);
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU + (ring2 ? TAU / (2 * n) : 0) + age * 0.01, lean = (ring2 ? 0.25 : 0.45) + (ring2 ? 0.35 : 0.65) * open;
      const dx = Math.cos(th) * lean, dy = 1, dz = Math.sin(th) * lean, l = Math.hypot(dx, dy, dz);
      const len = (ring2 ? 1.1 : 1.7) * (0.3 + 0.7 * open), r0 = ring2 ? 0.2 : 0.35;
      petal(s, x + Math.cos(th) * r0, 0.04, z + Math.sin(th) * r0, dx / l, dy / l, dz / l, -Math.sin(th), 0, Math.cos(th), len, len * 0.34, ring2 ? PAL.lumen : PAL.lavender, PAL.white, 0.6 * out, ring2 ? 0.5 : 0.25);
    }
  }
  // the column: narrow, from above the head (1.8 m) up, so it never covers the body
  const ck = sat(age / 14);
  const kp = kit('pillar');
  if (kp && ck < 1) { const wk = 0.5 + 0.5 * easeOut(sat(age / 3)), r2 = 0.55 * wk; kitStamp(s, kp, x, 1.8, z, r2, 0, 0, 0, 1.25, 0, 0, 0, r2, PAL.lumen, 0.45 * (1 - ck) * out, 1, ck * 0.9 - 0.1, 2); }
  else if (ck < 1) {
    const w = 0.35 * (0.5 + 0.5 * easeOut(sat(age / 3))), H0 = 1.8, Hc = 5.5, rx = cam.rx * w, rz = cam.rz * w, ca = 0.45 * (1 - ck) * out;
    quad(s, x - rx, H0, z - rz, x, H0, z, x, Hc, z, x - rx, Hc, z - rz, PAL.lumen, 0, PAL.white, ca, PAL.white, 0, PAL.lumen, 0, 1);
    quad(s, x, H0, z, x + rx, H0, z + rz, x + rx, Hc, z + rz, x, Hc, z, PAL.white, ca, PAL.lumen, 0, PAL.lumen, 0, PAL.white, 0, 1);
  }
  // two crescents circling at waist height
  if (age < 26) for (let c = 0; c < 2; c++) {
    const face = age * 0.42 + c * Math.PI, k2 = sat(age / 26);
    crescent(s, x, z, face, 1.1, 1, 1.25 + 0.3 * k2, 0.7, 1.1, 0.32, 0, 1, PAL.violet, 0.3, c ? PAL.lumen : PAL.lavender, 0.85 * (1 - k2) * out, T.segs, 0.4);
  }
  // shards flying out, shock rings, the crystal star at the heart
  if (T.shards) emit(s, cam, T, X.ultShards, x, 1.0, z, 0, 0, age - 1, seed);
  if (s.tex) { pulse(s, cam, X.ultWave1, x, 0.05, z, age, 1); pulse(s, cam, X.ultWave2, x, 0.06, z, age - 6, 1); pulse(s, cam, X.ultStar, x, 2.5, z, age, 1); }
  else for (let w2 = 0; w2 < 2; w2++) { const wk = sat((age - w2 * 6) / 12); if (wk > 0 && wk < 1) ring(s, x, z, 0.4 + 3.2 * easeOut(wk), 0.14, w2 ? PAL.lumen : PAL.lavender, 0.8 * (1 - wk) * out, T.ringN, 0.05, 0.3); }
  emit(s, cam, T, X.ultMotes, x, 0.3, z, 0, 0, age, seed + 3, 1, out);
  emit(s, cam, T, X.ultSmoke, x, 0.2, z, 0, 0, age - (fadeAt - 14), seed + 4, 1.4, 0.8);
}
/** the lotus sigil of the ult on the ground (from the cast to the end) */
export function lotusSigil(s: V2Sink, T: V2Tier, x: number, z: number, R: number, rot: number, a: number) {
  runeCircle(s, T, x, z, R, rot, a, PAL.lavender, PAL.violet, 'rose', 8, 0.45);
  polar(s, x, z, -rot, 0.03, PAL.hi, 0.6 * a, 'rose', R * 0.5, 8, 0.6, T.runeN, 0.07, 0.6);
}
/** the ult's presentation while it charges (anticipation + buildup): an aura on the ground, light gathering up the body */
export function ultAura(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, len: number, seed: number) {
  if (age < 0 || age > len + 4) return;
  const k = sat(age / len), a = Math.min(1, age / 2) * (age > len ? 1 - (age - len) / 4 : 1);
  if (s.tex) { spriteGround(s, 'light_01', x, 0.05, z, 1.0 + 0.8 * k, age * 0.03, PAL.lumen, 0.45 * a, 1); sprite(s, cam, 'flare_01', x, 2.3 + 0.3 * k, z, 0.5 + 0.6 * k, age * 0.08, PAL.white, 0.5 * a, 1); }
  const kv = kit('vortex');
  if (kv) { const ph = age * 0.28, c2 = Math.cos(ph), s2 = Math.sin(ph); kitStamp(s, kv, x, 0.05, z, c2, 0, -s2, 0, 1.05, 0, s2, 0, c2, PAL.lavender, 0.4 * a, 0.8, -1, 0.15 + 0.95 * k); }
  emit(s, cam, T, X.auraMotes, x, 0.1, z, 0, 0, age, seed);
  emit(s, cam, T, X.auraStars, x, 0.8, z, 0, 0, age, seed + 1, 1, a);
}

// ------------------------------------------------------------------ the lab's concepts (working names, NOT approved designs)
export const CONCEPTS = ['prismatic-slash', 'crystal-burst', 'arcane-storm', 'meteor-rain', 'crystal-starfall', 'lumen-vortex', 'signature-burst'] as const;
export type ConceptId = (typeof CONCEPTS)[number];
/** loop length of each concept in ticks */
export const CONCEPT_LOOP: Readonly<Record<ConceptId, number>> = { 'prismatic-slash': 40, 'crystal-burst': 30, 'arcane-storm': 110, 'meteor-rain': 110, 'crystal-starfall': 110, 'lumen-vortex': 48, 'signature-burst': 64 };
const LAB_SLASH: SlashP[] = [0, 1, 2].map((i) => ({ x: 0, z: 0, face: Math.PI / 2, half: 1.05 + 0.15 * i, dir: i === 1 ? -1 : 1, R: 2.0 + 0.3 * i, y0: i === 1 ? 0.5 : 1.6, y1: i === 1 ? 1.6 : 0.5,
  w: 0.35 + 0.15 * i, sweep: 3 + i, life: 5 + i, heavy: i === 2 ? 1 : 0, body: i === 0 ? PAL.lumen : PAL.violet, inner: i === 0 ? PAL.teal : PAL.deep, echo: i === 0 ? null : PAL.lumen, seed: 11 + i, intensity: [1, 1.2, 1.5][i] }));
/** the AOE in the lab: the sim field's numbers (NINJA.storm: radius 4.5, life 96, 7 pulses 9 apart from 18 after it appears) */
const LAB_AOE: AoeP = { x: 0, z: 2, R: 4.5, life: 96, waves: [18, 27, 36, 45, 54, 63, 72], perWave: 4, fall: 8, seed: 31 };
const LAB_VORTEX: VortexP = { x: 0, z: 0, R: 1.8, life: 40, seed: 41, y: 1.4 };
/** draw one concept at loop age `age` (ticks), centred on the lab's stage */
export function drawConcept(s: V2Sink, cam: V2Cam, T: V2Tier, id: ConceptId, age: number) {
  switch (id) {
    case 'prismatic-slash': for (let i = 0; i < 3; i++) slash(s, cam, T, LAB_SLASH[i], age - i * 11); break;
    case 'crystal-burst': crystalBurst(s, cam, T, 0, 1.2, age - 2, 1, 51); break;
    case 'arcane-storm': case 'meteor-rain': case 'crystal-starfall': {
      const v: AoeVariant = id === 'meteor-rain' ? 'A' : id === 'crystal-starfall' ? 'B' : 'C';
      aoeCharge(s, cam, T, 0, 0, age, 10, 33); aoeField(s, cam, T, v, LAB_AOE, age - 10); break;
    }
    case 'lumen-vortex': lumenVortex(s, cam, T, LAB_VORTEX, age); if (age >= LAB_VORTEX.life - 2) crystalBurst(s, cam, T, 0, 0, age - LAB_VORTEX.life + 2, 0.7, 61); break;
    case 'signature-burst': ultAura(s, cam, T, 0, 0, age, 9, 70); lotusSigil(s, T, 0, 0, 3.6, age * 0.02, Math.min(1, age / 6) * (1 - sat((age - 52) / 10))); signatureBurst(s, cam, T, 0, 0, age - 12, 71, 40); break;
  }
}
