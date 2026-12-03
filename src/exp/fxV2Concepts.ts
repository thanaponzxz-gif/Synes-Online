// P-AB "Prismatic Flow" v2 prototype: the composed effects, engine-free (fxV2Prims.ts shapes + fxV2Lib.ts layers). Used by the
// in-game layer (fxV2Core.ts, `?fx=v2`) and by the preview scene (vfxLab.ts, `?vfxlab=1`). Working names, NOT approved designs.
// REQ-016 build style of every effect here: style 3 (geometry + Kenney CC0 atlas sprites, one batch); `style 1` (geometry only)
// is the same code with the atlas off (V2Sink.tex = false). Team A picks (REQ-016 is still open).
// Every number here is "ค่าทดลอง รอทีม A" unless a comment cites a design value. Times are sim ticks (30 Hz). Nothing reads a clock,
// Math.random or the sim: a picture of (parameters, age) only.
import {
  PAL, prism, hash01, sat, easeOut, star, glow, mote, streak, shard, petal, ring, disc, polar, crescent, crescentRim, arcPoint, hoop, quad,
  sprite, spritePlane, spriteStreak, spriteGround, fitScale, GAME_FOCAL,
  type RGB, type V2Sink, type V2Cam,
} from './fxV2Prims.ts';
import { LIB, emit, pulse, type Timeline, type Emit, type Pulse } from './fxV2Lib.ts';
import { KIT, kit, kitSoft, kitArc, kitStamp, kitFacets, type KitMesh } from './fxV2Kit.ts';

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
  fieldEnd: { ...LIB.dissipate, radius: 3.0, count: 14 } as Emit,
  ultShards: { ...LIB.crystals, count: 12, dir: 'out', speed: [0.12, 0.18], rise: 0.08, size: [0.22, 0.14] } as Emit,
  ultWave1: { ...LIB.shockwave, life: 12, size: [0.4, 3.6] } as Pulse,
  ultWave2: { ...LIB.shockwave, life: 12, size: [0.4, 3.2], color: ['lavender', 'violet'] } as Pulse,
  ultStar: { ...LIB.critStar, life: 12, size: [0.5, 1.1] } as Pulse,
  ultMotes: { ...LIB.dissipate, count: 14, radius: 1.8, life: [16, 22], spread: 10 } as Emit,
  ultSmoke: { ...LIB.smoke, count: 5, radius: 1.2 } as Emit,
  auraMotes: { ...LIB.dissipate, dir: 'in', shape: 'ring', radius: 1.4, speed: [0.05, 0.08], rise: 0.06, count: 12, spread: 4, life: [6, 9] } as Emit,
  auraStars: { ...LIB.twinkle, radius: 0.6, count: 6, spread: 9 } as Emit,
  /** the slash's smoke: short wisps (DES-007 §3.4: the smoke of a cut is gone with it) */
  slashSmoke: { ...LIB.smoke, life: [2, 3], spread: 0, fadeIn: 0.1, fadeOut: 0.3 } as Emit,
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
/** DES-007 §3.4 / DES-023 V3: every layer of a slash (the trail ribbon, the arc, the bright core, the smoke, the sparks and shards) is gone this
 *  many ticks after the cut ends (the tick the blade reaches the far edge: 5 / 5 / 9 of the action, the pulse for skill 3 and the ult) */
export const SLASH_LIFE = 3;
/** DES-023 V6: what the step's intensity (1.0 / 1.2 / 1.5) multiplies, and only this: the brightness of the edge and the core (`bright`), the
 *  emphasis of the shape (the rim's width, the textured arc's weight) and the spark variation (how many). It never multiplies the radius, the
 *  width of the band, the cone, the sweep or any size of the hit picture, and it has nothing to do with the hitbox or the damage. */
export const intensityGain = (I: number) => ({ bright: Math.min(1.25, 0.75 + 0.25 * I), rim: Math.sqrt(I), emphasis: Math.min(1.15, I), sparks: I });
export function slash(s: V2Sink, cam: V2Cam, T: V2Tier, p: SlashP, age: number) {
  if (age < -1) return;
  const life = Math.min(p.life, SLASH_LIFE), f = sat((age - p.sweep) / life);
  if (f >= 1) return;
  const head = age <= p.sweep ? easeOut(sat((age + 1) / (p.sweep + 1))) : 1;
  const tail = age <= p.sweep ? Math.max(0, head - 0.85) : Math.min(0.97, 0.15 + f * 0.85);
  const G = intensityGain(p.intensity), a = Math.pow(1 - f, 1.2), R = p.R + 0.3 * f, w = p.w * (1 - 0.45 * f), segs = T.segs;
  // 1. under-layer: a wide soft deep-violet band for contrast on the pale ground (not on Low)
  if (T.ground) crescent(s, p.x, p.z, p.face, p.half, p.dir, R + 0.04, p.y0 - 0.04, p.y1 - 0.04, w * 1.6, tail, head, PAL.deep, 0, PAL.deep, 0.3 * a * T.glow * G.bright, segs, 0);
  // 2. the body: inner colour soft, outer colour strong, a little light added (the kit arc's feathered band when loaded)
  const km = kit(p.arc ?? 'slash_a');
  if (km) { kitArc(s, km, p.x, p.z, p.face, p.half, p.dir, R - w * 0.3, p.y0 - 0.03, p.y1 - 0.03, w * 1.1, tail, head, p.inner, 0.55 * a, 0.1); kitArc(s, km, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, w * 0.8, tail, head, p.body, Math.min(1, 0.95 * a * G.bright), 0.3); }
  else crescent(s, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, w, tail, head, p.inner, 0.35, p.body, Math.min(1, 0.9 * a * G.bright), segs, 0.2);
  // 3. the textured arc (Kenney slash_02) laid on the slash plane at the peak: the soft painted edge
  if (s.tex && age >= p.sweep - 1) {
    const k = sat((age - p.sweep + 1) / (life + 1)), fx = Math.cos(p.face), fz = Math.sin(p.face), sx = -fz * p.dir, sz = fx * p.dir, ym = (p.y0 + p.y1) / 2, tilt = (p.y1 - p.y0) * 0.5;
    const Ru = R * 1.15 * (1 + 0.15 * k), Rv = R * 0.95 * (1 + 0.15 * k);
    spritePlane(s, p.heavy > 0 ? 'slash_04' : 'slash_02', p.x + fx * R * 0.05, ym + 0.05, p.z + fz * R * 0.05, sx * Ru, tilt, sz * Ru, -fx * Rv, 0.25, -fz * Rv, p.body, 0.75 * (1 - k) * G.emphasis, 0.85);
  }
  // 4. the echo: a thinner crescent inside, mostly light
  if (p.echo) crescent(s, p.x, p.z, p.face, p.half, p.dir, R - w * 0.55, p.y0 + 0.05, p.y1 + 0.05, w * 0.5, Math.max(0, tail - 0.05), head * 0.97, p.echo, 0.2, p.echo, 0.75 * a, segs, 0.6);
  // 5. the bright core: a white additive rim on the outer edge
  crescentRim(s, p.x, p.z, p.face, p.half, p.dir, R + 0.01, p.y0, p.y1, (0.05 + 0.05 * p.heavy) * G.rim, tail, head, PAL.white, Math.min(1, a * G.bright), segs, 1);
  // 6. sparks shed along the arc as the head passes them (they fly outward and fall); each is gone by the end of the slash's life
  const n = Math.round(nParts(T, 4 + 6 * p.heavy) * G.sparks), end = p.sweep + life;
  for (let i = 0; i < n; i++) {
    const u = 0.12 + 0.82 * hash01(p.seed, i), sa = age - u * p.sweep, sl = Math.min(5 + 2 * hash01(p.seed, i + 50), end - u * p.sweep);
    if (sa < 0 || sa > sl) continue;
    arcPoint(AP, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, u);
    const v = 0.08 + 0.07 * hash01(p.seed, i + 100), k = 1 - sa / sl;
    streak(s, cam, AP.x + AP.c * v * sa, AP.y + 0.04 * sa - 0.006 * sa * sa, AP.z + AP.s * v * sa, AP.c, 0.3, AP.s, 0.2 * k + 0.05, 0.035, PAL.white, i & 1 ? PAL.lumen : PAL.lavender, k, 1);
  }
  // 7. heavy: crystal shards thrown off the arc when the sweep ends
  if (p.heavy > 0 && T.shards && age >= p.sweep) {
    const m = Math.round(nParts(T, 6 * p.heavy) * G.sparks), sa = age - p.sweep;
    for (let i = 0; i < m; i++) {
      const sl = Math.min(9 + 3 * hash01(p.seed, i + 200), life); if (sa > sl) continue;
      arcPoint(AP, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, 0.1 + 0.8 * hash01(p.seed, i + 210));
      const v = 0.07 + 0.06 * hash01(p.seed, i + 220), phi = hash01(p.seed, i + 230) * Math.PI + sa * 0.35, k = 1 - sa / sl;
      const dx = AP.c * Math.cos(phi), dy = Math.sin(phi), dz = AP.s * Math.cos(phi), l = Math.hypot(dx, dy, dz) || 1;
      shard(s, cam, AP.x + AP.c * v * sa, AP.y + 0.12 * sa - 0.012 * sa * sa, AP.z + AP.s * v * sa, dx / l, dy / l, dz / l, 0.14 + 0.06 * hash01(p.seed, i + 240), 0.045, i & 1 ? PAL.lavender : PAL.hi, PAL.deep, k * 0.95, 0.15);
    }
  }
  // 8. smoke: a few soft wisps where the arc was (Medium+), squeezed to end with the slash
  if (T.ground && f > 0) {
    arcPoint(AP, p.x, p.z, p.face, p.half, p.dir, R, p.y0, p.y1, 0.55);
    emit(s, cam, T, X.slashSmoke, AP.x, AP.y - 0.2, AP.z, 0, 0, age - p.sweep, p.seed + 7, 0.5 + 0.4 * p.heavy, 0.7 * G.emphasis, 2 + Math.round(p.heavy * 2), life);
  }
}

// ------------------------------------------------------------------ impact feedback (a real hit only) + the enemy's hit response
/** One hit = two parts. The SPARK GROUP (flash, glow, the hit response ring, sparks, motes, the crit star) is the confirmation mark: DES-007
 *  §8.4.5 caps its projected size at 18 CSS px (combo 1 / 2) or 24 px (combo 3, skills, ult) at S = 1, and gives it 3 / 4 ticks. The GROUND
 *  REACTION (a shockwave at the target's feet, dust, smoke, and for combo 3 only a few crystals) is a separate, short layer (<= 8 ticks). */
export interface ImpactP {
  x: number; y: number; z: number; /** unit, from the target toward the player */ nx: number; nz: number;
  /** relative size of the spark group, 0..1 of its px cap (the cap, not this number, fixes the size on screen) */ scale: number;
  sparks: number; crit: boolean; finisher: boolean; seed: number; /** target centre (the hit response) */ tx: number; tz: number; ty: number;
  /** DES-007 §8.4.5: px cap of the spark group at S = 1 (18 or 24) and its life in ticks (3 or 4) */ cap: number; life: number;
  /** the ground reaction: its life in ticks (0 = none, <= 8), its size in m, and whether crystals rise (combo 3 only: DES-007 gives skill 3 and the ult none) */ gLife: number; gscale: number; spikes: boolean;
}
/** the longest any part of a hit lives (the ground reaction) */
export const IMPACT_LIFE = 8;
/** DES-007 §8.4.5 (approved, team A): the hit confirmation is TWO SHORT PARALLEL OFFSET LINE-CRESCENTS + thin crystal shards (no star, no flash,
 *  no bloom, no glow). Line lengths (main / second) 0.16 / 0.10 m for combo 1 / 2 (3 ticks, cap 18 px) and 0.24 / 0.14 m for combo 3, skills
 *  and the ult (4 ticks, cap 24 px); width 0.025 m; opacity <= 0.75, linear fade; Medium <= 3 shards per point, Low none. */
export const SPARK_LINES: Readonly<Record<18 | 24, readonly [number, number]>> = { 18: [0.16, 0.10], 24: [0.24, 0.14] };
export const SPARK_W = 0.025;
export const SPARK_ALPHA = 0.75;
export const SPARK_SHARDS = 3;
/** how many metres across (bounding box, any rotation) one group is at scale 1, by cap: measured by tests/fxV2r2.test.ts, used to reduce the world
 *  size when the target is near the camera (DES-007 §8.4.5: "ลดขนาดโลกหากอยู่ใกล้กล้องเกิน cap") */
export const SPARK_EXT: Readonly<Record<18 | 24, number>> = { 18: 0.34, 24: 0.46 };
/** the world scale of the spark group: 1 (the design sizes above), reduced only when the target is nearer than the cap allows */
export const sparkScale = (cam: V2Cam, p: ImpactP) => Math.min(1, fitScale(cam, p.x, p.y, p.z, p.cap, SPARK_EXT[p.cap === 18 ? 18 : 24]));
/** one short line-crescent in the camera plane: a thin curved strip, `len` long, bowed by `bow`, tapering to both ends, centred at (x,y,z) + `off` */
function lineCrescent(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, ang: number, len: number, bow: number, w: number, offP: number, offA: number, head: RGB, tail: RGB, a: number, segs: number) {
  if (a <= 0.01 || len <= 0) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ax = ca * cam.rx + sa * cam.ux, ay = ca * cam.ry + sa * cam.uy, az = ca * cam.rz + sa * cam.uz; // along
  const px = -sa * cam.rx + ca * cam.ux, py = -sa * cam.ry + ca * cam.uy, pz = -sa * cam.rz + ca * cam.uz; // perpendicular
  let lx = 0, ly = 0, lz = 0, lhx = 0, lhy = 0, lhz = 0, lc = head, la = a;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs - 0.5, t = u * 2, sag = bow * (1 - t * t), hw = (w / 2) * (1 - 0.75 * t * t), al = offA + u * len, ap = offP + sag;
    const cx = x + ax * al + px * ap, cy = y + ay * al + py * ap, cz = z + az * al + pz * ap;
    const c = i / segs < 0.5 ? head : tail, aa = a * (1 - 0.35 * Math.abs(t)), hx = px * hw, hy = py * hw, hz = pz * hw;
    if (i > 0) quad(s, lx - lhx, ly - lhy, lz - lhz, lx + lhx, ly + lhy, lz + lhz, cx + hx, cy + hy, cz + hz, cx - hx, cy - hy, cz - hz, lc, la, lc, la, c, aa, c, aa, 1);
    lx = cx; ly = cy; lz = cz; lhx = hx; lhy = hy; lhz = hz; lc = c; la = aa;
  }
}
export function impactSpark(s: V2Sink, cam: V2Cam, T: V2Tier, p: ImpactP, age: number) {
  const L = p.life;
  if (age < 0 || age >= L) return;
  const sc = sparkScale(cam, p), k = age / L, fade = SPARK_ALPHA * (1 - k), [l1, l2] = SPARK_LINES[p.cap === 18 ? 18 : 24];
  s.exact = true; // exact colours and a linear fade: the batch's soft-edge light cut must not shorten the 3 / 4 ticks
  const { x, y, z } = p, h0 = hash01(p.seed, 7), ang = (h0 - 0.5) * 1.5 + (hash01(p.seed, 8) < 0.5 ? 0.9 : -0.9), segs = T.id === 'low' ? 4 : 6, w = SPARK_W * sc;
  // 1. the two parallel offset line-crescents (main: white-lumen; second: violet, shorter, offset beside and behind the first)
  lineCrescent(s, cam, x, y, z, ang, l1 * sc, 0.035 * sc, w, 0.012 * sc, 0, PAL.hi, PAL.lumen, fade, segs);
  lineCrescent(s, cam, x, y, z, ang, l2 * sc, 0.025 * sc, w, -0.034 * sc, -0.03 * sc, PAL.violet, PAL.violet, fade, segs);
  // 2. thin crystal shards flung off the hit point (Medium / High only, <= 3 per point; Low has none)
  if (T.shards) {
    const n = p.cap === 18 ? 2 : SPARK_SHARDS;
    for (let i = 0; i < n; i++) {
      const a = ang + (hash01(p.seed, 20 + i) - 0.5) * 2.4 + (i - 1) * 1.7, ca = Math.cos(a), sa = Math.sin(a), dx = ca * cam.rx + sa * cam.ux, dy = ca * cam.ry + sa * cam.uy, dz = ca * cam.rz + sa * cam.uz;
      const r = (0.035 + 0.055 * k + 0.02 * hash01(p.seed, 30 + i)) * sc, len = (0.05 + 0.03 * hash01(p.seed, 40 + i)) * sc;
      shard(s, cam, x + dx * r, y + dy * r, z + dz * r, dx, dy, dz, len, 0.011 * sc, i & 1 ? PAL.lumen : PAL.hi, PAL.violet, fade, 1);
    }
  }
  s.exact = false;
}
export function impactGround(s: V2Sink, cam: V2Cam, T: V2Tier, p: ImpactP, age: number) {
  const L = p.gLife, sc = p.gscale;
  if (L <= 0 || age < 0 || age >= L) return;
  pulse(s, cam, LIB.shockwave, p.tx, 0.05, p.tz, age, sc * 1.1, 1, 0, L);
  if (!s.tex) { const wk = sat(age / L); if (wk < 1) ring(s, p.tx, p.tz, (0.35 + 1.25 * easeOut(wk)) * sc, 0.12 * sc, PAL.lumen, 0.8 * (1 - wk), T.ringN, 0.05, 0.2); }
  if (p.spikes && T.shards) crystalSpikes(s, cam, T, p.tx, p.tz, age, 0.55 * sc, p.seed, 6, L);
  emit(s, cam, T, LIB.dust, p.tx, 0.12, p.tz, 0, 0, age, p.seed + 3, sc, 1, Infinity, L);
  emit(s, cam, T, LIB.smoke, p.tx, 0.3, p.tz, 0, 0, age - 2, p.seed + 4, sc * 0.8, 0.8, Infinity, L - 2);
}
/** both parts of a hit (the lab and the tests draw it this way; the game draws the same two calls) */
export function impact(s: V2Sink, cam: V2Cam, T: V2Tier, p: ImpactP, age: number) { impactSpark(s, cam, T, p, age); impactGround(s, cam, T, p, age); }

/** crystal spikes erupting from the ground in a ring around (x,z), then sinking: the shared part of Crystal Burst. `cap` = the age by which all are gone */
function crystalSpikes(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, scale: number, seed: number, base: number, cap = Infinity) {
  const n = nParts(T, base) + (T.id === 'low' ? 0 : 2);
  for (let i = 0; i < n; i++) {
    const life = Math.min(14 + 4 * hash01(seed, i + 400), cap), k = age / life; if (k >= 1 || age < 0) continue;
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
  if (T.ground) disc(s, x, z, R, PAL.teal, 0.03 * a, PAL.teal, 0.08 * a, Math.round(T.ringN / 1.5), 0.025, 0);
  ring(s, x, z, R, 0.12, PAL.deep, 0.45 * a, T.ringN, 0.04, 0); // dark under-line: the edge reads on pale sand
  ring(s, x, z, R, 0.07, edge, 0.95 * a, T.ringN, 0.05, 0.3);
  ring(s, x, z, R - 0.22, 0.025, PAL.white, 0.6 * a, T.ringN, 0.055, 1);
  if (s.tex) spriteGround(s, 'magic_02', x, 0.058, z, R * 0.86, -rot * 0.7, PAL.lumen, 0.4 * a, 0.25); // mostly alpha: on pale sand an additive tint washes toward yellow-white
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
  if (v === 'A') {
    runeCircle(s, T, p.x, p.z, R, age * 0.02, a, PAL.hi, PAL.lavender, 'lobes', 8, 0.06);
    // a second rune layer turning against the first (DES-023 V2 "layered"): one thin curve + one ground sprite (a whole second runeCircle costs 400-900 triangles)
    if (s.tex) spriteGround(s, 'magic_02', p.x, 0.062, p.z, R * 0.64, age * 0.03, PAL.lavender, 0.3 * a, 0.3);
    polar(s, p.x, p.z, -age * 0.03, 0.03, PAL.lavender, 0.7 * a, 'poly', R * 0.5, 6, 0, Math.max(16, Math.round(T.runeN / 2)), 0.066, 0.4);
  }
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
  if (v === 'A') meteorRain(s, cam, T, p, age, out, R); // A is the primary direction (DES-023 V2): its own, denser rain
  else {
    // the sky source of B and C
    if (v === 'B') emit(s, cam, T, X.skyStars, p.x, 5.2, p.z, 0, 0, age, p.seed + 11, R / 4.5, a);
    else if (s.tex) { for (let i = 0; i < 3; i++) sprite(s, cam, 'smoke_07', p.x + (i - 1) * R * 0.45, 6.4 + 0.2 * (i & 1), p.z, R * 0.55, age * 0.01 + i, PAL.violet, 0.35 * a, 0.2); }
    const per = Math.max(1, Math.round(p.perWave * (T.id === 'low' ? 0.5 : T.id === 'high' ? 1.4 : 1)));
    for (let j = 0; j < p.waves.length; j++) {
      const land0 = p.waves[j];
      for (let i = 0; i < per; i++) {
        const sd = j * 31 + i, u = R * 0.88 * Math.sqrt(hash01(p.seed, sd)), th = TAU * hash01(p.seed, sd + 1000), land = land0 + (hash01(p.seed, sd + 2000) - 0.5) * 4;
        const lx = p.x + Math.cos(th) * u, lz = p.z + Math.sin(th) * u;
        if (v === 'C') { arcBolt(s, cam, T, lx, lz, age - land, sd + p.seed, out); continue; }
        const fall = p.fall + 3, fk = (age - (land - fall)) / fall;
        if (fk >= 0 && fk < 1) { // B: straight-down stars that twinkle as they fall
          const hy = 6 * (1 - fk * fk);
          if (s.tex) { spriteStreak(s, cam, 'trace_06', lx, hy + 0.1, lz, 0, -1, 0, 1.3, 0.3, PAL.lavender, 0.7 * out, 1); sprite(s, cam, 'star_07', lx, hy, lz, 0.32 + 0.08 * Math.sin(age * 1.3 + sd), 0, PAL.white, out, 1); }
          else mote(s, cam, lx, hy, lz, 0.12, PAL.white, out, 1);
        } else if (fk >= 1) {
          const ia = age - land, ik = ia / 12; if (ik >= 1) continue;
          // the landing: a ripple, a flash, fragments
          if (s.tex) { spriteGround(s, 'circle_02', lx, 0.06, lz, 0.25 + 1.0 * easeOut(ik), 0, PAL.lavender, 0.9 * (1 - ik) * out, 0.7); if (ia < 4) sprite(s, cam, 'magic_03', lx, 0.35, lz, 0.38 * (1 - ia / 4) + 0.12, sd, PAL.white, 0.85 * (1 - ia / 4) * out, 1); }
          else ring(s, lx, lz, 0.2 + 0.9 * easeOut(ik), 0.07, PAL.lumen, 0.85 * (1 - ik) * out, Math.max(12, Math.round(T.ringN / 2)), 0.06, 0.4);
          if (T.shards) crystalSpikes(s, cam, T, lx, lz, ia, 0.32, sd + p.seed, 3);
        }
      }
    }
  }
  // dissipation: motes rising from the circle as it fades
  if (out < 1) emit(s, cam, T, X.fieldEnd, p.x, 0.1, p.z, 0, 0, age - (p.life - 10), p.seed + 13, R / 4.5);
}

// ------------------------------------------------------------------ variant A: Prismatic Meteor Rain (DES-023 V2: the primary direction)
/** What the game camera sees of a meteor storm: it looks down (the top of the picture is 4.6 m up over the field), so a meteor is the last 4-5 m of a long
 *  slanted streak coming in from the top edge: a white-hot head and a long violet-white tail, landing in a burst of light on the ground. A wide scatter
 *  of them covers the whole disc on the sim's pulses. The area is the sim's: the big landings of a wave are on the pulse tick (every 9 ticks from the
 *  first, 7 waves), every landing is inside R (4.5 m) and every ground mark is inside R. Reference: Master Visual Reference Pack, the "AOE meteor
 *  shower" panels (images 5-8): long diagonal streaks, rings on the ground, violet-white bursts with crystal sparks. */
export const RAIN = {
  /** big meteors (head mesh + bright trail + a burst + a ripple) and small ones (a streak + a glint) per wave, by tier */
  big: { low: 1, medium: 3, high: 4 }, small: { low: 3, medium: 6, high: 10 },
  /** m the big / small ones' ground marks reach beyond their landing point (the landing is kept this far inside R) */
  bigReach: 1.5, smallReach: 0.8,
  /** ticks of fall and of the ground burst */
  fallBig: 9, fallSmall: 7, burstBig: 10, burstSmall: 6,
} as const;
const frac = (x: number) => x - Math.floor(x);
const GOLD_ANGLE = 2.399963;
/** where meteor `n` of the field lands (relative to its centre): a golden-angle scatter, sqrt radius, so waves fill the disc without clumping */
export function rainLanding(seed: number, n: number, rMax: number, out: { x: number; z: number }) {
  const th = n * GOLD_ANGLE + seed, r = Math.sqrt(frac(n * 0.7548776662 + 0.12 * hash01(seed, n))) * rMax;
  out.x = Math.cos(th) * r; out.z = Math.sin(th) * r;
  return out;
}
const LP = { x: 0, z: 0 };
/** sparks thrown up from a big landing */
const RAIN_BURST = { ...LIB.burst, count: 8, life: [7, 10], speed: [0.05, 0.11], size: [0.11, 0.03] } as Emit;
export function meteorRain(s: V2Sink, cam: V2Cam, T: V2Tier, p: AoeP, age: number, out: number, R: number) {
  const bigN = RAIN.big[T.id], smallN = s.tex ? RAIN.small[T.id] : Math.round(RAIN.small[T.id] * 0.6), per = bigN + smallN; // geometry-only (no atlas) draws the small ones with more triangles: fewer of them
  for (let j = 0; j < p.waves.length; j++) {
    const land0 = p.waves[j], wa = age - land0;
    // the pulse: a soft ring leaves the centre and reaches the field's edge: the area the sim hits, once per wave
    const ripple = kitSoft('ring');
    if (T.ground && ripple && wa >= 0 && wa < 8) { const k = wa / 8, r = R * 0.98 * easeOut(k); kitStamp(s, ripple, p.x, 0.062, p.z, r, 0, 0, 0, 1, 0, 0, 0, r, PAL.lumen, 0.5 * (1 - k) * out, 0.6); }
    for (let i = 0; i < per; i++) {
      const big = i < bigN, n = j * per + i, rMax = R - (big ? RAIN.bigReach : RAIN.smallReach);
      rainLanding(p.seed, n, rMax, LP);
      const lx = p.x + LP.x, lz = p.z + LP.z, h1 = hash01(p.seed, n + 500), h2 = hash01(p.seed, n + 600);
      const land = big ? land0 : land0 + Math.round((h1 - 0.5) * 5), fall = big ? RAIN.fallBig : RAIN.fallSmall, fk = (age - (land - fall)) / fall;
      if (fk >= 0 && fk < 1) {
        // the fall: a long slanted line in from the top edge (the slant is the same for all, a little different for each)
        const ox = -(0.55 + 0.25 * h1), oz = -(0.3 + 0.15 * h2), H = big ? 9 : 8, e = 0.55 * fk + 0.45 * fk * fk;
        const hx = lx + ox * H * (1 - e), hy = H * (1 - e), hz = lz + oz * H * (1 - e), dl = Math.hypot(ox, 1, oz), dx = -ox / dl, dy = -1 / dl, dz = -oz / dl;
        const len = big ? 4.2 + 1.2 * fk : 2.6 + 0.6 * fk;
        if (s.tex) {
          if (big) spriteStreak(s, cam, 'trace_06', hx, hy, hz, dx, dy, dz, len * 1.15, 2.8, PAL.violet, 0.8 * out, 0.5); // wide violet body (reads on pale ground)
          spriteStreak(s, cam, 'trace_06', hx, hy, hz, dx, dy, dz, len * (big ? 1 : 1.1), big ? 1.4 : 0.7, big ? PAL.hi : PAL.hi, 0.95 * out, 1); // bright core
          spriteStreak(s, cam, 'trace_06', hx, hy, hz, dx, dy, dz, len * (big ? 0.9 : 0.8), big ? 0.55 : 0.3, PAL.white, out, 1); // the white filament in the core
        } else streak(s, cam, hx, hy, hz, dx, dy, dz, len * 0.6, big ? 0.3 : 0.14, PAL.white, PAL.violet, 0.9 * out, 0.8);
        if (big) {
          const km = kit('meteor');
          if (km) { // tip at the head, its hollow tail (+Y) back along the fall
            let ax = -dz; const ay = 0; let az = dx; const al = Math.hypot(ax, ay, az) || 1; ax /= al; az /= al; // d x (0,1,0)
            const cx2 = dy * az - dz * ay, cy2 = dz * ax - dx * az, cz2 = dx * ay - dy * ax, sc = 0.5, wd = 0.42; // a compact head: the long tail is the streak sprite
            kitStamp(s, km, hx, hy, hz, ax * sc * wd, ay * sc * wd, az * sc * wd, -dx * sc, -dy * sc, -dz * sc, cx2 * sc * wd, cy2 * sc * wd, cz2 * sc * wd, PAL.hi, 0.8 * out, 0.8);
          } else shard(s, cam, hx, hy, hz, dx, dy, dz, 0.45, 0.14, PAL.hi, PAL.deep, out, 0.3);
          if (s.tex) { sprite(s, cam, 'flare_01', hx, hy, hz, 1.25, 0, PAL.lavender, 0.9 * out, 1); sprite(s, cam, 'star_07', hx, hy, hz, 0.62, age * 0.3 + n, PAL.white, out, 1); }
        } else if (s.tex) sprite(s, cam, 'flare_01', hx, hy, hz, 0.46, 0, PAL.white, 0.9 * out, 1);
        else mote(s, cam, hx, hy, hz, 0.08, PAL.white, out, 1);
      } else if (fk >= 1) {
        const ia = age - land, life = big ? RAIN.burstBig : RAIN.burstSmall, ik = ia / life; if (ik >= 1) continue;
        if (big) {
          // the burst: a soft ring on the ground, a pool of light, a standing star flash, motes and crystal chips (all inside the field)
          const rg = kitSoft('ring_s'), st = kitSoft('star');
          if (rg) { const r = 0.3 + 0.75 * easeOut(ik), r2 = 0.15 + 0.6 * easeOut(sat((ia - 2) / life)); kitStamp(s, rg, lx, 0.064, lz, r, 0, 0, 0, 1, 0, 0, 0, r, PAL.lumen, 1.0 * (1 - ik) * out, 0.6); if (ia >= 2) kitStamp(s, rg, lx, 0.066, lz, r2, 0, 0, 0, 1, 0, 0, 0, r2, PAL.white, 0.7 * (1 - ik) * out, 0.8); }
          else if (s.tex) spriteGround(s, 'circle_02', lx, 0.06, lz, 0.25 + 0.7 * easeOut(ik), 0, PAL.lumen, 0.9 * (1 - ik) * out, 0.7);
          else ring(s, lx, lz, 0.2 + 0.7 * easeOut(ik), 0.07, PAL.lumen, 0.85 * (1 - ik) * out, Math.max(12, Math.round(T.ringN / 2)), 0.06, 0.4);
          if (s.tex && T.ground) spriteGround(s, 'light_01', lx, 0.05, lz, 1.0, 0, PAL.lavender, 0.55 * (1 - ik) * out, 1);
          if (s.tex && ia < 6) spriteStreak(s, cam, 'trace_06', lx, 0.05, lz, 0, -1, 0, 2.6 * (1 - 0.4 * ia / 6), 0.75, PAL.hi, 0.85 * (1 - ia / 6) * out, 1); // the landing's column of light
          if (ia < 5) {
            const q = 1 - ia / 5;
            if (st) { const r = 0.7 + 0.5 * (1 - q); kitStamp(s, st, lx, 0.5, lz, r, 0, 0, 0, r * 1.2, 0, 0, 0, r, PAL.white, 0.95 * q * out, 1); }
            else if (s.tex) sprite(s, cam, 'star_09', lx, 0.4, lz, 0.55 * q + 0.15, n, PAL.white, 0.9 * q * out, 1);
            else star(s, cam, lx, 0.4, lz, 0.6 * q, 6, n, PAL.white, PAL.lavender, q * out, 0.1, 1);
          }
          emit(s, cam, T, RAIN_BURST, lx, 0.2, lz, 0, 0, ia, p.seed + n, 0.8, out, 8);
          if (T.shards) emit(s, cam, T, LIB.crystals, lx, 0.15, lz, 0, 0, ia, p.seed + n + 99, 0.42, out, 3, life);
        } else {
          if (s.tex) { spriteGround(s, 'circle_02', lx, 0.06, lz, 0.18 + 0.4 * easeOut(ik), 0, PAL.lavender, 0.8 * (1 - ik) * out, 0.7); if (ia < 3) sprite(s, cam, 'star_07', lx, 0.25, lz, 0.22 * (1 - ia / 3) + 0.06, n, PAL.white, 0.85 * (1 - ia / 3) * out, 1); }
          else ring(s, lx, lz, 0.15 + 0.4 * easeOut(ik), 0.05, PAL.lavender, 0.8 * (1 - ik) * out, 10, 0.06, 0.4);
        }
      }
    }
  }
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
/** DES-007 §3.4 / DES-023 V3: the ult's layers fade within 8 ticks after the last pulse; the climax is drawn only inside that window (age = ticks
 *  since the last pulse). The older 28-tick burst is not approved. */
export const SIG_LIFE = 8;
/** the climax over (x,z): lotus petals rising and opening, a narrow light column, crescents circling, shards, two shock rings,
 *  light accents on the ground around it. No full-screen flash; the column is 0.35 m wide so nothing behind it is hidden. It opens in 3 ticks,
 *  holds, and every layer is gone at SIG_LIFE. */
export function signatureBurst(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, seed: number) {
  if (age < 0 || age >= SIG_LIFE) return;
  const out = 1 - sat((age - 3) / (SIG_LIFE - 3)), open = easeOut(sat(age / 3)), L = SIG_LIFE;
  // environment light accents: soft lights laid on the ground around the bloom (they fade with it)
  if (s.tex && T.ground) for (let i = 0; i < 5; i++) { const th = i * 1.257 + seed, r = 2.2 + 0.8 * hash01(seed, i); pulse(s, cam, LIB.groundLight, x + Math.cos(th) * r, 0.04, z + Math.sin(th) * r, age - 0.3 * i, 0.8, out, 0, L - 0.3 * i); }
  if (s.tex) pulse(s, cam, LIB.groundLight, x, 0.05, z, age, 1.2, 0.6 * out, 0, L);
  // petals: 8 large outer (lavender, white edge) and 8 inner (cyan), rising from the ground and opening
  const nOut = T.id === 'low' ? 6 : 8;
  for (let ring2 = 0; ring2 < 2; ring2++) {
    const n = ring2 === 0 ? nOut : (T.id === 'low' ? 0 : 8);
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU + (ring2 ? TAU / (2 * n) : 0) + age * 0.03, lean = (ring2 ? 0.25 : 0.45) + (ring2 ? 0.35 : 0.65) * open;
      const dx = Math.cos(th) * lean, dy = 1, dz = Math.sin(th) * lean, l = Math.hypot(dx, dy, dz);
      const len = (ring2 ? 1.1 : 1.7) * (0.3 + 0.7 * open), r0 = ring2 ? 0.2 : 0.35;
      petal(s, x + Math.cos(th) * r0, 0.04, z + Math.sin(th) * r0, dx / l, dy / l, dz / l, -Math.sin(th), 0, Math.cos(th), len, len * 0.34, ring2 ? PAL.lumen : PAL.lavender, PAL.white, 0.6 * out, ring2 ? 0.5 : 0.25);
    }
  }
  // the column: narrow, from above the head (1.8 m) up, so it never covers the body
  const ck = sat(age / L);
  const kp = kit('pillar');
  if (kp) { const wk = 0.5 + 0.5 * easeOut(sat(age / 2)), r2 = 0.55 * wk; kitStamp(s, kp, x, 1.8, z, r2, 0, 0, 0, 1.25, 0, 0, 0, r2, PAL.lumen, 0.45 * (1 - ck) * out, 1, ck * 0.9 - 0.1, 2); }
  else {
    const w = 0.35 * (0.5 + 0.5 * easeOut(sat(age / 2))), H0 = 1.8, Hc = 5.5, rx = cam.rx * w, rz = cam.rz * w, ca = 0.45 * (1 - ck) * out;
    quad(s, x - rx, H0, z - rz, x, H0, z, x, Hc, z, x - rx, Hc, z - rz, PAL.lumen, 0, PAL.white, ca, PAL.white, 0, PAL.lumen, 0, 1);
    quad(s, x, H0, z, x + rx, H0, z + rz, x + rx, Hc, z + rz, x, Hc, z, PAL.white, ca, PAL.lumen, 0, PAL.lumen, 0, PAL.white, 0, 1);
  }
  // two crescents circling at waist height
  for (let c = 0; c < 2; c++) {
    const face = age * 0.9 + c * Math.PI, k2 = sat(age / L);
    crescent(s, x, z, face, 1.1, 1, 1.25 + 0.3 * k2, 0.7, 1.1, 0.32, 0, 1, PAL.violet, 0.3, c ? PAL.lumen : PAL.lavender, 0.85 * (1 - k2) * out, T.segs, 0.4);
  }
  // shards flying out, shock rings, the crystal star at the heart
  if (T.shards) emit(s, cam, T, X.ultShards, x, 1.0, z, 0, 0, age - 0.5, seed, 1, 1, Infinity, L);
  if (s.tex) { pulse(s, cam, X.ultWave1, x, 0.05, z, age, 1, 1, 0, L); pulse(s, cam, X.ultWave2, x, 0.06, z, age - 2, 1, 1, 0, L - 2); pulse(s, cam, X.ultStar, x, 2.5, z, age, 1, 1, 0, L); }
  else for (let w2 = 0; w2 < 2; w2++) { const wk = sat((age - w2 * 2) / 6); if (wk > 0 && wk < 1) ring(s, x, z, 0.4 + 3.2 * easeOut(wk), 0.14, w2 ? PAL.lumen : PAL.lavender, 0.8 * (1 - wk) * out, T.ringN, 0.05, 0.3); }
  emit(s, cam, T, X.ultMotes, x, 0.3, z, 0, 0, age, seed + 3, 1, out, Infinity, L);
  emit(s, cam, T, X.ultSmoke, x, 0.2, z, 0, 0, age - 2, seed + 4, 1.4, 0.8, Infinity, L - 2);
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

// ------------------------------------------------------------------ abstract motion streaks (opt-in `&streaks=1`; DES-023 V4)
/** Straight light streaks behind a moving point, and speed lines out of the ult's centre. They stand where the old afterimage was and replace it:
 *  they are lines, never a figure (no copy of the character, no bone line, no body-height stack: the heights and the sideways offsets are scattered). */
export const STREAK_LIFE = 8;
export function motionStreaks(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, dx: number, dz: number, age: number, seed: number, alpha = 1) {
  if (age < 0 || age >= STREAK_LIFE) return;
  const n = nParts(T, 5), k = age / STREAK_LIFE;
  for (let i = 0; i < n; i++) {
    const lat = (hash01(seed, i) - 0.5) * 1.1, h = 0.25 + 1.15 * hash01(seed, i + 40), len = 1.1 + 1.2 * hash01(seed, i + 80), back = (0.2 + 0.6 * k) * len;
    const px = x - dz * lat - dx * back, pz = z + dx * lat - dz * back;
    if (s.tex) spriteStreak(s, cam, 'trace_06', px, h, pz, -dx, 0, -dz, len, 0.09, i & 1 ? PAL.lavender : PAL.hi, 0.7 * (1 - k) * alpha, 1);
    else streak(s, cam, px, h, pz, -dx, 0, -dz, len, 0.05, PAL.white, PAL.lavender, 0.7 * (1 - k) * alpha, 1);
  }
}
export function radialStreaks(s: V2Sink, cam: V2Cam, T: V2Tier, x: number, z: number, age: number, seed: number, alpha = 1) {
  if (age < 0 || age >= STREAK_LIFE) return;
  const n = nParts(T, 8), k = age / STREAK_LIFE;
  for (let i = 0; i < n; i++) {
    const th = (i / n) * TAU + 0.7 * hash01(seed, i), r = 0.9 + 1.9 * k + 0.5 * hash01(seed, i + 30), len = 0.8 + 0.8 * hash01(seed, i + 60), c = Math.cos(th), sn = Math.sin(th);
    const ex = x + c * r, ez = z + sn * r;
    if (s.tex) spriteStreak(s, cam, 'trace_06', ex, 0.12 + 0.5 * hash01(seed, i + 90), ez, -c, 0, -sn, len, 0.08, i & 1 ? PAL.lumen : PAL.lavender, 0.65 * (1 - k) * alpha, 1);
    else streak(s, cam, ex, 0.2, ez, -c, 0, -sn, len, 0.05, PAL.white, PAL.lavender, 0.65 * (1 - k) * alpha, 1);
  }
}

// ------------------------------------------------------------------ the kit's contact sheet (lab only)
/** how the contact sheet shows each kit piece: scale, height, the x shift that centres it, and where the game uses it (the caption) */
export const KIT_SHEET: Readonly<Record<string, { s: number; y: number; cx: number; use: string }>> = {
  slash_a: { s: 1.5, y: 0.9, cx: 0.85, use: 'combo 1 (arc body)' }, slash_b: { s: 1.5, y: 0.9, cx: 0.7, use: 'combo 2 (arc body)' }, slash_c: { s: 1.5, y: 0.9, cx: 0.5, use: 'combo 3, skill 3, ult pulses' },
  meteor: { s: 2.0, y: 1.0, cx: 0, use: 'skill 2 A: big meteor head' }, ring_wall: { s: 1.8, y: 0, cx: 0, use: 'skill 2 A/B/C: boundary wall (the 4.5 m edge)' },
  rune_ring: { s: 1.8, y: 0.05, cx: 0, use: 'skill 2 B: turning rune segments' }, pillar: { s: 1.0, y: -1.2, cx: 0, use: 'ult: light column (in the game it starts 1.8 m up; lowered here to show it)' },
  vortex: { s: 1.2, y: 0.05, cx: 0, use: 'skill 3 gather, ult aura' }, shard_a: { s: 3.0, y: 0, cx: 0, use: 'combo 3 ground chips, skill 2 B chips' }, shard_b: { s: 3.0, y: 0, cx: 0, use: 'combo 3 ground chips' },
  ring_flat: { s: 1.8, y: 0.05, cx: 0, use: 'RAW: not drawn in the game (hard edge)' }, ring_soft: { s: 1.8, y: 0.05, cx: 0, use: 'skill 2 A: wave ripple + landing ripples (soft)' },
  star: { s: 1.8, y: 0.9, cx: 0, use: 'RAW: not drawn in the game (hard edge)' }, star_soft: { s: 1.8, y: 0.9, cx: 0, use: 'skill 2 A: standing flash at a big landing (soft)' },
};
/** one kit piece alone, turning slowly, for the annotated contact sheet */
export function drawKitPiece(s: V2Sink, name: string, age: number) {
  const c = KIT_SHEET[name]; if (!c) return;
  // rune_ring is delivered as 8 child segments (rune_ring_0..7); every other piece is one mesh
  const parts = name === 'rune_ring' ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => KIT['rune_ring_' + i]).filter((m): m is KitMesh => !!m) : KIT[name] ? [KIT[name]] : [];
  const ph = age * 0.05, co = Math.cos(ph) * c.s, si = Math.sin(ph) * c.s;
  const Z = 3; // 3 m in front of the hero (the lab's hero stands at its origin): nothing hides the piece
  for (const m of parts) {
    kitStamp(s, m, -c.cx * co, c.y + c.cx * 0, c.cx * si + Z, co, 0, -si, 0, c.s, 0, si, 0, co, PAL.lavender, 1, 0.25);
    kitStamp(s, m, -c.cx * co, c.y + 0.002, c.cx * si + Z, co * 1.002, 0, -si * 1.002, 0, c.s * 1.002, 0, si * 1.002, 0, co * 1.002, PAL.white, 0.6, 1);
  }
}

// ------------------------------------------------------------------ the lab's concepts (working names, NOT approved designs)
export const CONCEPTS = ['prismatic-slash', 'crystal-burst', 'arcane-storm', 'meteor-rain', 'crystal-starfall', 'lumen-vortex', 'signature-burst'] as const;
export type ConceptId = (typeof CONCEPTS)[number];
/** loop length of each concept in ticks */
export const CONCEPT_LOOP: Readonly<Record<ConceptId, number>> = { 'prismatic-slash': 40, 'crystal-burst': 30, 'arcane-storm': 110, 'meteor-rain': 110, 'crystal-starfall': 110, 'lumen-vortex': 48, 'signature-burst': 40 };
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
    case 'signature-burst': ultAura(s, cam, T, 0, 0, age, 9, 70); lotusSigil(s, T, 0, 0, 3.6, age * 0.02, Math.min(1, age / 6) * (1 - sat((age - 21) / SIG_LIFE))); signatureBurst(s, cam, T, 0, 0, age - 21, 71); break;
  }
}
