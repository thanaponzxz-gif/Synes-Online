// Synth recipes: pure functions returning mono Float32Array at SAMPLE_RATE. Deterministic.
// These are placeholders/proposals to be heard by a person; they are not claimed to sound good.
import { addPartial, buffer, fadeEdges, lowpassCoef, makeRng, normalize, SAMPLE_RATE } from './dsp.ts';

const TAU = Math.PI * 2;
const sr = SAMPLE_RATE;

/** Bell: inharmonic partials, long decay. */
export function bell(baseHz = 392, seconds = 3.5): Float32Array {
  const b = buffer(seconds);
  const parts: Array<[number, number, number]> = [[1, 1, 1.4], [2.0, 0.6, 1.0], [2.76, 0.5, 0.8], [5.4, 0.25, 0.5], [8.93, 0.12, 0.3]];
  for (const [r, a, d] of parts) addPartial(b, 0, baseHz * r, a, d);
  addPartial(b, 0, baseHz * 0.5, 0.35, 1.8); // hum
  fadeEdges(b, 2);
  return normalize(b);
}

/** The mage's short bell melody: 4 notes, pentatonic rising then settling. */
export function mageBellMelody(): Float32Array {
  const b = buffer(2.6);
  const notes = [523.25, 659.25, 783.99, 659.25]; // C5 E5 G5 E5
  notes.forEach((f, i) => {
    const t = i * 0.28;
    addPartial(b, t, f, 1, 0.55);
    addPartial(b, t, f * 2.76, 0.18, 0.25);
    addPartial(b, t, f * 4.1, 0.06, 0.12);
  });
  fadeEdges(b, 3);
  return normalize(b);
}

/** Route found: three rising notes, ends on a held chord-ish tone. */
export function routeFound(): Float32Array {
  const b = buffer(1.5);
  [[392, 0], [523.25, 0.18], [659.25, 0.36], [783.99, 0.54]].forEach(([f, t]) => {
    addPartial(b, t, f, 0.8, 0.5);
    addPartial(b, t, f * 2.01, 0.15, 0.3);
  });
  fadeEdges(b, 3);
  return normalize(b);
}

/** Dodge warp: fast rising sweep plus a high-passed noise puff, 0.35 s. */
export function dodgeWarp(seed = 11): Float32Array {
  const len = 0.35;
  const b = buffer(len);
  const rng = makeRng(seed);
  let phase = 0, lp = 0;
  const c = lowpassCoef(6000);
  for (let i = 0; i < b.length; i++) {
    const t = i / sr, u = t / len;
    const f = 300 + 1500 * u * u;
    phase += (TAU * f) / sr;
    const env = Math.sin(Math.PI * Math.pow(u, 0.6)); // 0 at both ends
    const n = rng() * 2 - 1;
    lp += c * (n - lp);
    b[i] = env * (0.6 * Math.sin(phase) + 0.4 * (n - lp));
  }
  fadeEdges(b, 3);
  return normalize(b);
}

/** Wind gust loop: low-passed noise under a slow swell that is 0 at both ends (seamless loop). */
export function wind(seed = 7, seconds = 8, cutoffHz = 900): Float32Array {
  const b = buffer(seconds);
  const rng = makeRng(seed);
  const c = lowpassCoef(cutoffHz);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < b.length; i++) {
    const u = i / b.length;
    const swell = Math.pow(Math.sin(Math.PI * u), 2) * (0.6 + 0.4 * Math.sin(TAU * 3 * u + 1));
    lp += c * ((rng() * 2 - 1) - lp);
    lp2 += c * (lp - lp2);
    b[i] = lp2 * swell;
  }
  fadeEdges(b, 5);
  return normalize(b, -6);
}

/** UI taps: tiny sine blips. kind = tap | confirm | cancel. */
export function uiTap(kind: 'tap' | 'confirm' | 'cancel' = 'tap'): Float32Array {
  const tones: Record<string, Array<[number, number]>> = { tap: [[1800, 0]], confirm: [[1100, 0], [1650, 0.09]], cancel: [[900, 0], [600, 0.07]] };
  const total = kind === 'tap' ? 0.12 : kind === 'confirm' ? 0.4 : 0.25;
  const b = buffer(total);
  for (const [f, t] of tones[kind]) addPartial(b, t, f, 1, kind === 'tap' ? 0.025 : 0.07);
  fadeEdges(b, 2);
  return normalize(b, -4);
}

/** Cue id -> recipe, matching synthRecipe in cues.json. */
export const SYNTH_CUES: Record<string, () => Float32Array> = {
  bell_plaza: () => bell(),
  mage_bell_melody: () => mageBellMelody(),
  ui_route_found: () => routeFound(),
  dodge_warp: () => dodgeWarp(),
  amb_plaza: () => wind(7, 8, 700),
  amb_windmill: () => wind(21, 8, 1100),
  ui_tap: () => uiTap('tap'),
  ui_confirm: () => uiTap('confirm'),
  ui_cancel: () => uiTap('cancel'),
};
