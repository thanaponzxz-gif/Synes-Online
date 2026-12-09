// The warp's travel sound (team A review 2026-12-08 §2 / §5 row 8, src/sound/warpWhoosh.ts): noise only, 250 Hz - 1.6 kHz, 0.35 s,
// attack 40 ms / release 310 ms, peak -18 dBFS at the output; played once, only when a trip is confirmed (main.ts warpGo).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WARP_WHOOSH, warpWhooshSamples } from '../src/sound/warpWhoosh.ts';

const SR = 48000, d = warpWhooshSamples(SR), W = WARP_WHOOSH;
const peakAt = () => { let p = 0, at = 0; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > p) { p = Math.abs(d[i]); at = i; } return { p, at }; };
const rms = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, b - a)); };
/** energy of a band, by correlating with sines over the whole sound (a coarse DFT at a few frequencies) */
const band = (f: number) => { let re = 0, im = 0; for (let i = 0; i < d.length; i++) { const a = (2 * Math.PI * f * i) / SR; re += d[i] * Math.cos(a); im += d[i] * Math.sin(a); } return Math.hypot(re, im); };

describe('the warp travel sound', () => {
  it('is 0.35 s long and its peak at the output is -18 dBFS (never louder)', () => {
    expect(d.length).toBe(Math.round(0.35 * SR));
    const out = peakAt().p * W.master;
    expect(20 * Math.log10(out)).toBeLessThanOrEqual(-18 + 1e-6);
    expect(20 * Math.log10(out)).toBeGreaterThan(-18.5);
  });
  it('rises for 40 ms, then falls to silence (the end is silent, the start is near silent)', () => {
    expect(Math.abs(d[0])).toBeLessThan(1e-3);
    expect(rms(d.length - Math.round(0.01 * SR), d.length)).toBeLessThan(0.02 * rms(Math.round(0.03 * SR), Math.round(0.08 * SR)));
    expect(rms(0, Math.round(0.01 * SR))).toBeLessThan(rms(Math.round(0.035 * SR), Math.round(0.06 * SR)));
  });
  it('its energy sits between 250 Hz and 1.6 kHz (well below at 60 Hz and 6 kHz)', () => {
    const mid = (band(500) + band(800) + band(1100)) / 3;
    expect(band(60)).toBeLessThan(mid * 0.25);
    expect(band(6000)).toBeLessThan(mid * 0.25);
  });
  it('is deterministic and made without any oscillator', () => {
    expect(warpWhooshSamples(SR)).toEqual(d);
    expect(readFileSync('src/sound/warpWhoosh.ts', 'utf8').replace(/\/\/.*$/gm, '')).not.toMatch(/createOscillator|OscillatorNode/);
  });
  it('main.ts plays it only in the confirmed trip (warpGo), nowhere else', () => {
    const m = readFileSync('src/main.ts', 'utf8');
    expect(m.match(/playWarpWhoosh\(/g)?.length).toBe(1);
    const go = m.slice(m.indexOf('async function warpGo'), m.indexOf('function warpBack'));
    expect(go).toContain('playWarpWhoosh(');
  });
});
