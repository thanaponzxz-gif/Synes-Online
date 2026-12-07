// QA only (never imported by the game): DES-046 §5 / §7.3 offline renders. Run in a page of the Vite dev server started with
// SYNES_SFX_DIR = the set with the ambience loops (tools/qa/eveningRender.mjs). Three places of one scripted fight, each with the music
// off and on (the §5 track at its level), the real combat sounds, the ambience bed and the DES-046 added loop:
//   camp  = stage 1, before the boss, at the pot: Peaceful Village +3 dB (CAMP_DB) + the pot loop (the loudest music the map plays)
//   field = stage 1, 20 m out of the camp: Peaceful Village at its field level + the wind loop
//   boss  = in the boss fight: Battle Theme I (the loops stop)
// Stems: the warning cue alone (the synthesized warn, which every warning keeps) and everything else. Per warning onset: the warn over
// the rest in 2-5 kHz over its first 100 ms (§7.3: >= 6 dB), and the 100 ms RMS of each layer (§5 order: warn > hit > skill > amb > music).
import { Sfx, masterLimiterCurve } from '../audio.ts';
import { levels, warnClarity } from '../exp/sfxV2Analyze.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { ninjaTones, playTones, REAL_REPLACES } from '../seyrin/ninjaSfx.ts';
import { SoundLane } from './lane.ts';
import { RealSfx } from './realSfx.ts';

/** 4 s of calm first: the music (2.5 s) and the loop (3 s) fade in, then the bed / music / loop levels are read before any duck */
const SR = 44100, LEAD = 4, SECONDS = 10 + LEAD, db = (x: number) => +x.toFixed(2);
type Ev = Record<string, unknown> & { t: string };
/** warnings at 2.0 s (over skill 1), 4.4 s (over the skill-3 storm), 6.55 s (over the ult's blows), 8.6 s (alone over the bed + music) */
const WARN_S = [2.0, 4.4, 6.55, 8.6];
export const WARN_AT = WARN_S.map((s) => s + LEAD);
function script(): Map<number, Ev[]> {
  const m = new Map<number, Ev[]>(), at = (s: number, ...e: Ev[]) => { const k = Math.round((s + LEAD) * 30); m.set(k, [...(m.get(k) ?? []), ...e]); };
  const st = (s: number, id: number, kind: string, step = 0) => at(s, { t: 'action-start', id, kind, step, startTick: 0, x: 0, z: 0, fx: 0, fz: -1 });
  const hit = (s: number, src: number, o: Record<string, unknown> = {}) => at(s, { t: 'hit', target: 7, amount: 12, x: 0, z: -2, crit: false, byPlayer: true, sourceActionId: src, pulseIndex: 0, ...o });
  const pulse = (s: number, src: number, kind: string, i: number) => at(s, { t: 'attack-pulse', actionId: src, kind, pulseIndex: i, tick: 0, x: 0, z: -2, fx: 0, fz: -1 });
  [0, 1, 2].forEach((step, i) => { st(0.3 + i * 0.5, 1 + i, 'attack', step); hit(0.5 + i * 0.5, 1 + i); });
  st(1.9, 10, 'spin_slash'); [0, 1].forEach((i) => { pulse(2.05 + i * 0.2, 10, 'spin_slash', i); hit(2.05 + i * 0.2, 10, { pulseIndex: i }); });
  st(4.0, 12, 'chime_storm'); at(4.33, { t: 'field-spawn', id: 1, actionId: 12, tick: 0, x: 0, z: -3, r: 4.5 });
  [0, 1, 2, 3].forEach((i) => { pulse(4.45 + i * 0.3, 12, 'chime_storm', i); hit(4.45 + i * 0.3, 12, { pulseIndex: i }); });
  st(6.3, 13, 'lumen_loom'); [0, 1, 2].forEach((i) => { pulse(6.5 + i * 0.2, 13, 'lumen_loom', i); hit(6.5 + i * 0.2, 13, { pulseIndex: i }); });
  WARN_S.forEach((s, i) => at(s, { t: 'telegraph', id: 900 + i }));
  return m;
}
function master(ctx: BaseAudioContext) { const g = ctx.createGain(), l = ctx.createWaveShaper(); g.gain.value = 0.5; l.curve = masterLimiterCurve(); g.connect(l); l.connect(ctx.destination); return g; }
const mono = (b: AudioBuffer) => { const a = b.getChannelData(0), c = b.numberOfChannels > 1 ? b.getChannelData(1) : a, o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = (a[i] + c[i]) / 2; return o; };
let cache: RealSfx | null = null;
async function realFor(ctx: BaseAudioContext) {
  if (!cache) { cache = new RealSfx(); if (!(await cache.fetchAll('/sfx/'))) throw new Error('no /sfx/ (start the dev server with SYNES_SFX_DIR)'); }
  const r = new RealSfx(); (r as any).raw = new Map((cache as any).raw); r.state = 'fetched'; r.music = cache.music; r.base = '/sfx/'; await r.decode(ctx); return r;
}
type Place = 'camp' | 'field' | 'boss';
type Stem = 'warn' | 'rest' | 'combat' | 'amb' | 'music';
async function render(place: Place, stem: Stem, music: boolean, loops = true) {
  const ctx = new OfflineAudioContext(2, SECONDS * SR, SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false, realCombat: false };
  const legacy = new Sfx(); legacy.ctx = ctx as unknown as AudioContext; legacy.master = m;
  const amb = stem === 'rest' || stem === 'amb', lane = stem === 'warn' ? null : new SoundLane(host, { look: () => 'knight', camYaw: () => 0, offline: true, rock: stem === 'rest' || stem === 'combat', amb, real: true });
  if (lane) {
    (lane as any).real = await realFor(ctx); host.realCombat = true; lane.music.on = music && (stem === 'rest' || stem === 'music');
    const track = place === 'boss' ? 'boss' : 'meadow', loop = place === 'camp' ? 'amb_pot' : place === 'field' ? 'amb_wind' : null;
    if (lane.music.on) await (lane.music as any).load(ctx, track, lane.real.music[track]);
    if (amb && loops && loop && lane.real.music[loop]) await (lane.amb as any).load(ctx, loop, lane.real.music[loop]);
  }
  const boss = place === 'boss', p = place === 'camp' ? { x: 0.5, z: 1.2 } : place === 'field' ? { x: 0, z: -20 } : { x: 0, z: -70 };
  const w: any = { ruleset: 'ninja-roam-2', seed: 3, tick: 0, level: NINJA_LEVEL, player: p, ps: { down: false }, boss: { id: 99, alive: true, x: 0, z: -76, fx: 0, fz: 1, r: 2 }, tele: [], pillars: [], bossStarted: boss, phase: 1, victory: false };
  lane?.onRun(w);
  const ev = script(), combatOn = stem === 'rest' || stem === 'combat';
  for (let k = 1; k < SECONDS * 30; k++) {
    void ctx.suspend(k / 30).then(() => {
      w.tick = k; const evts = ev.get(k) ?? [];
      const tele = evts.find((e) => e.t === 'telegraph'); if (tele) w.tele = [{ id: tele.id, owner: 99, atk: { id: 'slam' }, shape: 'circle', x: p.x, z: p.z - 3, dx: 0, dz: 1, r: 4.6, w: 0, cos: 1, t: 1.25, total: 1.25, area: true }];
      if (lane) {
        lane.afterStep(w, (combatOn ? evts : evts.filter((e) => e.t === 'telegraph')) as any);
        if (combatOn) playTones(host, ninjaTones(evts as any, REAL_REPLACES));
      }
      if (tele && stem === 'warn') legacy.warn(true);
      return ctx.resume();
    });
  }
  return mono(await ctx.startRendering());
}
/** 100 ms RMS (dBFS) over [a, a + len] s: the loudest window (a cue), or with `median` the median window (a steady layer) */
function rms100(x: Float32Array, a: number, len = 0.4, median = false) {
  const n = Math.round(0.1 * SR), out: number[] = [], s0 = Math.round(a * SR), s1 = Math.min(x.length - n, s0 + Math.round(len * SR));
  for (let i = s0; i <= s1; i += n >> 1) out.push(levels(x.subarray(i, i + n)).rmsDb);
  if (!median) return db(Math.max(...out));
  out.sort((u, v) => u - v); return db(out[out.length >> 1]);
}
/** a steady layer: the median 100 ms window of the calm lead's last 1.5 s (faded in, nothing ducked yet) */
const steady = (x: Float32Array) => rms100(x, LEAD - 1.6, 1.5, true);
export async function renderEvening() {
  const res: Record<string, unknown> = {};
  for (const place of ['camp', 'field', 'boss'] as Place[]) for (const music of [false, true]) {
    const W = await render(place, 'warn', music), R = await render(place, 'rest', music);
    const cues = WARN_AT.map((s) => { const a = Math.round(s * SR), c = warnClarity(W, R, SR, 2000, 5000, a, a + Math.round(0.1 * SR)); return { at: s, warnOverRest2to5kDb: db(c.ratioDb), worstFrameDb: db(c.worstFrameDb) }; });
    const row: Record<string, unknown> = { cues, minWarnOverRestDb: Math.min(...cues.map((c) => c.warnOverRest2to5kDb)), peakAllDbFS: db(levels(W.map((v, i) => v + R[i])).peakDb) };
    if (music) { // the §5 order, layer by layer (100 ms RMS): warn onset, a combo hit, the skill-3 storm, the ambience, the music
      const C = await render(place, 'combat', music), A = await render(place, 'amb', music), M = await render(place, 'music', music);
      row.rms100 = { warn: rms100(W, WARN_AT[3]), hit: rms100(C, LEAD + 0.5, 0.15), skill: rms100(C, LEAD + 4.33, 0.6), amb: steady(A), ambBedOnly: steady(await render(place, 'amb', music, false)), music: steady(M) };
    }
    res[`${place}_${music ? 'music' : 'nomusic'}`] = row;
  }
  return res;
}
