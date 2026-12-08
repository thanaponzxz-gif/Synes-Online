// QA only (never imported by the game): before / after renders of the real combat sounds (owner 2026-12-05), run in a page of the
// Vite dev server started with SYNES_SFX_DIR (tools/qa/sfxRealRender.mjs). One scripted knight fight, sounded two ways on an
// OfflineAudioContext stepped tick by tick:
//   synth = what main does today on the ninja stages (v2 hit / dodge, the legacy hurt, the ninja tones, the legacy warn)
//   real  = SoundLane with the real sounds (rocks / ambience off so only the combat sounds differ) + the ninja tones that stay + the warn;
//           a sound the build lacks (a CC0-only set, owner 2026-12-07) keeps its synthesized one, as main.ts does (Sfx.covers / realReplaces)
// Stems (all / warn only / without the warn) measure how the warn stands out while the ult's last blow lands, and (2026-12-07, the
// punchier blows of real-v04-cc0) while a combo's blows land: a second render with a boss warning 0.05 s before combo step 2's hit.
import { Sfx, masterLimiterCurve } from '../audio.ts';
import { SfxV2 } from '../exp/sfxV2.ts';
import { levels, warnClarity } from '../exp/sfxV2Analyze.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_LEVEL, NINJA_STAGE2_FROST_LEVEL } from '../../shared/data/ninjaStage2.ts';
import { ninjaTones, playTones, realReplaces } from '../seyrin/ninjaSfx.ts';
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
/** the combo-warn render: the warning starts here, 0.05 s before step 2's hit */
export const COMBO_WARN_S = 0.95;
export const SEGMENTS: [string, number, number][] = [['combo 1-2-3', 0.3, 1.85], ['dodge', 1.9, 2.25], ['skill 1 spin', 2.3, 2.95], ['skill 2 knot', 3.0, 3.95], ['skill 3 storm', 4.0, 5.75], ['player hit', 5.8, 6.25], ['ult (3 blows)', 6.3, 7.55], ['counter hit', 7.6, 8.6]];
function script(off: number, look = 'knight', comboWarn = false): Map<number, Ev[]> {
  const ranged = look === 'ranger' || look === 'mage';
  const m = new Map<number, Ev[]>(), at = (s: number, ...e: Ev[]) => { const k = Math.round(s * 30); m.set(k, [...(m.get(k) ?? []), ...e]); };
  const st = (s: number, id: number, kind: string, step = 0) => at(s, { t: 'action-start', id: id + off, kind, step, startTick: 0, x: 0, z: 0, fx: 0, fz: -1 });
  const hit = (s: number, src: number, o: Record<string, unknown> = {}) => at(s, { t: 'hit', target: 7, amount: 12, x: 0, z: -2, crit: false, byPlayer: true, sourceActionId: src + off, pulseIndex: 0, ...o });
  const pulse = (s: number, src: number, kind: string, i: number) => at(s, { t: 'attack-pulse', actionId: src + off, kind, pulseIndex: i, tick: 0, x: 0, z: -2, fx: 0, fz: -1 });
  [0, 1, 2].forEach((step, i) => { st(0.3 + i * 0.5, 1 + i, 'attack', step); if (ranged) at(0.3 + i * 0.5 + 0.07, { t: 'needle-spawn', id: 500 + i + off, actionId: 1 + i + off, tick: 0, x: 0, z: 0, dx: 0, dz: -1, bolt: true, step }); hit(0.3 + i * 0.5 + 0.2, 1 + i, { pulseIndex: 0 }); });
  at(1.9, { t: 'dodge' });
  st(2.3, 10, 'spin_slash'); [0, 1].forEach((i) => { pulse(2.5 + i * 0.2, 10, 'spin_slash', i); hit(2.5 + i * 0.2, 10, { pulseIndex: i }); });
  st(3.0, 11, 'resonant_knot'); pulse(3.47, 11, 'resonant_knot', 0); hit(3.47, 11);
  st(4.0, 12, 'chime_storm'); at(4.33, { t: 'field-spawn', id: 1, actionId: 12 + off, tick: 0, x: 0, z: -3, r: 4.5 });
  [0, 1, 2, 3].forEach((i) => { pulse(4.6 + i * 0.3, 12, 'chime_storm', i); hit(4.6 + i * 0.3, 12, { pulseIndex: i }); });
  at(5.8, { t: 'hit', target: 1, amount: 9, x: 0, z: 0, crit: false, byPlayer: false });
  st(6.3, 13, 'lumen_loom'); [0, 1, 2].forEach((i) => { pulse(6.5 + i * 0.2, 13, 'lumen_loom', i); hit(6.5 + i * 0.2, 13, { pulseIndex: i }); });
  at(6.55, { t: 'telegraph', id: 900 }); // a boss warning appears while the ult's blows land (the warn must stay on top)
  if (comboWarn) at(COMBO_WARN_S, { t: 'telegraph', id: 900 }); // ... and while the combo's blows land (step 2's hit at 1.0 s)
  st(7.6, 20, 'attack', 0); hit(7.8, 20, { counterApplied: true });
  return m;
}

let sfxCache: RealSfx | null = null;
async function realFor(ctx: BaseAudioContext) {
  if (!sfxCache) { sfxCache = new RealSfx(); if (!(await sfxCache.fetchAll('/sfx/'))) throw new Error('no /sfx/ (start the dev server with SYNES_SFX_DIR)'); }
  const r = new RealSfx(); (r as any).raw = new Map((sfxCache as any).raw); (r as any).gain = (sfxCache as any).gain; r.state = 'fetched'; r.music = sfxCache.music; r.base = '/sfx/'; await r.decode(ctx); return r;
}
/** music tracks decoded ahead (an offline render runs faster than a fetch) */
async function preloadMusic(lane: SoundLane, ctx: BaseAudioContext, ids: string[]) { for (const id of ids) await (lane.music as any).load(ctx, id, lane.real.music[id]); lane.music.on = true; }

async function renderFight(mode: 'synth' | 'real', stem: 'all' | 'warn' | 'rest', off: number, look = 'knight', music = false, comboWarn = false) {
  const ctx = new OfflineAudioContext(2, SECONDS * SR, SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false, realCombat: false };
  const legacy = new Sfx(); legacy.ctx = ctx as unknown as AudioContext; legacy.master = m;
  const lane = mode === 'real' && stem !== 'warn' ? new SoundLane(host, { look: () => look, camYaw: () => 0, offline: true, rock: false, amb: false, real: true }) : null;
  let ids: ReadonlySet<string> | undefined;
  if (lane) { const r = await realFor(ctx); (lane as any).real = r; host.realCombat = true; ids = r.ids(); lane.music.on = false; if (music) await preloadMusic(lane, ctx, ['boss']); }
  /** the build carries these real sounds (the synthesized ones stand down): main.ts's sfx.covers */
  const covers = (...need: string[]) => !!ids && need.every((id) => ids!.has(id));
  const v2 = stem !== 'warn' && !(mode === 'real' && covers('hit', 'swing')) ? new SfxV2(host, null) : null;
  const w: any = { ruleset: 'ninja-roam-1', seed: 3, tick: 0, level: NINJA_LEVEL, player: { x: 0, z: 0 }, boss: { id: 99, alive: true, x: 0, z: -30, fx: 0, fz: 1, r: 2 }, tele: [], pillars: [], bossStarted: true, phase: 1, victory: false };
  lane?.onRun(w);
  const ev = script(off, look, comboWarn);
  for (let k = 1; k < SECONDS * 30; k++) {
    const evts = ev.get(k) ?? []; if (!evts.length && !(music && k % 6 === 1)) continue;
    void ctx.suspend(k / 30).then(() => {
      w.tick = k;
      const tele = evts.find((e) => e.t === 'telegraph'); if (tele) w.tele = [{ id: 900, owner: 99, atk: { id: 'slam' }, shape: 'circle', x: 0, z: -30, dx: 0, dz: 1, r: 4.6, w: 0, cos: 1, t: 1.25, total: 1.25, area: true }];
      if (stem !== 'warn') {
        if (v2) for (const e of evts) { if (e.t === 'hit') { if (e.byPlayer) { if (!covers('hit')) v2.hit(!!e.crit); } else if (!covers('hurt')) legacy.hurt(); } else if (e.t === 'dodge') { if (!covers('swing')) v2.dodge(); } else if (e.t === 'telegraph') v2.duck(1250); }
        else for (const e of evts) if (e.t === 'hit' && !e.byPlayer && !covers('hurt')) legacy.hurt();
        lane?.afterStep(w, evts as any);
        playTones(host, ninjaTones(evts as any, mode === 'real' ? realReplaces(ids) : undefined));
      }
      if (tele && stem !== 'rest') legacy.warn(true);
      return ctx.resume();
    });
  }
  return ctx.startRendering();
}

async function measureFight(mode: 'synth' | 'real', off: number, look = 'knight', music = false, stems = true) {
  const all = await renderFight(mode, 'all', off, look, music), A = mono(all);
  const segs = SEGMENTS.map(([name, a, b]) => { const L = levels(A.subarray(Math.round(a * SR), Math.round(b * SR))); return { name, fromS: a, toS: b, peakDbFS: db(L.peakDb), rmsDbFS: db(L.rmsDb) }; });
  const res: any = { look, music, all: { peakDbFS: db(levels(A).peakDb), rmsDbFS: db(levels(A).rmsDb) }, segments: segs, wavAll: wav64([all.getChannelData(0), all.getChannelData(1)]) };
  if (stems) {
    const W = mono(await renderFight(mode, 'warn', off + 300, look, music)), R = mono(await renderFight(mode, 'rest', off + 600, look, music));
    const wa = Math.round(6.55 * SR), wb = wa + Math.round(0.35 * SR), heavy = warnClarity(W, R, SR, 200, 400, wa, wb), whole = warnClarity(W, R, SR, 150, 8000, wa, wb);
    res.warnDuringUlt = { warnOverRestBandDb: db(heavy.ratioDb), worstFrameBandDb: db(heavy.worstFrameDb), warnOverRestWholeDb: db(whole.ratioDb), restPeakInWindowDbFS: db(levels(R.subarray(wa, wb)).peakDb) };
    const W2 = mono(await renderFight(mode, 'warn', off + 900, look, music, true)), R2 = mono(await renderFight(mode, 'rest', off + 1200, look, music, true));
    const ca = Math.round(COMBO_WARN_S * SR), cb = ca + Math.round(0.35 * SR), cHeavy = warnClarity(W2, R2, SR, 200, 400, ca, cb), cWhole = warnClarity(W2, R2, SR, 150, 8000, ca, cb);
    res.warnDuringCombo = { warnOverRestBandDb: db(cHeavy.ratioDb), worstFrameBandDb: db(cHeavy.worstFrameDb), warnOverRestWholeDb: db(cWhole.ratioDb), restPeakInWindowDbFS: db(levels(R2.subarray(ca, cb)).peakDb) };
  }
  return res;
}
/** before (synth, knight) and after (real, four classes; the knight also with the boss music on) */
export async function renderSfxReal() {
  const out: Record<string, unknown> = {};
  out.synth_knight = await measureFight('synth', 1000);
  out.real_knight = await measureFight('real', 2000, 'knight');
  out.real_knight_music = await measureFight('real', 3000, 'knight', true);
  // the barbarian (every blow heavy) also gets the warn stems: the loudest blows under a warning
  for (const [i, look] of ['ranger', 'barbarian', 'rogue', 'mage'].entries()) out[`real_${look}`] = await measureFight('real', 4000 + i * 2000, look, false, look === 'barbarian');
  return out;
}

/** every real sound alone through the lane bus at its game level (gain 1, centre); a sound with variants: each one, 0.7 s apart */
export async function renderRealSolo() {
  const out = [];
  for (const id of REAL_IDS) {
    const probe = await realFor(new OfflineAudioContext(1, 1, SR)), n = Math.max(1, probe.variants(id));
    const ctx = new OfflineAudioContext(1, Math.ceil((2.2 + (n - 1) * 0.7) * SR), SR), bus = laneBus(ctx, master(ctx)), r = await realFor(ctx);
    for (let i = 0; i < n; i++) r.play(bus, { id, gain: 1, rate: id === 'fire_down' ? 1.15 : 1, rateTo: id === 'fire_down' ? 0.8 : undefined }, 0.01 + i * 0.7);
    const b = await ctx.startRendering(), d = b.getChannelData(0), L = levels(d);
    out.push({ id, variants: n, peakDbFS: db(L.peakDb), rmsDbFS: db(L.rmsDb), wav: wav64([d]) });
  }
  return out;
}

/** each music track for 20 s at its game level: with the stage's ambience bed, the bed alone and the music alone (RMS dBFS) */
export async function renderMusic() {
  const scenes: [string, string, any, boolean][] = [['meadow', 'ninja-roam-1', NINJA_LEVEL, false], ['frost', 'ninja-stage2-2', NINJA_STAGE2_FROST_LEVEL, false], ['windleaf', 'ninja-stage2-1', NINJA_STAGE2_LEVEL, false], ['boss', 'ninja-roam-1', NINJA_LEVEL, true]];
  const out = [];
  for (const [id, ruleset, level, boss] of scenes) {
    const go = async (bed: boolean, music: boolean) => {
      const S = 20, ctx = new OfflineAudioContext(2, S * SR, SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false };
      const lane = new SoundLane(host, { look: () => 'knight', camYaw: () => 0, offline: true, rock: false, amb: bed, real: true }), r = await realFor(ctx); (lane as any).real = r; lane.music.on = false;
      if (music) await preloadMusic(lane, ctx, [id]);
      const A = level.walkable.find((x: any) => x.id === 'arena'), sp = level.spring;
      const w: any = { ruleset, seed: 3, tick: 0, level, player: { x: boss ? A.x : sp.x + 6, z: boss ? A.z : sp.z + 6 }, boss: { id: 99, alive: true, x: A.x, z: A.z, fx: 0, fz: 1, r: 2 }, tele: [], pillars: [], bossStarted: boss, phase: 1, victory: false };
      lane.onRun(w);
      for (let k = 1; k < S * 30; k += 6) void ctx.suspend(k / 30).then(() => { w.tick = k; lane.afterStep(w, []); return ctx.resume(); });
      return ctx.startRendering();
    };
    const both = await go(true, true), bedOnly = await go(true, false), musicOnly = await go(false, true);
    const lv = (b: AudioBuffer) => { const x = mono(b).subarray(4 * SR); const L = levels(x); return { peakDbFS: db(L.peakDb), rmsDbFS: db(L.rmsDb) }; }; // after the 2.5 s fade-in
    out.push({ id, withBed: lv(both), bedOnly: lv(bedOnly), musicOnly: lv(musicOnly), wav: wav64([both.getChannelData(0), both.getChannelData(1)]) });
  }
  return out;
}
