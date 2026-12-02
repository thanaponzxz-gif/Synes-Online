// W2-G boss presentation (`?bossfx=v2`): the pure part. No three.js, no DOM, so vitest can check it directly.
// Every number here is "Claude's choice, needs team A ruling" (ADR-007): timings, levels and colours of a visual-only prototype.
// Nothing here reads or writes the sim; bossFxV2.ts turns these curves into pixels.

/** The cool effect palette (sRGB hex). Never the reserved warning colours #FF7A1A / #FF3355, never a hue in 320..50 deg. */
export const BFX = {
  lumen: 0x5cf2e6, violet: 0xa78bfa, teal: 0x2bb3a3, white: 0xffffff,
  /** lumen 35% + white 65% (same as vfxstyle FXC.lumenHi) */
  lumenHi: 0xc6faf6,
  /** pale cool dust (hue ~232 deg, low saturation) */
  dust: 0xd6dcf5,
  /** phase-2 sky tint: violet with a little white so the floor does not get darker than ~10% */
  skyP2: 0xb7a6f7,
  /** victory: the arena haze lifts toward a light cool lavender */
  fogWin: 0xc3c8f2,
} as const;
export const RESERVED = [0xff7a1a, 0xff3355] as const;

/** hue in degrees (0..360) and saturation (0..1, HSL) of an sRGB hex */
export function hueSat(hex: number): { h: number; s: number } {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  if (d < 1e-6) return { h: 0, s: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; if (h < 0) h += 360;
  return { h, s };
}
/** true when a colour stays out of the warm band (hue 320..50 deg) that the warnings own; greys / white (s < 0.08) are fine */
export function isCool(hex: number): boolean {
  if ((RESERVED as readonly number[]).includes(hex)) return false;
  const { h, s } = hueSat(hex);
  return s < 0.08 || (h > 50 && h < 320);
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (k: number) => { k = clamp01(k); return k * k * (3 - 2 * k); };
export const easeOut = (k: number) => { k = clamp01(k); return 1 - (1 - k) * (1 - k); };
export const easeIn = (k: number) => { k = clamp01(k); return k * k; };
/** 0 before `t0`, rises to 1 over `a` s, holds `h` s, falls to 0 over `r` s (smoothstep edges) */
export function envelope(t: number, t0: number, a: number, h: number, r: number): number {
  const x = t - t0;
  if (x <= 0) return 0;
  if (x < a) return smooth(x / a);
  if (x < a + h) return 1;
  return 1 - smooth((x - a - h) / Math.max(1e-6, r));
}
/** Photosensitivity guard (owner rule: no flicker faster than 3 flashes/s): every repeating pulse here uses one of these rates. */
export const MAX_FLASH_HZ = 3;
export const PULSE_HZ = { stunRing: 1.25, glint: 2, haloBreath: 0.35 } as const;
/** 0..1 smooth pulse at `hz` (one bright peak per period); throws on a rate over the limit so a bad tweak fails the tests */
export function pulse(t: number, hz: number): number {
  if (hz > MAX_FLASH_HZ) throw new Error(`pulse ${hz} Hz is over ${MAX_FLASH_HZ} flashes/s`);
  return 0.5 - 0.5 * Math.cos(t * hz * Math.PI * 2);
}
/** Deterministic 0..1 hash (same picture on every run and in every QA strip). */
export function hash(i: number, s = 0): number { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }

// ------------------------------------------------------------------ timelines (seconds from the sim event)
/** Intro ('boss-start'; the sim's intro state lasts 1.6 s, the first telegraph can come at ~2.2 s). */
export const INTRO = { peak: 0.3, beats: [0.3, 0.95], ripples: [0.3, 0.55, 0.8], rippleLife: 0.9, dustAt: 0.3, dustLife: 1.1, rimOn: [0.1, 0.9] as const, cardIn: 0.2, cardOut: 1.85, cardFade: 0.3, end: 2.6 } as const;
/** Phase shift ('boss-phase'; the roar lasts 1.1 s). */
export const PHASE = { flare: 0.7, shock: [0, 0.12] as const, shockLife: 0.8, fallFrom: 0.05, fallSpread: 0.6, fallLife: 1.2, end: 2.2 } as const;
/** Stun ('stun'; 2.6 s on a pillar, 0.9 s on a wall). The loop runs while the boss is stunned, plus a short fade. */
export const STUN = { popLife: 0.8, fade: 0.25 } as const;
/** Victory ('victory'): the View shrinks the dead body away in `bodyGone` s (its own timing, unchanged: the body is never kept
 *  longer, so its draw calls end exactly when they do with the flag off). The body glows toward lumen inside that time, then light
 *  shards in the body's shape (drawn in this module's own batches) carry the dissolve on to `dissolve`. Result card at 1.4 s (main.ts). */
export const WIN = { bodyGone: 0.45, dissolve: 1.25, peak: 0.45, column: [0.1, 0.45, 0.6, 1.2] as const, shardLife: 1.4, lighten: 1.6 } as const;

/** Arena light levels (multipliers / blend amounts) for one frame. halo multiplies the DES-004 crystal halos; sky / fog are blend
 *  amounts toward the given colour; hemi multiplies the sky light; emissive is added to the boss shell's own emissive level. */
export interface Levels { halo: number; sky: number; skyTo: number; fog: number; fogTo: number; hemi: number; emissive: number; rim: number }
export const IDLE: Levels = { halo: 1, sky: 0, skyTo: BFX.lumenHi, fog: 0, fogTo: BFX.fogWin, hemi: 1, emissive: 0, rim: 0 };

/** Fight accent: `fight` 0..1 (bossStarted && alive, smoothed), `p2` 0..1 (phase 2 reached, smoothed).
 *  Fixed after QA-G: phase 2's violet no longer tints the sky light (a multiply over every lit surface, which pulled the player's
 *  gold trim from hue 41.1 to 40.3 deg, into the warning band); it goes into the haze / sky backdrop instead (`fog` toward skyP2). */
export function fightLevels(fight: number, p2: number, out: Levels): Levels {
  out.halo = 1 + 0.2 * fight + 0.08 * p2 * fight;
  out.sky = 0; out.skyTo = BFX.lumenHi;
  out.fog = 0.16 * p2 * fight; out.fogTo = BFX.skyP2; out.hemi = 1; out.emissive = 0;
  out.rim = 0.2 * fight;
  return out;
}
/** Intro accent at t s after 'boss-start' (added on top of the fight accent) */
export function introLevels(t: number, out: Levels): Levels {
  const ramp = envelope(t, 0, 0.6, 0.4, 1.4);
  out.halo += 0.55 * ramp;
  if (out.sky < 0.1 * ramp) { out.sky = 0.1 * ramp; out.skyTo = BFX.lumenHi; }
  let beat = 0;
  for (const b of INTRO.beats) beat = Math.max(beat, envelope(t, b - 0.12, 0.12, 0.04, 0.3));
  out.emissive += 1.3 * beat;
  out.rim += 0.35 * envelope(t, INTRO.rimOn[0], INTRO.rimOn[1] - INTRO.rimOn[0], 0.3, 1.0);
  return out;
}
/** Phase-shift accent at t s after 'boss-phase' */
export function phaseLevels(t: number, out: Levels): Levels {
  const k = envelope(t, 0, 0.3, 0.3, 1.2);
  out.halo += 0.6 * k;
  // violet into the haze / sky backdrop, not the sky light (see fightLevels)
  if (out.fog < 0.35 * k) { out.fog = 0.35 * k; out.fogTo = BFX.skyP2; }
  out.emissive += 1.5 * envelope(t, 0, 0.15, 0.05, 0.5);
  out.rim += 0.3 * k;
  return out;
}
/** Victory accent at t s after 'victory' (stays as the calm afterglow) */
export function victoryLevels(t: number, out: Levels): Levels {
  const lift = smooth(t / WIN.lighten);
  out.halo = 1 + 0.6 * envelope(t, 0, 0.8, 0.6, 1.2) + 0.35 * lift;
  out.sky = 0.18 * lift; out.skyTo = BFX.lumenHi;
  out.fog = 0.38 * lift; out.fogTo = BFX.fogWin;
  out.hemi = 1 + 0.14 * lift;
  out.rim = 0.25 * lift + 0.2 * envelope(t, 0.4, 0.6, 0.3, 1.0);
  return out;
}
/** Ground effects under an active warning: while a telegraph is on screen, floor-level light is cut to 30% so it never washes
 *  the warning's interior (its edge is >= 90% opaque and drawn after every effect anyway). k = smoothed 0..1 "telegraph up". */
export const teleAtten = (k: number) => 1 - 0.7 * clamp01(k);

/** The DOM title card: opacity and slide-in offset (px) at t s after 'boss-start' */
export function cardAt(t: number): { opacity: number; dx: number } {
  const inK = smooth((t - INTRO.cardIn) / 0.3), outK = smooth((t - INTRO.cardOut) / INTRO.cardFade);
  return { opacity: inK * (1 - outK), dx: -24 * (1 - easeOut((t - INTRO.cardIn) / 0.45)) };
}
/** Boss name -> [name, epithet] at the first space ("ปริซึมแบ็ก ผู้พิทักษ์ทุ่ง" -> ["ปริซึมแบ็ก", "ผู้พิทักษ์ทุ่ง"]) */
export function splitName(nameTh: string): [string, string] {
  const i = nameTh.indexOf(' ');
  return i < 0 ? [nameTh, ''] : [nameTh.slice(0, i), nameTh.slice(i + 1).trim()];
}

/** Victory dissolve at t s. glow: the body's emissive toward lumen 0..1 (full before the View hides the body at WIN.bodyGone).
 *  ghost: strength 0..1 of the light shards that keep the body's shape after it is gone; scale / lift (m): that cloud's size and rise */
export function dissolveAt(t: number): { glow: number; ghost: number; scale: number; lift: number } {
  if (t >= WIN.dissolve) return { glow: 1, ghost: 0, scale: 0, lift: 0.7 };
  const k = clamp01((t - WIN.bodyGone) / (WIN.dissolve - WIN.bodyGone));
  return {
    glow: smooth(t / (WIN.bodyGone * 0.75)),
    ghost: smooth((t - 0.15) / (WIN.bodyGone - 0.15)) * (1 - smooth((t - 0.7) / (WIN.dissolve - 0.7))),
    scale: 1 - 0.85 * easeIn(k), lift: 0.7 * easeIn(clamp01(t / WIN.dissolve)),
  };
}
/** Same test as View.updateOccluders: would an actor at (x, z) stand between the camera and the player (camera frame turned by yaw)? */
export function hidesPlayer(x: number, z: number, px: number, pz: number, yaw: number, slope: number, r: number, h: number): boolean {
  const rx = x - px, rz = z - pz, c = Math.cos(yaw), s = Math.sin(yaw), dz = rx * s + rz * c, dx = rx * c - rz * s;
  return dz > -0.6 && dz < h * slope + r + 0.6 && Math.abs(dx) < r + 0.8;
}

/** Ballistic height (m) with floor clamp */
export const fall = (y0: number, vy: number, g: number, t: number, floor = 0.06) => Math.max(floor, y0 + vy * t - 0.5 * g * t * t);

/** Is the flag on? Only `?bossfx=v2`, and only for the Prismback picture (the crab files' licence is unknown: never with the crab). */
export function bossFxOn(query: URLSearchParams, picture: 'crab' | 'prismback'): boolean {
  return query.get('bossfx') === 'v2' && picture === 'prismback';
}

/** Per-tier piece counts (Low = about half, no persistent rim ring: it would cost a draw call for the whole fight) */
export function counts(tier: 'low' | 'medium' | 'high') {
  const low = tier === 'low';
  return { ripples: 3, dust: low ? 10 : 22, fall: low ? 12 : 26, shock: 2, pop: low ? 6 : 10, glints: low ? 4 : 7, shards: low ? 9 : 18, ghost: low ? 10 : 20, motes: low ? 12 : 28, after: low ? 6 : 14, rim: !low, seg: low ? 28 : 44 };
}
