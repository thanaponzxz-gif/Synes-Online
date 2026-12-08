// Sound lane (owner 2026-12-04: "และเรื่องเสียงเอฟเฟคละ เสียงหิน บรรยากาศ"): rock / crystal / ice shatter sounds and a quiet
// ambience bed per stage. Everything is synthesized (ADR-003): oscillators and one shared noise buffer, no audio files.
// This file is pure data + math (no Web Audio, no DOM): the plans, the stage themes, and the mapping from sim facts to impacts.
// Every number is a team B choice (ADR-016 / ADR-020), listed for team A's retro review in docs/HANDOFF.md (sound lane 2026-12-04).
// Ninja numbers are mirrored, not imported (the normal published bundle carries no ninja tuning; see main.ts NINJA_METER_MAX).
import { mulberry32, type Phase, type Voice } from '../exp/sfxV2Plan.ts';

// ------------------------------------------------------------------ voices
/** one short burst inside a "tap" voice: start (s from the voice start), peak gain, length (s), optional pitch / filter centre (Hz) */
export interface Tap { t: number; v: number; d: number; f?: number }
/** a v2 voice (src/exp/sfxV2Plan.ts) that may instead carry a row of taps: one source plays a whole rattle (pebbles, tinkles, bubbles),
 *  so a debris spray costs one voice of the cap instead of ten */
export type LVoice = Voice & { taps?: Tap[] };
export const FLOOR = 0.0001;
/** sources a voice needs (FM adds the modulator) */
export const lvCount = (v: LVoice) => (v.k === 'osc' && v.fmR ? 2 : 1);
export const lvEnd = (v: LVoice) => v.t + v.d;
export const planLength = (vs: readonly LVoice[]) => vs.reduce((m, v) => Math.max(m, lvEnd(v)), 0);

const osc = (ph: Phase, t: number, d: number, f: number, v: number, o: Partial<LVoice> = {}): LVoice => ({ k: 'osc', ph, t, d, f, v, ...o });
const noise = (ph: Phase, t: number, d: number, f: number, v: number, o: Partial<LVoice> = {}): LVoice => ({ k: 'noise', ph, t, d, f, v, ...o });
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** taps in time order, never overlapping (each one ends before the next starts), all inside [t0, t1] */
export function tapRow(rnd: () => number, n: number, t0: number, t1: number, d: [number, number], v: [number, number], f: [number, number], decay = 0.55): Tap[] {
  const out: Tap[] = []; let at = t0;
  for (let i = 0; i < n; i++) {
    const len = lerp(d[0], d[1], rnd()), gap = (t1 - t0) / Math.max(1, n) * lerp(0.4, 1.4, rnd());
    if (at + len > t1) break;
    out.push({ t: at, v: lerp(v[0], v[1], rnd()) * (1 - decay * (at - t0) / Math.max(1e-3, t1 - t0)), d: len, f: lerp(f[0], f[1], rnd()) });
    at += Math.max(len + 0.004, gap);
  }
  return out;
}

// ------------------------------------------------------------------ stage themes
export type Theme = 'meadow' | 'frost' | 'windleaf';
/** the stage of a ruleset id (shared/sim/ruleset.ts). Same reading as the rock VFX lane's themeFor (lane/rock-vfx), except that the
 *  graybox canyon / bell town stages get the wind bed of the windleaf / meadow (they have no ambience of their own yet) */
export function themeFor(ruleset: string): Theme {
  if (ruleset === 'ninja-stage2-2' || ruleset === 'ninja-stage2-3') return 'frost'; // (ninja-stage2-3: the same lake with DES-043 pack leaders)
  if (ruleset === 'ninja-stage2-1' || ruleset === 'ninja-stage3-1' || ruleset === 'ninja-stage5-1') return 'windleaf';
  return 'meadow';
}

// ------------------------------------------------------------------ rock impacts
/** a rock burst as the rock VFX lane describes it: the same fields as its BurstSpec (src/render/rockBurst.ts on lane/rock-vfx),
 *  so the PM can feed this lane the VFX's own bursts at merge time */
export interface RockHit { x: number; z: number; r: number; crystal?: number; amount?: number; chunks?: boolean; power?: number }
/** one sound for everything that broke on one sim step */
export interface Impact { x: number; z: number; size: number; crystal: number; ice: boolean; chunks: boolean; count: number; boss: boolean }

/** 0..1 from the burst's real area: a dust kick (r 0.35) = 0, a boss slam (r x amount x power ~ 6) = 1. Log scale (loudness is heard in dB) */
export function sizeOf(h: RockHit): number {
  const e = Math.max(0.05, h.r * (h.amount ?? 1) * (h.power ?? 1));
  return clamp(Math.log2(e / 0.35) / Math.log2(6 / 0.35), 0, 1);
}
/** all bursts of one step -> one impact (the biggest leads; the others add debris), or null when nothing broke */
export function combine(hits: readonly RockHit[], ice: boolean, boss: boolean): Impact | null {
  if (!hits.length) return null;
  let big = hits[0], bs = sizeOf(big), cr = 0, wsum = 0;
  for (const h of hits) { const s = sizeOf(h); if (s > bs) { big = h; bs = s; } const w = 0.2 + s; cr += (h.crystal ?? 0) * w; wsum += w; }
  const chunks = hits.some((h) => h.chunks !== false);
  return { x: big.x, z: big.z, size: bs, crystal: clamp(cr / wsum, 0, 1), ice, chunks, count: hits.length, boss };
}

/** level of each impact part before the lane trim (tuned on offline renders, docs/qa/sound-lane) */
export const ROCK_LEVEL = { thump: [0.34, 0.62], crack: [0.26, 0.44], crunch: [0.2, 0.36], rattle: [0.16, 0.26], glass: 0.075, tinkle: 0.06, chirp: 0.06, dust: 0.5, snow: 0.12, pebble: [0.22, 0.35] } as const;

/** the impact as voices. Stone: a low thump that drops in pitch, a dry crack, a crunchy body, a pebble rattle that thins out.
 *  Crystal (share c): three inharmonic glass partials + a tinkle row. Ice: brighter crack, the falling "pew" chirp of lake ice,
 *  snow instead of grit, glass always on. Dust only (chunks false): a soft puff and a few pebbles. */
export function rockPlan(im: Impact, seed = 1): LVoice[] {
  const rnd = mulberry32(seed * 7919 + 17), s = im.size, L = ROCK_LEVEL, out: LVoice[] = [];
  const extra = Math.min(4, Math.max(0, im.count - 1)), tail = 0.22 + 0.5 * s + 0.06 * extra;
  if (!im.chunks) { // a dust / snow kick
    out.push(noise('impact', 0, 0.16 + 0.14 * s, im.ice ? 1500 : 950, L.dust * (0.6 + 0.6 * s), { f2: im.ice ? 850 : 620, fq: 0.8, atk: 0.012, pri: 2 })); // bandpass, kept above the heavy warn's 200-400 Hz
    const taps = tapRow(rnd, 2 + extra, 0.03, 0.05 + tail * 0.6, [0.012, 0.026], [L.pebble[0], L.pebble[1]], im.ice ? [3200, 5600] : [1800, 4200]);
    if (taps.length) out.push(noise('dissipation', 0, planLengthOf(taps), 2600, 1, { fq: 6, pri: 1, taps }));
    return out;
  }
  const c = im.ice ? Math.max(0.5, im.crystal) : im.crystal, th = im.ice ? 0.75 : 1, amp = 0.3 + 0.7 * s; // a small blow is ~10 dB under a boss slam
  out.push(osc('impact', 0, 0.16 + 0.24 * s, lerp(118, 70, s), lerp(L.thump[0], L.thump[1], s) * th, { f2: lerp(52, 38, s), atk: 0.003, pri: 4 }));
  out.push(noise('impact', 0, 0.045 + 0.05 * s, im.ice ? lerp(3600, 3000, s) : lerp(2700, 1900, s), lerp(L.crack[0], L.crack[1], s), { f2: im.ice ? 1700 : 1100, fq: 0.9, atk: 0.001, pri: 4 }));
  // the body: bandpass noise that settles at 650 / 900 Hz, never down in the heavy warn's 200-400 Hz (the thump below 120 Hz carries the weight)
  if (im.ice) out.push(noise('sustain', 0.01, 0.2 + 0.35 * s, 2200, L.snow * (0.7 + 0.6 * s), { f2: 900, fq: 0.6, atk: 0.008, pri: 2 }));
  else out.push(noise('sustain', 0.004, 0.2 + 0.4 * s, 1150, lerp(L.crunch[0], L.crunch[1], s), { f2: 650, fq: 0.8, atk: 0.004, pri: 3 }));
  // the pebble rattle: one noise source, its filter jumps to each pebble's pitch
  const rat = tapRow(rnd, 3 + Math.round(5 * s) + extra * 2, 0.05, 0.05 + tail, [0.014, 0.034], [L.rattle[0], L.rattle[1]], im.ice ? [2800, 6200] : [1500, 4800]);
  if (rat.length) out.push(noise('dissipation', 0, planLengthOf(rat), 3000, 1, { fq: 7, pri: 2, taps: rat }));
  if (c > 0.05) {
    const f0 = im.ice ? lerp(2500, 3300, rnd()) : lerp(1800, 2600, rnd());
    [1, 2.41, 3.93].forEach((r, i) => out.push(osc('sustain', 0.006 + 0.004 * i, 0.32 + 0.35 * s - 0.08 * i, f0 * r, L.glass * c * (1 - 0.28 * i) * (0.75 + 0.5 * s), { atk: 0.002, pri: i ? 1 : 3 })));
    const tk = tapRow(rnd, 2 + Math.round(3 * c * (0.5 + s)), 0.06, 0.06 + tail * 0.9, [0.05, 0.09], [L.tinkle * c * 0.6, L.tinkle * c], im.ice ? [3800, 7200] : [3200, 6400], 0.4);
    if (tk.length) out.push(osc('dissipation', 0, planLengthOf(tk), 4000, 1, { pri: 1, taps: tk }));
  }
  if (im.ice) out.push(osc('impact', 0.004, 0.1 + 0.08 * s, lerp(4400, 3800, rnd()), L.chirp * (0.7 + 0.6 * s), { f2: lerp(900, 650, rnd()), atk: 0.001, pri: 2 }));
  for (const v of out) v.v *= amp;
  return out;
}
const planLengthOf = (taps: readonly Tap[]) => taps.reduce((m, t) => Math.max(m, t.t + t.d), 0) + 0.005;

// ---- sim facts -> rock hits (mirror of the rock VFX lane's playerBursts / fieldBursts / bossBursts / pillarBursts / wallBursts)
/** knot / loom / storm reach (m): NINJA.knot.range, NINJA.loom.range / hits, NINJA.storm.radius in shared/data/tuning.ts (read only) */
export const NINJA_REACH = { knot: 3.2, loom: 4.5, loomHits: 3, storm: 4.5 } as const;
export interface PulseFact { kind: string; pulseIndex: number; x: number; z: number; fx: number; fz: number }
/** the player's ground-hitting moves per class (look = the body's KayKit id; null = the placeholder, read as the knight) */
export function playerHits(look: string | null, e: PulseFact): RockHit[] {
  const who = look ?? 'knight', R = NINJA_REACH, last = e.pulseIndex === R.loomHits - 1;
  const at = (d: number, r: number, o: Partial<RockHit> = {}): RockHit => ({ x: e.x + e.fx * d, z: e.z + e.fz * d, r, ...o });
  if (e.kind === 'resonant_knot') {
    if (who === 'knight') return [at(R.knot * 0.55, R.knot * 0.42, { crystal: 0.2 })];
    if (who === 'barbarian') return [at(R.knot * 0.35, R.knot * 0.3, { crystal: 0.5 }), at(R.knot * 0.75, R.knot * 0.36, { crystal: 0.5 })];
    if (who === 'mage') return [at(R.knot * 0.55, R.knot * 0.38, { crystal: 0.45, power: 1.15 })];
    return [];
  }
  if (e.kind === 'lumen_loom') {
    if (who === 'knight' && last) return [at(R.loom * 0.5, R.loom * 0.44, { crystal: 0.25, power: 1.1 })];
    if (who === 'barbarian') return e.pulseIndex === 0 ? [at(0, 1.2, { chunks: false, amount: 0.6 })] : last ? [at(0, R.loom * 0.55, { crystal: 0.3, power: 1.1 })] : [];
    if (who === 'mage') return last ? [at(R.loom * 0.6, 1.15, { crystal: 0.5, power: 1.1 }), at(R.loom * 0.7, 1.15, { crystal: 0.5, power: 1.1 })] : [at(R.loom * 0.6, 0.85, { crystal: 0.5, power: 1.1 })];
    if (who === 'ranger' && last) return [at(R.loom * 0.78, 1.3, { crystal: 0.2 })];
    return [];
  }
  if (e.kind === 'chime_storm' && (who === 'barbarian' || who === 'ranger')) return [at(0, 0.7, { chunks: false, amount: 0.5 })];
  return [];
}
/** skill 3 (the storm) rock / dust sounds, at its field spawn and on its pulses: -3 dB (team A 2026-12-08, REVIEW-teamA-2026-12-08-boss-warn-audio
 *  §2: the storm filled the warn's 2-5 kHz); only the storm's own events, every other rock sound keeps its level */
export const STORM_ROCK_GAIN = 0.708;
/** skill 3's field spawn: only the knight's starts with a slam */
export const fieldHits = (look: string | null, x: number, z: number): RockHit[] => ((look ?? 'knight') === 'knight' ? [{ x, z, r: 1.1, amount: 0.8 }] : []);
export interface TeleFact { atk: string; x: number; z: number; r: number; ri?: number }
/** a boss warning that really ran out (the blow landed): the stage-1 boss and Hymar's ground blows */
export function bossHits(t: TeleFact, bossR: number): RockHit[] {
  switch (t.atk) {
    case 'slam': return [{ x: t.x, z: t.z, r: t.r * 0.78, crystal: 0.45, power: 1.15, amount: 1.25 }];
    case 'shard': return [{ x: t.x, z: t.z, r: t.r, crystal: 0.75, power: 1.1 }];
    case 'sweep': return [{ x: t.x, z: t.z, r: 0.8, chunks: false, amount: 0.7 }, { x: t.x, z: t.z, r: 0.8, chunks: false, amount: 0.7 }];
    case 'glacier_slam': return [{ x: t.x, z: t.z, r: t.r * 0.85, crystal: 0.35, power: 1.1 }];
    case 'ice_starfall': return [{ x: t.x, z: t.z, r: t.r * 0.8, crystal: 0.5, power: 1.05 }];
    case 'heart_avalanche': return [{ x: t.x, z: t.z, r: 3.2, crystal: 0.4, power: 1.2, amount: 1.3 }];
    case 'glacier_spikes': { const mid = ((t.ri ?? 0) + t.r) / 2; return [0, 1, 2, 3].map((i) => ({ x: t.x + mid * (i % 2 ? 1 : -1) * 0.7, z: t.z, r: 0.7, chunks: false, amount: 0.5 })); }
  }
  void bossR; return [];
}
export const pillarHits = (x: number, z: number): RockHit[] => [{ x, z, r: 1.6, crystal: 0.3, power: 1.2, amount: 1.2 }];
export const wallHits = (x: number, z: number, fx: number, fz: number, bossR: number): RockHit[] => [{ x: x + fx * bossR, z: z + fz * bossR, r: 0.9, chunks: false, amount: 0.8 }];

// ------------------------------------------------------------------ where the sound is heard from
/** distance gain: full within 7 m of the player, 0.25 at 30 m and beyond (the camera sits high, so far blows are still on screen) */
export const distGain = (d: number) => (d <= 7 ? 1 : d >= 30 ? 0.25 : 1 - 0.75 * (d - 7) / 23);
/** stereo pan from the camera's turn: screen right in the world is (cos yaw, -sin yaw) (src/input.ts) */
export function panOf(dx: number, dz: number, yaw: number): number {
  return clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 14, -0.7, 0.7);
}

// ------------------------------------------------------------------ ambience
export interface BedSpec {
  /** wind: noise -> lowpass (centre + slow sweep) -> gust swell; whistle = a narrow band on the same noise (cold wind) */
  wind: { lp: number; sweep: number; sweepHz: number; gustHz: number; gustDepth: number; level: number; whistle?: { f: number; q: number; sweep: number; level: number } };
  /** water near the player: creek babble (bandpass + fast wobble) or the hot spring's simmer (lowpass + slow wobble) */
  water: { ft: BiquadFilterType; f: number; q: number; wobble: number; wobbleHz: number; level: number; falloff: number };
  /** one-shots: kind and the gap range between them (s); scaled by the tension (birds go quiet when the boss fight starts) */
  sprinkles: { kind: SprinkleKind; gap: [number, number]; level: number; calm?: boolean }[];
}
export type SprinkleKind = 'bird' | 'chime' | 'leaf' | 'creak' | 'bubble';
export const BEDS: Readonly<Record<Theme, BedSpec>> = {
  meadow: {
    wind: { lp: 620, sweep: 260, sweepHz: 0.07, gustHz: 0.11, gustDepth: 0.45, level: 0.06 },
    water: { ft: 'bandpass', f: 1150, q: 0.9, wobble: 420, wobbleHz: 4.3, level: 0.05, falloff: 15 },
    sprinkles: [{ kind: 'bird', gap: [2.2, 6.5], level: 1, calm: true }],
  },
  windleaf: {
    wind: { lp: 1100, sweep: 520, sweepHz: 0.09, gustHz: 0.14, gustDepth: 0.6, level: 0.035 },
    water: { ft: 'bandpass', f: 1250, q: 1.0, wobble: 450, wobbleHz: 4.9, level: 0.05, falloff: 14 },
    sprinkles: [{ kind: 'leaf', gap: [2.6, 6.5], level: 0.6 }, { kind: 'chime', gap: [3.5, 9], level: 1, calm: true }, { kind: 'bird', gap: [6, 14], level: 0.7, calm: true }],
  },
  frost: {
    wind: { lp: 480, sweep: 220, sweepHz: 0.05, gustHz: 0.09, gustDepth: 0.55, level: 0.08, whistle: { f: 1250, q: 9, sweep: 380, level: 0.04 } },
    water: { ft: 'bandpass', f: 900, q: 0.7, wobble: 260, wobbleHz: 2.2, level: 0.06, falloff: 9 }, // the spring's simmer, above the heavy warn band
    sprinkles: [{ kind: 'creak', gap: [4, 11], level: 1 }, { kind: 'bubble', gap: [0.25, 0.9], level: 1 }],
  },
};
/** the boss-arena tension bed, kept out of the warn lane (200-700 Hz): two low saws a fifth apart under a 150 Hz lowpass (felt more than heard,
 *  phones barely play it) + a high shimmer (the wind's noise through a 2.6 kHz band, the part a phone plays); both throb (faster in phase 2).
 *  shimmer 5 -> 2.506 (-6 dB): team A 2026-12-08 (docs/design/REVIEW-teamA-2026-12-08-boss-warn-audio.md §2): it filled the warn's 2-5 kHz in the boss arena */
export const TENSION = { hz: [55, 82.6], lp: 150, q: 0.9, shimmerHz: 2600, shimmerQ: 3, shimmer: 2.506, throbHz: [0.75, 1.25], throbDepth: 0.35, level: 0.02 } as const;
/** the warn sounds' lane (heavy 220-350 Hz, light 440-660 Hz): the ambience is always cut here, like orange / red are kept for warnings */
export const WARN_CARVE = { hz: 400, q: 0.7, db: -10 } as const;

export interface Listener { x: number; z: number }
export interface StageGeo { water: { x: number; z: number; r: number }[]; spring: { x: number; z: number; r: number } | null; ice: { x: number; z: number; r: number }[]; arena: { x: number; z: number; r: number } | null }
/** the parts of a level the ambience listens to (LevelDef in shared/data/level.ts, read structurally) */
export function stageGeo(level: { obstacles: { kind: string; x: number; z: number; r: number; model?: string }[]; spring?: { x: number; z: number; r: number }; walkable: { id: string; type: string; x?: number; z?: number; r?: number }[] }, theme: Theme): StageGeo {
  const water = level.obstacles.filter((o) => o.kind === 'water').map(({ x, z, r }) => ({ x, z, r }));
  const ice = theme === 'frost' ? level.obstacles.filter((o) => o.kind === 'water' || o.model === 'crystal_cluster').map(({ x, z, r }) => ({ x, z, r })) : [];
  const a = level.walkable.find((s) => s.id === 'arena' && s.type === 'circle');
  return { water: theme === 'frost' ? [] : water, spring: level.spring ?? null, ice, arena: a && a.x !== undefined ? { x: a.x, z: a.z!, r: a.r! } : null };
}
const edge = (l: Listener, c: { x: number; z: number; r: number }) => Math.max(0, Math.hypot(l.x - c.x, l.z - c.z) - c.r);
const nearest = (l: Listener, cs: readonly { x: number; z: number; r: number }[]) => cs.reduce((m, c) => Math.min(m, edge(l, c)), Infinity);
export interface BossState { started: boolean; phase: number; alive: boolean; victory: boolean }
export interface BedTargets { wind: number; water: number; tension: number; throbHz: number; calm: number; iceNear: number; springNear: number }
/** what the bed should sound like where the player stands (gains 0..1 of each layer's level) */
export function bedTargets(theme: Theme, g: StageGeo, l: Listener, b: BossState): BedTargets {
  const W = BEDS[theme].water, fall = (d: number, f: number) => { const k = clamp(1 - d / f, 0, 1); return k * k; };
  const springD = g.spring ? edge(l, g.spring) : Infinity;
  const waterD = theme === 'frost' ? springD : Math.min(nearest(l, g.water), springD);
  let tension = 0;
  if (b.victory || !b.alive) tension = 0;
  else if (b.started) tension = b.phase >= 2 ? 1 : 0.7;
  else if (g.arena) tension = 0.35 * clamp(1 - edge(l, g.arena) / 18, 0, 1);
  return { wind: 1 - 0.35 * tension, water: fall(waterD, W.falloff), tension, throbHz: b.phase >= 2 ? TENSION.throbHz[1] : TENSION.throbHz[0], calm: 1 - tension, iceNear: fall(nearest(l, g.ice), 14), springNear: fall(springD, 9) };
}
/** how often a sprinkle comes, as a multiplier of its gap: 0 = never (birds in the boss fight, bubbles far from the spring) */
export function sprinkleRate(kind: SprinkleKind, t: BedTargets, calm: boolean): number {
  if (kind === 'bubble') return t.springNear;
  const base = calm ? t.calm : 1;
  return kind === 'creak' ? base * (0.5 + t.iceNear) : base;
}

/** one bird: 2-5 quick notes high up (2.4-4.6 kHz), each gliding the same way, with a small warble: one tap voice (2 sources) */
export function birdPlan(rnd: () => number, level = 1): LVoice[] {
  const n = 2 + Math.floor(rnd() * 4), base = lerp(2400, 4200, rnd()), glide = rnd() < 0.5 ? lerp(1.1, 1.35, rnd()) : lerp(0.75, 0.9, rnd()), taps: Tap[] = []; let t = 0;
  for (let i = 0; i < n; i++) {
    const d = lerp(0.045, 0.09, rnd());
    taps.push({ t, d, v: 0.045 * level * lerp(0.75, 1, rnd()), f: base * lerp(0.92, 1.12, rnd()) });
    t += d + lerp(0.03, 0.11, rnd());
  }
  return [osc('sustain', 0, planLengthOf(taps), base, 1, { f2: base * glide, fmR: 0.012, fmD: 0.06, pri: 0, taps })];
}
/** soft crystal chimes (the lumen song): 1-3 notes of a C-major pentatonic, two octaves up, a faint FM shimmer on each */
export const CHIME_HZ = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32] as const;
export function chimePlan(rnd: () => number, level = 1): LVoice[] {
  const n = 1 + Math.floor(rnd() * 3), out: LVoice[] = []; let t = 0;
  for (let i = 0; i < n; i++) {
    const f = CHIME_HZ[Math.floor(rnd() * CHIME_HZ.length)], d = lerp(1.1, 1.7, rnd());
    out.push(osc('sustain', t, d, f, 0.03 * level, { fmR: 3.01, fmD: 0.12, atk: 0.004, pri: 0 }));
    t += lerp(0.18, 0.42, rnd());
  }
  return out;
}
/** wind through leaves: a high swell and a brighter rustle on top */
export function leafPlan(rnd: () => number, level = 1): LVoice[] {
  const d = lerp(0.9, 1.7, rnd());
  return [noise('sustain', 0, d, lerp(2400, 3200, rnd()), 0.06 * level, { f2: lerp(3400, 4200, rnd()), ft: 'highpass', fq: 0.5, shape: 'swell', pri: 0 }),
    noise('sustain', d * 0.15, d * 0.8, 5200, 0.04 * level, { fq: 1.4, shape: 'pad', pri: 0 })];
}
/** lake ice: a low resonant groan bending down, with the thin falling "ping" of the ice sheet inside it */
export function creakPlan(rnd: () => number, level = 1): LVoice[] {
  const f = lerp(150, 260, rnd()), d = lerp(0.45, 0.9, rnd());
  return [noise('sustain', 0, d, f, 0.16 * level, { f2: f * lerp(0.55, 0.75, rnd()), fq: 14, shape: 'pad', pri: 0 }),
    osc('sustain', d * lerp(0.2, 0.6, rnd()), lerp(0.12, 0.22, rnd()), lerp(3600, 4800, rnd()), 0.022 * level, { f2: lerp(620, 900, rnd()), atk: 0.001, pri: 0 })];
}
/** the hot spring: 1-3 bubbles (a short sine that jumps up) */
export function bubblePlan(rnd: () => number, level = 1): LVoice[] {
  const n = 1 + Math.floor(rnd() * 3), taps: Tap[] = []; let t = 0;
  for (let i = 0; i < n; i++) { const d = lerp(0.025, 0.05, rnd()); taps.push({ t, d, v: 0.05 * level * lerp(0.6, 1, rnd()), f: lerp(300, 620, rnd()) }); t += d + lerp(0.04, 0.14, rnd()); }
  return [osc('sustain', 0, planLengthOf(taps), 400, 1, { pri: 0, taps, f2: 880 })]; // each bubble glides up x2.2 (f2 / f)
}
export const SPRINKLE_PLAN: Record<SprinkleKind, (rnd: () => number, level?: number) => LVoice[]> = { bird: birdPlan, chime: chimePlan, leaf: leafPlan, creak: creakPlan, bubble: bubblePlan };
