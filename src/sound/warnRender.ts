// QA only (never imported by the game): the boss-warning audibility check of team A's design (docs/design/REVIEW-teamA-2026-12-08-
// boss-warn-audio.md §4), in the timeline of the DES-046 evening render (4 s calm lead, then a warning over skill 1, over the skill-3
// storm, over the ult, alone over the bed + music) plus: a normal hit and a crit landing on a warning's onset, two overlapping warnings
// and a pile-up (many blows at once, the voice cap full). Every stage: the stage-1 camp, each stage's field and boss arena; heavy and
// light warnings; music off and on. Runs on main's sound lane and on the evening lane's (music map + ambience loops, when the set
// carries them): nothing here needs either.
// Stems per case: the warnings alone (core + head), everything else (after the lane's real routing, gains, ducks and EQ: the same
// deterministic run without the warn), and the mix (true peak). Per warning onset, [onset, +100 ms): warn over the rest in 2-5 kHz and
// 200-700 Hz, by a band filter run over the whole signal first (4th-order Butterworth high + low pass, not reset at the onset) and by
// the earlier FFT window method (sfxV2Analyze.warnClarity, as in docs/qa/evening-2026-12-07/audio.json), and full band.
import { Sfx, masterLimiterCurve } from '../audio.ts';
import { encodeWav, levels, warnClarity } from '../exp/sfxV2Analyze.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../../shared/data/ninjaStage2.ts';
import { NINJA_WINDLEAF_LEVEL } from '../../shared/data/ninjaWindleaf.ts';
import type { LevelDef } from '../../shared/data/level.ts';
import { ninjaTones, playTones, realReplaces } from '../seyrin/ninjaSfx.ts';
import { SoundLane } from './lane.ts';
import { themeFor } from './lanePlan.ts';
import { RealSfx } from './realSfx.ts';

const SR = 44100, LEAD = 4, SECONDS = LEAD + 18, r2 = (x: number) => +x.toFixed(2);
type Ev = Record<string, unknown> & { t: string };
/** the warnings (s after the lead): over skill 1, over the storm, over the ult, alone, a hit on the onset, a crit on the onset, two
 *  overlapping (the second while the first holds), the cap test (what one player can stack on one step: the ult's last blow + being
 *  hit + a boss blow landing in the arena) and a stress row beyond play (four skills on one step) */
export const CUES: readonly { name: string; s: number }[] = [
  { name: 'over skill 1', s: 2.0 }, { name: 'over the skill-3 storm', s: 4.4 }, { name: 'over the ult', s: 6.55 }, { name: 'alone over bed + music', s: 8.6 },
  { name: 'hit on the onset', s: 10.0 }, { name: 'crit on the onset', s: 11.4 }, { name: 'overlap: first', s: 12.8 }, { name: 'overlap: second', s: 13.0 },
  { name: 'cap: ult last blow + hurt + boss blow', s: 14.6 }, { name: 'stress: 4 skills on one step', s: 16.4 },
];
/** the stress row is reported apart: no player can make it (one action at a time) */
export const STRESS = 'stress: 4 skills on one step';
export interface Place { id: string; ruleset: string; level: LevelDef; at: 'camp' | 'field' | 'boss'; p: { x: number; z: number } }
const toward = (l: LevelDef, k: number) => ({ x: l.start.x + (l.boss.trigger.x - l.start.x) * k, z: l.start.z + (l.boss.trigger.z - l.start.z) * k });
/** the stage-1 camp / field spots of the evening render; elsewhere the field is 30 % of the way from the start to the arena */
export const PLACES: readonly Place[] = [
  { id: 'meadow-camp', ruleset: 'ninja-roam-2', level: NINJA_LEVEL, at: 'camp', p: { x: 0.5, z: 1.2 } },
  { id: 'meadow-field', ruleset: 'ninja-roam-2', level: NINJA_LEVEL, at: 'field', p: { x: 0, z: -20 } },
  { id: 'meadow-boss', ruleset: 'ninja-roam-2', level: NINJA_LEVEL, at: 'boss', p: NINJA_LEVEL.boss.trigger },
  { id: 'frost-field', ruleset: 'ninja-stage2-2', level: NINJA_STAGE2_FROST_LEVEL, at: 'field', p: toward(NINJA_STAGE2_FROST_LEVEL, 0.3) },
  { id: 'frost-boss', ruleset: 'ninja-stage2-2', level: NINJA_STAGE2_FROST_LEVEL, at: 'boss', p: NINJA_STAGE2_FROST_LEVEL.boss.trigger },
  { id: 'windleaf-field', ruleset: 'ninja-windleaf-1', level: NINJA_WINDLEAF_LEVEL, at: 'field', p: toward(NINJA_WINDLEAF_LEVEL, 0.3) },
  { id: 'windleaf-boss', ruleset: 'ninja-windleaf-1', level: NINJA_WINDLEAF_LEVEL, at: 'boss', p: NINJA_WINDLEAF_LEVEL.boss.trigger },
];

/** the fight, around the player (blows land 2 m ahead, so they are heard at full level) */
function script(pl: Place, bossId: number): Map<number, Ev[]> {
  const m = new Map<number, Ev[]>(), at = (s: number, ...e: Ev[]) => { const k = Math.round((s + LEAD) * 30); m.set(k, [...(m.get(k) ?? []), ...e]); };
  const x = pl.p.x, z = pl.p.z - 2;
  const st = (s: number, id: number, kind: string, step = 0) => at(s, { t: 'action-start', id, kind, step, startTick: 0, x: pl.p.x, z: pl.p.z, fx: 0, fz: -1 });
  const hit = (s: number, src: number, o: Record<string, unknown> = {}) => at(s, { t: 'hit', target: 7, amount: 12, x, z, crit: false, byPlayer: true, sourceActionId: src, pulseIndex: 0, ...o });
  const pulse = (s: number, src: number, kind: string, i: number) => at(s, { t: 'attack-pulse', actionId: src, kind, pulseIndex: i, tick: 0, x, z, fx: 0, fz: -1 });
  [0, 1, 2].forEach((step, i) => { st(0.3 + i * 0.5, 1 + i, 'attack', step); hit(0.5 + i * 0.5, 1 + i); });
  st(1.9, 10, 'spin_slash'); [0, 1].forEach((i) => { pulse(2.05 + i * 0.2, 10, 'spin_slash', i); hit(2.05 + i * 0.2, 10, { pulseIndex: i }); });
  st(4.0, 12, 'chime_storm'); at(4.33, { t: 'field-spawn', id: 1, actionId: 12, tick: 0, x, z: z - 1, r: 4.5 });
  [0, 1, 2, 3].forEach((i) => { pulse(4.45 + i * 0.3, 12, 'chime_storm', i); hit(4.45 + i * 0.3, 12, { pulseIndex: i }); });
  st(6.3, 13, 'lumen_loom'); [0, 1, 2].forEach((i) => { pulse(6.5 + i * 0.2, 13, 'lumen_loom', i); hit(6.5 + i * 0.2, 13, { pulseIndex: i }); });
  st(9.8, 20, 'attack', 0); hit(10.0, 20); // a normal hit right on a warning's onset
  st(11.2, 21, 'attack', 2); hit(11.4, 21, { crit: true }); // a crit on the onset
  // the cap test: the ult's last blow lands with the player being hit and (in the arena) a boss slam landing, on a new warning's onset
  st(14.0, 26, 'lumen_loom'); [0, 1, 2].forEach((i) => { pulse(14.2 + i * 0.2, 26, 'lumen_loom', i); hit(14.2 + i * 0.2, 26, { pulseIndex: i }); });
  at(14.6, { t: 'hit', target: 1, amount: 9, x: pl.p.x, z: pl.p.z, crit: false, byPlayer: false });
  if (pl.at === 'boss') { at(13.4, { t: '_tele_add', id: 950, left: 1.2 }); at(14.6, { t: '_tele_remove', id: 950 }); }
  // the stress row: four skills on one step (beyond play)
  st(16.2, 30, 'resonant_knot'); st(16.2, 31, 'spin_slash'); st(16.2, 32, 'lumen_loom'); st(16.2, 33, 'chime_storm');
  at(16.4, { t: 'field-spawn', id: 2, actionId: 33, tick: 0, x, z: z - 1, r: 4.5 }, { t: 'hit', target: 1, amount: 9, x: pl.p.x, z: pl.p.z, crit: false, byPlayer: false }, { t: 'stun', id: bossId, long: false });
  pulse(16.4, 30, 'resonant_knot', 0); pulse(16.4, 31, 'spin_slash', 0); pulse(16.4, 32, 'lumen_loom', 2); pulse(16.4, 33, 'chime_storm', 0);
  for (const [i, src] of [30, 31, 32, 33].entries()) hit(16.4, src, { crit: i === 1, pulseIndex: src === 32 ? 2 : 0 });
  CUES.forEach((c, i) => at(c.s, { t: 'telegraph', id: 900 + i }));
  return m;
}
function master(ctx: BaseAudioContext) { const g = ctx.createGain(), l = ctx.createWaveShaper(); g.gain.value = 0.5; l.curve = masterLimiterCurve(); g.connect(l); l.connect(ctx.destination); return g; }
const mono = (b: AudioBuffer) => { const a = b.getChannelData(0), c = b.numberOfChannels > 1 ? b.getChannelData(1) : a, o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = (a[i] + c[i]) / 2; return o; };
let cache: RealSfx | null = null;
async function realFor(ctx: BaseAudioContext) {
  if (!cache) { cache = new RealSfx(); if (!(await cache.fetchAll('/sfx/'))) throw new Error('no /sfx/ (start the dev server with SYNES_SFX_DIR)'); }
  const r = new RealSfx(); (r as any).raw = new Map((cache as any).raw); (r as any).gain = (cache as any).gain; r.state = 'fetched'; r.music = cache.music; r.base = '/sfx/'; await r.decode(ctx); return r;
}
/** combat = every combat event, no warning (nothing ducked); hits / skills = only the player's hits / only the skills' own events */
type Stem = 'warn' | 'rest' | 'all' | 'combat' | 'hits' | 'skills' | 'amb' | 'music';
interface Run { y: Float32Array; stereo: Float32Array[]; voices: { oneShotMax: number; bedMax: number; dropped: number } }
async function render(pl: Place, stem: Stem, music: boolean, heavy: boolean): Promise<Run> {
  const ctx = new OfflineAudioContext(2, SECONDS * SR, SR), m = master(ctx), host = { ctx: ctx as unknown as AudioContext, master: m, muted: false, realCombat: false };
  const legacy = new Sfx(); legacy.ctx = ctx as unknown as AudioContext; legacy.master = m;
  const withWarn = stem === 'warn' || stem === 'all', lanes = stem !== 'warn', combat = stem === 'rest' || stem === 'all' || stem === 'combat' || stem === 'hits' || stem === 'skills';
  const amb = stem === 'rest' || stem === 'all' || stem === 'amb', musicOn = music && (stem === 'rest' || stem === 'all' || stem === 'music');
  const tele = stem === 'rest' || stem === 'all' || stem === 'amb' || stem === 'music';
  const SKILLS = new Set(['spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom']);
  /** which combat events this stem passes on */
  const keep = (e: Ev) => stem === 'hits' ? e.t === 'hit' && !!e.byPlayer : stem === 'skills' ? (e.t === 'action-start' || e.t === 'attack-pulse') ? SKILLS.has(e.kind as string) : e.t === 'field-spawn' : true;
  const lane = lanes ? new SoundLane(host, { look: () => 'knight', camYaw: () => 0, offline: true, rock: combat, amb, real: true }) : null;
  const theme = themeFor(pl.ruleset), boss = pl.at === 'boss', track = boss ? 'boss' : theme;
  let ids: ReadonlySet<string> | undefined;
  if (lane) {
    const r = await realFor(ctx); (lane as any).real = r; host.realCombat = true; ids = r.ids(); lane.music.on = musicOn;
    if (musicOn && r.music[track]) await (lane.music as any).load(ctx, track, r.music[track]);
    const loops = (lane as any).amb, loop = pl.at === 'camp' ? 'amb_pot' : pl.at === 'field' ? 'amb_wind' : null; // the evening lane's loops, when there
    if (amb && loops && loop && r.music[loop]) await loops.load(ctx, loop, r.music[loop]);
  }
  const L = pl.level, bossW = { id: 99, alive: true, x: L.boss.x, z: L.boss.z, fx: 0, fz: 1, r: 2 };
  const w: any = { ruleset: pl.ruleset, seed: 3, tick: 0, level: L, player: { ...pl.p }, ps: { down: false }, boss: bossW, tele: [], pillars: [], bossStarted: boss, phase: 1, victory: false };
  lane?.onRun(w);
  const ev = script(pl, bossW.id), v = { oneShotMax: 0, bedMax: 0, dropped: 0 };
  for (let k = 1; k < SECONDS * 30; k++) {
    void ctx.suspend(k / 30).then(() => {
      w.tick = k; const all = ev.get(k) ?? [], t = all.find((e) => e.t === 'telegraph');
      for (const e of all) { // a boss blow that lands: listed with its timer, then gone with the timer used up (the lane's rule)
        if (e.t === '_tele_add') w.tele = [...w.tele, { id: e.id, owner: 99, atk: { id: 'slam' }, shape: 'circle', x: pl.p.x, z: pl.p.z - 2, dx: 0, dz: 1, r: 4.6, w: 0, cos: 1, t: 1 / 30, total: e.left, area: true }];
        if (e.t === '_tele_remove') w.tele = w.tele.filter((x: any) => x.id !== e.id);
      }
      const evts = all.filter((e) => !e.t.startsWith('_'));
      if (t) w.tele = [...w.tele.filter((x: any) => x.id !== t.id), { id: t.id, owner: 99, atk: { id: heavy ? 'slam' : 'shard', heavy }, shape: 'circle', x: pl.p.x, z: pl.p.z - 3, dx: 0, dz: 1, r: 4.6, w: 0, cos: 1, t: 1.25, total: 1.25, area: true }];
      if (lane) {
        const pass = evts.filter((e) => (e.t === 'telegraph' ? tele : combat && keep(e)));
        lane.afterStep(w, pass as any);
        if (combat) playTones(host, ninjaTones(pass as any, realReplaces(ids)));
        const bus = (lane as any).bus?.(), now = ctx.currentTime;
        if (bus) { const live = bus.active.filter((a: any) => a.s <= now && a.e > now).reduce((n: number, a: any) => n + a.n, 0); v.oneShotMax = Math.max(v.oneShotMax, live); v.dropped = bus.stats.dropped + ((lane as any).real.stats?.dropped ?? 0); }
        v.bedMax = Math.max(v.bedMax, (lane as any).bed?.sourceCount ?? 0);
      }
      if (t && withWarn) legacy.warn(heavy);
      return ctx.resume();
    });
  }
  const b = await ctx.startRendering();
  return { y: mono(b), stereo: [b.getChannelData(0), b.getChannelData(1)], voices: v };
}

// ---- measuring
/** RBJ biquad, run over the whole signal (state never reset) */
function biquad(x: Float32Array, type: 'hp' | 'lp', f: number, q: number): Float32Array {
  const w0 = (2 * Math.PI * f) / SR, c = Math.cos(w0), al = Math.sin(w0) / (2 * q), a0 = 1 + al, o = new Float32Array(x.length);
  const b0 = (type === 'hp' ? (1 + c) / 2 : (1 - c) / 2) / a0, b1 = (type === 'hp' ? -(1 + c) : 1 - c) / a0, b2 = b0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; o[i] = y; }
  return o;
}
/** 4th-order Butterworth band (two high-pass + two low-pass stages) */
export function band(x: Float32Array, lo: number, hi: number): Float32Array {
  let y = x; for (const q of [0.5412, 1.3066]) y = biquad(y, 'hp', lo, q); for (const q of [0.5412, 1.3066]) y = biquad(y, 'lp', hi, q); return y;
}
const rmsDb = (x: Float32Array, a: number, n: number) => levels(x.subarray(a, a + n)).rmsDb;
/** true peak (dBTP): 4x oversampled with a Hann-windowed sinc (16 taps each side) */
export function truePeakDb(chs: Float32Array[]): number {
  const O = 4, T = 16, taps: number[][] = [];
  for (let ph = 0; ph < O; ph++) { const row: number[] = []; for (let k = -T + 1; k <= T; k++) { const t = k - ph / O, s = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t), wv = 0.5 + 0.5 * Math.cos((Math.PI * t) / T); row.push(s * wv); } taps.push(row); }
  let pk = 0, sp = 0; for (const x of chs) for (let i = 0; i < x.length; i++) sp = Math.max(sp, Math.abs(x[i]));
  pk = sp; // inter-sample peaks only matter next to the biggest samples
  for (const x of chs) for (let i = T; i < x.length - T; i++) { if (Math.abs(x[i]) < 0.5 * sp && Math.abs(x[i + 1]) < 0.5 * sp) continue; for (let ph = 0; ph < O; ph++) { let acc = 0; const row = taps[ph]; for (let j = 0; j < row.length; j++) acc += row[j] * x[i + j - T + 1]; pk = Math.max(pk, Math.abs(acc)); } }
  return 20 * Math.log10(Math.max(pk, 1e-9));
}
const N100 = Math.round(0.1 * SR);
function cueRow(W: Float32Array, R: Float32Array, Wb: Record<string, Float32Array>, Rb: Record<string, Float32Array>, c: { name: string; s: number }) {
  // the warning sounds at its telegraph's sim step (30 Hz), which an offline suspend rounds up to a 128-frame render quantum
  const a = Math.ceil(((Math.round((c.s + LEAD) * 30) / 30) * SR) / 128) * 128;
  const iir = (k: string) => r2(rmsDb(Wb[k], a, N100) - rmsDb(Rb[k], a, N100));
  const fft = (lo: number, hi: number) => r2(warnClarity(W, R, SR, lo, hi, a, a + N100).ratioDb);
  let on = a; while (on < a + N100 && Math.abs(W[on]) < 1e-4) on++; // the warn's first sample: on the trace's time
  return { cue: c.name, at: r2(a / SR), band2to5k: iir('hi'), band200to700: iir('lo'), fft2to5k: fft(2000, 5000), fft200to700: fft(200, 700),
    fullWarnOverRest: r2(rmsDb(W, a, N100) - rmsDb(R, a, N100)), warnRmsDb: r2(rmsDb(W, a, N100)), restRmsDb: r2(rmsDb(R, a, N100)), warnOnsetLateMs: r2(((on - a) / SR) * 1000) };
}
/** wav (base64, mono 16-bit) of a render, for the evidence folder */
const wav64 = (x: Float32Array) => { const u = encodeWav(x, SR); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(t); };
/** places whose mix / warn / rest (music on) are kept as wav evidence */
const WAV_PLACES = ['meadow-camp', 'meadow-boss', 'frost-boss'];
export async function renderWarnAudibility(only?: string[], wantWav = false) {
  const out: Record<string, any> = {}, wavs: Record<string, string> = {};
  for (const pl of PLACES) {
    if (only && !only.includes(pl.id)) continue;
    const row: Record<string, any> = {};
    for (const music of [false, true]) for (const heavy of [true, false]) {
      const Wr = await render(pl, 'warn', music, heavy), Rr = await render(pl, 'rest', music, heavy), Ar = await render(pl, 'all', music, heavy);
      const W = Wr.y, R = Rr.y, Wb = { hi: band(W, 2000, 5000), lo: band(W, 200, 700) }, Rb = { hi: band(R, 2000, 5000), lo: band(R, 200, 700) };
      const rows = CUES.map((c) => cueRow(W, R, Wb, Rb, c)), cues = rows.filter((c) => c.cue !== STRESS), stress = rows.find((c) => c.cue === STRESS);
      const worst = (k: 'band2to5k' | 'band200to700' | 'fft2to5k' | 'fft200to700') => cues.reduce((b, c) => (c[k] < b[k] ? c : b));
      const key = `${music ? 'music' : 'nomusic'}_${heavy ? 'heavy' : 'light'}`;
      row[key] = {
        cues, min: { band2to5k: worst('band2to5k'), band200to700: worst('band200to700'), fft2to5k: worst('fft2to5k').fft2to5k, fft200to700: worst('fft200to700').fft200to700 }, stress,
        mixTruePeakDbTP: r2(truePeakDb(Ar.stereo)), mixPeakDbFS: r2(levels(Ar.y).peakDb), voices: Rr.voices, warnLateMsMax: Math.max(...rows.map((c) => c.warnOnsetLateMs)),
      };
      if (wantWav && music && WAV_PLACES.includes(pl.id)) { wavs[`${pl.id}_${key}_mix`] = wav64(Ar.y); wavs[`${pl.id}_${key}_warn`] = wav64(W); wavs[`${pl.id}_${key}_rest`] = wav64(R); }
    }
    // §3 order, music on: each layer alone and un-ducked (no warning reaches the lane), 100 ms full-band RMS, the loudest window
    const lw = (await render(pl, 'warn', true, false)).y, hw = (await render(pl, 'warn', true, true)).y;
    const H = (await render(pl, 'hits', true, true)).y, K = (await render(pl, 'skills', true, true)).y, A = (await render(pl, 'amb', true, true)).y, M = (await render(pl, 'music', true, true)).y;
    const loud = (x: Float32Array, s: number, len: number) => { let b = -200; for (let a = Math.round((s + LEAD) * SR), e = a + Math.round(len * SR); a + N100 <= e; a += N100 >> 2) b = Math.max(b, rmsDb(x, a, N100)); return r2(b); };
    const steady = (x: Float32Array) => { const v: number[] = []; for (let a = Math.round((LEAD - 1.6) * SR), e = Math.round((LEAD - 0.1) * SR); a + N100 <= e; a += N100 >> 1) v.push(rmsDb(x, a, N100)); v.sort((p, q) => p - q); return r2(v[v.length >> 1]); };
    const wl = loud(lw, CUES[3].s, 0.1), wh = loud(hw, CUES[3].s, 0.1), warnRef = Math.min(wl, wh);
    const skills = { spin: loud(K, 1.9, 0.6), storm: loud(K, 4.0, 1.5), ult: loud(K, 6.3, 0.9) };
    const o = { warnLight: wl, warnHeavy: wh, hit: loud(H, 0.45, 0.2), crit: loud(H, 11.35, 0.2), skill: Math.max(skills.spin, skills.storm, skills.ult), skills, amb: steady(A), music: steady(M) };
    row.order = { ...o, rel: { hit: r2(o.hit - warnRef), crit: r2(o.crit - warnRef), skill: r2(o.skill - warnRef), amb: r2(o.amb - warnRef), music: r2(o.music - warnRef) } };
    out[pl.id] = row;
  }
  return { res: out, wavs };
}
