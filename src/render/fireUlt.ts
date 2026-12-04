// DES-041 (owner 2026-12-05 "อันติไฟลดูธรรมดามาก ถ้ามีลูกไฟลูกยังหล่นมาจากไฟล ใส่มอนเตอที่เราโจมตีอยุ่ไม่ใช่ใส่รอบตัวเอง"): the ult as a rain of
// meteors falling onto the locked monster. It replaces the DES-040 ring of fire round the burst point; the sim is unchanged (DES-040 §3:
// a burst of NINJA_SKILL_AIM.ultR = 4.5 m round the locked enemy, 24 / 32 / 64 on ticks 6 / 12 / 18). Team B design in team A's place
// (ADR-016, owner order); every value below is in docs/design/DES-041-ult-meteor.md for team A.
// Picture only (ADR-002): it reads the sim's own events (the ult's start with its burst point, its three blows, a cancel, a fall) and never
// writes the sim. No engine import: the three.js side is fireUltFx.ts, the tests read this file.
//
// WHERE: every wave's main meteor lands on the sim's burst point (the locked enemy; with no lock the sim bursts round the player, so it lands
// there); a few smaller ones land inside the burst's circle, never near the caster. On the older rulesets (the sim's cone) the meteors land
// inside the cone. WHEN: a meteor is in the air before its blow and touches the ground exactly on the sim's blow tick (the blows come on fixed
// ticks); the impact itself is drawn only when the sim's blow arrives, so a dodge-cancelled ult's later meteors fade in the air.
//
// THE COLOUR EXCEPTION (DES-040 §1.4, unchanged): dark reds with a golden core, normal blending only (no additive light, no bloom), so no mix
// over any ground comes near #FF7A1A / #FF3355 (tests/fireUlt.test.ts). Nothing lies flat on the ground: flames stand up from it, fireballs,
// flashes and meteors are in the air. The warnings draw over all of it; the fire fades inside a warning and round an enemy winding up.
//
// Timeline (ticks from the ult's start T; blows at T+6 / T+12 / T+18 from NINJA.loom.hits):
//   wave 1  falls T+0 .. T+6     1 meteor on the burst point + 1-2 small ones
//   wave 2  falls T+6 .. T+12    1 + 1-3
//   wave 3  falls T+9 .. T+18    1 BIG + 2-4, then a fire column on the burst point, a flash, rising embers
//   each impact: a fireball, an eruption, sparks flying out and falling; every impact point then burns until ~T+18+120..132, with smoke
import type { SimEvent } from '../../shared/sim/world.ts';
import { NINJA } from '../../shared/data/tuning.ts';

/** sRGB hex (the team's colour study, 2026-12-04): blood / body / crimson = the flame, core = golden yellow, hot = the white-hot heart,
 *  smoke = near-black red. #FFC857 (palette gold) is not used in the fire: mixed with crimson it comes within 54.5 of #FF7A1A. */
export const FIRE_ULT_COLOURS = { blood: 0x7a0e1a, body: 0x8e1126, crimson: 0xb3132f, core: 0xffe9a0, hot: 0xfff6d8, smoke: 0x2a0a12 } as const;
export type FireCell = 'tongue' | 'tongue2' | 'erupt' | 'erupt2' | 'ball' | 'smoke' | 'ember' | 'flash' | 'proj';
/** atlas cell index (fx_fire_ult_atlas_v02.png: 8 Kenney cells of 256 px, then the 8 projectile frames of 128 px from index 8:
 *  tools/exp/fireUlt/build-atlas.mjs); 'proj' adds its frame (0..7) */
export const FIRE_CELL: Readonly<Record<FireCell, number>> = { tongue: 0, tongue2: 1, erupt: 2, erupt2: 3, ball: 4, smoke: 5, ember: 6, flash: 7, proj: 8 };
/** where the art sits in its quad (alpha > 0.16, measured on the atlas): drawn width (share of the quad, centred), top and bottom (share
 *  of the height from the quad's foot). A standing flame is lowered by `bottom` so its art touches the ground. */
export const ART: Readonly<Record<FireCell, { w: number; top: number; bottom: number }>> = {
  tongue: { w: 0.2, top: 0.77, bottom: 0.28 }, tongue2: { w: 0.23, top: 0.84, bottom: 0.29 }, erupt: { w: 0.58, top: 0.89, bottom: 0.06 }, erupt2: { w: 0.46, top: 0.75, bottom: 0.06 },
  ball: { w: 0.55, top: 0.8, bottom: 0.2 }, smoke: { w: 0.73, top: 0.87, bottom: 0.2 }, ember: { w: 0.15, top: 0.9, bottom: 0.16 }, flash: { w: 0.41, top: 0.67, bottom: 0.34 },
  proj: { w: 1, top: 1, bottom: 0 },
};
export type FireTag = 'meteor' | 'erupt' | 'burn' | 'smoke' | 'ball' | 'pillar' | 'ember' | 'flash' | 'spark';
/** one quad. 'up' = its foot at (x, y, z), w wide and h tall, turned to the camera round the vertical; 'face' = centred on (x, y, z),
 *  w x h, facing the camera; 'beam' = its head at (x, y, z), h long back along -(dx, dy, dz), w thick, turned to the camera round that
 *  line (a projectile frame runs along u with its head at u 1, an ember streak along v). `sub` = the order of the layers at one spot:
 *  0 the dark halo / trail, 1 the body, 2 the golden core. A meteor carries its wave and whether it is the main one; 'proj' its frame. */
export interface FireSprite {
  tag: FireTag; cell: FireCell; mode: 'up' | 'face' | 'beam'; x: number; y: number; z: number; w: number; h: number; col: number; a: number; sub: number;
  dx?: number; dy?: number; dz?: number; f?: number; wave?: number; main?: boolean;
}
/** one meteor landing (for the sound lane: src/render/fireUltFx.ts onMeteorImpact): the sim tick of its blow, where, which wave */
export interface FireImpact { tick: number; wave: number; x: number; z: number; main: boolean; big: boolean }

export const FIRE_ULT = {
  blend: 'normal' as const,
  /** most quads on screen (all ults together); over it the least important go first (smoke, sparks, embers, burn, ...) */
  cap: { low: 96, medium: 224 },
  meteor: {
    /** per blow: ticks in the air before landing, extra meteors per tier [low, medium], head size (m), trail length (m) */
    waves: [{ fall: 6, extra: [1, 2], head: 1.0, trail: 3.4 }, { fall: 6, extra: [1, 3], head: 1.25, trail: 3.8 }, { fall: 9, extra: [2, 4], head: 2.6, trail: 5.6 }],
    /** an extra is this share of its wave's head; it lands this far from the burst point (m), never nearer than `clear` m to the caster */
    extraK: 0.62, extraR: [1.3, 3.1], clear: 1.6,
    /** the start, relative to the landing point: to the side (+x), up, toward the camera (+z) (m), +- jitter (m). Measured on the game's
     *  camera (landscape 844x390, an enemy 2.2 m ahead): only ~4.5-5 m above it is on screen, so a start ~6 m up and a little toward the
     *  camera is the top edge of the screen: the whole fall is in view (a start higher / up the screen was off the top until the last tick) */
    from: { dx: 2.6, y: 6.2, dz: 1.2 }, jitter: 0.5,
    /** fall progress = k^ease (it speeds up); a cancelled meteor fades over `fade` ticks; projectile frames per tick */
    ease: 1.3, fade: 3, fps: 0.5,
    /** quad thickness / head; core = a thinner golden copy; streak = the dark smoky trail behind (x the trail); ball = the round fiery
     *  head (a crimson fireball, its golden core, the white-hot centre: x head) so it reads as a fireball, not a streak */
    thick: 1.4, coreW: 0.5, coreL: 0.75, streakW: 0.55, streakL: 1.5, streakA: 0.55, ball: 1.8, ballCore: 1.0, hot: 0.8,
  },
  /** what each landing draws; main = per wave [1, 2, 3], extra = one size for all */
  impact: {
    ball: { main: [2.0, 2.4, 3.2], extra: 1.3, grow: 1.6, life: [12, 12, 16], y: 1.0, coreS: 0.55, coreA: 0.95 },
    erupt: { main: [2.4, 2.8, 3.6], extra: 1.7, grow: 3, hold: 6, out: 8, wk: 0.8, a: 0.95, coreW: 0.5, coreH: 0.62, coreA: 0.9, haloW: 1.2, haloH: 1.12, haloA: 0.45 },
    flash: { main: [2.6, 3.0, 5.0], life: 6, y: 1.6, a: 0.9 },
    sparks: { main: [[4, 8], [4, 10], [6, 16]], extra: [2, 4], speed: [3, 6.5], up: [4, 8.5], g: 20, life: [14, 22], size: [0.28, 0.46] },
  },
  /** every impact point keeps burning from `delay` after its blow until `ticks` (+ up to `jit`) after the LAST blow; quad h main / extra;
   *  shrinks by `shrink`; full strength until `hold` of its life, then fades out */
  burn: { delay: 5, fadeIn: 4, ticks: 120, jit: 12, h: [1.8, 2.4], hExtra: [1.2, 1.6], wk: 0.8, a: 0.95, hold: 0.6, shrink: 0.3, coreW: 0.6, coreH: 0.9, coreA: 0.85 },
  smoke: { delay: 12, ticks: [70, 95], y0: 1.3, rise: 3.6, s: [1.3, 3.0], a: 0.42, fadeIn: 8, drift: 0.6 },
  /** the heavy blow's column on the burst point (quad sizes; the tongue art fills ~1/5 of the width and half the height) */
  pillar: { h: 8.0, w: 4.0, side: 0.45, sideW: 2.8, sideH: 5.6, coreW: 1.8, coreH: 6.8, grow: 5, hold: 26, out: 16, a: 0.95, coreA: 0.95, at: 2.8,
    glow: { s: 4.2, y: 2.4, life: 26, a: 0.5 } },
  ember: { n: [4, 12], life: [40, 70], rise: 0.07, spread: 1.4, w: 0.2, h: 0.7, a: 0.9 },
  /** the older rulesets (the sim's cone): the main meteor lands `at` m ahead, the extras within `half` degrees and `d` m */
  cone: { at: 2.8, half: 50, d: [1.6, 4.1] },
} as const;

const HEAVY = NINJA.loom.hits.length - 1, TK_S = 1 / 30;
/** what goes first when over the cap (low = first) */
const KEEP: Readonly<Record<FireTag, number>> = { smoke: 0, spark: 1, ember: 2, burn: 3, ball: 4, erupt: 5, flash: 6, pillar: 7, meteor: 8 };
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** integer hash -> [0, 1): the same picture every time for the same events */
export function fireHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

interface Meteor { wave: number; j: number; main: boolean; x: number; z: number; sx: number; sy: number; sz: number; land: number; head: number; trail: number }
interface Ult {
  id: number; x: number; z: number; fx: number; fz: number; start: number; cancel: number;
  /** the burst point (skill-aim rulesets: the sim's tx / tz); null = the older cone from (x, z) */
  c: { x: number; z: number } | null;
  /** blow index -> the tick it landed (the sim's pulse) */
  rows: Map<number, number>;
  /** the meteors of both tiers, fixed at the start: [low, medium] */
  mets: [Meteor[], Meteor[]];
}

export class FireUltCore {
  /** the tier the impacts are reported for (fireUltFx.ts sets it every frame) */
  low: boolean;
  private ults: Ult[] = [];
  private out: FireSprite[] = [];
  private pool: FireSprite[] = [];
  private n = 0;
  constructor(low = false) { this.low = low; }

  get busy(): boolean { return this.ults.length > 0; }
  clear(): void { this.ults.length = 0; this.n = 0; this.out.length = 0; }

  /** the meteors of one ult (the same every time for the same start): where each lands and where it starts */
  private plan(u: Omit<Ult, 'mets'>, low: boolean): Meteor[] {
    const M = FIRE_ULT.meteor, C = FIRE_ULT.cone, D2R = Math.PI / 180, out: Meteor[] = [];
    const face = Math.atan2(u.fz, u.fx), maxDeg = Math.acos(NINJA.loom.cosHalf) / D2R - 1;
    const mx = u.c ? u.c.x : u.x + u.fx * C.at, mz = u.c ? u.c.z : u.z + u.fz * C.at;
    M.waves.forEach((W, i) => {
      const land = u.start + NINJA.loom.hits[i];
      const push = (j: number, x: number, z: number, main: boolean) => {
        const jx = (fireHash(u.id, 200 + i, j) - 0.5) * 2 * M.jitter, jz = (fireHash(u.id, 300 + i, j) - 0.5) * 2 * M.jitter;
        const head = W.head * (main ? 1 : M.extraK);
        out.push({ wave: i, j, main, x, z, sx: x + M.from.dx + jx, sy: M.from.y * (main ? 1 : 0.9), sz: z + M.from.dz + jz, land, head, trail: W.trail * (main ? 1 : M.extraK) });
      };
      push(0, mx, mz, true);
      const n = W.extra[low ? 0 : 1];
      for (let j = 1; j <= n; j++) {
        let x = mx, z = mz;
        for (let k = 0; k < 12; k++) { // a spot inside the hit area, clear of the caster
          const h1 = fireHash(u.id, 400 + i * 16 + j, k), h2 = fireHash(u.id, 500 + i * 16 + j, k);
          if (u.c) { const an = h1 * Math.PI * 2, r = lerp(M.extraR[0], M.extraR[1], h2); x = u.c.x + Math.cos(an) * r; z = u.c.z + Math.sin(an) * r; }
          else { const deg = Math.max(-maxDeg, Math.min(maxDeg, (h1 * 2 - 1) * C.half)), d = lerp(C.d[0], C.d[1], h2), th = face + deg * D2R; x = u.x + Math.cos(th) * d; z = u.z + Math.sin(th) * d; }
          if (Math.hypot(x - u.x, z - u.z) >= M.clear) break;
        }
        push(j, x, z, false);
      }
    });
    return out;
  }

  /** the sim's events of one step; returns the meteors that landed in it (main and extras of the current tier) */
  observe(events: readonly SimEvent[]): FireImpact[] {
    const hits: FireImpact[] = [];
    for (const e of events) {
      switch (e.t) {
        case 'action-start':
          if (e.kind === 'lumen_loom') {
            const base = { id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, cancel: Infinity, c: e.tx !== undefined ? { x: e.tx, z: e.tz! } : null, rows: new Map<number, number>() };
            this.ults.push({ ...base, mets: [this.plan(base, true), this.plan(base, false)] });
            if (this.ults.length > 3) this.ults.shift();
          }
          break;
        case 'action-cancel': { const u = this.ults.find((x) => x.id === e.id); if (u) u.cancel = Math.min(u.cancel, e.tick); break; }
        case 'attack-pulse': {
          if (e.kind !== 'lumen_loom') break;
          const u = this.ults.find((x) => x.id === e.actionId);
          if (!u || e.tick >= u.cancel || u.rows.has(e.pulseIndex)) break;
          u.rows.set(e.pulseIndex, e.tick);
          for (const m of u.mets[this.low ? 0 : 1]) if (m.wave === e.pulseIndex) hits.push({ tick: e.tick, wave: m.wave, x: m.x, z: m.z, main: m.main, big: m.main && m.wave === HEAVY });
          break;
        }
        case 'respawn': case 'player-down': this.clear(); break;
      }
    }
    return hits;
  }

  /** a quad; a standing one ('up') is lowered so its art's foot touches y */
  private add(tag: FireTag, cell: FireCell, mode: FireSprite['mode'], x: number, y: number, z: number, w: number, h: number, col: number, a: number, sub = 1, more?: Partial<FireSprite>): void {
    if (a <= 0.005 || w <= 0 || h <= 0) return;
    if (mode === 'up') y -= h * ART[cell].bottom;
    let s = this.pool[this.n];
    if (!s) { s = { tag, cell, mode, x, y, z, w, h, col, a, sub }; this.pool[this.n] = s; }
    else { s.tag = tag; s.cell = cell; s.mode = mode; s.x = x; s.y = y; s.z = z; s.w = w; s.h = h; s.col = col; s.a = a; s.sub = sub; }
    s.dx = more?.dx; s.dy = more?.dy; s.dz = more?.dz; s.f = more?.f; s.wave = more?.wave; s.main = more?.main;
    this.out[this.n++] = s;
  }

  /** the last tick anything of this ult can still show */
  private endOf(u: Ult): number {
    let last = u.start + NINJA.loom.hits[HEAVY];
    for (const t of u.rows.values()) last = Math.max(last, t);
    if (!u.rows.size && u.cancel !== Infinity) return u.cancel + FIRE_ULT.meteor.fade + 1;
    return last + Math.max(FIRE_ULT.burn.ticks + FIRE_ULT.burn.jit, FIRE_ULT.smoke.delay + FIRE_ULT.smoke.ticks[1], FIRE_ULT.ember.life[1]) + 2;
  }

  /** the quads at render time `t` (ticks, may be fractional). The array and its objects are reused: copy what you keep. */
  frame(t: number, low: boolean): readonly FireSprite[] {
    this.n = 0;
    const C = FIRE_ULT_COLOURS, tier = low ? 0 : 1, M = FIRE_ULT.meteor, I = FIRE_ULT.impact, B = FIRE_ULT.burn, S = FIRE_ULT.smoke;
    this.ults = this.ults.filter((u) => t <= this.endOf(u));
    for (const u of this.ults) {
      const lastRow = Math.max(u.start + NINJA.loom.hits[0], ...u.rows.values());
      for (const m of u.mets[tier]) {
        const W = M.waves[m.wave], spawn = m.land - W.fall, tag = { wave: m.wave, main: m.main };
        // ---- in the air: it falls along a straight line, faster and faster, touching the ground on its blow tick
        if (t >= spawn && t < m.land) {
          const cf = t < u.cancel ? 1 : sat(1 - (t - u.cancel) / M.fade);
          if (cf > 0) {
            const k = Math.pow(sat((t - spawn) / W.fall), M.ease), hx = lerp(m.sx, m.x, k), hy = lerp(m.sy, 0, k), hz = lerp(m.sz, m.z, k);
            const lx = m.x - m.sx, ly = -m.sy, lz = m.z - m.sz, ll = Math.hypot(lx, ly, lz), d = { dx: lx / ll, dy: ly / ll, dz: lz / ll };
            const f = Math.floor(t * M.fps + 8 * fireHash(u.id, 600 + m.wave, m.j)) % 8;
            this.add('meteor', 'ember', 'beam', hx, hy, hz, m.head * M.streakW, m.trail * M.streakL, C.blood, M.streakA * cf, 0, { ...d, ...tag });
            this.add('meteor', 'proj', 'beam', hx, hy, hz, m.head * M.thick, m.trail, m.main && m.wave === HEAVY ? C.crimson : C.body, 0.95 * cf, 1, { ...d, f, ...tag });
            this.add('meteor', 'proj', 'beam', hx, hy, hz, m.head * M.thick * M.coreW, m.trail * M.coreL, C.core, 0.95 * cf, 2, { ...d, f, ...tag });
            const fy = Math.max(0.8, hy), rot = { wave: m.wave, main: m.main };
            this.add('meteor', 'ball', 'face', hx, fy, hz, m.head * M.ball, m.head * M.ball, m.main && m.wave === HEAVY ? C.crimson : C.body, 0.9 * cf, 1, rot);
            this.add('meteor', 'ball', 'face', hx, fy, hz, m.head * M.ballCore, m.head * M.ballCore, C.core, 0.95 * cf, 2, rot);
            this.add('meteor', 'flash', 'face', hx, fy, hz, m.head * M.hot, m.head * M.hot, C.hot, 0.8 * cf, 2, tag);
          }
        }
        // ---- the landing: only once the sim's blow came
        const rt = u.rows.get(m.wave);
        if (rt === undefined || t < rt) continue;
        const age = t - rt, ci = Math.min(m.wave, 2);
        // fireball
        const bl = I.ball.life[ci];
        if (age < bl) {
          const kk = age / bl, s = (m.main ? I.ball.main[ci] : I.ball.extra) * (1 + (I.ball.grow - 1) * easeOut(kk)), a = Math.pow(1 - kk, 0.8);
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s, s, C.crimson, a, 1);
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s * I.ball.coreS, s * I.ball.coreS, C.core, a * I.ball.coreA, 2);
        }
        // eruption
        const E = I.erupt;
        if (age < E.grow + E.hold + E.out) {
          const s = easeOut(sat(age / E.grow)), a = E.a * (age < E.grow + E.hold ? 1 : 1 - (age - E.grow - E.hold) / E.out);
          const h = (m.main ? E.main[ci] : E.extra) * (0.35 + 0.65 * s), cell: FireCell = m.j % 2 ? 'erupt2' : 'erupt';
          if (!low) this.add('erupt', cell, 'up', m.x, 0, m.z, h * E.wk * E.haloW, h * E.haloH, C.blood, a * E.haloA, 0);
          this.add('erupt', cell, 'up', m.x, 0, m.z, h * E.wk, h, m.main ? C.crimson : C.body, a, 1);
          this.add('erupt', cell, 'up', m.x, 0, m.z, h * E.wk * E.coreW, h * E.coreH, C.core, a * E.coreA, 2);
        }
        // flash (main only)
        if (m.main && age < I.flash.life) { const s = I.flash.main[ci] * (0.6 + 0.4 * easeOut(age / I.flash.life)); this.add('flash', 'flash', 'face', m.x, I.flash.y, m.z, s, s, C.hot, I.flash.a * (1 - age / I.flash.life), 2); }
        // sparks: thrown out and falling back
        const SP = I.sparks, ns = m.main ? SP.main[ci][tier] : SP.extra[tier];
        for (let q = 0; q < ns; q++) {
          const life = lerp(SP.life[0], SP.life[1], fireHash(u.id, 700 + m.wave * 32 + m.j, q));
          if (age >= life) continue;
          const an = fireHash(u.id, 800 + m.wave * 32 + m.j, q) * Math.PI * 2, sp = lerp(SP.speed[0], SP.speed[1], fireHash(u.id, 900 + m.wave * 32 + m.j, q));
          const up = lerp(SP.up[0], SP.up[1], fireHash(u.id, 1000 + m.wave * 32 + m.j, q)), ts = age * TK_S, y = 0.4 + up * ts - 0.5 * SP.g * ts * ts;
          if (y < 0) continue;
          const sz = lerp(SP.size[0], SP.size[1], fireHash(u.id, 1100 + m.wave * 32 + m.j, q)) * (m.main ? 1 : 0.8);
          this.add('spark', 'flash', 'face', m.x + Math.cos(an) * sp * ts, y, m.z + Math.sin(an) * sp * ts, sz, sz, q % 3 ? C.core : C.crimson, 1 - age / life, 2);
        }
        // then it burns, shrinking, until well after the last blow
        const b0 = rt + B.delay, b1 = lastRow + B.ticks + B.jit * fireHash(u.id, 30 + m.wave, m.j), ub = (t - b0) / (b1 - b0);
        if (ub >= 0 && ub < 1) {
          const fl = 1 + 0.1 * Math.sin(t * 0.8 + 6.283 * fireHash(u.id, 40 + m.wave, m.j)), hr = m.main ? B.h : B.hExtra;
          const h = lerp(hr[0], hr[1], fireHash(u.id, 50 + m.wave, m.j)) * (1 - B.shrink * ub) * fl, a = B.a * (ub < B.hold ? 1 : (1 - ub) / (1 - B.hold)) * sat((t - b0) / B.fadeIn);
          this.add('burn', m.j % 2 ? 'erupt' : 'erupt2', 'up', m.x, 0, m.z, h * B.wk, h, m.j % 3 === 2 ? C.blood : C.body, a, 1);
          this.add('burn', m.j % 2 ? 'tongue' : 'tongue2', 'up', m.x, 0, m.z, h * B.wk * B.coreW, h * B.coreH, C.core, a * B.coreA, 2);
        }
        // and smoke rises from the main ones (and the extras on Medium)
        if (m.main || !low) {
          const life = lerp(S.ticks[0], S.ticks[1], fireHash(u.id, 60 + m.wave, m.j)), as = age - S.delay;
          if (as >= 0 && as < life) {
            const k = as / life, dx = (fireHash(u.id, 70 + m.wave, m.j) - 0.5) * S.drift * k, dz = (fireHash(u.id, 80 + m.wave, m.j) - 0.5) * S.drift * k, sz = lerp(S.s[0], S.s[1], k);
            this.add('smoke', 'smoke', 'face', m.x + dx, S.y0 + S.rise * k, m.z + dz, sz, sz, C.smoke, S.a * sat(as / S.fadeIn) * (1 - k), 0);
          }
        }
      }
      // ---- the heavy blow: a fire column on the burst point, a glow, embers rising
      const ht = u.rows.get(HEAVY);
      if (ht !== undefined && t >= ht) {
        const P = FIRE_ULT.pillar, EM = FIRE_ULT.ember, age = t - ht, hm = u.mets[tier].find((mm) => mm.main && mm.wave === HEAVY)!, cx = hm.x, cz = hm.z;
        if (age < P.grow + P.hold + P.out) {
          const g = easeOut(sat(age / P.grow)), a = age < P.grow + P.hold ? 1 : 1 - (age - P.grow - P.hold) / P.out, fl = 1 + 0.05 * Math.sin(t * 0.9);
          const gh = 0.3 + 0.7 * g, sx = -u.fz * P.side, sz = u.fx * P.side;
          if (age < P.glow.life) this.add('pillar', 'ball', 'face', cx, P.glow.y, cz, P.glow.s, P.glow.s * 1.3, C.blood, P.glow.a * (1 - age / P.glow.life), 0);
          this.add('pillar', 'tongue2', 'up', cx + sx, 0, cz + sz, P.sideW * fl, P.sideH * gh, C.blood, P.a * a * 0.9, 0);
          this.add('pillar', 'tongue', 'up', cx - sx, 0, cz - sz, P.sideW * fl, P.sideH * gh * 0.92, C.blood, P.a * a * 0.9, 0);
          this.add('pillar', 'tongue', 'up', cx, 0, cz, P.w * fl, P.h * gh, C.crimson, P.a * a, 1);
          this.add('pillar', 'tongue', 'up', cx, 0, cz, P.coreW * fl, P.coreH * gh, C.core, P.coreA * a, 2);
        }
        for (let k = 0; k < EM.n[tier]; k++) {
          const life = lerp(EM.life[0], EM.life[1], fireHash(u.id, 90, k)), ea2 = age - 3 * fireHash(u.id, 91, k);
          if (ea2 < 0 || ea2 >= life) continue;
          const an = fireHash(u.id, 92, k) * Math.PI * 2, r = EM.spread * Math.sqrt(fireHash(u.id, 93, k)), sway = 0.15 * Math.sin(ea2 * 0.15 + k);
          this.add('ember', 'ember', 'up', cx + Math.cos(an) * r + sway, 0.3 + EM.rise * ea2, cz + Math.sin(an) * r, EM.w, EM.h, C.core, EM.a * (1 - ea2 / life), 2);
        }
      }
    }
    // ---- the cap: drop the least important first (the renderer sorts by depth)
    const cap = low ? FIRE_ULT.cap.low : FIRE_ULT.cap.medium;
    if (this.n > cap) {
      const kept = this.out.slice(0, this.n).map((s, i) => ({ s, i })).sort((a, b) => KEEP[b.s.tag] - KEEP[a.s.tag] || a.i - b.i).slice(0, cap).sort((a, b) => a.i - b.i);
      for (let i = 0; i < kept.length; i++) this.out[i] = kept[i].s;
      this.n = cap;
    }
    this.out.length = this.n;
    return this.out;
  }
}
