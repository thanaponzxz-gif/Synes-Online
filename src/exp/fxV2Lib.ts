// P-AB "Prismatic Flow" v2: the reusable VFX layer library (owner P0 order 2026-12-02, item 2). Engine-free, on top of fxV2Prims.ts.
// A layer is DATA: colour / scale / rotation / lifetime / emission / opacity / atlas frame / blend (alpha or additive) / facing
// (billboard, ground, stretched along velocity, or plain geometry). Nothing is stored per particle: a particle is a pure function of
// (layer, seed, index, age), so an effect costs no allocation when it starts (pooling = the effect records in fxV2Core.ts, fixed
// arrays reused) and a replay draws the same picture. Instancing is not used: every layer goes into the ONE v2 batch (one draw call).
// Every preset value below is "ค่าทดลอง รอทีม A".
import {
  PAL, hash01, sat, easeOut, grad, mote, streak, shard, sprite, spriteGround, spriteStreak,
  type V2Sink, type V2Cam, type V2Hue, type Frame,
} from './fxV2Prims.ts';
import type { V2Tier } from './fxV2Concepts.ts';

/** the timeline standard of a premium effect (owner P0 order item 3) */
export const PHASES = ['anticipation', 'buildup', 'release', 'peak', 'impact', 'sustain', 'dissipation'] as const;
export type Phase = (typeof PHASES)[number];
/** when each phase of an effect starts, in ticks from the effect's own start (missing = the effect has no such phase) */
export type Timeline = Partial<Record<Phase, number>>;

export type Facing = 'billboard' | 'ground' | 'velocity' | 'mote' | 'spark' | 'crystal';
/** one particle layer */
export interface Emit {
  /** atlas frame (billboard / ground / velocity) or null for plain geometry (mote / spark / crystal) */
  frame: Frame | null;
  face: Facing;
  /** particles at Medium; Low / High scale it by the tier's `parts` */
  count: number;
  /** life in ticks, from..to (each particle picks one) */
  life: readonly [number, number];
  /** emission: particle i starts at delay + spread * hash (ticks) */
  delay?: number; spread?: number;
  /** where they start: around the origin within `radius` (m); 'ring' = on the circle, 'disc' = inside, 'point' = at it, 'column' = up a line */
  shape: 'point' | 'ring' | 'disc' | 'column';
  radius?: number;
  /** how they move: 'up', 'out' (away from the origin, flat), 'cone' (around the axis given to emit(), with `cone` half-angle),
   *  'sphere', 'down' (falling), 'in' (toward the origin) */
  dir: 'up' | 'out' | 'cone' | 'sphere' | 'down' | 'in';
  cone?: number;
  /** speed m / tick from..to, `rise` extra up m / tick, gravity m / tick^2 (down), drag 1 / tick */
  speed: readonly [number, number]; rise?: number; gravity?: number; drag?: number;
  /** half size (m) start -> end of life */
  size: readonly [number, number];
  /** turn (rad) at birth: random within rot, then spin rad / tick */
  rot?: number; spin?: number;
  /** opacity: fades in over the first `fadeIn` of life, peak `alpha`, fades out after `fadeOut` of life */
  alpha: number; fadeIn?: number; fadeOut?: number;
  /** colour start -> end of life (palette keys; pre-built table, no object made) */
  color: readonly [V2Hue, V2Hue];
  /** 0 = alpha blend .. 1 = additive light */
  add: number;
  /** 'velocity' / 'spark': length = speed * stretch (ticks of travel) */
  stretch?: number;
}

const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
/** draw one layer at `age` ticks after it began, from (ox,oy,oz); axis (ax,az) = the direction 'cone' sprays around (flat);
 *  scale multiplies sizes / speeds / radius; `seed` keeps two uses of one layer different. `lifeCap` (REQ-020 r2, DES-007 lifetimes) =
 *  the age by which every particle is gone: a particle's life is squeezed to fit (its fade still ends at zero), never cut off. Returns particles drawn. */
export function emit(s: V2Sink, cam: V2Cam, T: V2Tier, E: Emit, ox: number, oy: number, oz: number, ax: number, az: number, age: number, seed: number, scale = 1, alphaMul = 1, maxN = Infinity, lifeCap = Infinity): number {
  if (age < 0 || alphaMul <= 0.01) return 0;
  const n = Math.min(maxN, Math.round(E.count * T.parts));
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    const h0 = hash01(seed, i * 7), h1 = hash01(seed, i * 7 + 1), h2 = hash01(seed, i * 7 + 2), h3 = hash01(seed, i * 7 + 3), h4 = hash01(seed, i * 7 + 4);
    const birth = (E.delay ?? 0) + (E.spread ?? 0) * h0, life = Math.min(E.life[0] + (E.life[1] - E.life[0]) * h1, lifeCap - birth), pa = age - birth;
    if (pa < 0 || pa >= life) continue;
    const k = pa / life;
    // start position
    const th = h2 * Math.PI * 2, R = (E.radius ?? 0) * scale;
    let sx = 0, sy = 0, sz = 0;
    if (E.shape === 'ring') { sx = Math.cos(th) * R; sz = Math.sin(th) * R; }
    else if (E.shape === 'disc') { const rr = R * Math.sqrt(h3); sx = Math.cos(th) * rr; sz = Math.sin(th) * rr; }
    else if (E.shape === 'column') { sy = R * h3; }
    // direction
    const sp = (E.speed[0] + (E.speed[1] - E.speed[0]) * h4) * scale;
    let dx = 0, dy = 0, dz = 0;
    switch (E.dir) {
      case 'up': dx = (h3 - 0.5) * 0.3; dy = 1; dz = (h2 - 0.5) * 0.3; break;
      case 'out': dx = Math.cos(th); dz = Math.sin(th); dy = 0.15; break;
      case 'in': { const l = Math.hypot(sx, sz) || 1; dx = -sx / l; dz = -sz / l; dy = 0.1; break; }
      case 'down': dy = -1; break;
      case 'sphere': { const z2 = h3 * 2 - 1, r2 = Math.sqrt(1 - z2 * z2); dx = Math.cos(th) * r2; dy = Math.abs(z2) * 0.8 + 0.1; dz = Math.sin(th) * r2; break; }
      case 'cone': { const c = E.cone ?? 0.8, phi = (h3 - 0.5) * 2 * c, cs = Math.cos(phi), sn = Math.sin(phi); dx = ax * cs + az * sn; dz = az * cs - ax * sn; dy = 0.2 + 0.6 * h2; break; }
    }
    const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const drag = E.drag ?? 0, travel = drag > 0 ? (1 - Math.exp(-drag * pa)) / drag : pa;
    P.x = ox + sx + dx * sp * travel; P.y = oy + sy + dy * sp * travel + (E.rise ?? 0) * scale * pa - 0.5 * (E.gravity ?? 0) * pa * pa; P.z = oz + sz + dz * sp * travel;
    // the velocity now (for stretched shapes)
    const vf = drag > 0 ? Math.exp(-drag * pa) : 1;
    P.vx = dx * sp * vf; P.vy = dy * sp * vf + (E.rise ?? 0) * scale - (E.gravity ?? 0) * pa; P.vz = dz * sp * vf;
    const fi = E.fadeIn ?? 0.1, fo = E.fadeOut ?? 0.5;
    const a = E.alpha * alphaMul * (fi > 0 ? Math.min(1, k / fi) : 1) * (k > fo ? Math.max(0, (1 - k) / (1 - fo)) : 1);
    const size = (E.size[0] + (E.size[1] - E.size[0]) * k) * scale, c = grad(E.color[0], E.color[1], k);
    const rot = (E.rot ?? 0) * (h3 - 0.5) * 2 + (E.spin ?? 0) * pa * (h4 < 0.5 ? -1 : 1);
    switch (E.face) {
      case 'billboard': if (E.frame) sprite(s, cam, E.frame, P.x, P.y, P.z, size, rot, c, a, E.add); break;
      case 'ground': if (E.frame) spriteGround(s, E.frame, P.x, Math.max(0.03, P.y), P.z, size, rot, c, a, E.add); break;
      case 'velocity': case 'spark': {
        const vl = Math.hypot(P.vx, P.vy, P.vz);
        if (vl < 1e-5) break;
        const len = Math.max(size * 2, vl * (E.stretch ?? 3));
        if (E.face === 'velocity' && E.frame) spriteStreak(s, cam, E.frame, P.x, P.y, P.z, P.vx / vl, P.vy / vl, P.vz / vl, len, size * 2, c, a, E.add);
        else streak(s, cam, P.x, P.y, P.z, P.vx / vl, P.vy / vl, P.vz / vl, len, size, PAL.white, c, a, E.add);
        break;
      }
      case 'mote': mote(s, cam, P.x, P.y, P.z, size, c, a, E.add); break;
      case 'crystal': {
        const phi = h2 * Math.PI + pa * (E.spin ?? 0.3), cx = Math.cos(th) * Math.cos(phi), cy = Math.sin(phi) * 0.9 + 0.1, cz = Math.sin(th) * Math.cos(phi), cl = Math.hypot(cx, cy, cz) || 1;
        shard(s, cam, P.x, P.y, P.z, cx / cl, cy / cl, cz / cl, size, size * 0.3, c, PAL.deep, a, E.add);
        break;
      }
    }
    drawn++;
  }
  return drawn;
}

/** one sprite over its life: grows size[0] -> size[1] (eased), alpha in / out, turns */
export interface Pulse { frame: Frame; face: 'billboard' | 'ground'; life: number; size: readonly [number, number]; alpha: number; fadeIn?: number; fadeOut?: number; rot?: number; spin?: number; color: readonly [V2Hue, V2Hue]; add: number; ease?: 'out' | 'linear'; }
export function pulse(s: V2Sink, cam: V2Cam, Pp: Pulse, x: number, y: number, z: number, age: number, scale = 1, alphaMul = 1, rot0 = 0, lifeCap = Infinity) {
  const life = Math.min(Pp.life, lifeCap);
  if (age < 0 || age >= life || alphaMul <= 0.01) return;
  const k = age / life, e = Pp.ease === 'linear' ? k : easeOut(k), fi = Pp.fadeIn ?? 0, fo = Pp.fadeOut ?? 0.3;
  const a = Pp.alpha * alphaMul * (fi > 0 ? Math.min(1, k / fi) : 1) * (k > fo ? Math.max(0, (1 - k) / (1 - fo)) : 1);
  const size = (Pp.size[0] + (Pp.size[1] - Pp.size[0]) * e) * scale, rot = rot0 + (Pp.rot ?? 0) + (Pp.spin ?? 0) * age, c = grad(Pp.color[0], Pp.color[1], k);
  if (Pp.face === 'ground') spriteGround(s, Pp.frame, x, y, z, size, rot, c, a, Pp.add);
  else sprite(s, cam, Pp.frame, x, y, z, size, rot, c, a, Pp.add);
}

// ------------------------------------------------------------------ the library (14 kinds; presets used by the effects)
/** Presets of the reusable kinds of item 2 of the order. Effects reuse them with their own origin / scale / seed. */
export const LIB = {
  /** impact spark: thin streaks sprayed in a cone, falling a little */
  sparks: { frame: null, face: 'spark', count: 8, life: [5, 7], shape: 'point', dir: 'cone', cone: 1.3, speed: [0.1, 0.17], gravity: 0.012, drag: 0.08, size: [0.035, 0.02], alpha: 1, fadeIn: 0, fadeOut: 0.3, color: ['hi', 'lumen'], add: 1, stretch: 2.2 } as Emit,
  /** impact spark, textured (trace) */
  sparkTex: { frame: 'trace_06', face: 'velocity', count: 6, life: [4, 6], shape: 'point', dir: 'cone', cone: 1.2, speed: [0.12, 0.2], gravity: 0.01, drag: 0.1, size: [0.06, 0.03], alpha: 1, fadeIn: 0, fadeOut: 0.35, color: ['white', 'lumen'], add: 1, stretch: 2.5 } as Emit,
  /** glow core (one soft light) */
  glow: { frame: 'circle_05', face: 'billboard', life: 6, size: [0.5, 0.7], alpha: 0.7, fadeOut: 0.2, color: ['lavender', 'violet'], add: 1 } as Pulse,
  /** impact flash (star burst, 3 ticks) */
  flash: { frame: 'star_09', face: 'billboard', life: 4, size: [0.5, 0.35], alpha: 1, fadeOut: 0.1, rot: 0.3, color: ['white', 'lumen'], add: 1, ease: 'linear' } as Pulse,
  /** particle burst (soft motes thrown out) */
  burst: { frame: 'circle_05', face: 'billboard', count: 10, life: [8, 12], shape: 'point', dir: 'sphere', speed: [0.05, 0.1], drag: 0.15, gravity: 0.002, size: [0.07, 0.02], alpha: 0.9, fadeIn: 0, fadeOut: 0.4, color: ['hi', 'lavender'], add: 1 } as Emit,
  /** dust kicked up on the ground (cool grey-violet, alpha blended so it reads on sand) */
  dust: { frame: 'dirt_01', face: 'billboard', count: 5, life: [10, 14], shape: 'ring', radius: 0.25, dir: 'out', speed: [0.03, 0.06], drag: 0.12, rise: 0.012, size: [0.18, 0.42], rot: 3, spin: 0.02, alpha: 0.35, fadeIn: 0.1, fadeOut: 0.3, color: ['lavender', 'deep'], add: 0 } as Emit,
  /** smoke / mist (dissipation) */
  smoke: { frame: 'smoke_07', face: 'billboard', count: 4, life: [14, 20], shape: 'disc', radius: 0.3, dir: 'up', speed: [0.015, 0.03], size: [0.25, 0.6], rot: 3, spin: 0.02, alpha: 0.28, fadeIn: 0.15, fadeOut: 0.35, color: ['violet', 'deep'], add: 0.3 } as Emit,
  /** shockwave: a sharp ring on the ground growing out */
  shockwave: { frame: 'circle_02', face: 'ground', life: 10, size: [0.3, 1.6], alpha: 0.95, fadeOut: 0.25, color: ['hi', 'lumen'], add: 0.7 } as Pulse,
  /** magic ring: the constellation ring turning on the ground */
  magicRing: { frame: 'magic_02', face: 'ground', life: 30, size: [1.2, 1.4], alpha: 0.85, fadeIn: 0.15, fadeOut: 0.7, spin: 0.03, color: ['lavender', 'violet'], add: 0.6 } as Pulse,
  /** crystal particles: faceted shards thrown up, turning, falling */
  crystals: { frame: null, face: 'crystal', count: 6, life: [10, 14], shape: 'point', dir: 'sphere', speed: [0.08, 0.14], gravity: 0.014, drag: 0.04, size: [0.16, 0.12], spin: 0.35, alpha: 0.95, fadeIn: 0, fadeOut: 0.6, color: ['hi', 'lavender'], add: 0.15 } as Emit,
  /** falling particles: lights falling from above (a starfall) */
  falling: { frame: 'star_07', face: 'billboard', count: 10, life: [14, 20], shape: 'disc', radius: 1.5, dir: 'down', speed: [0.06, 0.1], size: [0.16, 0.1], rot: 1, spin: 0.1, alpha: 0.9, fadeIn: 0.15, fadeOut: 0.7, color: ['white', 'lavender'], add: 1 } as Emit,
  /** vortex: the twirl turning on the ground, shrinking in */
  vortex: { frame: 'twirl_02', face: 'ground', life: 20, size: [1.6, 0.5], alpha: 0.85, fadeIn: 0.2, fadeOut: 0.75, spin: -0.22, color: ['lumen', 'lavender'], add: 0.8 } as Pulse,
  /** dissipation: motes rising and fading after the effect */
  dissipate: { frame: null, face: 'mote', count: 8, life: [12, 18], shape: 'disc', radius: 0.6, dir: 'up', speed: [0.025, 0.05], size: [0.05, 0.02], alpha: 0.9, fadeIn: 0.1, fadeOut: 0.4, color: ['lumen', 'lavender'], add: 1 } as Emit,
  /** energy trail sprite (a soft streak; the blade's geometric trail is in fxV2Core) */
  trail: { frame: 'trace_06', face: 'velocity', count: 1, life: [6, 6], shape: 'point', dir: 'cone', cone: 0, speed: [0.1, 0.1], size: [0.15, 0.05], alpha: 0.8, color: ['white', 'lumen'], add: 1, stretch: 4 } as Emit,
  /** slash arc sprite (a crescent), placed by the effect on its slash plane */
  slashArc: { frame: 'slash_02', face: 'billboard', life: 6, size: [0.9, 1.1], alpha: 1, fadeOut: 0.3, color: ['white', 'lumen'], add: 0.8 } as Pulse,
  /** crit / perfect: the 4-point crystal star with its ring */
  critStar: { frame: 'magic_03', face: 'billboard', life: 9, size: [0.3, 0.75], alpha: 1, fadeOut: 0.4, rot: 0.785, spin: 0.05, color: ['white', 'lavender'], add: 1 } as Pulse,
  /** twinkle (small star) */
  twinkle: { frame: 'star_07', face: 'billboard', count: 6, life: [6, 10], shape: 'disc', radius: 0.5, dir: 'up', speed: [0.005, 0.02], size: [0.12, 0.02], rot: 0.5, alpha: 1, fadeIn: 0.2, fadeOut: 0.5, color: ['white', 'lumen'], add: 1 } as Emit,
  /** aura light on the ground (an environment light accent) */
  groundLight: { frame: 'light_01', face: 'ground', life: 24, size: [1.0, 1.8], alpha: 0.3, fadeIn: 0.2, fadeOut: 0.6, spin: 0.01, color: ['lumen', 'hi'], add: 1 } as Pulse,
} as const;
export type LibKind = keyof typeof LIB;

/** does a v2 effect use this phase at this tick (for audio hooks: phase starts crossed between two frames) */
export function phaseCrossed(tl: Timeline, from: number, to: number, out: Phase[]): Phase[] {
  out.length = 0;
  for (const ph of PHASES) { const at = tl[ph]; if (at !== undefined && at > from && at <= to) out.push(ph); }
  return out;
}
/** 0..1 how far `age` is into the window [a, b) */
export const win = (age: number, a: number, b: number) => sat((age - a) / Math.max(1e-6, b - a));
