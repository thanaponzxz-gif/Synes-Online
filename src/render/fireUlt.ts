// DES-041 (owner 2026-12-05 "อันติไฟลดูธรรมดามาก ถ้ามีลูกไฟลูกยังหล่นมาจากไฟล ใส่มอนเตอที่เราโจมตีอยุ่ไม่ใช่ใส่รอบตัวเอง", then the owner's concept
// "CRIMSON METEOR · LOCKED TARGET · THREE WAVES · METEOR STORM FIELD", kept outside the repo): the ult as three meteors falling onto the
// locked monster. It replaces the DES-040 ring of fire round the burst point; the sim is unchanged (DES-040 §3: a burst of
// NINJA_SKILL_AIM.ultR = 4.5 m round the locked enemy, 24 / 32 / 64 on ticks 6 / 12 / 18). The concept is the design (an owner mockup);
// the numbers that fit it to the game are team B's, in docs/design/DES-041-ult-meteor.md for team A.
// Picture only (ADR-002): it reads the sim's own events (the ult's start with its burst point, its three blows, a cancel, a fall) and never
// writes the sim. No engine import: the three.js side is fireUltFx.ts, the tests read this file.
//
// The concept, panel by panel: 01 a thin meteor from the upper left, sparks where it hits; 02 a bigger one with a thick tail, flames start
// under the monster and thin fire cracks glow round its feet; 03 the biggest, flames engulf the monster above its head, smoke and embers.
// All three: the "meteor storm field", a thin golden ring with four diamonds round the monster, lit from the start and brighter with every
// wave (field() below; drawn by fireUltFx.ts at the sim's real radius), and white corner brackets over the locked monster (fireUltFx.ts).
//
// WHERE / WHEN: each meteor lands on the sim's burst point (the locked enemy; with no lock the sim bursts round the player, so it lands
// there; on the older rulesets 2.8 m ahead, inside the sim's cone), touching the ground exactly on the sim's blow tick (the blows come on
// fixed ticks). Its impact is drawn only when the sim's blow arrives, so a dodge-cancelled ult's later meteors fade in the air.
//
// THE COLOUR EXCEPTION (DES-040 §1.4, unchanged): dark reds with a golden core, normal blending only (no additive light, no bloom), so no mix
// over any ground comes near #FF7A1A / #FF3355 (tests/fireUlt.test.ts). Nothing red lies flat on the ground: flames stand up from it, the
// only flat sprites are thin golden cracks; the field is golden lines. The warnings draw over all of it; the fire fades inside a warning and
// round an enemy winding up (fireUltFx.ts).
import type { SimEvent } from '../../shared/sim/world.ts';
import { NINJA, NINJA_SKILL_AIM } from '../../shared/data/tuning.ts';

/** sRGB hex (the team's colour study, 2026-12-04): blood / body / crimson = the flame, core = golden yellow, hot = the white-hot heart,
 *  smoke = near-black red. #FFC857 (palette gold) is not used in the fire itself (mixed with crimson it comes within 54.5 of #FF7A1A); it
 *  is the field's line on the ground, where no red is drawn under it. */
export const FIRE_ULT_COLOURS = { blood: 0x7a0e1a, body: 0x8e1126, crimson: 0xb3132f, core: 0xffe9a0, hot: 0xfff6d8, smoke: 0x2a0a12 } as const;
export type FireCell = 'tongue' | 'tongue2' | 'erupt' | 'erupt2' | 'ball' | 'smoke' | 'ember' | 'flash' | 'proj' | 'crack';
/** atlas cell index (fx_fire_ult_atlas_v03.png: 8 Kenney cells of 256 px, the 8 projectile frames of 128 px from index 8, the crack at
 *  16: tools/exp/fireUlt/build-atlas.mjs); 'proj' adds its frame (0..7) */
export const FIRE_CELL: Readonly<Record<FireCell, number>> = { tongue: 0, tongue2: 1, erupt: 2, erupt2: 3, ball: 4, smoke: 5, ember: 6, flash: 7, proj: 8, crack: 16 };
/** where the art sits in its quad (alpha > 0.16, measured on the atlas): drawn width (share of the quad, centred), top and bottom (share
 *  of the height from the quad's foot). A standing flame is lowered by `bottom` so its art touches the ground. */
export const ART: Readonly<Record<FireCell, { w: number; top: number; bottom: number }>> = {
  tongue: { w: 0.2, top: 0.77, bottom: 0.28 }, tongue2: { w: 0.23, top: 0.84, bottom: 0.29 }, erupt: { w: 0.58, top: 0.89, bottom: 0.06 }, erupt2: { w: 0.46, top: 0.75, bottom: 0.06 },
  ball: { w: 0.55, top: 0.8, bottom: 0.2 }, smoke: { w: 0.73, top: 0.87, bottom: 0.2 }, ember: { w: 0.15, top: 0.9, bottom: 0.16 }, flash: { w: 0.41, top: 0.67, bottom: 0.34 },
  proj: { w: 1, top: 1, bottom: 0 }, crack: { w: 1, top: 1, bottom: 0 },
};
export type FireTag = 'meteor' | 'erupt' | 'burn' | 'smoke' | 'ball' | 'pillar' | 'ember' | 'flash' | 'spark' | 'crack';
/** one quad. 'up' = its foot at (x, y, z), w wide and h tall, turned to the camera round the vertical; 'face' = centred on (x, y, z),
 *  w x h, facing the camera; 'beam' = its head at (x, y, z), h long back along -(dx, dy, dz), w thick, turned to the camera round that
 *  line (a projectile frame runs along u with its head at u 1, an ember streak along v); 'flat' = on the ground at (x, y, z), w x h, turned
 *  `rot` radians round the vertical (the golden cracks only). `sub` = the order of the layers at one spot: 0 the dark halo / trail, 1 the
 *  body, 2 the golden core. A meteor carries its wave and whether it is the main one; 'proj' its frame. */
export interface FireSprite {
  tag: FireTag; cell: FireCell; mode: 'up' | 'face' | 'beam' | 'flat'; x: number; y: number; z: number; w: number; h: number; col: number; a: number; sub: number;
  dx?: number; dy?: number; dz?: number; f?: number; wave?: number; main?: boolean; rot?: number;
}
/** one meteor landing (for the sound lane: src/render/fireUltFx.ts onMeteorImpact): the sim tick of its blow, where, which wave */
export interface FireImpact { tick: number; wave: number; x: number; z: number; main: boolean; big: boolean }
/** the meteor storm field of one ult at a moment: its centre and radius (the sim's burst) and how bright (0 = gone; > 1 while it pulses) */
export interface FireField { x: number; z: number; r: number; a: number }

export const FIRE_ULT = {
  blend: 'normal' as const,
  /** most quads on screen (all ults together); over it the least important go first (smoke, sparks, embers, burn, ...) */
  cap: { low: 72, medium: 160 },
  meteor: {
    /** per blow (the concept's panels 01 / 02 / 03): ticks in the air before landing, head size (m), trail length (m) */
    waves: [{ fall: 6, head: 0.8, trail: 4.0 }, { fall: 6, head: 1.4, trail: 5.0 }, { fall: 9, head: 2.6, trail: 6.5 }],
    /** the start, relative to the landing point: to the side (-x = from the left, as in the concept), up, toward the camera (+z) (m), +-
     *  jitter (m). Measured on the game's camera (landscape 844x390, an enemy 2.2 m ahead): only ~4.5-5 m above it is on screen, so a start
     *  ~6 m up and a little toward the camera is the top edge of the screen: the whole fall is in view */
    from: { dx: -2.6, y: 6.2, dz: 1.2 }, jitter: 0.3,
    /** fall progress = k^ease (it speeds up); a cancelled meteor fades over `fade` ticks; projectile frames per tick */
    ease: 1.3, fade: 3, fps: 0.5,
    /** quad thickness / head; core = a thinner golden copy; streak = the dark smoky trail behind (x the trail); ball = the round fiery
     *  head (a crimson fireball, its golden core, the white-hot centre: x head) so it reads as a fireball, not a streak */
    thick: 1.4, coreW: 0.5, coreL: 0.75, streakW: 0.55, streakL: 1.5, streakA: 0.55, ball: 1.8, ballCore: 1.0, hot: 0.8,
  },
  /** what each landing draws, per wave [01, 02, 03] */
  impact: {
    ball: { s: [1.2, 2.0, 3.2], grow: 1.6, life: [10, 12, 16], y: 1.0, coreS: 0.55, coreA: 0.95 },
    flash: { s: [2.0, 2.6, 5.0], life: 6, y: 1.6, a: 0.9 },
    sparks: { n: [[5, 10], [5, 10], [8, 16]], speed: [3, 6.5], up: [4, 8.5], g: 20, life: [14, 22], size: [0.28, 0.46] },
    /** the eruption under the monster (02, 03; none on 01): quad height, timing; halo on Medium */
    erupt: { h: [0, 2.6, 3.8], grow: 3, hold: 6, out: 8, wk: 0.8, a: 0.95, coreW: 0.5, coreH: 0.62, coreA: 0.9, haloW: 1.2, haloH: 1.12, haloA: 0.45 },
    /** flames round the monster's feet: none on 01, they start on 02, engulf it on 03 (n per tier, ring radius m, quad height m: the
     *  eruption art shows ~0.83 of it, so 03 stands ~2.8-3.5 m, above a common monster's head) */
    flames: [null, { n: [2, 4], r: [0.5, 0.9], h: [2.0, 2.6] }, { n: [5, 8], r: [0.3, 1.1], h: [3.4, 4.2] }],
    /** thin golden fire cracks on the ground (02 and 03): size (m) */
    crack: [0, 3.0, 4.4],
  },
  /** the flames keep burning from their blow until `ticks` (+ up to `jit`) after the LAST blow; shrink by `shrink`; full strength until
   *  `hold` of their life, then fade out; core = a golden tongue inside */
  burn: { ticks: 120, jit: 12, grow: 3, hold: 0.6, shrink: 0.3, wk: 0.8, a: 0.95, coreW: 0.6, coreH: 0.9, coreA: 0.85, crackA: 0.85, crackOut: 40 },
  /** 03: smoke round the monster (n per tier) */
  smoke: { n: [2, 4], r: 0.9, delay: 6, ticks: [70, 95], y0: 1.6, rise: 3.6, s: [1.4, 3.2], a: 0.42, fadeIn: 8, drift: 0.6 },
  /** 03: a fire column on the burst point (quad sizes; the tongue art fills ~1/5 of the width and half the height) */
  pillar: { h: 8.0, w: 4.0, side: 0.45, sideW: 2.8, sideH: 5.6, coreW: 1.8, coreH: 6.8, grow: 5, hold: 26, out: 16, a: 0.95, coreA: 0.95,
    glow: { s: 4.2, y: 2.4, life: 26, a: 0.5 } },
  ember: { n: [4, 12], life: [40, 70], rise: 0.07, spread: 1.2, w: 0.2, h: 0.7, a: 0.9 },
  /** the older rulesets (the sim's cone): the meteors land `at` m ahead */
  cone: { at: 2.8 },
  /** the meteor storm field (the concept: a thin golden ring with four diamonds round the monster): colours, line width (m), the inner
   *  ring's share of the radius and width, diamond size (m); brightness before 01 / after 01 / 02 / 03, a pulse on every landing; it fades
   *  in, holds after the last landing, then fades out (ticks); the white corner brackets over the locked monster (size m, height = y0 + k x
   *  its radius) */
  field: { col: 0xffc857, inner: 0xffe9a0, bracket: 0xfff6d8, w: 0.1, innerK: 0.86, innerW: 0.05, diamond: 0.42, a: [0.45, 0.6, 0.8, 1.0], pulse: 0.3, pulseTicks: 8,
    fadeIn: 4, hold: 24, out: 30, cancelOut: 6, bracketS: 0.9, bracketY0: 1.4, bracketK: 1.6 },
} as const;

const HEAVY = NINJA.loom.hits.length - 1, TK_S = 1 / 30;
/** what goes first when over the cap (low = first) */
const KEEP: Readonly<Record<FireTag, number>> = { smoke: 0, spark: 1, ember: 2, burn: 3, crack: 4, ball: 5, erupt: 6, flash: 7, pillar: 8, meteor: 9 };
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** integer hash -> [0, 1): the same picture every time for the same events */
export function fireHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

interface Meteor { wave: number; x: number; z: number; sx: number; sy: number; sz: number; land: number; head: number; trail: number }
interface Ult {
  id: number; x: number; z: number; fx: number; fz: number; start: number; cancel: number;
  /** the burst point (skill-aim rulesets: the sim's tx / tz); null = the older cone from (x, z) */
  c: { x: number; z: number } | null;
  /** where the meteors land (the burst point, or ahead in the cone) */
  px: number; pz: number;
  /** blow index -> the tick it landed (the sim's pulse) */
  rows: Map<number, number>;
  mets: Meteor[];
}

export class FireUltCore {
  /** the tier the frame is drawn for (fireUltFx.ts sets it every frame) */
  low: boolean;
  private ults: Ult[] = [];
  private out: FireSprite[] = [];
  private pool: FireSprite[] = [];
  private n = 0;
  constructor(low = false) { this.low = low; }

  get busy(): boolean { return this.ults.length > 0; }
  clear(): void { this.ults.length = 0; this.n = 0; this.out.length = 0; }

  /** the sim's events of one step; returns the meteors that landed in it */
  observe(events: readonly SimEvent[]): FireImpact[] {
    const hits: FireImpact[] = [], M = FIRE_ULT.meteor;
    for (const e of events) {
      switch (e.t) {
        case 'action-start':
          if (e.kind === 'lumen_loom') {
            const c = e.tx !== undefined ? { x: e.tx, z: e.tz! } : null, px = c ? c.x : e.x + e.fx * FIRE_ULT.cone.at, pz = c ? c.z : e.z + e.fz * FIRE_ULT.cone.at;
            const mets = M.waves.map((W, i) => {
              const jx = (fireHash(e.id, 200 + i) - 0.5) * 2 * M.jitter, jz = (fireHash(e.id, 300 + i) - 0.5) * 2 * M.jitter;
              return { wave: i, x: px, z: pz, sx: px + M.from.dx + jx, sy: M.from.y, sz: pz + M.from.dz + jz, land: e.startTick + NINJA.loom.hits[i], head: W.head, trail: W.trail };
            });
            this.ults.push({ id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, cancel: Infinity, c, px, pz, rows: new Map(), mets });
            if (this.ults.length > 3) this.ults.shift();
          }
          break;
        case 'action-cancel': { const u = this.ults.find((x) => x.id === e.id); if (u) u.cancel = Math.min(u.cancel, e.tick); break; }
        case 'attack-pulse': {
          if (e.kind !== 'lumen_loom') break;
          const u = this.ults.find((x) => x.id === e.actionId);
          if (!u || e.tick >= u.cancel || u.rows.has(e.pulseIndex)) break;
          u.rows.set(e.pulseIndex, e.tick);
          hits.push({ tick: e.tick, wave: e.pulseIndex, x: u.px, z: u.pz, main: true, big: e.pulseIndex === HEAVY });
          break;
        }
        case 'respawn': case 'player-down': this.clear(); break;
      }
    }
    return hits;
  }

  /** the meteor storm field of every ult now showing (skill-aim rulesets only: the older cone has no circle) */
  field(t: number): FireField[] {
    const F = FIRE_ULT.field, out: FireField[] = [];
    for (const u of this.ults) {
      if (!u.c || t < u.start) continue;
      let a = F.a[0];
      for (let i = 0; i < F.a.length - 1; i++) {
        const rt = u.rows.get(i); if (rt === undefined || t < rt) continue;
        a = F.a[i + 1] + F.pulse * sat(1 - (t - rt) / F.pulseTicks);
      }
      a *= sat((t - u.start) / F.fadeIn);
      const heavy = u.rows.get(HEAVY);
      if (heavy !== undefined) a *= sat(1 - (t - heavy - F.hold) / F.out);
      else if (u.cancel !== Infinity && t >= u.cancel) a *= sat(1 - (t - u.cancel) / F.cancelOut);
      if (a > 0.005) out.push({ x: u.c.x, z: u.c.z, r: NINJA_SKILL_AIM.ultR, a });
    }
    return out;
  }

  /** a quad; a standing one ('up') is lowered so its art's foot touches y */
  private add(tag: FireTag, cell: FireCell, mode: FireSprite['mode'], x: number, y: number, z: number, w: number, h: number, col: number, a: number, sub = 1, more?: Partial<FireSprite>): void {
    if (a <= 0.005 || w <= 0 || h <= 0) return;
    if (mode === 'up') y -= h * ART[cell].bottom;
    let s = this.pool[this.n];
    if (!s) { s = { tag, cell, mode, x, y, z, w, h, col, a, sub }; this.pool[this.n] = s; }
    else { s.tag = tag; s.cell = cell; s.mode = mode; s.x = x; s.y = y; s.z = z; s.w = w; s.h = h; s.col = col; s.a = a; s.sub = sub; }
    s.dx = more?.dx; s.dy = more?.dy; s.dz = more?.dz; s.f = more?.f; s.wave = more?.wave; s.main = more?.main; s.rot = more?.rot;
    this.out[this.n++] = s;
  }

  /** the last tick anything of this ult can still show */
  private endOf(u: Ult): number {
    if (!u.rows.size && u.cancel !== Infinity) return u.cancel + Math.max(FIRE_ULT.meteor.fade, FIRE_ULT.field.cancelOut) + 1;
    let last = u.start + NINJA.loom.hits[HEAVY];
    for (const t of u.rows.values()) last = Math.max(last, t);
    return last + Math.max(FIRE_ULT.burn.ticks + FIRE_ULT.burn.jit, FIRE_ULT.smoke.delay + FIRE_ULT.smoke.ticks[1], FIRE_ULT.ember.life[1], FIRE_ULT.field.hold + FIRE_ULT.field.out) + 2;
  }

  /** the quads at render time `t` (ticks, may be fractional). The array and its objects are reused: copy what you keep. */
  frame(t: number, low: boolean): readonly FireSprite[] {
    this.n = 0;
    const C = FIRE_ULT_COLOURS, tier = low ? 0 : 1, M = FIRE_ULT.meteor, I = FIRE_ULT.impact, B = FIRE_ULT.burn;
    this.ults = this.ults.filter((u) => t <= this.endOf(u));
    for (const u of this.ults) {
      const lastRow = Math.max(u.start + NINJA.loom.hits[0], ...u.rows.values());
      /** a flame's strength over its life: grows from its blow, full until `hold` of the time to the end, then fades; and its shrink */
      const life = (b0: number, salt: number) => { const b1 = lastRow + B.ticks + B.jit * fireHash(u.id, 30, salt), ub = (t - b0) / (b1 - b0); return ub < 0 || ub >= 1 ? null : { a: B.a * (ub < B.hold ? 1 : (1 - ub) / (1 - B.hold)), k: easeOut(sat((t - b0) / B.grow)) * (1 - B.shrink * ub) }; };
      for (const m of u.mets) {
        const W = M.waves[m.wave], spawn = m.land - W.fall, tag = { wave: m.wave, main: true }, big = m.wave === HEAVY;
        // ---- in the air: it falls along a straight line, faster and faster, touching the ground on its blow tick
        if (t >= spawn && t < m.land) {
          const cf = t < u.cancel ? 1 : sat(1 - (t - u.cancel) / M.fade);
          if (cf > 0) {
            const k = Math.pow(sat((t - spawn) / W.fall), M.ease), hx = lerp(m.sx, m.x, k), hy = lerp(m.sy, 0, k), hz = lerp(m.sz, m.z, k);
            const lx = m.x - m.sx, ly = -m.sy, lz = m.z - m.sz, ll = Math.hypot(lx, ly, lz), d = { dx: lx / ll, dy: ly / ll, dz: lz / ll };
            const f = Math.floor(t * M.fps + 8 * fireHash(u.id, 600 + m.wave)) % 8, fy = Math.max(0.8, hy);
            this.add('meteor', 'ember', 'beam', hx, hy, hz, m.head * M.streakW, m.trail * M.streakL, C.blood, M.streakA * cf, 0, { ...d, ...tag });
            this.add('meteor', 'proj', 'beam', hx, hy, hz, m.head * M.thick, m.trail, big ? C.crimson : C.body, 0.95 * cf, 1, { ...d, f, ...tag });
            this.add('meteor', 'proj', 'beam', hx, hy, hz, m.head * M.thick * M.coreW, m.trail * M.coreL, C.core, 0.95 * cf, 2, { ...d, f, ...tag });
            this.add('meteor', 'ball', 'face', hx, fy, hz, m.head * M.ball, m.head * M.ball, big ? C.crimson : C.body, 0.9 * cf, 1, tag);
            this.add('meteor', 'ball', 'face', hx, fy, hz, m.head * M.ballCore, m.head * M.ballCore, C.core, 0.95 * cf, 2, tag);
            this.add('meteor', 'flash', 'face', hx, fy, hz, m.head * M.hot, m.head * M.hot, C.hot, 0.8 * cf, 2, tag);
          }
        }
        // ---- the landing: only once the sim's blow came
        const rt = u.rows.get(m.wave);
        if (rt === undefined || t < rt) continue;
        const age = t - rt, i = m.wave;
        // fireball + flash
        const bl = I.ball.life[i];
        if (age < bl) {
          const kk = age / bl, s = I.ball.s[i] * (1 + (I.ball.grow - 1) * easeOut(kk)), a = Math.pow(1 - kk, 0.8);
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s, s, C.crimson, a, 1);
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s * I.ball.coreS, s * I.ball.coreS, C.core, a * I.ball.coreA, 2);
        }
        if (age < I.flash.life) { const s = I.flash.s[i] * (0.6 + 0.4 * easeOut(age / I.flash.life)); this.add('flash', 'flash', 'face', m.x, I.flash.y, m.z, s, s, C.hot, I.flash.a * (1 - age / I.flash.life), 2); }
        // sparks: thrown out and falling back
        const SP = I.sparks;
        for (let q = 0; q < SP.n[i][tier]; q++) {
          const lf = lerp(SP.life[0], SP.life[1], fireHash(u.id, 700 + i, q));
          if (age >= lf) continue;
          const an = fireHash(u.id, 800 + i, q) * Math.PI * 2, sp = lerp(SP.speed[0], SP.speed[1], fireHash(u.id, 900 + i, q));
          const up = lerp(SP.up[0], SP.up[1], fireHash(u.id, 1000 + i, q)), ts = age * TK_S, y = 0.4 + up * ts - 0.5 * SP.g * ts * ts;
          if (y < 0) continue;
          const sz = lerp(SP.size[0], SP.size[1], fireHash(u.id, 1100 + i, q));
          this.add('spark', 'flash', 'face', m.x + Math.cos(an) * sp * ts, y, m.z + Math.sin(an) * sp * ts, sz, sz, q % 3 ? C.core : C.crimson, 1 - age / lf, 2);
        }
        // the eruption under the monster (02, 03)
        const E = I.erupt;
        if (E.h[i] > 0 && age < E.grow + E.hold + E.out) {
          const s = easeOut(sat(age / E.grow)), a = E.a * (age < E.grow + E.hold ? 1 : 1 - (age - E.grow - E.hold) / E.out), h = E.h[i] * (0.35 + 0.65 * s);
          if (!low) this.add('erupt', 'erupt', 'up', m.x, 0, m.z, h * E.wk * E.haloW, h * E.haloH, C.blood, a * E.haloA, 0);
          this.add('erupt', 'erupt', 'up', m.x, 0, m.z, h * E.wk, h, big ? C.crimson : C.body, a, 1);
          this.add('erupt', 'erupt', 'up', m.x, 0, m.z, h * E.wk * E.coreW, h * E.coreH, C.core, a * E.coreA, 2);
        }
        // flames round its feet: start on 02, engulf on 03, then burn on until well after the last blow
        const FL = I.flames[i];
        if (FL) for (let j = 0; j < FL.n[tier]; j++) {
          const L = life(rt, i * 16 + j); if (!L) continue;
          const an = (j / FL.n[tier]) * Math.PI * 2 + fireHash(u.id, 1200 + i, j) * 0.9, r = lerp(FL.r[0], FL.r[1], fireHash(u.id, 1300 + i, j));
          const fl = 1 + 0.1 * Math.sin(t * 0.8 + 6.283 * fireHash(u.id, 1400 + i, j)), h = lerp(FL.h[0], FL.h[1], fireHash(u.id, 1500 + i, j)) * L.k * fl;
          const x = m.x + Math.cos(an) * r, z = m.z + Math.sin(an) * r, cell: FireCell = j % 2 ? 'erupt' : 'erupt2';
          this.add('burn', cell, 'up', x, 0, z, h * B.wk, h, j % 3 === 2 ? C.blood : big ? C.crimson : C.body, L.a, 1);
          this.add('burn', j % 2 ? 'tongue' : 'tongue2', 'up', x, 0, z, h * B.wk * B.coreW, h * B.coreH, C.core, L.a * B.coreA, 2);
        }
        // thin golden fire cracks on the ground (02, 03): they glow from the blow and fade some 1.3 s after the last
        if (I.crack[i] > 0) {
          const out = lastRow + B.crackOut, a = B.crackA * sat(age / 3) * (t < out ? 1 : sat(1 - (t - out) / B.crackOut));
          this.add('crack', 'crack', 'flat', m.x, 0.03, m.z, I.crack[i], I.crack[i], C.core, a, 0, { rot: fireHash(u.id, 1600 + i) * Math.PI * 2 });
        }
        // 03: smoke round it, a fire column, embers rising
        if (big) {
          const S = FIRE_ULT.smoke;
          for (let j = 0; j < S.n[tier]; j++) {
            const lf = lerp(S.ticks[0], S.ticks[1], fireHash(u.id, 60, j)), as = age - S.delay - 4 * j;
            if (as < 0 || as >= lf) continue;
            const k = as / lf, an = fireHash(u.id, 61, j) * Math.PI * 2, sz = lerp(S.s[0], S.s[1], k);
            const dx = Math.cos(an) * S.r + (fireHash(u.id, 70, j) - 0.5) * S.drift * k, dz = Math.sin(an) * S.r + (fireHash(u.id, 80, j) - 0.5) * S.drift * k;
            this.add('smoke', 'smoke', 'face', m.x + dx, S.y0 + S.rise * k, m.z + dz, sz, sz, C.smoke, S.a * sat(as / S.fadeIn) * (1 - k), 0);
          }
          const P = FIRE_ULT.pillar;
          if (age < P.grow + P.hold + P.out) {
            const g = easeOut(sat(age / P.grow)), a = age < P.grow + P.hold ? 1 : 1 - (age - P.grow - P.hold) / P.out, fl = 1 + 0.05 * Math.sin(t * 0.9);
            const gh = 0.3 + 0.7 * g, sx = P.side, sz = 0; // the side tongues sit left and right on screen
            if (age < P.glow.life) this.add('pillar', 'ball', 'face', m.x, P.glow.y, m.z, P.glow.s, P.glow.s * 1.3, C.blood, P.glow.a * (1 - age / P.glow.life), 0);
            this.add('pillar', 'tongue2', 'up', m.x + sx, 0, m.z + sz, P.sideW * fl, P.sideH * gh, C.blood, P.a * a * 0.9, 0);
            this.add('pillar', 'tongue', 'up', m.x - sx, 0, m.z - sz, P.sideW * fl, P.sideH * gh * 0.92, C.blood, P.a * a * 0.9, 0);
            this.add('pillar', 'tongue', 'up', m.x, 0, m.z, P.w * fl, P.h * gh, C.crimson, P.a * a, 1);
            this.add('pillar', 'tongue', 'up', m.x, 0, m.z, P.coreW * fl, P.coreH * gh, C.core, P.coreA * a, 2);
          }
          const EM = FIRE_ULT.ember;
          for (let k = 0; k < EM.n[tier]; k++) {
            const lf = lerp(EM.life[0], EM.life[1], fireHash(u.id, 90, k)), ea = age - 3 * fireHash(u.id, 91, k);
            if (ea < 0 || ea >= lf) continue;
            const an = fireHash(u.id, 92, k) * Math.PI * 2, r = EM.spread * Math.sqrt(fireHash(u.id, 93, k)), sway = 0.15 * Math.sin(ea * 0.15 + k);
            this.add('ember', 'ember', 'up', m.x + Math.cos(an) * r + sway, 0.3 + EM.rise * ea, m.z + Math.sin(an) * r, EM.w, EM.h, C.core, EM.a * (1 - ea / lf), 2);
          }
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
