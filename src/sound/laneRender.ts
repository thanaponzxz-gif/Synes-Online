// QA only (never imported by the game): offline renders of the sound lane, run in a browser page by tools/qa/soundLaneRender.mjs
// through the Vite dev server. The ambience scenes drive the real SoundLane (the game glue) with a scripted world, stepped tick by
// tick with OfflineAudioContext.suspend(t), so what is heard is what the game would schedule. Master = the game's (0.5 + limiter).
import { Sfx, masterLimiterCurve } from '../audio.ts';
import { SfxV2 } from '../exp/sfxV2.ts';
import { levels, warnClarity, sumBuffers } from '../exp/sfxV2Analyze.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_LEVEL, NINJA_STAGE2_FROST_LEVEL } from '../../shared/data/ninjaStage2.ts';
import { rockPlan, sizeOf, combine, bossHits, playerHits, pillarHits, type Impact, type RockHit } from './lanePlan.ts';
import { duckLane, laneBus, playPlan } from './laneEngine.ts';
import { SoundLane } from './lane.ts';

const SR = 44100;
const db = (x: number) => +x.toFixed(2);
function master(ctx: BaseAudioContext) { const m = ctx.createGain(), l = ctx.createWaveShaper(); m.gain.value = 0.5; l.curve = masterLimiterCurve(); m.connect(l); l.connect(ctx.destination); return m; }
/** 16-bit PCM wav, 1 or 2 channels, as base64 */
function wav64(chs: Float32Array[], sr = SR): string {
  const n = chs[0].length, c = chs.length, out = new Uint8Array(44 + n * c * 2), dv = new DataView(out.buffer);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * c * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, c, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * c * 2, true); dv.setUint16(32, c * 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * c * 2, true);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) dv.setInt16(44 + (i * c + k) * 2, Math.max(-1, Math.min(1, chs[k][i])) * 32767, true);
  let s = ''; for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode(...out.subarray(i, i + 0x8000)); return btoa(s);
}
const mono = (b: AudioBuffer) => { if (b.numberOfChannels === 1) return b.getChannelData(0).slice(); const l = b.getChannelData(0), r = b.getChannelData(1), o = new Float32Array(l.length); for (let i = 0; i < l.length; i++) o[i] = (l[i] + r[i]) / 2; return o; };
/** peak over every channel, RMS of the mono sum */
function lv(b: AudioBuffer) { let pk = 0; for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i])); } const m = levels(mono(b)); return { peakDbFS: db(20 * Math.log10(Math.max(pk, 1e-9))), rmsDbFS: db(m.rmsDb) }; }

// ------------------------------------------------------------------ 1. every shatter sound alone
export const ROCKS: { id: string; label: string; hits: RockHit[]; ice?: boolean; boss?: boolean }[] = [
  { id: 'rock_dust', label: 'dust kick (storm pulse, claw sweep)', hits: [{ x: 0, z: 0, r: 0.7, chunks: false, amount: 0.5 }] },
  { id: 'rock_stone_s', label: 'stone small (knight skill 3 field slam)', hits: [{ x: 0, z: 0, r: 1.1, amount: 0.8 }] },
  { id: 'rock_stone_m', label: 'stone medium (knight skill 2, a bit of crystal)', hits: playerHits('knight', { kind: 'resonant_knot', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: 1 }) },
  { id: 'rock_crystal_m', label: 'crystal medium (barbarian skill 2, two bursts)', hits: playerHits('barbarian', { kind: 'resonant_knot', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: 1 }) },
  { id: 'rock_stone_l', label: 'stone large (knight ult last chop)', hits: playerHits('knight', { kind: 'lumen_loom', pulseIndex: 2, x: 0, z: 0, fx: 0, fz: 1 }) },
  { id: 'rock_pillar', label: 'boss charges into a pillar', hits: pillarHits(0, 0), boss: true },
  { id: 'rock_boss_slam', label: 'boss Shell Breaker / slam (stone + crystal)', hits: bossHits({ atk: 'slam', x: 0, z: 0, r: 4.6 }, 2), boss: true },
  { id: 'rock_boss_shard', label: 'boss crystal rain landing (crystal)', hits: bossHits({ atk: 'shard', x: 0, z: 0, r: 1.5 }, 2), boss: true },
  { id: 'ice_snow', label: 'snow kick (frost dust)', hits: [{ x: 0, z: 0, r: 0.7, chunks: false, amount: 0.5 }], ice: true },
  { id: 'ice_s', label: 'ice small (frost, skill 3 slam)', hits: [{ x: 0, z: 0, r: 1.1, amount: 0.8 }], ice: true },
  { id: 'ice_m', label: 'ice medium (frost, knight skill 2)', hits: playerHits('knight', { kind: 'resonant_knot', pulseIndex: 0, x: 0, z: 0, fx: 0, fz: 1 }), ice: true },
  { id: 'ice_hymar_slam', label: 'Hymar glacier slam', hits: bossHits({ atk: 'glacier_slam', x: 0, z: 0, r: 2.4 }, 2.4), ice: true, boss: true },
  { id: 'ice_hymar_avalanche', label: 'Hymar heart avalanche (largest)', hits: bossHits({ atk: 'heart_avalanche', x: 0, z: 0, r: 6 }, 2.4), ice: true, boss: true },
];
export function rockImpact(id: string): Impact { const r = ROCKS.find((x) => x.id === id)!; return combine(r.hits, !!r.ice, !!r.boss)!; }

export async function renderRocks() {
  const out = [];
  for (const r of ROCKS) {
    const im = rockImpact(r.id), vs = rockPlan(im, 100), len = vs.reduce((m, v) => Math.max(m, v.t + v.d), 0) + 0.3;
    const ctx = new OfflineAudioContext(1, Math.ceil(len * SR), SR), bus = laneBus(ctx, master(ctx));
    const st = playPlan(bus, 'fx', vs, 0.01);
    const b = await ctx.startRendering();
    out.push({ id: r.id, label: r.label, size: db(im.size), crystal: db(im.crystal), ice: im.ice, chunks: im.chunks, voices: vs.length, scheduled: st.scheduled, dropped: st.dropped, durationS: db(len), ...lv(b), wav: wav64([b.getChannelData(0)]) });
  }
  return out;
}

// ------------------------------------------------------------------ 2. ambience scenes (the real SoundLane, stepped by the tick)
type Ev = Record<string, unknown> & { t: string };
interface Scene { id: string; label: string; ruleset: string; level: any; seconds: number; look?: string; path: (t: number) => { x: number; z: number }; script?: (k: number, w: any, ev: Ev[], warn: (heavy: boolean) => void, v2: SfxV2 | null) => void }
const walk = (a: [number, number], b: [number, number], t0: number, t1: number) => (t: number) => { const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k }; };
const legs = (...ls: [number, (t: number) => { x: number; z: number }][]) => (t: number) => { let f = ls[0][1]; for (const [s, g] of ls) if (t >= s) f = g; return f(t); };
function fakeWorld(s: Scene) {
  const A = s.level.walkable.find((x: any) => x.id === 'arena');
  return { ruleset: s.ruleset, seed: 11, tick: 0, level: s.level, player: { x: 0, z: 0 }, boss: { id: 99, alive: true, x: A.x, z: A.z, fx: 0, fz: 1, r: 2.2 }, tele: [] as any[], pillars: [] as any[], bossStarted: false, phase: 1, victory: false };
}
/** the boss fight of stage 1: walk in, the fight starts at 6 s, a warning every ~3 s (slam heavy / shard light), phase 2 at 13 s, the knight's skill 2 between */
function bossScript(k: number, w: any, ev: Ev[], warn: (heavy: boolean) => void, v2: SfxV2 | null) {
  const t = k / 30, A = w.level.walkable.find((x: any) => x.id === 'arena');
  if (k === 6 * 30) { w.bossStarted = true; ev.push({ t: 'boss-start' }); }
  if (k === 13 * 30) { w.phase = 2; ev.push({ t: 'boss-phase' }); }
  for (const tl of w.tele) tl.t -= 1 / 30;
  w.tele = w.tele.filter((tl: any) => tl.t > 1e-9);
  if (t >= 7 && (k - 7 * 30) % 96 === 0) { // a warning: slam (heavy, 1.25 s) and shard (light, 1.0 s) by turns
    const slam = ((k - 7 * 30) / 96) % 2 === 0, id = 1000 + k;
    w.tele.push({ id, owner: 99, atk: { id: slam ? 'slam' : 'shard' }, shape: 'circle', x: slam ? A.x : w.player.x + 1, z: slam ? A.z : w.player.z, dx: 0, dz: 1, r: slam ? 4.6 : 1.5, w: 0, cos: 1, t: slam ? 1.25 : 1.0, total: 1, area: true });
    ev.push({ t: 'telegraph', id }); warn(slam); v2?.duck(slam ? 1250 : 1000);
  }
  if (t >= 6.5 && (k - 195) % 75 === 0) { ev.push({ t: 'attack-pulse', actionId: k, kind: 'resonant_knot', pulseIndex: 0, tick: k, x: w.player.x, z: w.player.z, fx: 0, fz: -1 }); v2?.skillHit(2); }
}
export const SCENES: Scene[] = [
  { id: 'amb_meadow_pond', label: 'stage 1 meadow: walk 26 m to the pond in 14 s, then stand by it (wind, birds, the water rising)', ruleset: 'ninja-roam-1', level: NINJA_LEVEL, seconds: 20, path: walk([-44, -31], [-19, -31], 0, 14) },
  { id: 'amb_frost_spring', label: 'stage 2 frost lake: across the ice lake to the hot spring (cold wind + whistle, ice creaks, bubbles near the spring)', ruleset: 'ninja-stage2-2', level: NINJA_STAGE2_FROST_LEVEL, seconds: 20, path: legs([0, walk([2, -40], [2, -60.3], 0, 13)]) },
  { id: 'amb_windleaf_creek', label: 'stage 3 windleaf forest: along the creek path (leaf wind, crystal chimes, the creek)', ruleset: 'ninja-stage2-1', level: NINJA_STAGE2_LEVEL, seconds: 20, path: legs([0, walk([0, -2], [9, -12], 0, 8)], [8, walk([9, -12], [-6, -22], 8, 18)]) },
  { id: 'amb_boss_meadow', label: 'stage 1 boss arena: walk in, fight from 6 s (warnings every 3.2 s, skill 2 hits), phase 2 at 13 s', ruleset: 'ninja-roam-1', level: NINJA_LEVEL, seconds: 20, look: 'knight', path: walk([-2, -48], [-2, -72], 0, 6), script: bossScript },
];

/** stems: all = lane + legacy warns + v2 player sounds; warn = the warns alone; rest = all but the warns (same ducks) */
async function renderScene(s: Scene, stem: 'all' | 'warn' | 'rest') {
  const n = Math.ceil(s.seconds * SR), ctx = new OfflineAudioContext(2, n, SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false };
  const lane = stem === 'warn' ? null : new SoundLane(host, { look: () => s.look ?? 'knight', camYaw: () => 0, offline: true, rock: true, amb: true });
  const legacy = new Sfx(); legacy.ctx = ctx as unknown as AudioContext; legacy.master = m;
  const v2 = stem === 'warn' ? null : new SfxV2(host, null);
  const w = fakeWorld(s); lane?.onRun(w as any);
  const ticks = Math.floor(s.seconds * 30) - 1;
  for (let k = 1; k <= ticks; k++) {
    void ctx.suspend(k / 30).then(() => {
      w.tick = k; const p = s.path(k / 30); w.player.x = p.x; w.player.z = p.z;
      const ev: Ev[] = []; s.script?.(k, w, ev, (heavy) => { if (stem !== 'rest') legacy.warn(heavy); }, v2);
      lane?.afterStep(w as any, ev as any); return ctx.resume();
    });
  }
  const b = await ctx.startRendering();
  return { b, lane };
}
export async function renderScenes() {
  const out = [];
  for (const s of SCENES) {
    const { b, lane } = await renderScene(s, 'all'), mo = mono(b), per: number[] = [];
    for (let i = 0; i < s.seconds; i++) per.push(db(levels(mo.subarray(i * SR, (i + 1) * SR)).rmsDb));
    const rep = lane!.report();
    out.push({ id: s.id, label: s.label, seconds: s.seconds, ...lv(b), rmsPerSecondDbFS: per, sprinkles: rep.qa.sprinkles, rocks: rep.qa.rocks, dust: rep.qa.dust, ducks: rep.qa.ducks, bedSources: rep.bedSources, laneStats: rep.stats, wav: wav64([b.getChannelData(0), b.getChannelData(1)]) });
  }
  return out;
}

// ------------------------------------------------------------------ 3. everything at once + a warning
/** the boss scene in three stems: how much the warns stand out over everything else in their own bands, worst 46 ms frame included */
export async function renderWarnMix() {
  const s = SCENES.find((x) => x.id === 'amb_boss_meadow')!;
  const [all, warn, rest] = await Promise.all((['all', 'warn', 'rest'] as const).map((k) => renderScene(s, k)));
  const W = mono(warn.b), R = mono(rest.b), M = mono(all.b), wins: any[] = [];
  for (let k = 7 * 30, i = 0; k < s.seconds * 30 - 40; k += 96, i++) {
    const heavy = i % 2 === 0, a = Math.round(k / 30 * SR), b = a + Math.round(0.35 * SR), band: [number, number] = heavy ? [200, 400] : [400, 700];
    const c = warnClarity(W, R, SR, band[0], band[1], a, b), cw = warnClarity(W, R, SR, 150, 8000, a, b);
    wins.push({ atS: db(k / 30), heavy, band, warnOverRestBandDb: db(c.ratioDb), worstFrameBandDb: db(c.worstFrameDb), warnOverRestWholeDb: db(cw.ratioDb), restPeakInWindowDbFS: db(levels(R.subarray(a, b)).peakDb) });
  }
  // the same without the lane's duck (what the duck buys)
  return { scene: s.id, windows: wins, mix: lv(all.b), warnOnly: lv(warn.b), rest: lv(rest.b), sumCheckPeakDbFS: db(levels(sumBuffers(W, R)).peakDb),
    wavMix: wav64([all.b.getChannelData(0), all.b.getChannelData(1)]), wavWarn: wav64([warn.b.getChannelData(0), warn.b.getChannelData(1)]), wavRest: wav64([rest.b.getChannelData(0), rest.b.getChannelData(1)]) };
}

/** the worst moment: everything sounding while a heavy warn starts (phase-2 tension at the pond, the biggest boss impact, a v2 skill
 *  hit, a medium rock) -> how the warn stands out, with the lane's duck and without it */
export async function renderPileUp() {
  const T = 1.5;
  /** parts: 'warn' = the legacy heavy warn, 'lane' = bed (phase-2 tension at the pond) + a boss slam + a medium rock, 'v2' = a v2 skill-2 hit */
  const go = async (duck: boolean, parts: { warn?: boolean; lane?: boolean; v2?: boolean }) => {
    const ctx = new OfflineAudioContext(1, Math.ceil(3.5 * SR), SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false };
    const legacy = new Sfx(); legacy.ctx = ctx as unknown as AudioContext; legacy.master = m;
    if (parts.lane) {
      const bus = laneBus(ctx, m), lane = new SoundLane(host, { look: () => 'knight', camYaw: () => 0, offline: true });
      const w = { ...fakeWorld(SCENES[3]), bossStarted: true, phase: 2 }; w.player.x = -14; w.player.z = -27; lane.onRun(w as any); lane.afterStep(w as any, [{ t: 'boss-phase' } as any]); // the bed starts at 0 s and has 1.5 s to settle
      if (duck) duckLane(bus, 1250, T);
      playPlan(bus, 'fx', rockPlan(rockImpact('rock_boss_slam'), 3), T); playPlan(bus, 'fx', rockPlan(rockImpact('rock_stone_m'), 4), T + 0.05);
    }
    if (parts.v2) { const v2 = new SfxV2(host, null); void ctx.suspend(T).then(() => { if (duck) v2.duck(1250); v2.skillHit(2); return ctx.resume(); }); }
    if (parts.warn) void ctx.suspend(T + 128 / SR).then(() => { legacy.warn(true); return ctx.resume(); });
    return (await ctx.startRendering()).getChannelData(0).slice();
  };
  const a = Math.round(T * SR), b = a + Math.round(0.35 * SR), res: any = {};
  for (const duck of [true, false]) {
    const W = await go(duck, { warn: true }), R = await go(duck, { lane: true, v2: true }), La = await go(duck, { lane: true }), V = await go(duck, { v2: true });
    const c = (x: Float32Array) => warnClarity(W, x, SR, 200, 400, a, b);
    const all = c(R), lc = c(La), vc = c(V);
    res[duck ? 'ducked' : 'notDucked'] = { warnOverRestBandDb: db(all.ratioDb), worstFrameBandDb: db(all.worstFrameDb), warnOverLaneOnlyBandDb: db(lc.ratioDb), warnOverV2OnlyBandDb: db(vc.ratioDb),
      restPeakDbFS: db(levels(R).peakDb), laneOnlyPeakDbFS: db(levels(La).peakDb), mixPeakDbFS: db(levels(sumBuffers(W, R)).peakDb), wavMix: wav64([sumBuffers(W, R)]) };
  }
  return res;
}
export { sizeOf };
