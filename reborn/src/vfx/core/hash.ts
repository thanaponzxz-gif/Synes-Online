// Deterministic helpers. Integer hash of (seed, a, b) -> [0, 1): the same picture every time for the same events, never the sim RNG.
import type { Curve } from './types';

export function fxHash(seed: number, a: number, b = 0): number {
  let h = (Math.imul(seed | 0, 374761393) + Math.imul(a | 0, 668265263) + Math.imul(b | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
/** `list[i]`, repeating the last value past the end */
export function at<T>(list: readonly T[], i: number): T { return list[Math.min(Math.max(i, 0), list.length - 1)]; }

export function evalCurve(curve: Curve | undefined, t: number, fallback: number): number {
  if (!curve || curve.length === 0) return fallback;
  if (t <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [t1, v1] = curve[i];
    if (t <= t1) { const [t0, v0] = curve[i - 1]; return t1 === t0 ? v1 : lerp(v0, v1, (t - t0) / (t1 - t0)); }
  }
  return curve[curve.length - 1][1];
}

/** flipbook frame = floor(age * fps / 30), age in sim ticks (30 Hz) */
export function flipFrame(ageTicks: number, fps: number, count: number, loop: boolean): number {
  const f = Math.floor((ageTicks * fps) / 30);
  if (f < 0) return 0;
  return loop ? f % count : Math.min(f, count - 1);
}
