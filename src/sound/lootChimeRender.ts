// QA only (never imported by the game): DES-048 §6 + team A review 2026-12-08 item 9. Renders the loot chime of every tier and the two
// warning sounds (the legacy warn the game plays for every telegraph: heavy for slam / charge / heavy attacks, light otherwise) on an
// OfflineAudioContext through the game's own chain (lane bus for the chime, the master gain 0.5 + limiter for both), then measures what
// team A asked: the loudest 100 ms RMS window of each, the chime's peak, and how much a live warning ducks it (the lane bus duck).
// Run in a page of the Vite dev server started with SYNES_SFX_DIR (tools/qa/loot-chime-render.mjs). Numbers only, not a listening test.
import { Sfx, masterLimiterCurve } from '../audio.ts';
import { levels } from '../exp/sfxV2Analyze.ts';
import { duckLane, laneBus } from './laneEngine.ts';
import { RealSfx } from './realSfx.ts';
import { CHIME_GAIN, chimePlan } from './lootChime.ts';

const SR = 44100, r2 = (x: number) => +x.toFixed(2);
const toDb = (x: number) => 20 * Math.log10(Math.max(x, 1e-9));
function master(ctx: BaseAudioContext) { const m = ctx.createGain(), l = ctx.createWaveShaper(); m.gain.value = 0.5; l.curve = masterLimiterCurve(); m.connect(l); l.connect(ctx.destination); return m; }
let cache: RealSfx | null = null;
async function realFor(ctx: BaseAudioContext) {
  if (!cache) { cache = new RealSfx(); if (!(await cache.fetchAll('/sfx/'))) throw new Error('no /sfx/ (start the dev server with SYNES_SFX_DIR)'); }
  const r = new RealSfx(); (r as any).raw = new Map((cache as any).raw); (r as any).gain = (cache as any).gain; r.state = 'fetched'; r.music = cache.music; r.base = '/sfx/'; await r.decode(ctx); return r;
}
/** the loudest RMS over 100 ms windows (25 ms hop), dBFS */
export function maxRms100(d: Float32Array, sr = SR): number {
  const w = Math.round(0.1 * sr), hop = Math.round(0.025 * sr); let best = 0;
  for (let a = 0; a + w <= d.length || a === 0; a += hop) { let s = 0; const b = Math.min(d.length, a + w); for (let i = a; i < b; i++) s += d[i] * d[i]; best = Math.max(best, Math.sqrt(s / w)); if (b >= d.length) break; }
  return toDb(best);
}
async function chime(tier: number, duckMs = 0): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(1.2 * SR), SR), bus = laneBus(ctx, master(ctx)), real = await realFor(ctx);
  if (!real.has('ui_tap')) throw new Error('the sound set has no ui_tap');
  const t = 0.2;
  if (duckMs) duckLane(bus, duckMs, t - 0.05); // a warning started 50 ms before the chime (the lane ducks on the telegraph event)
  for (const n of chimePlan(tier)) real.play(bus, { id: 'ui_tap', gain: CHIME_GAIN, rate: n.rate, delay: n.at, dur: n.dur }, t);
  return (await ctx.startRendering()).getChannelData(0);
}
async function warn(heavy: boolean): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(1.2 * SR), SR), m = master(ctx), s = new Sfx();
  s.ctx = ctx as unknown as AudioContext; s.master = m; s.warn(heavy);
  return (await ctx.startRendering()).getChannelData(0);
}

/** the numbers: per tier peak / loudest 100 ms RMS / under-warning duck, the two warns, and the pass checks of team A's review item 9 */
export async function renderLootChime() {
  const wl = await warn(false), wh = await warn(true);
  const warnRms = { light: r2(maxRms100(wl)), heavy: r2(maxRms100(wh)) }, warnPeak = { light: r2(toDb(levels(wl).peak)), heavy: r2(toDb(levels(wh).peak)) };
  const quietWarn = Math.min(warnRms.light, warnRms.heavy);
  const tiers = [];
  for (let tier = 1; tier <= 6; tier++) {
    const d = await chime(tier), dd = await chime(tier, 800);
    const rms = maxRms100(d), duckRms = maxRms100(dd);
    tiers.push({ tier, peakDbFS: r2(toDb(levels(d).peak)), rms100DbFS: r2(rms), underQuietestWarnDb: r2(quietWarn - rms), duckedRms100DbFS: r2(duckRms), duckDb: r2(rms - duckRms) });
  }
  const pass = {
    rmsAtLeast12dbUnderWarn: tiers.every((t) => t.underQuietestWarnDb >= 12),
    peakAtMostMinus12: tiers.every((t) => t.peakDbFS <= -12),
    duckAtLeast6db: tiers.every((t) => t.duckDb >= 6),
  };
  return { method: 'OfflineAudioContext 44.1 kHz mono; chime through the lane bus (real input, REAL_TRIM, limiter, LANE_TRIM) into the game master 0.5 + limiter; warns = src/audio.ts Sfx.warn into the same master; RMS = loudest 100 ms window (25 ms hop); duck = the lane bus duck a telegraph starts (duckLane) 50 ms before the chime', warnRms100DbFS: warnRms, warnPeakDbFS: warnPeak, tiers, pass };
}
