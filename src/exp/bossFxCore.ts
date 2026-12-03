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
export const INTRO = { peak: 0.3, beats: [0.3, 0.95], ripples: [0.3, 0.55, 0.8], rippleLife: 0.9, dustAt: 0.3, dustLife: 1.1, cardIn: 0.2, cardOut: 1.85, cardFade: 0.3, end: 2.6 } as const;
/** Phase shift ('boss-phase'; the roar lasts 1.1 s). BP3 (DES-023 section 5): nothing falls; round energy motes RISE from a ring on the
 *  floor (riseFrom / riseSpread = start window, riseLife = seconds each mote lives, riseH = metres climbed), so it cannot read as the crystal rain. */
export const PHASE = { flare: 0.7, shock: [0, 0.12] as const, shockLife: 0.8, riseFrom: 0.05, riseSpread: 0.7, riseLife: 1.4, riseH: 4.6, end: 2.2 } as const;
/** BP6: phase-2 environment accents (violet). `steady` = level while phase 2 lasts, `surge` = extra after the shift (slow: up 0.6 s, down 1.6 s). */
export const P2ENV = { steady: 0.55, surgeAt: 0.1, surgeUp: 0.6, surgeHold: 0.5, surgeDown: 1.6, surge: 0.85, spires: 9, nearMax: 6, spireBase: 7, nearFrom: 0.6 } as const;
// (spireBase: the far spires float: their light starts 7 m up, above the tree trunks, and nearFrom: the crystal columns start at 60 % of the
//  crystal's height. Round 2 found that a column standing on the ground drew violet light over dark brown trunk pixels that sit just under
//  the reserved band's V >= 0.5 edge, and lifted them into it.)
/** Stun ('stun'; 2.6 s on a pillar, 0.9 s on a wall). The loop runs while the boss is stunned, plus a short fade. */
export const STUN = { popLife: 0.8, fade: 0.25 } as const;
/** Victory ('victory'): the View shrinks the dead body away in `bodyGone` s (its own timing, unchanged: the body is never kept
 *  longer, so its draw calls end exactly when they do with the flag off). The body glows toward lumen inside that time, then light
 *  shards in the body's shape (drawn in this module's own batches) carry the dissolve on to `dissolve`. Result card at 1.4 s (main.ts). */
export const WIN = { bodyGone: 0.45, dissolve: 1.25, peak: 0.45, column: [0.1, 0.45, 0.6, 1.2] as const, shardLife: 1.4, lighten: 1.6, settle: 3.2 } as const;

/** Arena light levels (multipliers / blend amounts) for one frame. halo multiplies the DES-004 crystal halos; sky / fog are blend
 *  amounts toward the given colour; hemi multiplies the sky light; emissive is added to the boss shell's own emissive level. */
export interface Levels { halo: number; sky: number; skyTo: number; fog: number; fogTo: number; hemi: number; emissive: number }
export const IDLE: Levels = { halo: 1, sky: 0, skyTo: BFX.lumenHi, fog: 0, fogTo: BFX.fogWin, hemi: 1, emissive: 0 };

/** Fight accent: `fight` 0..1 (bossStarted && alive, smoothed), `p2` 0..1 (phase 2 reached, smoothed).
 *  Fixed after QA-G: phase 2's violet no longer tints the sky light (a multiply over every lit surface, which pulled the player's
 *  gold trim from hue 41.1 to 40.3 deg, into the warning band); it goes into the haze / sky backdrop instead (`fog` toward skyP2). */
export function fightLevels(fight: number, p2: number, out: Levels): Levels {
  out.halo = 1 + 0.2 * fight + 0.08 * p2 * fight;
  out.sky = 0; out.skyTo = BFX.lumenHi;
  out.fog = 0.16 * p2 * fight; out.fogTo = BFX.skyP2; out.hemi = 1; out.emissive = 0;
  return out;
}
/** Intro accent at t s after 'boss-start' (added on top of the fight accent) */
export function introLevels(t: number, out: Levels): Levels {
  const ramp = envelope(t, 0, 0.6, 0.4, 1.4);
  out.halo += 0.55 * ramp;
  // round 2: no sky-light tint in the intro (a multiply over every lit surface moved a dark gold pixel from hue 40.75 to 40.47 deg at Low)
  let beat = 0;
  for (const b of INTRO.beats) beat = Math.max(beat, envelope(t, b - 0.12, 0.12, 0.04, 0.3));
  out.emissive += 1.3 * beat;
  return out;
}
/** Phase-shift accent at t s after 'boss-phase' */
export function phaseLevels(t: number, out: Levels): Levels {
  const k = envelope(t, 0, 0.3, 0.3, 1.2);
  out.halo += 0.6 * k;
  // violet into the haze / sky backdrop, not the sky light (see fightLevels)
  if (out.fog < 0.35 * k) { out.fog = 0.35 * k; out.fogTo = BFX.skyP2; }
  out.emissive += 1.5 * envelope(t, 0, 0.15, 0.05, 0.5);
  return out;
}
/** Victory accent at t s after 'victory'. BP5 (DES-023): the persistent afterglow on the results screen is OFF by default: the haze
 *  does not change at all (round 2: even a transient lift moved one warm pixel). `after` (sub-flag `bossfxafter=1`) brings back the old held lift. No sky-light tint or sky-light gain in either mode (a multiply over every lit surface can push a warm material
 *  into the reserved band): only the haze and the shell glow change (round 2: not the halos either). */
export function victoryLevels(t: number, out: Levels, after = false): Levels {
  // round 2 (no-tolerance colour rule): the default victory changes NO haze either (a 0.011 haze shift at tick 5 moved one warm pixel from S 0.5989
  // to 0.6011 at Low); only the sub-flag brings the lift back, then it is the old held one
  const rise = smooth(t / WIN.lighten), lift = after ? rise : 0;
  // round 2: the crystal halos are additive light over everything near the crystals; a victory bump of them lifted one warm pixel across the
  // reserved band at Low (S 0.599 -> 0.601), so the victory leaves them at the arena's own level (the module's column / shards carry the light)
  out.halo = 1;
  out.sky = 0; out.skyTo = BFX.lumenHi;
  out.fog = 0.38 * lift; out.fogTo = BFX.fogWin;
  out.hemi = 1;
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

/** BP8: the window event every sync hook is also dispatched as (detail: { hook, t }); presentation side only, never a sim event */
export const HOOK_EVENT = 'synes-bossfx-hook';
/** BP3: the i-th rising energy mote of the phase shift, `tau` s after it started: offset from the boss (dx, dz in a ring around its feet), height y (m,
 *  never decreasing), alpha 0..0.8. Returns null before it starts / after it ends. Pure: the test checks that nothing falls. */
export function riseMote(i: number, t: number): { ang: number; rad: number; y: number; a: number } | null {
  const tau = t - (PHASE.riseFrom + hash(i, 21) * PHASE.riseSpread); if (tau <= 0 || tau >= PHASE.riseLife) return null;
  const k = tau / PHASE.riseLife;
  return {
    ang: hash(i, 22) * Math.PI * 2 + tau * (0.7 + 0.5 * hash(i, 26)), rad: (1.6 + 3.8 * hash(i, 23)) * (1 - 0.22 * k),
    y: 0.25 + PHASE.riseH * (0.55 + 0.45 * hash(i, 24)) * easeOut(k), a: Math.sin(Math.PI * Math.pow(k, 0.7)) * 0.8,
  };
}
/** BP6: strength 0..1.x of the phase-2 environment accents: steady level (times the smoothed phase-2 weight `p2`) plus the slow surge after the shift */
export function p2Env(p2: number, tSincePhase: number): number {
  const s = tSincePhase < 0 ? 0 : envelope(tSincePhase, P2ENV.surgeAt, P2ENV.surgeUp, P2ENV.surgeHold, P2ENV.surgeDown);
  return p2 * (P2ENV.steady + P2ENV.surge * s);
}
/** BP6: where the i-th distant violet spire stands, relative to the arena centre: on the far side (smaller z = away from the camera),
 *  beyond the arena wall, spread left-right. Returns [dx, dz, height, width]. */
export function spireAt(i: number, n: number, arenaR: number): [number, number, number, number] {
  const k = n <= 1 ? 0.5 : i / (n - 1), dx = (k - 0.5) * 2 * (arenaR + 12) + (hash(i, 91) - 0.5) * 2.5;
  return [dx, -(arenaR + 4 + 9 * hash(i, 92)), 7 + 6 * hash(i, 93), 0.9 + 0.9 * hash(i, 94)];
}

/** Ballistic height (m) with floor clamp */
export const fall = (y0: number, vy: number, g: number, t: number, floor = 0.06) => Math.max(floor, y0 + vy * t - 0.5 * g * t * t);

/** On by default since 2026-12-03 (ADR-020), `?bossfx=v1` = off; only for the Prismback picture (the crab files' licence is unknown: never with the crab). */
export function bossFxOn(query: URLSearchParams, picture: 'crab' | 'prismback'): boolean {
  return query.get('bossfx') !== 'v1' && picture === 'prismback';
}

/** Per-tier piece counts (Low = about half). `after` = the held afterglow motes: 0 unless the sub-flag asks for them (BP5). */
export function counts(tier: 'low' | 'medium' | 'high', after = false) {
  const low = tier === 'low';
  return { ripples: 3, dust: low ? 10 : 22, rise: low ? 14 : 28, shock: 2, pop: low ? 6 : 10, glints: low ? 4 : 7, shards: low ? 9 : 18, ghost: low ? 10 : 20, motes: low ? 12 : 28, after: after ? (low ? 6 : 14) : 0, seg: low ? 28 : 44, spires: low ? 5 : P2ENV.spires, near: 0 }; // round 2: the near crystal columns are off (they lit a tree trunk across the reserved band at Low, sparse tick 18); the localized violet is the crystal halo tint
}
