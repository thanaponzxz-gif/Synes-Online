// QA only (never imported by the game): before / after renders of the real combat sounds (owner 2026-12-05), run in a page of the
// Vite dev server started with SYNES_SFX_DIR (tools/qa/sfxRealRender.mjs). One scripted knight fight, sounded two ways on an
// OfflineAudioContext stepped tick by tick:
//   synth = what main does today on the ninja stages (v2 hit / dodge, the legacy hurt, the ninja tones, the legacy warn)
//   real  = SoundLane with the real sounds (rocks / ambience off so only the combat sounds differ) + the ninja tones that stay + the warn
// Stems (all / warn only / without the warn) measure how the warn stands out while the ult's last blow lands.
import { Sfx, masterLimiterCurve } from '../audio.ts';
import { SfxV2 } from '../exp/sfxV2.ts';
import { levels, warnClarity } from '../exp/sfxV2Analyze.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { ninjaTones, playTones, REAL_REPLACES } from '../seyrin/ninjaSfx.ts';
import { SoundLane } from './lane.ts';
import { laneBus } from './laneEngine.ts';
import { REAL_IDS, RealSfx } from './realSfx.ts';

const SR = 44100, db = (x: number) => +x.toFixed(2);
function master(ctx: BaseAudioContext) { const m = ctx.createGain(), l = ctx.createWaveShaper(); m.gain.value = 0.5; l.curve = masterLimiterCurve(); m.connect(l); l.connect(ctx.destination); return m; }
function wav64(chs: Float32Array[], sr = SR): string {
  const n = chs[0].length, c = chs.length, out = new Uint8Array(44 + n * c * 2), dv = new DataView(out.buffer);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * c * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, c, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * c * 2, true); dv.setUint16(32, c * 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * c * 2, true);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) dv.setInt16(44 + (i * c + k) * 2, Math.max(-1, Math.min(1, chs[k][i])) * 32767, true);
  let s = ''; for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode(...out.subarray(i, i + 0x8000)); return btoa(s);
}
const mono = (b: AudioBuffer) => { const l = b.getChannelData(0), r = b.numberOfChannels > 1 ? b.getChannelData(1) : l, o = new Float32Array(l.length); for (let i = 0; i < l.length; i++) o[i] = (l[i] + r[i]) / 2; return o; };

type Ev = Record<string, unknown> & { t: string };
/** the fight: tick -> events (action ids offset per render so the ninja tones' "heard" memory never skips a render's hits) */
export const SECONDS = 9;
export const SEGMENTS: [string, number, number][] = [['combo 1-2-3', 0.3, 1.85], ['dodge', 1.9, 2.25], ['skill 1 spin', 2.3, 2.95], ['skill 2 knot', 3.0, 3.95], ['skill 3 storm', 4.0, 5.75], ['player hit', 5.8, 6.25], ['ult (3 blows)', 6.3, 7.55], ['counter hit', 7.6, 8.6]];
function script(off: number): Map<number, Ev[]> {
  const m = new Map<number, Ev[]>(), at = (s: number, ...e: Ev[]) => { const k = Math.round(s * 30); m.set(k, [...(m.get(k) ?? []), ...e]); };
  const st = (s: number, id: number, kind: string, step = 0) => at(s, { t: 'action-start', id: id + off, kind, step, startTick: 0, x: 0, z: 0, fx: 0, fz: -1 });
  const hit = (s: number, src: number, o: Record<string, unknown> = {}) => at(s, { t: 'hit', target: 7, amount: 12, x: 0, z: -2, crit: false, byPlayer: true, sourceActionId: src + off, pulseIndex: 0, ...o });
  const pulse = (s: number, src: number, kind: string, i: number) => at(s, { t: 'attack-pulse', actionId: src + off, kind, pulseIndex: i, tick: 0, x: 0, z: -2, fx: 0, fz: -1 });
  [0, 1, 2].forEach((step, i) => { st(0.3 + i * 0.5, 1 + i, 'attack', step); hit(0.3 + i * 0.5 + 0.2, 1 + i, { pulseIndex: 0 }); });
  at(1.9, { t: 'dodge' });
  st(2.3, 10, 'spin_slash'); [0, 1].forEach((i) => { pulse(2.5 + i * 0.2, 10, 'spin_slash', i); hit(2.5 + i * 0.2, 10, { pulseIndex: i }); });
  st(3.0, 11, 'resonant_knot'); pulse(3.47, 11, 'resonant_knot', 0); hit(3.47, 11);
  st(4.0, 12, 'chime_storm'); at(4.33, { t: 'field-spawn', id: 1, actionId: 12 + off, tick: 0, x: 0, z: -3, r: 4.5 });
  [0, 1, 2, 3].forEach((i) => { pulse(4.6 + i * 0.3, 12, 'chime_storm', i); hit(4.6 + i * 0.3, 12, { pulseIndex: i }); });
  at(5.8, { t: 'hit', target: 1, amount: 9, x: 0, z: 0, crit: false, byPlayer: false });
  st(6.3, 13, 'lumen_loom'); [0, 1, 2].forEach((i) => { pulse(6.5 + i * 0.2, 13, 'lumen_loom', i); hit(6.5 + i * 0.2, 13, { pulseIndex: i }); });
  at(6.55, { t: 'telegraph', id: 900 }); // a boss warning appears while the ult's blows land (the warn must stay on top)
  st(7.6, 20, 'attack', 0); hit(7.8, 20, { counterApplied: true });
  return m;
}

let sfxCache: RealSfx | null = null;
async function realFor(ctx: BaseAudioContext) {
  if (!sfxCache) { sfxCache = new RealSfx(); if (!(await sfxCache.fetchAll('/sfx/'))) throw new Error('no /sfx/ (start the dev server with SYNES_SFX_DIR)'); }
  const r = new RealSfx(); (r as any).raw = new Map((sfxCache as any).raw); r.state = 'fetched'; await r.decode(ctx); return r;
}

async function renderFight(mode: 'synth' | 'real', stem: 'all' | 'warn' | 'rest', off: number) {
  const ctx = new OfflineAudioContext(2, SECONDS * SR, SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false, realCombat: false };
  const legacy = new Sfx(); legacy.ctx = ctx as unknown as AudioContext; legacy.master = m;
  const v2 = mode === 'synth' && stem !== 'warn' ? new SfxV2(host, null) : null;
  const lane = mode === 'real' && stem !== 'warn' ? new SoundLane(host, { look: () => 'knight', camYaw: () => 0, offline: true, rock: false, amb: false, real: true }) : null;
  if (lane) { const r = await realFor(ctx); (lane as any).real = r; host.realCombat = true; }
  const w: any = { ruleset: 'ninja-roam-1', seed: 3, tick: 0, level: NINJA_LEVEL, player: { x: 0, z: 0 }, boss: { id: 99, alive: true, x: 0, z: -30, fx: 0, fz: 1, r: 2 }, tele: [], pillars: [], bossStarted: true, phase: 1, victory: false };
  lane?.onRun(w);
  const ev = script(off);
  for (let k = 1; k < SECONDS * 30; k++) {
    const evts = ev.get(k); if (!evts) continue;
    void ctx.suspend(k / 30).then(() => {
      w.tick = k;
      const tele = evts.find((e) => e.t === 'telegraph'); if (tele) w.tele = [{ id: 900, owner: 99, atk: { id: 'slam' }, shape: 'circle', x: 0, z: -30, dx: 0, dz: 1, r: 4.6, w: 0, cos: 1, t: 1.25, total: 1.25, area: true }];
      if (stem !== 'warn') {
        if (v2) for (const e of evts) { if (e.t === 'hit') { if (e.byPlayer) v2.hit(!!e.crit); else legacy.hurt(); } else if (e.t === 'dodge') v2.dodge(); else if (e.t === 'telegraph') v2.duck(1250); }
        lane?.afterStep(w, evts as any);
        playTones(host, ninjaTones(evts as any, mode === 'real' ? REAL_REPLACES : undefined));
      }
      if (tele && stem !== 'rest') legacy.warn(true);
      return ctx.resume();
    });
  }
  return ctx.startRendering();
}

export async function renderSfxReal() {
  const modes: Record<string, unknown> = {};
  let off = 0;
  for (const mode of ['synth', 'real'] as const) {
    const all = await renderFight(mode, 'all', (off += 1000)), warn = await renderFight(mode, 'warn', (off += 1000)), rest = await renderFight(mode, 'rest', (off += 1000));
    const A = mono(all), W = mono(warn), R = mono(rest), segs = SEGMENTS.map(([name, a, b]) => { const L = levels(A.subarray(Math.round(a * SR), Math.round(b * SR))); return { name, fromS: a, toS: b, peakDbFS: db(L.peakDb), rmsDbFS: db(L.rmsDb) }; });
    const wa = Math.round(6.55 * SR), wb = wa + Math.round(0.35 * SR), heavy = warnClarity(W, R, SR, 200, 400, wa, wb), whole = warnClarity(W, R, SR, 150, 8000, wa, wb);
    modes[mode] = { all: { peakDbFS: db(levels(A).peakDb), rmsDbFS: db(levels(A).rmsDb) }, segments: segs,
      warnDuringUlt: { warnOverRestBandDb: db(heavy.ratioDb), worstFrameBandDb: db(heavy.worstFrameDb), warnOverRestWholeDb: db(whole.ratioDb), restPeakInWindowDbFS: db(levels(R.subarray(wa, wb)).peakDb) },
      wavAll: wav64([all.getChannelData(0), all.getChannelData(1)]) };
  }
  return modes;
}

/** every real sound alone through the lane bus at its game level (gain 1, centre) */
export async function renderRealSolo() {
  const out = [];
  for (const id of REAL_IDS) {
    const ctx = new OfflineAudioContext(1, Math.ceil(2.2 * SR), SR), bus = laneBus(ctx, master(ctx)), r = await realFor(ctx);
    r.play(bus, { id, gain: 1, rate: id === 'fire_down' ? 1.15 : 1, rateTo: id === 'fire_down' ? 0.8 : undefined }, 0.01);
    const b = await ctx.startRendering(), d = b.getChannelData(0), L = levels(d);
    out.push({ id, peakDbFS: db(L.peakDb), rmsDbFS: db(L.rmsDb), wav: wav64([d]) });
  }
  return out;
}
